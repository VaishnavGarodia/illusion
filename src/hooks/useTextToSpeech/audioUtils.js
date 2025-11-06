// src/hooks/useTextToSpeech/audioUtils.js
import Sound from "react-native-sound";
import RNFS from "react-native-fs";
import { Platform } from "react-native";

/**
 * Play an audio segment from a file path
 * @param {string} path - Path to the audio file
 * @param {Function} onLoad - Callback when sound is loaded
 * @param {Function} onComplete - Callback when playback completes
 * @param {Function} onError - Callback when an error occurs
 */
export const playAudioSegment = (path, onLoad, onComplete, onError) => {
  // Create a new Sound instance
  const sound = new Sound(path, "", (error) => {
    if (error) {
      console.error("Error loading sound:", error);

      if (onError) {
        onError(error);
      }
      return;
    }

    // Sound loaded successfully
    if (onLoad) {
      onLoad(sound);
    }

    // Set volume
    sound.setVolume(3.0);

    // Play the segment
    sound.play((success) => {
      // Release this sound
      sound.release();

      // Clean up file after playing
      RNFS.unlink(path).catch((err) => {
        console.log("Failed to clean up audio file:", err);
      });

      // Call completion callback
      if (onComplete) {
        onComplete(success);
      }
    });
  });
};

/**
 * Get the appropriate file path for saving audio
 * @param {string} filename - Name of the file to save
 * @returns {string} Full path where the file will be saved
 */
export const getAudioFilePath = (filename) => {
  const baseDir =
    Platform.OS === "ios"
      ? RNFS.DocumentDirectoryPath
      : RNFS.CachesDirectoryPath;
  return `${baseDir}/${filename}`;
};

/**
 * Convert ArrayBuffer to Base64 string
 * @param {ArrayBuffer} buffer - Audio data as ArrayBuffer
 * @returns {string} Base64 encoded string
 */
export const arrayBufferToBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 1024;

  for (let i = 0; i < bytes.byteLength; i += chunkSize) {
    const slice = bytes.slice(i, Math.min(i + chunkSize, bytes.byteLength));
    binary += String.fromCharCode.apply(null, slice);
  }

  return btoa(binary);
};
