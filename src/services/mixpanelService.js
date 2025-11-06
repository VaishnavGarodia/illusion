// src/services/mixpanelService.js

// Import Mixpanel API
import { Mixpanel } from "mixpanel-react-native";

// Set up an instance of Mixpanel
const trackAutomaticEvents = true;
const mixpanel = new Mixpanel(
  "fd96c3bca71a70e3eaabd88afb90553f",
  trackAutomaticEvents
);
mixpanel.init();

/**
 * Track any event with properties
 * @param {string} eventName - Name of the event to track
 * @param {Object} properties - Properties to include with the event
 */
export const trackEvent = (eventName, properties = {}) => {
  mixpanel.track(eventName, properties);
};

/**
 * Track an error with standardized format
 * @param {string} errorType - Type of error (e.g., "authentication", "recording", "data_loading")
 * @param {string|Error} errorDetail - Error message or Error object
 * @param {string} viewName - Name of the view where the error occurred
 * @param {Object} properties - Additional properties to include
 */
export const trackError = (
  errorType,
  errorDetail = null,
  viewName = null,
  properties = {}
) => {
  // Extract error message if Error object is provided
  const errorMessage =
    errorDetail instanceof Error
      ? errorDetail.message || "Unknown error"
      : typeof errorDetail === "string"
      ? errorDetail
      : "Unknown error";

  mixpanel.track("Error", {
    error_type: errorType,
    error_message: errorMessage,
    view: viewName,
    ...properties,
  });
};

/**
 * Track screen changes with clean, minimal events
 * @param {string} toScreen - Name of the screen being navigated to
 * @param {string} fromScreen - Name of the screen being navigated from
 * @param {Object} properties - Additional properties to include
 * @param {boolean} isResume - Whether this is resuming an existing session (default: false)
 * @returns {Function|null} Function to call when exiting the screen (only for screen enter)
 */
export const trackScreen = (
  toScreen,
  fromScreen = null,
  properties = {},
  isResume = false
) => {
  // Skip tracking if this is a resume and configured to do so
  if (isResume && properties.is_resume) {
    return null;
  }

  const eventName = "Change Screen";

  // If we have a fromScreen, track as leaving that screen
  if (fromScreen) {
    // Standard screen change tracking
    mixpanel.track(eventName, {
      to: toScreen,
      from: fromScreen,
      ...properties,
    });
    return null;
  }
  // Otherwise track as entering a new screen
  else {
    // Start timing for this screen
    mixpanel.timeEvent(eventName);

    // Return a function to call when leaving this screen
    return (nextScreen, exitProperties = {}) => {
      // Track the event with the duration included automatically
      mixpanel.track(eventName, {
        to: nextScreen,
        from: toScreen,
        ...properties,
        ...exitProperties,
      });
    };
  }
};

export default mixpanel;
