/**
 * @fileoverview Manages realtime subscriptions for the application.
 * Relies on Supabase's built-in features for realtime updates.
 */

import supabase from "../supabaseService";
import globalState, { setDataLoadingProgress } from "./state";
import {
  updateSingleCharacter,
  updateCharacterList,
} from "./characterHandlers";
import {
  updateSingleCampaign,
  updateCampaignList,
  processCampaignCharacterChange,
} from "./campaignHandlers";
import { setConnectionPhase, isInLogoutMode } from "../../state/appState";

// Single static channel name for speed and consistency
const CHANNEL_NAME = "app_realtime";

// Global reference to our channel
let realtimeChannel = null;

// Loading lock to prevent concurrent loads
let isLoadingData = false;
let lastLoadTime = 0;
const MIN_LOAD_INTERVAL = 2000; // Minimum 2 seconds between loads

/**
 * Initializes Supabase realtime subscriptions.
 * @returns {Promise<boolean>} Success status
 */
export const initializeSubscriptions = async () => {
  console.log("[Realtime] Initializing subscriptions");

  // Start loading progress
  setDataLoadingProgress(10);

  // Remove previous channel if it exists
  if (realtimeChannel) {
    realtimeChannel.unsubscribe();
  }

  // Only reset data state if we don't have any data yet
  if (
    globalState.charactersList.length === 0 &&
    globalState.campaignsList.length === 0
  ) {
    globalState.charactersEmpty = true;
    globalState.campaignsEmpty = true;
  }
  globalState.connectionStatus = "connected";

  try {
    // Create a single channel for all subscriptions
    realtimeChannel = supabase
      .channel(CHANNEL_NAME, {
        retryIntervalMs: 1000,
        timeout: 30000,
        config: {
          broadcast: { ack: true },
          presence: { key: Date.now().toString() },
          heartbeat: { interval: 8000, timeout: 12000 },
        },
      })
      .on("disconnect", () => {
        console.error("[Realtime] Lost connection to Supabase");
        setConnectionPhase("loading");
        setDataLoadingProgress(0);
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "campaigns" },
        (payload) => updateSingleCampaign(payload)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "campaign_characters" },
        (payload) => processCampaignCharacterChange(payload)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "user_characters" },
        (payload) => updateSingleCharacter(payload)
      )
      .on("system", { event: "connected" }, () => {
        console.log("[Realtime] Connected event received");
        // Load initial data
        Promise.all([updateCampaignList(), updateCharacterList()])
          .then(() => {
            setDataLoadingProgress(100);
          })
          .catch((error) => {
            console.error("[Realtime] Error loading data:", error);
            setDataLoadingProgress(100);
          });
      });

    // Subscribe to the channel (Supabase handles reconnection internally)
    await realtimeChannel.subscribe();

    // Store subscription references
    globalState.subscriptions.campaigns = realtimeChannel;
    globalState.subscriptions.characters = realtimeChannel;
    globalState.initialized = true;

    return true;
  } catch (error) {
    console.error("[Realtime] Error initializing subscriptions:", error);
    setDataLoadingProgress(100);
    return false;
  }
};

/**
 * Cleans up realtime subscriptions and disconnects
 */
export const cleanupSubscriptions = async () => {
  console.log("[Realtime] Cleaning up subscriptions");

  if (realtimeChannel) {
    await realtimeChannel.unsubscribe();
    realtimeChannel = null;
  }

  // Disconnect from Supabase realtime
  await supabase.realtime.disconnect();
  console.log("[Realtime] Disconnected from Supabase realtime service");

  // Reset state
  globalState.subscriptions.campaigns = null;
  globalState.subscriptions.characters = null;
  globalState.initialized = false;
  globalState.connectionStatus = "disconnected";
};

/**
 * Load data with progress bar (kept for backward compatibility, but doesn't show progress)
 */
export const loadDataWithProgress = async () => {
  const now = Date.now();

  // Prevent concurrent loads and rapid reloads
  if (isLoadingData || now - lastLoadTime < MIN_LOAD_INTERVAL) {
    console.log("[Realtime] Skipping data load - too soon or already loading");
    return;
  }

  console.log("[Realtime] Starting data load");
  isLoadingData = true;
  lastLoadTime = now;

  try {
    // Load both in parallel without showing progress
    await Promise.all([updateCampaignList(), updateCharacterList()]);
  } catch (error) {
    console.error("[Realtime] Error loading data:", error);
  } finally {
    isLoadingData = false;
  }
};

/**
 * Handle reconnection by reloading data
 */
export const handleReconnection = async () => {
  console.log("[Realtime] Handling reconnection");
  try {
    // Initialize subscriptions first (this will handle the loading bar)
    await initializeSubscriptions();
  } catch (error) {
    console.error("[Realtime] Error during reconnection:", error);
    setDataLoadingProgress(100);
  }
};

/**
 * Clears global state and unsubscribes from all channels.
 */
export const clearGlobalState = () => {
  console.log("[Realtime] Clearing state");

  // Remove channel and ensure unsubscribe
  if (realtimeChannel) {
    try {
      realtimeChannel.unsubscribe();
      console.log("[Realtime] Successfully unsubscribed from channel");
    } catch (error) {
      console.error("[Realtime] Error unsubscribing from channel:", error);
    }
    realtimeChannel = null;
  }

  // Reset all state to initial values
  Object.assign(globalState, {
    charactersList: [],
    campaignsList: [],
    charactersEmpty: true,
    campaignsEmpty: true,
    initialized: false,
    connectionStatus: "disconnected",
    dataLoadingProgress: 0,
    subscriptions: {
      characters: null,
      campaigns: null,
    },
    channels: {
      characters: null,
      campaigns: null,
    },
  });

  // Clear all listeners
  globalState.characterListeners.clear();
  globalState.campaignListeners.clear();
  globalState.characterListListeners.clear();
  globalState.campaignListListeners.clear();
  globalState.loadingProgressListeners.clear();

  console.log("[Realtime] Global state cleared and all listeners removed");
};

// Re-export from state.js
export {
  getCharactersList,
  getCampaignsList,
  getCharactersEmpty,
  getCampaignsEmpty,
  subscribeToCharacterList,
  subscribeToCampaignList,
  subscribeToCharacterState,
  subscribeToCampaignState,
  setConnectionNotifier,
  getDataLoadingProgress,
  subscribeToLoadingProgress,
} from "./state";

// Re-export from handlers
export {
  updateCharacterList,
  updateSingleCharacter,
} from "./characterHandlers";
export {
  updateCampaignList,
  updateSingleCampaign,
  updateLocalCampaignState,
} from "./campaignHandlers";

// Also export initializeRealtimeService for backward compatibility
export const initializeRealtimeService = initializeSubscriptions;

export const getConnectionStatus = () => globalState.connectionStatus;
