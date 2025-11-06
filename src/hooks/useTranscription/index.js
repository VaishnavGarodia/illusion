// src/hooks/useTranscription/index.js

/**
 * Platform-specific hook selection for audio transcription
 * Automatically selects the appropriate implementation based on platform
 */
import { Platform } from "react-native";

// Import platform-specific implementations
import iOSTranscription from "./ios";
import androidTranscription from "./android";
import simulatorTranscription from "./simulator";

// ====== CONFIGURATION ======
// Set to true to force simulator mode regardless of platform
const FORCE_SIMULATOR = false;
// ==========================

/**
 * Simple and reliable simulator detection
 */
const isSimulator = () => {
  // iOS simulator detection
  if (Platform.OS === "ios") {
    // Use the most reliable iOS simulator detection method
    return Platform.constants.virtual || Platform.constants.jailbroken;
  }

  // Android simulator detection
  if (Platform.OS === "android") {
    // Simplified check for the most reliable indicators
    return (
      Platform.constants.Brand === "google" ||
      Platform.constants.Brand?.includes("Android SDK") ||
      Platform.constants.Model?.includes("sdk") ||
      Platform.constants.Hardware === "goldfish" ||
      Platform.constants.Hardware === "ranchu"
    );
  }

  return false;
};

// Determine which implementation to use
let TranscriptionHook;

// Check if running on a simulator
const runningOnSimulator = isSimulator() || FORCE_SIMULATOR;

// Select the appropriate implementation
if (runningOnSimulator) {
  console.log(`📱 Using simulated transcription (${Platform.OS} simulator)`);
  TranscriptionHook = simulatorTranscription;
} else if (Platform.OS === "ios") {
  console.log("🍎 Using iOS native transcription");
  TranscriptionHook = iOSTranscription;
} else if (Platform.OS === "android") {
  console.log("🤖 Using Android native transcription");
  TranscriptionHook = androidTranscription;
} else {
  console.log("⚠️ Unknown platform - using simulator fallback");
  TranscriptionHook = simulatorTranscription;
}

export default TranscriptionHook;
