import { useState, useEffect, useRef, useCallback } from "react";
import { AppState } from "react-native";
import { trackScreen, trackEvent } from "../services/mixpanelService";
import mixpanel from "../services/mixpanelService";

/**
 * Custom hook for tracking screen views and engagement
 * @param {string} screenName - The name of the current screen
 * @param {Object} properties - Additional properties to track with events
 * @param {boolean} shouldTrack - Whether to track this screen (default: true)
 * @returns {{
 *   trackScreenChange: (nextScreen) => void,
 *   isTracking: boolean
 * }} Tracking control functions and state
 */
const useScreenTracking = (screenName, properties = {}, shouldTrack = true) => {
  // Only track if shouldTrack is true and we have a valid screen name
  // Now tracking all screens including home and login
  const shouldEnableTracking =
    shouldTrack && typeof screenName === "string" && screenName;

  const [appState, setAppState] = useState(AppState.currentState);
  const [isTracking, setIsTracking] = useState(false);
  const isCleanedUpRef = useRef(false);
  const propsRef = useRef(properties);
  const cleanupFnRef = useRef(null);

  // Update the ref when properties change
  useEffect(() => {
    propsRef.current = properties;
  }, [properties]);

  // Track initial screen view when component mounts
  useEffect(() => {
    isCleanedUpRef.current = false;

    if (shouldEnableTracking) {
      console.log(`[useScreenTracking] Starting tracking for: ${screenName}`);
      // Track initial navigation to this screen with null as fromScreen
      // Ensure we call mixpanel.timeEvent before getting the cleanup function
      const cleanup = trackScreen(screenName, null, propsRef.current);
      if (cleanup) {
        cleanupFnRef.current = cleanup;
        setIsTracking(true);
      }
    }

    return () => {
      if (cleanupFnRef.current && !isCleanedUpRef.current) {
        console.log(
          `[useScreenTracking] Cleaning up tracking for: ${screenName}`
        );
        cleanupFnRef.current("unmount", { exit_reason: "unmount" });
        isCleanedUpRef.current = true;
        cleanupFnRef.current = null;
      }
    };
  }, [screenName, shouldEnableTracking]);

  // Handle app state changes (background/foreground)
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextAppState) => {
      console.log(
        `[useScreenTracking] App state changed: ${appState} -> ${nextAppState}`
      );

      // App is being closed or backgrounded
      if (appState === "active" && nextAppState.match(/inactive|background/)) {
        if (
          shouldEnableTracking &&
          cleanupFnRef.current &&
          !isCleanedUpRef.current
        ) {
          console.log(
            `[useScreenTracking] Tracking app exit for: ${screenName}`
          );

          // Use a specific "App Backgrounded" event instead of Change Screen
          trackEvent("App Backgrounded", {
            from_screen: screenName,
            exit_reason:
              nextAppState === "inactive" ? "inactive" : "background",
            ...propsRef.current,
          });

          // Clean up the current tracking session
          isCleanedUpRef.current = true;
          cleanupFnRef.current = null;
          setIsTracking(false);
        }
      }
      // App is coming back to foreground
      else if (
        appState.match(/inactive|background/) &&
        nextAppState === "active"
      ) {
        if (shouldEnableTracking) {
          isCleanedUpRef.current = false;
          console.log(
            `[useScreenTracking] App resumed while on screen: ${screenName}`
          );

          // Track app resume as a separate event
          trackEvent("App Resumed", {
            screen: screenName,
            from_state: appState,
            ...propsRef.current,
          });

          // Start timing for this screen without tracking a screen change
          mixpanel.timeEvent("Change Screen");

          // Create a new cleanup function for when this screen is exited
          const cleanup = (nextScreen, exitProperties = {}) => {
            mixpanel.track("Change Screen", {
              to: nextScreen,
              from: screenName,
              ...propsRef.current,
              ...exitProperties,
            });
          };

          cleanupFnRef.current = cleanup;
          setIsTracking(true);
        }
      }

      setAppState(nextAppState);
    });

    return () => {
      subscription.remove();
    };
  }, [appState, screenName, shouldEnableTracking]);

  /**
   * Track a screen change - call this before navigating away
   * @param {string} nextScreen - The screen being navigated to
   */
  const trackScreenChange = useCallback(
    (nextScreen = null) => {
      // Skip tracking if navigating to the same screen
      if (nextScreen === screenName) {
        console.log(
          `[useScreenTracking] Skipping tracking for same screen: ${screenName}`
        );
        return;
      }

      console.log(
        `[useScreenTracking] Tracking screen change from: ${screenName} to: ${
          nextScreen || "unknown"
        }`
      );

      if (shouldEnableTracking) {
        if (cleanupFnRef.current && !isCleanedUpRef.current) {
          // Use the cleanup function to track the navigation
          cleanupFnRef.current(nextScreen, { exit_reason: "screen_change" });
          isCleanedUpRef.current = true;
          cleanupFnRef.current = null;
        } else if (!isCleanedUpRef.current) {
          // Directly track the screen change if no cleanup function exists
          // This can happen if trackScreen was called with a fromScreen parameter
          trackScreen(nextScreen, screenName, {
            exit_reason: "screen_change",
            ...propsRef.current,
          });
        }
        setIsTracking(false);
      }
    },
    [screenName, shouldEnableTracking]
  );

  return {
    trackScreenChange,
    isTracking,
  };
};

export default useScreenTracking;
