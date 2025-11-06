/**
 * @fileoverview Main entry point for the realtime service system.
 * This module coordinates realtime updates for characters and campaigns,
 * managing subscriptions, state updates, and connection handling.
 */

import globalState, {
  getCharactersList,
  getCampaignsList,
  getCharactersEmpty,
  getCampaignsEmpty,
  subscribeToCharacterList,
  subscribeToCampaignList,
  subscribeToCharacterState,
  subscribeToCampaignState,
  setConnectionNotifier,
  notifyListeners,
  getDataLoadingProgress,
  setDataLoadingProgress,
  subscribeToLoadingProgress,
  getConnectionStatus,
} from "./state";
import {
  initializeSubscriptions,
  clearGlobalState,
  loadDataWithProgress,
  cleanupSubscriptions,
} from "./subscriptions";
import {
  updateCharacterList,
  updateSingleCharacter,
} from "./characterHandlers";
import {
  updateCampaignList,
  updateSingleCampaign,
  updateLocalCampaignState,
} from "./campaignHandlers";

/**
 * Initializes the realtime service system.
 * This function:
 * 1. Sets up all necessary subscriptions
 * 2. Initializes the global state
 * 3. Performs initial empty state checks
 * 4. Sets up connection monitoring
 *
 * @throws {Error} If initialization fails
 * @returns {Promise<void>}
 */
export const initializeRealtimeService = async () => {
  try {
    console.log("🔄 Initializing realtime service");

    // Initialize subscriptions (which handles state reset)
    await initializeSubscriptions();

    // Force an immediate check of empty states
    const charactersEmpty = globalState.charactersList.length === 0;
    const campaignsEmpty = globalState.campaignsList.length === 0;

    // Update and notify if different
    if (charactersEmpty !== globalState.charactersEmpty) {
      globalState.charactersEmpty = charactersEmpty;
      notifyListeners(globalState.characterListeners, charactersEmpty);
    }

    if (campaignsEmpty !== globalState.campaignsEmpty) {
      globalState.campaignsEmpty = campaignsEmpty;
      notifyListeners(globalState.campaignListeners, campaignsEmpty);
    }

    console.log(
      `📊 Initial empty states - Characters: ${charactersEmpty}, Campaigns: ${campaignsEmpty}`
    );
  } catch (error) {
    console.error("Error initializing realtime service:", error);
    throw error;
  }
};

// Export all functions from state.js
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
  setDataLoadingProgress,
  subscribeToLoadingProgress,
  getConnectionStatus,
};

// Export all functions from subscriptions.js
export {
  initializeSubscriptions,
  clearGlobalState,
  loadDataWithProgress,
  cleanupSubscriptions,
};

// Export all functions from characterHandlers.js
export { updateCharacterList, updateSingleCharacter };

// Export all functions from campaignHandlers.js
export { updateCampaignList, updateSingleCampaign, updateLocalCampaignState };

/**
 * Default export of the realtime service.
 * Provides access to all core functionality:
 * - Service initialization
 * - State management
 * - Subscription handling
 * - Update operations
 */
export default {
  initializeRealtimeService,
  getCharactersEmpty,
  subscribeToCharacterState,
  getCampaignsEmpty,
  subscribeToCampaignState,
  getCharactersList,
  getCampaignsList,
  subscribeToCharacterList,
  subscribeToCampaignList,
  clearGlobalState,
  updateCampaignList,
  setConnectionNotifier,
  getDataLoadingProgress,
  setDataLoadingProgress,
  subscribeToLoadingProgress,
};
