// src/hooks/useTextToSpeech/textUtils.js
import { CHUNK_CONFIG } from './config';

/**
 * Splits text into smaller chunks for natural speech synthesis
 * @param {string} text - Text to split into chunks
 * @returns {Array<string>} Array of text chunks
 */
export const splitIntoChunks = (text) => {
  // Optimal chunk size from config
  const { optimalLength, minLength, maxLength } = CHUNK_CONFIG;
  
  // Split on sentence boundaries
  const sentenceRegex = /[.!?]+\s+/g;
  const sentences = text.split(sentenceRegex);
  
  const chunks = [];
  let currentChunk = '';
  
  sentences.forEach(sentence => {
    // Skip empty sentences
    if (!sentence.trim()) return;
    
    // Complete the sentence with punctuation
    const completeSentence = sentence + '. ';
    
    if (currentChunk.length + completeSentence.length <= optimalLength) {
      // Add to current chunk if it fits
      currentChunk += completeSentence;
    } else {
      // Start a new chunk if current one is getting too long
      if (currentChunk) {
        chunks.push(currentChunk);
      }
      currentChunk = completeSentence;
    }
  });
  
  // Add the last chunk
  if (currentChunk) {
    chunks.push(currentChunk);
  }
  
  return chunks;
};

/**
 * Find the best point to split text to create natural chunks
 * @param {string} text - Text to find split point in
 * @param {number} maxLength - Maximum length to consider
 * @returns {number} Index position for optimal split
 */
export const findBestSplitPoint = (text, maxLength) => {
  if (text.length <= maxLength) return text.length;
  
  // Try to split on sentence boundaries first
  const sentenceEndPatterns = /[.!?]\s/g;
  const matches = Array.from(text.substring(0, maxLength).matchAll(sentenceEndPatterns));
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
};

/**
 * Async generator that splits incoming text into natural chunks
 * @param {AsyncIterable<string>} textAsyncIterable - Source of text chunks
 * @returns {AsyncIterable<string>} - Intelligently chunked text
 */
export async function* textChunker(textAsyncIterable) {
  const sentenceEndPatterns = /[.!?]\s/g;
  let buffer = '';
  const { minLength, maxLength } = CHUNK_CONFIG;
  
  // Process the incoming text stream
  try {
    for await (const chunk of textAsyncIterable) {
      buffer += chunk;
      
      // Continue buffering until we have enough text to meaningfully process
      if (buffer.length < minLength) continue;
      
      // While the buffer exceeds our max chunk size, find natural break points and yield
      while (buffer.length > maxLength) {
        const splitPoint = findBestSplitPoint(buffer, maxLength);
        const chunkToYield = buffer.substring(0, splitPoint);
        yield chunkToYield;
        buffer = buffer.substring(splitPoint);
      }
      
      // Check for sentence endings in the remaining buffer
      const matches = Array.from(buffer.matchAll(sentenceEndPatterns));
      if (matches.length > 0) {
        const lastMatch = matches[matches.length - 1];
        const splitPoint = lastMatch.index + 2; // Include the period and space
        
        if (splitPoint >= minLength) {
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
};

/**
 * Convert ArrayBuffer to Base64 string
 * @param {ArrayBuffer} buffer - Audio data as ArrayBuffer
 * @returns {string} Base64 encoded string
 */
export const arrayBufferToBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 1024;
  
  for (let i = 0; i < bytes.byteLength; i += chunkSize) {
    const slice = bytes.slice(i, Math.min(i + chunkSize, bytes.byteLength));
    binary += String.fromCharCode.apply(null, slice);
  }
  
  return btoa(binary);
};