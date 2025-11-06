// src/hooks/useTextToSpeech/config.js
import { 
  ELEVENLABS_API_KEY, 
  ELEVENLABS_VOICE_ID, 
  ELEVENLABS_MODEL_ID, 
  ELEVENLABS_DEBUG 
} from '@env';

/**
 * Configuration for the ElevenLabs Text-to-Speech API
 */
export const API_CONFIG = {
    // API key for ElevenLabs
    API_KEY: ELEVENLABS_API_KEY,
    
    // Base URL for the API
    BASE_URL: 'https://api.elevenlabs.io/v1',
    
    // Default Voice ID to use for speech synthesis
    VOICE_ID: ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM',
    
    // Model ID for the text-to-speech model
    MODEL_ID: ELEVENLABS_MODEL_ID || 'eleven_monolingual_v1',
    
    // Debug flag to enable/disable detailed logging
    DEBUG: ELEVENLABS_DEBUG === 'true'
  };
  
  // Default voice settings
  export const DEFAULT_VOICE_SETTINGS = {
    stability: 0.5,
    similarity_boost: 0.75
  };
  
  // Default chunk size configuration
  export const CHUNK_CONFIG = {
    optimalLength: 50,  // Optimal chunk size in characters
    minLength: 10,      // Minimum chunk size
    maxLength: 150      // Maximum chunk size
  };