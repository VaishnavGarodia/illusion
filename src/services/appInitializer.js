/**
 * appInitializer.js
 *
 * A centralized app initialization system that orchestrates all loading and setup tasks.
 * This module acts as the glue between App.jsx and the utility functions in loadOnStartup.js.
 */

import {
  initializeApp,
  startEntryAnimation,
  resetAnimation,
  loadCharacters,
  loadCampaigns,
  preloadAllImages,
  areImagesPreloaded,
  getImageCacheStats,
} from "./loadData";

/**
 * Initialize the entire application with all dependencies
 * This is the primary entry point for app initialization
 *
 * @param {Object} options Configuration options
 * @param {Function} options.setLoadingProgress Function to update loading text
 * @param {Function} options.setProgressValue Function to update loading progress (0-100)
 * @param {Function} options.onComplete Callback when initialization completes
 * @param {Function} options.onError Callback when initialization fails
 * @returns {Promise<Object>} Result of initialization
 */
export const initializeApplication = async (options = {}) => {
  console.log("🔄 Starting application initialization via appInitializer");

  // Simple pass-through to loadOnStartup's initializeApp
  return initializeApp(options);
};

/**
 * Refresh the application state (lighter than full initialization)
 * Use this for background refreshes or when returning to the app
 *
 * @param {Object} options Configuration options
 * @returns {Promise<Object>} Result of refresh
 */
export const refreshApplicationState = async (options = {}) => {
  console.log("🔄 Refreshing application state");

  const { onComplete = () => {}, onError = () => {} } = options;

  try {
    // Load fresh data without full initialization
    const [characters, campaigns] = await Promise.all([
      loadCharacters(null, null, true), // Force refresh
      loadCampaigns(null, null, true), // Force refresh
    ]);

    const result = {
      success: true,
      characters,
      campaigns,
    };

    onComplete(result);
    return result;
  } catch (error) {
    console.error("Error refreshing app state:", error);
    onError(error);
    return { success: false, error };
  }
};

/**
 * Get current initialization status
 * @returns {Object} Current initialization status
 */
export const getInitializationStatus = () => {
  const imageStats = getImageCacheStats();

  return {
    isImagesPreloaded: areImagesPreloaded(),
    imageStats,
    animationsReady: true, // Can add more nuanced checks here
  };
};

// Export animation utilities
export { startEntryAnimation, resetAnimation };

export default {
  initializeApplication,
  refreshApplicationState,
  getInitializationStatus,
  startEntryAnimation,
  resetAnimation,
};
