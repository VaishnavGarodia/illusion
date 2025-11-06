/**
 * @fileoverview Global state management for the realtime service.
 * This module maintains the central state for characters and campaigns,
 * handling subscriptions and notifications for state changes.
 */

/**
 * Global state object that maintains the current state of the realtime service.
 * @type {Object}
 * @property {boolean} charactersEmpty - Whether the characters list is empty
 * @property {boolean} campaignsEmpty - Whether the campaigns list is empty
 * @property {Array} charactersList - List of last 50 characters
 * @property {Array} campaignsList - List of last 50 campaigns
 * @property {boolean} initialized - Whether the service is initialized
 * @property {Set} characterListeners - Set of listeners for character state changes
 * @property {Set} campaignListeners - Set of listeners for campaign state changes
 * @property {Set} characterListListeners - Set of listeners for character list changes
 * @property {Set} campaignListListeners - Set of listeners for campaign list changes
 * @property {Object} subscriptions - Active subscriptions for realtime updates
 * @property {Object} channels - Active channels for realtime communication
 * @property {number} dataLoadingProgress - Progress of data loading (0-100)
 * @property {Set} loadingProgressListeners - Set of listeners for loading progress
 * @property {string} connectionStatus - Connection status of the service
 */
const globalState = {
  charactersEmpty: true,
  campaignsEmpty: true,
  charactersList: [], // store last 50 characters
  campaignsList: [], // store last 50 campaigns
  initialized: false,
  characterListeners: new Set(),
  campaignListeners: new Set(),
  characterListListeners: new Set(),
  campaignListListeners: new Set(),
  loadingProgressListeners: new Set(), // New: listeners for loading progress
  dataLoadingProgress: 0, // New: loading progress from 0-100
  subscriptions: {
    characters: null,
    campaigns: null,
  },
  channels: {
    characters: null,
    campaigns: null,
  },
  connectionStatus: "initial",
};

/**
 * Gets the current list of characters.
 * @returns {Array} List of characters
 */
export const getCharactersList = () => globalState.charactersList;

/**
 * Gets the current list of campaigns.
 * @returns {Array} List of campaigns
 */
export const getCampaignsList = () => globalState.campaignsList;

/**
 * Subscribes to character list updates.
 * @param {Function} callback - Function to call when character list changes
 * @returns {Function} Unsubscribe function
 */
export const subscribeToCharacterList = (callback) =>
  subscribe(globalState.characterListListeners, callback);

/**
 * Subscribes to campaign list updates.
 * @param {Function} callback - Function to call when campaign list changes
 * @returns {Function} Unsubscribe function
 */
export const subscribeToCampaignList = (callback) =>
  subscribe(globalState.campaignListListeners, callback);

/**
 * Gets the current empty state for characters.
 * @returns {boolean} Whether characters list is empty
 */
export const getCharactersEmpty = () => globalState.charactersEmpty;

/**
 * Gets the current empty state for campaigns.
 * @returns {boolean} Whether campaigns list is empty
 */
export const getCampaignsEmpty = () => globalState.campaignsEmpty;

/**
 * Subscribes to character empty state changes.
 * @param {Function} callback - Function to call when character empty state changes
 * @returns {Function} Unsubscribe function
 */
export const subscribeToCharacterState = (callback) =>
  subscribe(globalState.characterListeners, callback);

/**
 * Subscribes to campaign empty state changes.
 * @param {Function} callback - Function to call when campaign empty state changes
 * @returns {Function} Unsubscribe function
 */
export const subscribeToCampaignState = (callback) =>
  subscribe(globalState.campaignListeners, callback);

/**
 * Gets the current data loading progress.
 * @returns {number} Progress value from 0-100
 */
export const getDataLoadingProgress = () => globalState.dataLoadingProgress;

/**
 * Sets the data loading progress.
 * @param {number|Function} progressOrFn - New progress value (0-100) or function to compute new value
 */
export const setDataLoadingProgress = (progressOrFn) => {
  const newProgress =
    typeof progressOrFn === "function"
      ? progressOrFn(globalState.dataLoadingProgress)
      : progressOrFn;

  // Clamp value between 0-100
  const clampedProgress = Math.min(100, Math.max(0, newProgress));

  // Only notify if progress actually changed
  if (globalState.dataLoadingProgress !== clampedProgress) {
    console.log("[State] Setting data loading progress to:", clampedProgress);
    globalState.dataLoadingProgress = clampedProgress;
    notifyListeners(globalState.loadingProgressListeners, clampedProgress);
  }
};

/**
 * Subscribes to data loading progress updates.
 * @param {Function} callback - Function to call when loading progress changes
 * @returns {Function} Unsubscribe function
 */
export const subscribeToLoadingProgress = (callback) => {
  console.log("[State] Adding loading progress listener");
  const unsubscribe = subscribe(globalState.loadingProgressListeners, callback);

  // Immediately notify of current progress
  if (globalState.dataLoadingProgress > 0) {
    callback(globalState.dataLoadingProgress);
  }

  return () => {
    console.log("[State] Removing loading progress listener");
    unsubscribe();
  };
};

/**
 * Notifies all listeners in a set with the current state value.
 * @param {Set} listeners - Set of listener functions
 * @param {*} stateValue - Value to notify listeners with
 */
export const notifyListeners = (listeners, stateValue) => {
  console.log(
    `🌐 Notifying ${listeners.size} listeners with state:`,
    Array.isArray(stateValue) ? `array[${stateValue.length}]` : stateValue
  );
  listeners.forEach((listener) => {
    try {
      listener(stateValue);
    } catch (e) {
      console.error("Listener error:", e);
    }
  });
};

/**
 * Helper function to manage subscriptions to a set of listeners.
 * @param {Set} listeners - Set of listener functions
 * @param {Function} callback - Function to add as listener
 * @returns {Function} Function to unsubscribe the callback
 */
const subscribe = (listeners, callback) => {
  listeners.add(callback);
  if (listeners === globalState.characterListListeners) {
    console.log("[Listeners] characterList:", listeners.size);
  } else if (listeners === globalState.campaignListListeners) {
    console.log("[Listeners] campaignList:", listeners.size);
  }
  console.log(`➕ Listener added. Total: ${listeners.size}`);
  return () => {
    listeners.delete(callback);
    if (listeners === globalState.characterListListeners) {
      console.log("[Listeners] characterList:", listeners.size);
    } else if (listeners === globalState.campaignListListeners) {
      console.log("[Listeners] campaignList:", listeners.size);
    }
    console.log(`➖ Listener removed. Remaining: ${listeners.size}`);
  };
};

/**
 * Gets the current connection status of the service.
 * @returns {string} Connection status of the service
 */
export const getConnectionStatus = () => globalState.connectionStatus;

export default globalState;
