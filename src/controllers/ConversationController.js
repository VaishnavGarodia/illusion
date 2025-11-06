// src/controllers/ConversationController.js
import { NativeModules } from "react-native";
import RNFS from "react-native-fs";
import RollingSummaryController from "./RollingSummaryController";

/**
 * Enhanced ConversationController - Manages conversation with memory-based character development
 */
class ConversationController {
  constructor() {
    this.instanceId = `conv-${Date.now()}`; // Keep for compatibility
    this.activeCharacter = null;
    this.conversationHistory = {}; // Changed to object to store per-character history
    this.characterMemory = {};
    this.maxHistoryLength = 25; // More history for better context
    this.storagePath = `${RNFS.DocumentDirectoryPath}/conversation_memory.json`;
    this.summarizationInterval = 10; // Summarize every 10 exchanges

    // Flag for using rolling summary (off by default)
    this.useRollingSummary = false;

    // Initialize the rolling summary controller (for backward compatibility)
    this.rollingSummaryController = new RollingSummaryController();
  }

  /**
   * Initialize controller and load saved memory
   */
  async initialize() {
    try {
      // Check if file exists
      const fileExists = await RNFS.exists(this.storagePath);

      if (fileExists) {
        const content = await RNFS.readFile(this.storagePath, "utf8");
        if (content) {
          const parsed = JSON.parse(content);
          this.conversationHistory = parsed.history || {}; // Now an object of character histories
          this.activeCharacter = parsed.activeCharacter || null;
          this.characterMemory = parsed.characterMemory || {};
          this.useRollingSummary = parsed.useRollingSummary || false;
        }
      }

      // Initialize the rolling summary controller if using summaries
      if (this.useRollingSummary) {
        await this.rollingSummaryController.initialize();
      }

      return true;
    } catch (error) {
      console.error("Failed to initialize conversation controller:", error);
      return false;
    }
  }

  /**
   * Set the active character for conversation
   * @param {Object} character - Character data object
   * @param {string} initialContext - Optional additional context for this character
   */
  setActiveCharacter(character, initialContext = "") {
    // PERF: Immediately update the active character to ensure UI is responsive
    this.activeCharacter = character;

    // Use uniqueIdentifier if available (with ID), or fall back to name for backward compatibility
    const characterKey = character.uniqueIdentifier || character.name;

    // Generate a new instanceId but don't log to avoid blocking
    this.instanceId = `conv-${characterKey.replace(/\s+/g, "-")}-${Date.now()}`;

    // Create memory and history if needed - avoid disk I/O in the critical path
    if (!this.characterMemory[characterKey]) {
      // Create but don't log - this is faster
      this.characterMemory[characterKey] = {
        identity: {
          name: character.name,
          basePersonality: character.description || "",
          origins: "",
        },
        physicalState: {
          injuries: [],
          appearance: character.appearance || "",
          location: "",
        },
        relationship: {
          attitude: "Neutral",
          significantEvents: [],
          playerPerception: "Has just met the player",
        },
        conversationHighlights: [],
        lastInteraction: new Date().toISOString(),
      };
    }

    // Initialize conversation history for this character if not present
    if (!this.conversationHistory[characterKey]) {
      this.conversationHistory[characterKey] = [];
    }

    // PERF: Setup rolling summary controller asynchronously if needed
    if (this.useRollingSummary) {
      setTimeout(() => {
        this.rollingSummaryController.initialize(true);
      }, 0);
    }

    // PERF: Schedule save state to run after rendering has completed
    // This avoids blocking the UI during character switching
    setTimeout(() => {
      this._saveState();
    }, 0);
  }

  /**
   * Enable or disable rolling summary functionality
   * @param {boolean} enabled - Whether to enable rolling summaries
   */
  setRollingSummaryEnabled(enabled) {
    this.useRollingSummary = enabled;
    console.log(`Rolling summary ${enabled ? "enabled" : "disabled"}`);
    this._saveState();
  }

  /**
   * Get the current conversation history for the active character
   * @returns {Array} Current character's conversation history
   */
  getCurrentConversation() {
    if (!this.activeCharacter) return [];
    const characterKey =
      this.activeCharacter.uniqueIdentifier || this.activeCharacter.name;
    return [...(this.conversationHistory[characterKey] || [])];
  }

  /**
   * Get the conversation history
   * @returns {Array} Array of message objects for current character
   */
  getConversationHistory() {
    if (!this.activeCharacter) return [];
    const characterKey =
      this.activeCharacter.uniqueIdentifier || this.activeCharacter.name;
    return [...(this.conversationHistory[characterKey] || [])];
  }

  /**
   * Add a user message to the conversation
   * @param {string} message - User's message text
   * @returns {Object} Message object with id, text, sender, timestamp
   */
  addUserMessage(message) {
    if (!message || !message.trim() || !this.activeCharacter) return null;
    const characterKey =
      this.activeCharacter.uniqueIdentifier || this.activeCharacter.name;

    // Create message object
    const userMessage = {
      id: Date.now().toString(),
      text: message.trim(),
      sender: "user",
      timestamp: new Date().toISOString(),
    };

    // Ensure character has a conversation array
    if (!this.conversationHistory[characterKey]) {
      this.conversationHistory[characterKey] = [];
    }

    // Add to character-specific history
    this.conversationHistory[characterKey].push(userMessage);

    // Trim history if too long
    this._trimHistory();

    // Update rolling summary if enabled
    if (this.useRollingSummary) {
      this._updateRollingSummary(message.trim());
    }

    // Save the updated state
    this._saveState();

    return userMessage;
  }

  /**
   * Add an AI response to the conversation
   * @param {string} message - AI's response text
   * @returns {Object} Message object with id, text, sender, timestamp
   */
  addAIResponse(message) {
    if (!message || !message.trim() || !this.activeCharacter) return null;
    const characterKey =
      this.activeCharacter.uniqueIdentifier || this.activeCharacter.name;

    // Clean the message to remove any character name prefixes
    const cleanedMessage = this._cleanResponsePrefix(message);

    // Create message object
    const aiMessage = {
      id: Date.now().toString(),
      text: cleanedMessage.trim(),
      sender: "character",
      characterId: characterKey,
      timestamp: new Date().toISOString(),
    };

    // Ensure character has a conversation array
    if (!this.conversationHistory[characterKey]) {
      this.conversationHistory[characterKey] = [];
    }

    // Add to history
    this.conversationHistory[characterKey].push(aiMessage);

    // Update the character's last interaction time
    if (this.characterMemory[characterKey]) {
      this.characterMemory[characterKey].lastInteraction =
        new Date().toISOString();
    }

    // Trim history if too long
    this._trimHistory();

    // Update the memory if needed
    this._updateMemoryIfNeeded();

    // Save the updated state
    this._saveState();

    return aiMessage;
  }

  /**
   * Clean response text by removing character name prefixes
   * @param {string} text - The AI response text
   * @returns {string} - Cleaned text without name prefixes
   * @private
   */
  _cleanResponsePrefix(text) {
    if (!text || !this.activeCharacter) return text;

    const characterName = this.activeCharacter.name;

    // Remove "Character:" prefix if present (case insensitive)
    const namePattern = new RegExp(`^${characterName}\\s*:`, "i");
    let cleaned = text.replace(namePattern, "");

    // Also remove "You:" prefix if present
    cleaned = cleaned.replace(/^you\s*:/i, "");

    return cleaned.trim();
  }

  /**
   * Update the rolling summary and handle conversation trimming
   * This is only used if useRollingSummary is true
   * @param {string} message - The message to process
   * @private
   */
  async _updateRollingSummary(message) {
    if (!this.useRollingSummary) return;

    try {
      // Process the message with the rolling summary controller
      const result = await this.rollingSummaryController.processNewPhrase(
        message,
        this.getConversationHistory()
      );

      // If we should trim the conversation history after generating a summary
      if (result.shouldTrimConversation && result.summarizedUpTo > 0) {
        // The rolling summary controller has calculated how many messages to keep
        // based on either single messages or pairs (user + AI) as appropriate

        // Get the number of messages to remove
        const startIndex = result.summarizedUpTo;
        const messagesToKeep =
          this.conversationHistory[this.activeCharacter.name].length -
          startIndex;

        // Keep only the messages after the summarization point
        this.conversationHistory[this.activeCharacter.name] =
          this.conversationHistory[this.activeCharacter.name].slice(startIndex);

        console.log(
          `Trimmed conversation history to ${
            this.conversationHistory[this.activeCharacter.name].length
          } messages after summarization`
        );
      }

      return result;
    } catch (error) {
      console.error("Error updating rolling summary:", error);
      return { error: error.message };
    }
  }

  /**
   * Get the formatted rolling summary context for AI
   * Only used if useRollingSummary is true
   * @returns {string} Formatted context string with summary and recent messages
   */
  getRollingSummaryContext() {
    if (!this.useRollingSummary) return "";
    return this.rollingSummaryController.getFormattedContextForAI();
  }

  /**
   * Get just the rolling summary text without the recent messages
   * Only used if useRollingSummary is true
   * @returns {string} Just the rolling summary text
   */
  getRollingSummaryText() {
    if (!this.useRollingSummary) return "";
    return this.rollingSummaryController.getConversationSummary();
  }

  /**
   * Clear the conversation history and reset memory for the current character
   */
  clearConversation() {
    if (!this.activeCharacter) return;

    const characterKey =
      this.activeCharacter.uniqueIdentifier || this.activeCharacter.name;
    console.log(`Clearing conversation for character: ${characterKey}`);

    // Reset the conversation array
    this.conversationHistory[characterKey] = [];

    // Reset relationship attitude to neutral
    if (
      this.characterMemory[characterKey] &&
      this.characterMemory[characterKey].relationship
    ) {
      this.characterMemory[characterKey].relationship.attitude = "Neutral";
      this.characterMemory[characterKey].relationship.significantEvents = [];
      this.characterMemory[characterKey].conversationHighlights = [];
    }

    // If using rolling summary, reset that too
    if (this.useRollingSummary) {
      this.rollingSummaryController.clearSummary();
    }

    // Save the updated state
    this._saveState();

    console.log("Conversation cleared");
  }

  /**
   * Generate a comprehensive context for the LLM based on character state
   * @returns {string} Formatted context string for the LLM
   */
  generateLLMContext() {
    if (!this.activeCharacter) {
      return ""; // No active character, no context
    }

    const characterKey =
      this.activeCharacter.uniqueIdentifier || this.activeCharacter.name;
    const memory = this.characterMemory[characterKey];

    if (!memory) {
      console.warn(`No memory found for character: ${characterKey}`);
      return `You are ${this.activeCharacter.name}. ${
        this.activeCharacter.description || ""
      }`;
    }

    // Build a comprehensive role playing context
    const context = [
      `## Character: ${this.activeCharacter.name}`,
      "",
      "### Identity",
      `You are ${this.activeCharacter.name}. ${
        this.activeCharacter.description || memory.identity.basePersonality
      }`,
    ];

    // Add character-specific attributes if they exist (filtering out null/empty values)
    const attributes = [];
    if (this.activeCharacter.race)
      attributes.push(`Race: ${this.activeCharacter.race}`);
    if (this.activeCharacter.class)
      attributes.push(`Class: ${this.activeCharacter.class}`);
    if (this.activeCharacter.level)
      attributes.push(`Level: ${this.activeCharacter.level}`);
    if (this.activeCharacter.background)
      attributes.push(`Background: ${this.activeCharacter.background}`);
    if (this.activeCharacter.alignment)
      attributes.push(`Alignment: ${this.activeCharacter.alignment}`);

    if (attributes.length > 0) {
      context.push("", "### Attributes");
      attributes.forEach((attr) => context.push(attr));
    }

    // Add personality traits if they exist
    const traits = [];
    if (this.activeCharacter.traits)
      traits.push(`Traits: ${this.activeCharacter.traits}`);
    if (this.activeCharacter.ideals)
      traits.push(`Ideals: ${this.activeCharacter.ideals}`);
    if (this.activeCharacter.flaws)
      traits.push(`Flaws: ${this.activeCharacter.flaws}`);

    if (traits.length > 0) {
      context.push("", "### Personality");
      traits.forEach((trait) => context.push(trait));
    }

    // Add additional character details if present in memory
    if (memory.identity.origins) {
      context.push("", "### Origins");
      context.push(`${memory.identity.origins}`);
    }

    context.push("", "### Physical State");

    if (memory.physicalState.appearance) {
      context.push(`Your appearance: ${memory.physicalState.appearance}`);
    }

    if (memory.physicalState.location) {
      context.push(`Current location: ${memory.physicalState.location}`);
    }

    if (
      memory.physicalState.injuries &&
      memory.physicalState.injuries.length > 0
    ) {
      context.push(
        `Current injuries/conditions: ${memory.physicalState.injuries.join(
          ", "
        )}`
      );
    }

    context.push("", "### Relationship with Player");
    context.push(
      `Current attitude: ${memory.relationship.attitude || "Neutral"}`
    );
    context.push(
      `Player perception: ${memory.relationship.playerPerception || "Unknown"}`
    );

    if (
      memory.relationship.significantEvents &&
      memory.relationship.significantEvents.length > 0
    ) {
      context.push("", "Significant events between you and the player:");
      memory.relationship.significantEvents.forEach((event) => {
        context.push(`- ${event}`);
      });
    }

    if (
      memory.conversationHighlights &&
      memory.conversationHighlights.length > 0
    ) {
      context.push("", "Key points you remember from previous conversations:");
      memory.conversationHighlights.forEach((highlight) => {
        context.push(`- ${highlight}`);
      });
    }

    // Add rolling summary context if enabled
    if (this.useRollingSummary) {
      const summaryContext = this.getRollingSummaryContext();
      if (summaryContext) {
        context.push("", "### Conversation Summary", summaryContext);
      }
    }

    context.push("", "### Instructions");
    context.push(
      "- Respond in character based on your personality, current relationship with the player, and physical state.",
      "- Keep responses conversational and appropriate to the context.",
      "- Don't add meta commentary outside your character's speech."
    );

    return context.join("\n");
  }

  /**
   * Record a change in character state (injuries, location, relationship change)
   * @param {string} eventType - Type of state change (location, injury, relationship, etc.)
   * @param {string} description - Description of the state change
   * @param {boolean} isRemoval - Whether this is removing a state (e.g. healing an injury)
   */
  recordStateChange(eventType, description, isRemoval = false) {
    if (!this.activeCharacter) return;

    const characterKey =
      this.activeCharacter.uniqueIdentifier || this.activeCharacter.name;
    const memory = this.characterMemory[characterKey];

    if (!memory) {
      console.warn(
        `Cannot record state change: No memory for character ${characterKey}`
      );
      return;
    }

    console.log(
      `Recording state change for ${characterKey}: ${eventType} - ${description}`
    );

    switch (eventType.toLowerCase()) {
      case "location":
        memory.physicalState.location = description;
        break;

      case "injury":
      case "condition":
        if (isRemoval) {
          // Remove the injury
          memory.physicalState.injuries = memory.physicalState.injuries.filter(
            (injury) => injury !== description
          );
        } else {
          // Add the injury if it doesn't exist
          if (!memory.physicalState.injuries.includes(description)) {
            memory.physicalState.injuries.push(description);
          }
        }
        break;

      case "attitude":
      case "relationship":
        memory.relationship.attitude = description;
        break;

      case "event":
        if (!memory.relationship.significantEvents.includes(description)) {
          memory.relationship.significantEvents.push(description);
        }
        break;

      case "memory":
      case "highlight":
        if (!memory.conversationHighlights.includes(description)) {
          memory.conversationHighlights.push(description);
        }
        break;

      default:
        console.warn(`Unknown state change type: ${eventType}`);
    }

    // Save the updated state
    this._saveState();
  }

  /**
   * Update character memory if needed based on conversation
   * @private
   */
  async _updateMemoryIfNeeded() {
    if (!this.activeCharacter) return;

    const characterKey =
      this.activeCharacter.uniqueIdentifier || this.activeCharacter.name;
    const memory = this.characterMemory[characterKey];
    const history = this.conversationHistory[characterKey] || [];

    // Only proceed if we have both memory and history
    if (!memory || history.length < 2) return;

    // Check if this is a good time to update memory (e.g., every 5 exchanges)
    if (history.length % this.summarizationInterval !== 0) return;

    console.log(
      `Updating memory for ${characterKey} after ${history.length} messages`
    );

    // In a real implementation, this would call an LLM to update the memory
    // based on recent conversation. For the prototype, we'll just flag it.
    memory.lastMemoryUpdate = new Date().toISOString();

    // Save the state
    this._saveState();
  }

  /**
   * Trim history to max length
   * @private
   */
  _trimHistory() {
    if (!this.activeCharacter) return;

    const characterKey =
      this.activeCharacter.uniqueIdentifier || this.activeCharacter.name;

    // Get current history
    const history = this.conversationHistory[characterKey] || [];

    // If history is longer than max length, trim it
    if (history.length > this.maxHistoryLength) {
      // Keep only the last 'maxHistoryLength' messages
      this.conversationHistory[characterKey] = history.slice(
        -this.maxHistoryLength
      );
      console.log(
        `Trimmed history for ${characterKey} to ${this.maxHistoryLength} messages`
      );
    }
  }

  /**
   * Save the current state to persistent storage
   * @private
   */
  async _saveState() {
    // PERF: Implement a debounce mechanism to avoid excessive writes
    if (this._saveStateTimeout) {
      clearTimeout(this._saveStateTimeout);
    }

    // Defer save operation
    this._saveStateTimeout = setTimeout(async () => {
      try {
        // Skip excessive logging
        const state = {
          history: this.conversationHistory,
          characterMemory: this.characterMemory,
          activeCharacter: this.activeCharacter,
          useRollingSummary: this.useRollingSummary,
          timestamp: new Date().toISOString(),
        };

        // Use more efficient JSON stringify
        const jsonString = JSON.stringify(state);

        // Perform the actual write operation
        await RNFS.writeFile(this.storagePath, jsonString, "utf8");
      } catch (error) {
        // Don't block UI with error handling
        console.error("Failed to save conversation state:", error);
      }
    }, 500); // Wait 500ms before actually saving - this helps batch operations

    return true; // Return immediately to not block the UI
  }

  /**
   * Legacy method for backward compatibility with the old API
   * Maps to new memory-based approach
   * @param {Object} secretsData - Information the NPC is hiding
   * @deprecated Use recordStateChange instead
   */
  setNPCSecrets(secretsData) {
    console.log("setNPCSecrets called - using memory system instead");

    if (!this.activeCharacter || !secretsData) return;

    // Extract any useful information from the old secrets data
    // and convert it to the new memory format
    try {
      const characterName = this.activeCharacter.name;
      const memory = this.characterMemory[characterName];

      if (!memory) return;

      // Map character motivation to personality if available
      if (secretsData.characterMotivation) {
        memory.identity.basePersonality = secretsData.characterMotivation;
      }

      // Initialize trust level if needed
      if (
        secretsData.progress &&
        secretsData.progress.trustLevel !== undefined
      ) {
        // Map trust level to attitude descriptions
        let attitude = "Neutral";
        const trustLevel = secretsData.progress.trustLevel;

        if (trustLevel <= 2) attitude = "Suspicious";
        else if (trustLevel <= 5) attitude = "Cautious";
        else if (trustLevel <= 8) attitude = "Friendly";
        else attitude = "Trusting";

        memory.relationship.attitude = attitude;
      }

      // Log what's happening
      console.log(`Mapped old trust system to memory for ${characterName}`);

      this._saveState();
    } catch (error) {
      console.error("Error in setNPCSecrets compatibility layer:", error);
    }
  }

  /**
   * Legacy method for backward compatibility with the old API
   * @param {string} userInput - User message to check against secret conditions
   * @returns {Object|null} Secret to reveal or null
   * @deprecated Use memory-based approach instead
   */
  checkSecretRevealConditions(userInput) {
    // This method is kept for backward compatibility
    // It doesn't actually reveal secrets anymore, as that's handled
    // by the memory system and the LLM
    console.log(
      "checkSecretRevealConditions called - using memory system instead"
    );
    return null;
  }

  /**
   * Force a regeneration of the rolling summary
   * Only used if useRollingSummary is true
   * @param {boolean} force - Whether to bypass the message count check
   * @returns {Promise<object>} The result of the summary operation
   */
  async regenerateRollingSummary(force = false) {
    if (!this.useRollingSummary) {
      console.log(
        "Rolling summary is disabled. Enable it with setRollingSummaryEnabled(true)"
      );
      return { error: "Rolling summary is disabled", updated: false };
    }

    return await this.rollingSummaryController.regenerateRollingSummary(force);
  }
}

// Create singleton instance
const conversationController = new ConversationController();

export default conversationController;
