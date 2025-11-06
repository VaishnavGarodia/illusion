// src/hooks/useTranscription/ios.js
import { useEffect } from "react";
import { NativeModules, NativeEventEmitter } from "react-native";
import createTranscriptionHook from "./base";

// Get native modules
const AudioManager = NativeModules.AudioManager;
const eventEmitter = new NativeEventEmitter(AudioManager);

// iOS-specific implementation
const iOSImplementation = ({ setTempPhrase }) => {
  useEffect(() => {
    // Set up event listener for transcription updates from native code
    const subscription = eventEmitter.addListener(
      "onTranscriptionUpdate",
      (event) => {
        if (event && event.transcript) {
          setTempPhrase(event.transcript);
        }
      }
    );

    // Clean up on unmount
    return () => {
      subscription.remove();
    };
  }, [setTempPhrase]);

  const startRecordingImpl = async () => {
    // Call native method to start recording
    return AudioManager.startTranscription();
  };

  const stopRecordingImpl = async () => {
    // Call native method to stop recording
    return AudioManager.stopTranscription();
  };

  return { startRecordingImpl, stopRecordingImpl };
};

// Create the iOS-specific hook using the base implementation
export default createTranscriptionHook(iOSImplementation);
