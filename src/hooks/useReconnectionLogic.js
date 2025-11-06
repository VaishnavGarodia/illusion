/**
 * Custom hook for managing network connectivity and reconnection logic.
 * This hook handles network status changes and triggers reconnection when needed.
 *
 * @param {Object} params - Configuration parameters
 * @param {Function} params.setNoInternet - Callback to update parent's no internet state
 * @param {Function} params.setIsOffline - Callback to update parent's offline state
 * @param {Function} params.onReconnect - Optional callback to run when network is restored
 * @returns {Object} Connection state and controls
 */
import { useEffect, useState, useRef } from "react";
import NetInfo from "@react-native-community/netinfo";

export default function useReconnectionLogic({
  setNoInternet,
  setIsOffline,
  onReconnect,
}) {
  const [isOfflineState, setIsOfflineState] = useState(false);
  const [wasOffline, setWasOffline] = useState(false);
  const reconnectTimeoutRef = useRef(null);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const offline = !state.isConnected;

      if (offline) {
        setWasOffline(true);
        setNoInternet(true);
        setIsOffline(true);
        setIsOfflineState(true);

        // Clear any pending reconnect
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
        }
      } else if (wasOffline) {
        // Network is back, but don't update UI yet
        console.log(
          "[Network] Internet connection restored, waiting for Supabase..."
        );

        // Try to reconnect Supabase
        onReconnect?.()
          .then(() => {
            // Only after Supabase is ready, update the UI
            console.log("[Network] Supabase reconnected, updating UI");
            setWasOffline(false);
            setNoInternet(false);
            setIsOffline(false);
            setIsOfflineState(false);
          })
          .catch((error) => {
            console.error("[Network] Failed to reconnect Supabase:", error);
            // Keep offline screen if Supabase fails to connect
            setNoInternet(true);
            setIsOffline(true);
            setIsOfflineState(true);
          });
      }
    });

    return () => {
      unsubscribe();
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [setNoInternet, setIsOffline, wasOffline, onReconnect]);

  return {
    isOffline: isOfflineState,
    wasOffline,
  };
}
