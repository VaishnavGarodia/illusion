// src/hooks/useTextToSpeech/apiService.js
import { API_CONFIG, DEFAULT_VOICE_SETTINGS } from "./config";
import fetchWithRetry from "../../utils/fetchWithRetry";

/**
 * Service for interacting with the ElevenLabs API
 */
export const ElevenLabsAPI = {
  /**
   * Fetch available voices from the API
   * @returns {Promise<Object>} API response
   */
  getVoices: async () => {
    try {
      const response = await fetchWithRetry(`${API_CONFIG.BASE_URL}/voices`, {
        method: "GET",
        headers: {
          "xi-api-key": API_CONFIG.API_KEY,
          "Content-Type": "application/json",
        },
        retryConfig: {
          retries: 5,
          retryDelay: 500,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || `API Error (${response.status})`);
      }

      return response.json();
    } catch (error) {
      throw new Error(`Connection Error: ${error.message}`);
    }
  },

  /**
   * Convert text to speech
   * @param {string} text - Text to convert to speech
   * @param {string} voiceId - Voice ID to use
   * @param {Object} options - Additional options for the API
   * @param {AbortSignal} signal - AbortController signal for cancellation
   * @returns {Promise<ArrayBuffer>} Audio data
   */
  textToSpeech: async (
    text,
    voiceId = API_CONFIG.VOICE_ID,
    options = {},
    signal = null
  ) => {
    const modelId = options.modelId || API_CONFIG.MODEL_ID;
    const voiceSettings = options.voiceSettings || DEFAULT_VOICE_SETTINGS;

    const response = await fetchWithRetry(
      `${API_CONFIG.BASE_URL}/text-to-speech/${voiceId}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": API_CONFIG.API_KEY,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: text,
          model_id: modelId,
          voice_settings: voiceSettings,
        }),
        signal: signal,
      }
    );

    if (!response.ok) {
      let errorMessage = `API Error (${response.status})`;
      try {
        const errorData = await response.json();
        errorMessage = errorData.detail || errorMessage;
      } catch (e) {
        // Response might not be JSON if it's a server error
      }
      throw new Error(errorMessage);
    }

    return response.arrayBuffer();
  },

  /**
   * Test the API connection with a simple request
   * @returns {Promise<boolean>} Success status
   */
  testConnection: async () => {
    try {
      await ElevenLabsAPI.getVoices();
      return true;
    } catch (error) {
      throw new Error(`Connection Error: ${error.message}`);
    }
  },
};
