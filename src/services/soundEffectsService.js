// src/services/soundEffectsService.js
import { Platform } from "react-native";
import RNFS from "react-native-fs";
import fetchWithRetry from "../utils/fetchWithRetry";
import { ELEVENLABS_API_KEY } from "../config/secrets";

// ElevenLabs API key, read from src/config/secrets.js (git-ignored)
const API_KEY = ELEVENLABS_API_KEY;

/**
 * Generates a sound effect from text using ElevenLabs API
 *
 * @param {string} text - Description of the sound effect (required)
 * @param {number} duration_seconds - Duration in seconds (optional, 0.5-22)
 * @param {number} prompt_influence - Prompt influence value (optional, 0-1)
 * @returns {Promise<string>} - Path to the saved audio file
 */
export const generateSoundEffect = async (
  text,
  duration_seconds = null,
  prompt_influence = 0.3
) => {
  try {
    console.log(
      `Generating sound effect: "${text}" with params:`,
      duration_seconds !== null
        ? `duration ${duration_seconds}s,`
        : "auto duration,",
      `influence ${prompt_influence}`
    );

    // Create a unique filename
    const timestamp = new Date().getTime();
    const filename = `sound_effect_${timestamp}.mp3`;
    const filePath = getAudioFilePath(filename);

    // Using the correct endpoint for sound generation
    const API_URL = "https://api.elevenlabs.io/v1/sound-generation";

    // Prepare request body
    const requestBody = {
      text: text,
    };

    // Add optional parameters if provided
    if (duration_seconds !== null) {
      // Ensure duration is within API limits (0.5-22 seconds)
      requestBody.duration_seconds = Math.max(
        0.5,
        Math.min(22, duration_seconds)
      );
    }

    if (prompt_influence !== null) {
      // Ensure influence is within API limits (0-1)
      requestBody.prompt_influence = Math.max(0, Math.min(1, prompt_influence));
    }

    console.log(`Making request to: ${API_URL}`, requestBody);

    // Make the API request
    const response = await fetchWithRetry(API_URL, {
      method: "POST",
      headers: {
        "xi-api-key": API_KEY,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      let errorMessage = `API Error (${response.status})`;
      try {
        const errorData = await response.json();
        errorMessage = errorData.detail || errorMessage;
      } catch (e) {
        // Response might not be JSON
        try {
          errorMessage = await response.text();
        } catch (textError) {
          // If we can't get text either, use the status
        }
      }
      throw new Error(errorMessage);
    }

    // Get audio data as array buffer
    const audioData = await response.arrayBuffer();

    if (!audioData || audioData.byteLength === 0) {
      throw new Error("Received empty audio data from the API");
    }

    console.log(`Received audio data: ${audioData.byteLength} bytes`);

    // Convert array buffer to base64 string
    const base64Audio = arrayBufferToBase64(audioData);

    // Save audio to file
    await RNFS.writeFile(filePath, base64Audio, "base64");
    console.log(`Sound effect saved to: ${filePath}`);

    return filePath;
  } catch (error) {
    console.error("Error generating sound effect:", error);
    throw error;
  }
};

/**
 * Get the file path for saving audio
 * @param {string} filename - Name of the file
 * @returns {string} - Full path to the file
 */
const getAudioFilePath = (filename) => {
  const baseDir =
    Platform.OS === "ios"
      ? RNFS.DocumentDirectoryPath
      : RNFS.CachesDirectoryPath;
  return `${baseDir}/${filename}`;
};

/**
 * Convert ArrayBuffer to Base64 string
 * @param {ArrayBuffer} buffer - Audio data
 * @returns {string} - Base64 encoded string
 */
const arrayBufferToBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 1024;

  for (let i = 0; i < bytes.byteLength; i += chunkSize) {
    const slice = bytes.slice(i, Math.min(i + chunkSize, bytes.byteLength));
    binary += String.fromCharCode.apply(null, slice);
  }

  return btoa(binary);
};

export default {
  generateSoundEffect,
};
