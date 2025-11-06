// src/utils/textChunker.js

/**
 * Splits incoming text into natural chunks for TTS
 * This helps create more natural speech pauses and intonation.
 * @param {AsyncIterable<string>} textAsyncIterable - Source of text chunks
 * @returns {AsyncIterable<string>} - Intelligently chunked text
 */
export async function* textChunker(textAsyncIterable) {
    const sentenceEndPatterns = /[.!?]\s/g;
    let buffer = '';
    const minChunkLength = 10; // Minimum characters to send as a chunk
    const maxChunkLength = 150; // Maximum length of a chunk before forcing a split
    
    // Helper function to find the best split point
    function findBestSplitPoint(text, maxLength) {
      if (text.length <= maxLength) return text.length;
      
      // Try to split on sentence boundaries first
      const matches = [...text.substring(0, maxLength).matchAll(sentenceEndPatterns)];
      if (matches.length > 0) {
        const lastMatch = matches[matches.length - 1];
        return lastMatch.index + 2; // Include the period and space
      }
      
      // If no sentence boundaries, try to split on commas
      const lastComma = text.substring(0, maxLength).lastIndexOf(', ');
      if (lastComma !== -1) {
        return lastComma + 2; // Include the comma and space
      }
      
      // If no good breakpoints, just split on a space
      const lastSpace = text.substring(0, maxLength).lastIndexOf(' ');
      if (lastSpace !== -1) {
        return lastSpace + 1; // Include the space
      }
      
      // If no spaces, just split at the max length
      return maxLength;
    }
    
    // Process the incoming text stream
    try {
      for await (const chunk of textAsyncIterable) {
        buffer += chunk;
        
        // Continue buffering until we have enough text to meaningfully process
        if (buffer.length < minChunkLength) continue;
        
        // While the buffer exceeds our max chunk size, find natural break points and yield
        while (buffer.length > maxChunkLength) {
          const splitPoint = findBestSplitPoint(buffer, maxChunkLength);
          const chunkToYield = buffer.substring(0, splitPoint);
          yield chunkToYield;
          buffer = buffer.substring(splitPoint);
        }
        
        // Check for sentence endings in the remaining buffer
        const matches = [...buffer.matchAll(sentenceEndPatterns)];
        if (matches.length > 0) {
          const lastMatch = matches[matches.length - 1];
          const splitPoint = lastMatch.index + 2; // Include the period and space
          
          if (splitPoint >= minChunkLength) {
            const chunkToYield = buffer.substring(0, splitPoint);
            yield chunkToYield;
            buffer = buffer.substring(splitPoint);
          }
        }
      }
      
      // Yield any remaining text in the buffer
      if (buffer.length > 0) {
        yield buffer;
      }
    } catch (error) {
      console.error('Error in textChunker:', error);
      throw error;
    }
  }