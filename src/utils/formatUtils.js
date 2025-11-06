// src/utils/formatUtils.js

/**
 * Formats a time value in milliseconds to a string
 * @param {number} ms - Time in milliseconds
 * @returns {string} Formatted time string
 */
export const formatTime = (ms) => {
    if (!ms && ms !== 0) return '0ms';
    return `${ms.toFixed(0)}ms`;
  };
  
  /**
   * Truncates text with ellipsis if longer than maxLength
   * @param {string} text - Text to truncate
   * @param {number} maxLength - Maximum length before truncating
   * @returns {string} Truncated text
   */
  export const truncateText = (text, maxLength = 50) => {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return `${text.substring(0, maxLength)}...`;
  };
  
  /**
   * Formats a timestamp to a readable time string
   * @param {string|Date} timestamp - Timestamp to format
   * @returns {string} Formatted time string
   */
  export const formatTimestamp = (timestamp) => {
    if (!timestamp) return '';
    
    const date = typeof timestamp === 'string' 
      ? new Date(timestamp) 
      : timestamp;
      
    return date.toLocaleTimeString();
  };
  
  /**
   * Combines transcript entries into a single string
   * @param {Array} transcriptEntries - Array of transcript objects
   * @returns {string} Combined transcript text
   */
  export const combineTranscript = (transcriptEntries) => {
    if (!transcriptEntries || !transcriptEntries.length) return '';
    return transcriptEntries.map(entry => entry.text).join(' ');
  };