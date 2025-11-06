/**
 * appState - Manages global application state
 * Handles the loaded state of the application and network connectivity
 */

import NetInfo from "@react-native-community/netinfo";

// Initial state
let isLoaded = false;
let noInternet = false;
let networkListeners = new Set();
let connectionPhase = "initial"; // Values: "initial", "connecting", "connected"
let connectionPhaseListeners = new Set();
let isLoggingOut = false; // Flag to track logout process

// Listeners for state changes
const listeners = new Set();

/**
 * Set the loaded state of the application
 * @param {boolean} state - The new loaded state
 */
const setLoaded = (state) => {
  isLoaded = state;
  // Notify all listeners of the state change
  listeners.forEach((listener) => {
    try {
      listener(isLoaded, noInternet);
    } catch (error) {
      console.error("Error in appState listener:", error.message);
    }
  });
};

/**
 * Get the current loaded state
 * @returns {boolean} The current loaded state
 */
const getLoaded = () => isLoaded;

/**
 * Set the connection phase
 * @param {string} phase - The connection phase ("initial", "connecting", "connected")
 */
const setConnectionPhase = (phase) => {
  if (connectionPhase !== phase) {
    connectionPhase = phase;
    // Notify all connection phase listeners
    connectionPhaseListeners.forEach((listener) => {
      try {
        listener(connectionPhase);
      } catch (error) {
        console.error("Error in connection phase listener:", error.message);
      }
    });
  }
};

/**
 * Get the current connection phase
 * @returns {string} The current connection phase
 */
const getConnectionPhase = () => connectionPhase;

/**
 * Subscribe to connection phase changes
 * @param {function} callback - Function to call when connection phase changes
 * @returns {function} Unsubscribe function
 */
const subscribeToConnectionPhase = (callback) => {
  connectionPhaseListeners.add(callback);
  // Immediately call with current state
  callback(connectionPhase);
  return () => {
    connectionPhaseListeners.delete(callback);
  };
};

/**
 * Subscribe to loaded state changes
 * @param {function} callback - Function to call when state changes
 * @returns {function} Unsubscribe function
 */
const subscribeToLoaded = (callback) => {
  listeners.add(callback);
  // Immediately call with current state
  callback(isLoaded, noInternet);

  // Return unsubscribe function
  return () => {
    listeners.delete(callback);
  };
};

/**
 * Set the network state
 * @param {boolean} state - The new network state
 */
const setNoInternet = (state) => {
  noInternet = state;
  // Notify all listeners of the state change
  listeners.forEach((listener) => {
    try {
      listener(isLoaded, noInternet);
    } catch (error) {
      console.error("Error in appState listener:", error.message);
    }
  });
  // Also notify network-specific listeners
  networkListeners.forEach((listener) => {
    try {
      listener(noInternet);
    } catch (error) {
      console.error("Error in network listener:", error.message);
    }
  });
};

/**
 * Get the current network state
 * @returns {boolean} The current network state
 */
const getNoInternet = () => noInternet;

/**
 * Subscribe to network state changes
 * @param {function} callback - Function to call when network state changes
 * @returns {function} Unsubscribe function
 */
const subscribeToNetwork = (callback) => {
  networkListeners.add(callback);
  // Immediately call with current state
  callback(noInternet);
  return () => {
    networkListeners.delete(callback);
  };
};

/**
 * Check network connectivity
 * @returns {Promise<boolean>} Whether there is network connectivity
 */
const checkNetworkConnection = async () => {
  const netInfo = await NetInfo.fetch();
  const isConnected = netInfo.isConnected;
  setNoInternet(!isConnected);
  return isConnected;
};

// Initialize network monitoring
const initializeNetworkMonitoring = () => {
  // Set up network state listener
  NetInfo.addEventListener((state) => {
    setNoInternet(!state.isConnected);
  });

  // Initial network check
  checkNetworkConnection();
};

/**
 * Set logout mode to prevent reconnection during logout
 * @param {boolean} loggingOut - Whether logout is in progress
 */
const setLogoutMode = (loggingOut) => {
  isLoggingOut = loggingOut;
};

/**
 * Check if currently in logout mode
 * @returns {boolean} Whether logout is in progress
 */
const isInLogoutMode = () => isLoggingOut;

// Create the appState object
const appState = {
  setLoaded,
  getLoaded,
  subscribeToLoaded,
  setNoInternet,
  getNoInternet,
  subscribeToNetwork,
  checkNetworkConnection,
  initializeNetworkMonitoring,
  setConnectionPhase,
  getConnectionPhase,
  subscribeToConnectionPhase,
  setLogoutMode,
  isInLogoutMode,
};

// Export both the object and named exports
export {
  setLoaded,
  getLoaded,
  subscribeToLoaded,
  setNoInternet,
  getNoInternet,
  subscribeToNetwork,
  checkNetworkConnection,
  initializeNetworkMonitoring,
  setConnectionPhase,
  getConnectionPhase,
  subscribeToConnectionPhase,
  setLogoutMode,
  isInLogoutMode,
};
export default appState;
