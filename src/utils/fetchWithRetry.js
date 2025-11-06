/**
 * Enhanced fetch utility with retry capability for network resilience
 * Uses fetch-retry library for robust networking
 */
import fetchRetry from "fetch-retry";
import { getLoaded } from "../state/appState";

// Configuration for retry mechanism - higher retry count for bad internet connections
const DEFAULT_CONFIG = {
  retries: 5, // Increased from 3 to 5 for bad internet connections
  retryDelay: (attempt) => Math.pow(1.5, attempt) * 1500, // Exponential backoff starting at 1500ms
  retryOn: function (attempt, error, response) {
    // Log retry attempts
    if (error) {
      console.log(`Retry attempt ${attempt + 1} due to error:`, error.message);
    } else if (response && !response.ok) {
      console.log(
        `Retry attempt ${attempt + 1} due to status ${response.status}`
      );
    }

    // Retry on network errors or 5xx/429 status codes
    return (
      !!error ||
      (response && (response.status >= 500 || response.status === 429))
    );
  },
};

/**
 * Configure fetch with retry capability
 * @type {function} Enhanced fetch function with retry
 */
const fetchWithRetry = fetchRetry(async (...args) => {
  // If app is not loaded, return a resolved promise with empty data
  if (!getLoaded()) {
    console.log("⏳ Skipping fetch request - app is not loaded");
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({}),
      text: () => Promise.resolve(""),
      blob: () => Promise.resolve(new Blob()),
    });
  }

  // Otherwise proceed with the normal fetch
  return fetch(...args);
}, DEFAULT_CONFIG);

export default fetchWithRetry;
