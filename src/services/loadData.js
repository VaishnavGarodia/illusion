import { fetchUserCharacters } from "./characterService";
import { fetchUserCampaigns } from "./campaignService";
import { fetchVoices, fetchPortraitImages } from "./voiceService";
import { getCharactersList, getCampaignsList } from "./realtime/index.js";
import mixpanel, { trackError } from "./mixpanelService";
import { Image, Animated } from "react-native";
import { initializeRealtimeService } from "./realtime/index.js";

// Global image cache to avoid redundant downloads
export const imageCache = {
  portraits: [],
  characters: {},
  campaigns: {},
  voices: [],
  isLoaded: false,
  preloadedUrls: {},
};

// Animation values for app transitions
export const animations = {
  fadeAnim: new Animated.Value(0),
  slideAnim: new Animated.Value(30),
};

// Global loading screen state
let isLoadingScreenVisible = false;
const loadingScreenListeners = new Set();

// Global lock for image preloading to prevent multiple init
let isImagePreloading = false;
let lastImagePreloadTime = 0;
const IMAGE_PRELOAD_COOLDOWN = 1000; // 1 second between preload attempts
let imagePreloadPromise = null;

// For debugging any redundant loads
const debug = {
  imageLoads: {},
  logImageLoad: (uri, source) => {
    if (!uri) return;

    // Get last part of URI for cleaner logs
    const shortUri = uri.split("/").pop();

    // Track load count for this URI
    debug.imageLoads[shortUri] = (debug.imageLoads[shortUri] || 0) + 1;

    // Only log duplicate loads
    if (debug.imageLoads[shortUri] > 1) {
      console.warn(
        `⚠️ Redundant image load (#${debug.imageLoads[shortUri]}): ${shortUri} from ${source}`
      );
    }
  },
};

/**
 * Start the entry animation for screens
 */
const startEntryAnimation = () => {
  // Reset animation values first
  animations.fadeAnim.setValue(0);
  animations.slideAnim.setValue(30);

  Animated.parallel([
    Animated.timing(animations.fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }),
    Animated.timing(animations.slideAnim, {
      toValue: 0,
      duration: 600,
      useNativeDriver: true,
    }),
  ]).start();
};

/**
 * Reset animation values
 */
const resetAnimation = () => {
  animations.fadeAnim.setValue(0);
  animations.slideAnim.setValue(30);
};

/**
 * Preload an image into memory cache with throttling
 * @param {string} uri - Image URI to preload
 * @param {boolean} highPriority - Whether this is a high priority image
 * @returns {Promise} - Promise that resolves when image is loaded
 */
const preloadImage = (uri, highPriority = false) => {
  if (!uri) return Promise.resolve();

  // Check if already in our URL tracking cache
  if (!imageCache.preloadedUrls) imageCache.preloadedUrls = {};
  if (imageCache.preloadedUrls[uri]) {
    // Log cache hit
    console.log(`🔄 Using cached image: ${uri.split("/").pop()}`);
    return Promise.resolve(true);
  }

  // Log actual preload
  debug.logImageLoad(uri, highPriority ? "high-priority" : "normal");
  console.log(`📥 Preloading image: ${uri.split("/").pop()}`);

  // For non-high priority images, use a 10% chance to defer loading
  // This helps prevent overwhelming the image loading system
  if (!highPriority && Math.random() > 0.9) {
    return new Promise((resolve) => {
      setTimeout(() => {
        // Retry after a small delay
        Image.prefetch(uri)
          .then(() => {
            imageCache.preloadedUrls[uri] = true;
            resolve(true);
          })
          .catch(() => resolve(false));
      }, 200 + Math.random() * 300); // Random delay between 200-500ms
    });
  }

  return Image.prefetch(uri)
    .then(() => {
      // Track this URL as preloaded
      imageCache.preloadedUrls[uri] = true;
      return true;
    })
    .catch(() => {
      // Still resolve to avoid blocking other images
      return false;
    });
};

/**
 * Preload portrait images with throttling and prioritization
 * @returns {Promise<Array>} - Array of preloaded portrait data
 */
const preloadPortraitImages = async () => {
  // Prevent concurrent calls
  if (imageCache._loadingPortraits) {
    console.log("[loadData] Already loading portraits, waiting for completion");
    return imageCache._portraitPromise;
  }

  try {
    // Skip if already cached
    if (imageCache.portraits.length > 0) {
      return imageCache.portraits;
    }

    // Set loading lock
    imageCache._loadingPortraits = true;

    // Create and store promise
    imageCache._portraitPromise = (async () => {
      console.log("Preloading portrait images...");
      const startTime = Date.now();

      // Fetch portrait data
      const portraits = await fetchPortraitImages();

      // Use batching for stable performance - prioritize first 5 portraits
      const HIGH_PRIORITY_COUNT = 5;

      // Load high priority portraits first (these are likely to be seen immediately)
      const highPriorityPortraits = portraits.slice(0, HIGH_PRIORITY_COUNT);
      await Promise.all(
        highPriorityPortraits
          .filter((portrait) => portrait.image_url)
          .map((portrait) => preloadImage(portrait.image_url, true))
      );

      // Then load the rest in batches
      const remainingPortraits = portraits.slice(HIGH_PRIORITY_COUNT);
      const BATCH_SIZE = 10;

      for (let i = 0; i < remainingPortraits.length; i += BATCH_SIZE) {
        const batch = remainingPortraits
          .slice(i, i + BATCH_SIZE)
          .filter((portrait) => portrait.image_url)
          .map((portrait) => preloadImage(portrait.image_url));

        await Promise.all(batch);
      }

      // Cache the portraits
      imageCache.portraits = portraits;

      const loadTime = Date.now() - startTime;
      console.log(
        `Preloaded ${portraits.length} portrait images in ${loadTime}ms`
      );

      return portraits;
    })();

    const result = await imageCache._portraitPromise;
    return result;
  } catch (error) {
    console.error("Error preloading portrait images:", error);
    trackError("image_loading", error, "preloadPortraitImages");
    return [];
  } finally {
    // Clear loading state
    imageCache._loadingPortraits = false;
    imageCache._portraitPromise = null;
  }
};

/**
 * Preload character images with prioritization of visible characters
 * @param {Array} characters - Characters with image URLs
 * @returns {Promise} - Promise that resolves when all images are preloaded
 */
const preloadCharacterImages = async (characters) => {
  if (!characters || characters.length === 0) {
    return;
  }

  try {
    // Filter out characters without images and ones already cached
    const newCharacters = characters.filter((char) => {
      if (!char) return false;
      const imageUrl = char.image || char.image_url;
      return imageUrl && !imageCache.characters[char.id];
    });

    if (newCharacters.length === 0) {
      return;
    }

    console.log(`Preloading ${newCharacters.length} character images...`);
    const startTime = Date.now();

    // Prioritize first 3 characters (likely to be visible in UI)
    const HIGH_PRIORITY_COUNT = 3;
    const highPriorityChars = newCharacters.slice(0, HIGH_PRIORITY_COUNT);

    // Load high priority characters first
    await Promise.all(
      highPriorityChars.map((char) => {
        const imageUrl = char.image || char.image_url;
        return preloadImage(imageUrl, true).then((success) => {
          if (success) {
            imageCache.characters[char.id] = true;
          }
        });
      })
    );

    // Then load the rest in batches
    const remainingChars = newCharacters.slice(HIGH_PRIORITY_COUNT);
    const BATCH_SIZE = 5;

    // Create batches of promising operations
    const batches = [];
    for (let i = 0; i < remainingChars.length; i += BATCH_SIZE) {
      const batch = remainingChars.slice(i, i + BATCH_SIZE).map((char) => {
        const imageUrl = char.image || char.image_url;
        return preloadImage(imageUrl).then((success) => {
          if (success) {
            // Cache this character's image
            imageCache.characters[char.id] = true;
          }
        });
      });

      batches.push(Promise.all(batch));
    }

    // Process all batches in parallel
    await Promise.all(batches);

    const loadTime = Date.now() - startTime;
    console.log(
      `Preloaded ${newCharacters.length} character images in ${loadTime}ms`
    );

    // Mark as loaded
    imageCache.isLoaded = true;
  } catch (error) {
    console.error("Error preloading character images:", error);
    trackError("image_loading", error, "preloadCharacterImages");
    // Still mark as loaded to prevent infinite retries
    imageCache.isLoaded = true;
  }
};

/**
 * Comprehensive function to load all character creation resources
 * @param {Object} setters - Object containing state setters
 * @param {Function} setters.setLoading - Loading state setter
 * @param {Function} setters.setPortraits - Portraits state setter
 * @param {Function} setters.setVoices - Voices state setter
 * @param {Function} setters.setSelectedImage - Selected image state setter
 * @param {Function} onError - Error callback
 * @returns {Promise<Object>} - Loaded resources
 */
const loadCharacterCreationResources = async (setters, onError) => {
  const { setLoading, setPortraits, setVoices, setSelectedImage } = setters;

  try {
    if (setLoading) setLoading(true);

    console.log("Loading character creation resources...");
    const startTime = Date.now();

    // Load portraits and voices in parallel - use preloaded portraits if available
    const [imageData, voiceData] = await Promise.all([
      imageCache.portraits.length > 0
        ? Promise.resolve(imageCache.portraits)
        : preloadPortraitImages(),
      fetchVoices(),
    ]);

    const loadTime = Date.now() - startTime;
    console.log(
      `Loaded resources in ${loadTime}ms - portraits: ${imageData.length}, voices: ${voiceData.length}`
    );

    // Update state with new data
    if (setPortraits) setPortraits(imageData);
    if (setVoices) setVoices(voiceData);
    if (setSelectedImage && imageData.length > 0) {
      setSelectedImage(imageData[0]);
    }

    // Store voices in cache for future use
    imageCache.voices = voiceData;

    // Track analytics
    mixpanel.track("Character Creation Resources Loaded", {
      voice_count: voiceData.length,
      portrait_count: imageData.length,
      from_cache: imageCache.portraits.length > 0,
      load_time_ms: loadTime,
    });

    return { portraits: imageData, voices: voiceData };
  } catch (error) {
    console.error("Error loading character creation resources:", error);
    trackError("resource_loading", error, "CharacterCreation");

    if (onError) {
      onError(error);
    }

    return { portraits: [], voices: [] };
  } finally {
    if (setLoading) setLoading(false);
  }
};

/**
 * Check if all images are already preloaded
 * @returns {boolean} - True if all images are preloaded
 */
const areImagesPreloaded = () => {
  return imageCache.isLoaded;
};

/**
 * Get detailed cache statistics
 * @returns {Object} - Cache statistics
 */
const getImageCacheStats = () => {
  return {
    portraits: imageCache.portraits.length,
    characters: Object.keys(imageCache.characters).length,
    preloadedUrls: imageCache.preloadedUrls
      ? Object.keys(imageCache.preloadedUrls).length
      : 0,
    voices: imageCache.voices ? imageCache.voices.length : 0,
    isFullyLoaded: imageCache.isLoaded,
  };
};

/**
 * Get the most recent N characters from the cache
 * @param {number} count Number of recent characters to return
 * @returns {Array} Array of most recent characters
 */
const getRecentCharacters = (count = 5) => {
  const characters = getCharactersList();
  return characters.slice(0, count);
};

/**
 * Get the most recent N campaigns from the cache with improved sorting
 * @param {number} count Number of recent campaigns to return
 * @returns {Array} Array of most recent campaigns
 */
const getRecentCampaigns = (count = 5) => {
  const campaigns = getCampaignsList();

  // Fast path for small lists or already sorted lists
  if (campaigns.length <= 1) {
    return campaigns.slice(0, count);
  }

  // Create a more efficient sort by using the Date constructor only once per item
  const withDates = campaigns.map((campaign) => ({
    campaign,
    date: new Date(campaign.created_at),
  }));

  // Sort by date
  withDates.sort((a, b) => b.date - a.date);

  // Return only the campaigns, not the date wrapper
  return withDates.slice(0, count).map((item) => item.campaign);
};

/**
 * Load voices from cache if available, otherwise fetch from server
 * @returns {Promise<Array>} Array of voice options
 */
const loadVoices = async () => {
  // Return cached voices if available
  if (imageCache.voices && imageCache.voices.length > 0) {
    return imageCache.voices;
  }

  // Otherwise fetch from server
  try {
    const data = await fetchVoices();
    imageCache.voices = data;
    return data;
  } catch (error) {
    console.error("Error loading voices:", error);
    return [];
  }
};

/**
 * Get voices from cache - avoids loading screens in character creation
 * @returns {Array} Array of voice options from cache
 */
const getVoicesFromCache = () => {
  return imageCache.voices || [];
};

/**
 * Optimized app initialization function with throttling and locking
 * @param {Object} config - Configuration options
 * @param {Function} config.setProgressValue - Function to update progress value (0-100)
 * @param {Function} config.onComplete - Callback when initialization is complete
 * @param {Function} config.onError - Callback when initialization encounters an error
 * @returns {Promise<Object>} - Results of initialization
 */
const initializeApp = async (config = {}) => {
  const {
    setProgressValue = () => {},
    onComplete = () => {},
    onError = () => {},
  } = config;

  // If already preloading, return existing promise
  if (isImagePreloading && imagePreloadPromise) {
    console.log("[loadData] Already preloading, returning existing promise");
    return imagePreloadPromise;
  }

  // If images are already loaded, just return cached data
  if (imageCache.isLoaded && imageCache.portraits.length > 0) {
    console.log("[loadData] Images already loaded, returning cached data");

    // Report cache stats for debugging
    const stats = getImageCacheStats();
    console.log(`[loadData] Cache stats: ${JSON.stringify(stats)}`);

    // Return existing cache data immediately
    const characters = getCharactersList();
    const campaigns = getCampaignsList();

    // Call completion callback
    onComplete({
      cached: true,
      characters,
      campaigns,
      portraits: imageCache.portraits,
    });

    return {
      success: true,
      cached: true,
      characters,
      campaigns,
      portraits: imageCache.portraits,
    };
  }

  // Check cooldown period
  const now = Date.now();
  if (now - lastImagePreloadTime < IMAGE_PRELOAD_COOLDOWN) {
    console.log("[loadData] In cooldown period, using cached data");

    // Return existing cache data immediately
    const characters = getCharactersList();
    const campaigns = getCampaignsList();

    onComplete({
      cached: true,
      characters,
      campaigns,
      portraits: imageCache.portraits,
    });

    return {
      success: true,
      cached: true,
      characters,
      campaigns,
      portraits: imageCache.portraits,
    };
  }

  // Set lock and create promise
  isImagePreloading = true;
  lastImagePreloadTime = now;

  console.log("[loadData] Starting fresh initialization");

  imagePreloadPromise = initializeAppInternal(config).finally(() => {
    // Release lock with cooldown
    setTimeout(() => {
      isImagePreloading = false;
    }, 500);
  });

  return imagePreloadPromise;
};

/**
 * Internal implementation of app initialization
 * @private
 */
async function initializeAppInternal(config) {
  const {
    setProgressValue = () => {},
    onComplete = () => {},
    onError = () => {},
  } = config;

  try {
    console.log("🚀 Starting app UI initialization");
    const startTime = Date.now();

    // Reset animations
    resetAnimation();
    setProgressValue(20);

    // Start image preloading in parallel with data loading
    setProgressValue(30);

    // Create a queue of parallel operations
    const loadingQueue = [];

    // Queue portrait preloading - highest priority
    if (imageCache.portraits.length === 0) {
      loadingQueue.push(
        preloadPortraitImages().then((portraits) => {
          setProgressValue(50);
          return portraits;
        })
      );
    } else {
      setProgressValue(50);
    }

    // Get characters and campaigns from cache (already loaded by realtime)
    const characters = getCharactersList();
    const campaigns = getCampaignsList();

    // Queue character image preloading if we have characters
    if (characters.length > 0) {
      loadingQueue.push(
        preloadCharacterImages(characters).then(() => {
          setProgressValue(70);
        })
      );
    } else {
      setProgressValue(70);
    }

    // Queue campaign character preloading if needed
    if (campaigns.length > 0) {
      const campaignCharacters = [];
      campaigns.forEach((campaign) => {
        if (campaign.characters && campaign.characters.length > 0) {
          campaignCharacters.push(...campaign.characters);
        }
      });

      if (campaignCharacters.length > 0) {
        loadingQueue.push(
          preloadCharacterImages(campaignCharacters).then(() => {
            setProgressValue(90);
          })
        );
      } else {
        setProgressValue(90);
      }
    } else {
      setProgressValue(90);
    }

    // Wait for all preloading operations to complete
    await Promise.all(loadingQueue);

    // Mark all images as loaded
    imageCache.isLoaded = true;

    // Complete loading
    const loadTime = Date.now() - startTime;
    console.log(`App UI initialization complete in ${loadTime}ms`);
    setProgressValue(100);

    // Signal completion
    onComplete({
      success: true,
      loadTime,
      characters,
      campaigns,
      portraits: imageCache.portraits,
    });

    return {
      success: true,
      loadTime,
      characters,
      campaigns,
      portraits: imageCache.portraits,
    };
  } catch (error) {
    console.error("❌ Error during app initialization:", error);
    trackError("initialization", error, "initializeApp");

    // Signal error
    onError(error);

    return {
      success: false,
      error,
    };
  }
}

// Export the core functions needed by the app
export {
  preloadPortraitImages,
  preloadCharacterImages,
  loadCharacterCreationResources,
  loadVoices,
  areImagesPreloaded,
  getImageCacheStats,
  initializeApp,
  startEntryAnimation,
  resetAnimation,
  getRecentCharacters,
  getRecentCampaigns,
  getVoicesFromCache,
};
