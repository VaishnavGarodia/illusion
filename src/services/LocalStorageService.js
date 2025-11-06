// src/services/LocalStorageService.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import RNFS from 'react-native-fs';

/**
 * Simple service for storing data locally on the device
 * Replaces Firebase functionality with local storage
 */
class LocalStorageService {
  constructor() {
    this.basePath = RNFS.DocumentDirectoryPath;
    this.cachePath = RNFS.CachesDirectoryPath;
    
    // Ensure directories exist
    this._initDirectories();
  }
  
  /**
   * Initialize required directories
   * @private
   */
  async _initDirectories() {
    try {
      // Create necessary directories if they don't exist
      const dirs = [
        `${this.basePath}/characters`,
        `${this.basePath}/conversations`,
        `${this.basePath}/audio`
      ];
      
      for (const dir of dirs) {
        const exists = await RNFS.exists(dir);
        if (!exists) {
          await RNFS.mkdir(dir);
        }
      }
    } catch (error) {
      console.error('Error initializing directories:', error);
    }
  }
  
  /**
   * Sanitizes a filename to remove spaces and special characters
   * @param {string} name - Original filename
   * @returns {string} - Sanitized filename
   * @private
   */
  _sanitizeFileName(name) {
    if (!name) return 'unknown';
    return name.replace(/\s+/g, '_').replace(/[^a-z0-9_]/gi, '');
  }
  
  /**
   * Save data to AsyncStorage
   * @param {string} key - Storage key
   * @param {any} data - Data to store
   */
  async saveData(key, data) {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (error) {
      console.error(`Error saving data for key ${key}:`, error);
      return false;
    }
  }
  
  /**
   * Load data from AsyncStorage
   * @param {string} key - Storage key
   * @returns {Promise<any>} Retrieved data
   */
  async loadData(key) {
    try {
      const value = await AsyncStorage.getItem(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error(`Error loading data for key ${key}:`, error);
      return null;
    }
  }
  
  /**
   * Save a file to the filesystem
   * @param {string} fileName - Name of the file
   * @param {string} content - Content to write
   * @param {string} directory - Optional subdirectory
   * @returns {Promise<string>} File path
   */
  async saveFile(fileName, content, directory = '') {
    try {
      // Sanitize filename
      const safeFileName = this._sanitizeFileName(fileName);
      
      const dir = directory 
        ? `${this.basePath}/${directory}`
        : this.basePath;
      
      // Ensure directory exists
      const dirExists = await RNFS.exists(dir);
      if (!dirExists) {
        await RNFS.mkdir(dir);
      }
      
      const filePath = `${dir}/${safeFileName}`;
      await RNFS.writeFile(filePath, content, 'utf8');
      
      return filePath;
    } catch (error) {
      console.error(`Error saving file ${fileName}:`, error);
      throw error;
    }
  }
  
  /**
   * Read a file from the filesystem
   * @param {string} fileName - Name of the file
   * @param {string} directory - Optional subdirectory
   * @returns {Promise<string>} File content
   */
  async readFile(fileName, directory = '') {
    try {
      // Sanitize filename
      const safeFileName = this._sanitizeFileName(fileName);
      
      const dir = directory 
        ? `${this.basePath}/${directory}`
        : this.basePath;
      
      const filePath = `${dir}/${safeFileName}`;
      
      // Check if file exists
      const exists = await RNFS.exists(filePath);
      if (!exists) {
        // Instead of throwing an error, return empty data
        console.log(`File ${safeFileName} doesn't exist yet, returning empty data`);
        return JSON.stringify({ messages: [] });
      }
      
      return await RNFS.readFile(filePath, 'utf8');
    } catch (error) {
      console.error(`Error reading file ${fileName}:`, error);
      // Return empty data instead of throwing
      return JSON.stringify({ messages: [] });
    }
  }
  
  /**
   * Delete a file from the filesystem
   * @param {string} fileName - Name of the file
   * @param {string} directory - Optional subdirectory
   * @returns {Promise<boolean>} Success
   */
  async deleteFile(fileName, directory = '') {
    try {
      // Sanitize filename
      const safeFileName = this._sanitizeFileName(fileName);
      
      const dir = directory 
        ? `${this.basePath}/${directory}`
        : this.basePath;
      
      const filePath = `${dir}/${safeFileName}`;
      
      // Check if file exists
      const exists = await RNFS.exists(filePath);
      if (!exists) {
        return true; // Already deleted
      }
      
      await RNFS.unlink(filePath);
      return true;
    } catch (error) {
      console.error(`Error deleting file ${fileName}:`, error);
      return false;
    }
  }
  
  /**
   * Save a character to local storage
   * @param {Object} character - Character data
   * @returns {Promise<Object>} Saved character with ID
   */
  async saveCharacter(character) {
    try {
      // Get existing characters
      const characters = await this.loadData('characters') || [];
      
      // Generate ID if not present
      if (!character.id) {
        character.id = Date.now().toString();
      }
      
      // Check if character already exists
      const existingIndex = characters.findIndex(c => c.id === character.id);
      
      if (existingIndex >= 0) {
        // Update existing character
        characters[existingIndex] = {
          ...character,
          updatedAt: new Date().toISOString()
        };
      } else {
        // Add new character
        characters.push({
          ...character,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      }
      
      // Save updated list
      await this.saveData('characters', characters);
      
      return character;
    } catch (error) {
      console.error('Error saving character:', error);
      throw error;
    }
  }
  
  /**
   * Get all characters
   * @returns {Promise<Array>} Array of characters
   */
  async getCharacters() {
    return await this.loadData('characters') || [];
  }
  
  /**
   * Delete a character
   * @param {string} characterId - Character ID
   * @returns {Promise<boolean>} Success
   */
  async deleteCharacter(characterId) {
    try {
      // Get existing characters
      const characters = await this.loadData('characters') || [];
      
      // Filter out the character to delete
      const updatedCharacters = characters.filter(c => c.id !== characterId);
      
      // Save updated list
      await this.saveData('characters', updatedCharacters);
      
      // Clean up related conversations
      await this.deleteFile(`${characterId}_conversation.json`, 'conversations');
      
      return true;
    } catch (error) {
      console.error('Error deleting character:', error);
      return false;
    }
  }
  
  /**
   * Save conversation for a character
   * @param {string} characterId - Character ID
   * @param {Array} messages - Conversation messages
   * @returns {Promise<boolean>} Success
   */
  async saveConversation(characterId, messages) {
    try {
      // Sanitize character ID for filename
      const safeId = this._sanitizeFileName(characterId);
      const fileName = `${safeId}_conversation.json`;
      
      const content = JSON.stringify({
        characterId,
        messages,
        updatedAt: new Date().toISOString()
      });
      
      await this.saveFile(fileName, content, 'conversations');
      return true;
    } catch (error) {
      console.error('Error saving conversation:', error);
      return false;
    }
  }
  
  /**
   * Get conversation for a character
   * @param {string} characterId - Character ID
   * @returns {Promise<Array>} Conversation messages
   */
  async getConversation(characterId) {
    try {
      // Sanitize character ID for filename
      const safeId = this._sanitizeFileName(characterId);
      const fileName = `${safeId}_conversation.json`;
      
      try {
        const content = await this.readFile(fileName, 'conversations');
        const data = JSON.parse(content);
        return data.messages || [];
      } catch (readError) {
        // File might not exist yet
        console.log(`Conversation for ${characterId} not found:`, readError.message);
        return [];
      }
    } catch (error) {
      console.error('Error getting conversation:', error);
      return [];
    }
  }
  
  /**
   * Clear all data from the app
   * @returns {Promise<boolean>} Success
   */
  async clearAllData() {
    try {
      // Clear AsyncStorage
      await AsyncStorage.clear();
      
      // Delete all files in directories
      const dirs = [
        `${this.basePath}/characters`,
        `${this.basePath}/conversations`,
        `${this.basePath}/audio`
      ];
      
      for (const dir of dirs) {
        try {
          const files = await RNFS.readDir(dir);
          for (const file of files) {
            await RNFS.unlink(file.path);
          }
        } catch (dirError) {
          console.error(`Error clearing directory ${dir}:`, dirError);
        }
      }
      
      return true;
    } catch (error) {
      console.error('Error clearing all data:', error);
      return false;
    }
  }
}

// Create singleton instance
const localStorageService = new LocalStorageService();

export default localStorageService;