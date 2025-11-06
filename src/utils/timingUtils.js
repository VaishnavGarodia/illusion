// src/utils/timingUtils.js

/**
 * Creates a new timing entry
 * @param {number} id - Timing entry ID
 * @param {string} transcript - Transcript text
 * @param {number} sttDuration - Speech-to-text duration in ms
 * @returns {Object} Timing entry object
 */
export const createTimingEntry = (id, transcript, sttDuration) => {
    return {
      id,
      timestamp: new Date().toLocaleTimeString(),
      transcript,
      sttDuration,
      llmDuration: 0,
      ttsDuration: 0,
      totalLatency: 0,
      response: ""
    };
  };
  
  /**
   * Updates a timing entry with LLM information
   * @param {Object} timingEntry - Timing entry to update
   * @param {number} llmDuration - Language model duration in ms
   * @param {string} response - LLM response text
   * @returns {Object} Updated timing entry
   */
  export const updateWithLLMData = (timingEntry, llmDuration, response) => {
    return {
      ...timingEntry,
      llmDuration,
      response
    };
  };
  
  /**
   * Updates a timing entry with TTS information
   * @param {Object} timingEntry - Timing entry to update
   * @param {number} ttsDuration - Text-to-speech duration in ms
   * @returns {Object} Updated timing entry
   */
  export const updateWithTTSData = (timingEntry, ttsDuration) => {
    return {
      ...timingEntry,
      ttsDuration,
      totalLatency: timingEntry.sttDuration + 
                    (timingEntry.llmDuration || 0) + 
                    ttsDuration
    };
  };
  
  /**
   * Calculates average timing metrics
   * @param {Array} timingStats - Array of timing entries
   * @returns {Object} Average timing metrics
   */
  export const calculateAverageTimings = (timingStats) => {
    if (!timingStats || timingStats.length === 0) {
      return {
        avgSTT: 0,
        avgLLM: 0,
        avgTTS: 0,
        avgTotal: 0
      };
    }
  
    const completedEntries = timingStats.filter(entry => entry.totalLatency > 0);
    
    if (completedEntries.length === 0) return { avgSTT: 0, avgLLM: 0, avgTTS: 0, avgTotal: 0 };
    
    const avgSTT = completedEntries.reduce((sum, entry) => sum + entry.sttDuration, 0) / completedEntries.length;
    const avgLLM = completedEntries.reduce((sum, entry) => sum + (entry.llmDuration || 0), 0) / completedEntries.length;
    const avgTTS = completedEntries.reduce((sum, entry) => sum + entry.ttsDuration, 0) / completedEntries.length;
    const avgTotal = completedEntries.reduce((sum, entry) => sum + entry.totalLatency, 0) / completedEntries.length;
    
    return {
      avgSTT,
      avgLLM,
      avgTTS,
      avgTotal
    };
  };