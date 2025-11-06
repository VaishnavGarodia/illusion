// src/hooks/useTranscription/android.js

import { useEffect } from "react";
import {
  NativeModules,
  NativeEventEmitter,
  PermissionsAndroid,
  Platform,
} from "react-native";
import createTranscriptionHook from "./base";

// Get the native module
const AudioManager = NativeModules.AudioManager;
const eventEmitter = new NativeEventEmitter(AudioManager);

// Android-specific implementation using the native module
const androidImplementation = ({ setTempPhrase }) => {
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

  // Request microphone permission
  const requestMicrophonePermission = async () => {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      {
        title: "Microphone Permission Required",
        message: "This app needs access to your microphone to transcribe audio",
        buttonNeutral: "Ask Me Later",
        buttonNegative: "Cancel",
        buttonPositive: "Grant Permission",
      }
    );

    return granted === PermissionsAndroid.RESULTS.GRANTED;
  };

  const startRecordingImpl = async () => {
    // First ensure we have microphone permission
    const hasPermission = await requestMicrophonePermission();
    if (!hasPermission) {
      throw new Error("Microphone permission is required for transcription");
    }

    // Call the native module to start transcription
    await AudioManager.startTranscription();
    return true;
  };

  const stopRecordingImpl = async () => {
    // Call the native module to stop transcription
    await AudioManager.stopTranscription();
    return true;
  };

  return { startRecordingImpl, stopRecordingImpl };
};

// Create the Android-specific hook using the base implementation
export default createTranscriptionHook(androidImplementation);
