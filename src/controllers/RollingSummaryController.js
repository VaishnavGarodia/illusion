// src/controllers/RollingSummaryController.js

import RNFS from "react-native-fs";
import { NativeModules } from "react-native";
import { processAndStoreText } from "../services/PineconeDatabase.js";
import conversationController from "./ConversationController.js";
import fetchWithRetry from "../utils/fetchWithRetry";

// Add your OpenAI API key here or use environment variables
// For security, store your API key in a .env file and use a library like react-native-config
const OPENAI_API_KEY = "";

/**
 * RollingSummaryController - Manages rolling summaries of conversations
 * Keeps track of important events and generates summaries at regular intervals
 * Captures important events like level-ups and significant character development
 *

 */
class RollingSummaryController {
  // Default configuration constants

  // Number of recent messages to keep in memory after summarization
  // Higher value = more immediate context but more memory usage
  // Recommended range: 3-10
  static DEFAULT_RECENT_PHRASES_COUNT = 5;

  // Number of messages before triggering a new summary generation
  // Lower value = more frequent summaries and API calls
  // Recommended range: 3-10 for development, 10-30 for production
  static DEFAULT_SUMMARY_INTERVAL = 1;

  /**
   * Create a new RollingSummaryController instance
   * @param {Object} config - Configuration options
   * @param {number} [config.recentPhrasesCount] - Number of recent phrases to keep
   * @param {number} [config.summaryInterval] - Number of phrases before generating a new summary
   */
  constructor(config = {}) {
    this.recentPhrasesCount =
      config.recentPhrasesCount ||
      RollingSummaryController.DEFAULT_RECENT_PHRASES_COUNT;
    this.summaryInterval =
      config.summaryInterval ||
      RollingSummaryController.DEFAULT_SUMMARY_INTERVAL;
    this.lastPhrases = [];
    this.phrasesCounter = 0;
    this.conversationSummary = "";
    this.lastSummaryPoint = 0;
    this.storagePath = `${RNFS.DocumentDirectoryPath}/conversation_summary.json`;
    this.summaryCounter = 0;
    this.saveThreshold = config.saveThreshold || 5; // Default to saving every 5 summaries

    // Default API settings
    this.apiSettings = {
      model: "gpt-4o-mini",
      temperature: 0.3,
      maxTokens: 150,
    };
  }

  /**
   * Initialize controller and load saved state
   */
  async initialize(clearPrevious = false) {
    try {
      // Check if file exists
      const fileExists = await RNFS.exists(this.storagePath);

      if (fileExists && !clearPrevious) {
        const content = await RNFS.readFile(this.storagePath, "utf8");
        if (content) {
          const parsed = JSON.parse(content);
          this.lastPhrases = parsed.lastPhrases || [];
          this.phrasesCounter = parsed.phrasesCounter || 0;
          this.conversationSummary = parsed.conversationSummary || "";
          this.lastSummaryPoint = parsed.lastSummaryPoint || 0;
          this.recentPhrasesCount =
            parsed.recentPhrasesCount || this.recentPhrasesCount;
          this.summaryInterval = parsed.summaryInterval || this.summaryInterval;
          this.summaryCounter = parsed.summaryCounter || 0;
          this.saveThreshold = parsed.saveThreshold || this.saveThreshold;

          // Load API settings if they exist
          if (parsed.apiSettings) {
            this.apiSettings = {
              ...this.apiSettings, // Keep defaults
              ...parsed.apiSettings, // Override with saved values
            };
          }
        }
      } else {
        // Clear previous summary data
        this.lastPhrases = [];
        this.phrasesCounter = 0;
        this.conversationSummary = "";
        this.lastSummaryPoint = 0;
        this.summaryCounter = 0;
      }
      return true;
    } catch (error) {
      console.error("Failed to initialize rolling summary controller:", error);
      return false;
    }
  }

  /**
   * Process a new phrase and update tracking and summary
   * This method is called every time a new message is added to the conversation.
   * It maintains a rolling window of recent messages, updates the summary,
   * and periodically saves summaries to Pinecone for future retrieval.
   *
   * @param {string} newPhrase - The new phrase/message to process
   * @param {Array} conversationHistory - The full conversation history array
   * @returns {Promise<object>} Result object containing updated summary and status
   */
  async processNewPhrase(newPhrase, conversationHistory) {
    try {
      console.log(
        "Processing new phrase for summary:",
        newPhrase.substring(0, 100)
      );

      // STEP 1: Update the rolling window of recent phrases
      // Keep only the most recent messages up to recentPhrasesCount
      if (this.lastPhrases.length >= this.recentPhrasesCount) {
        this.lastPhrases.shift(); // Remove oldest phrase from the window
      }
      this.lastPhrases.push(newPhrase); // Add new phrase to the window
      this.phrasesCounter++; // Increment total message counter

      // STEP 2: Generate a new summary for the updated conversation
      console.log("Generating summary for message");

      // Use the complete conversation history for context
      const relevantMessages = conversationHistory;
      console.log(
        `Using all ${relevantMessages.length} messages for summary generation`
      );

      // Format conversation with proper speaker identification for the LLM
      const conversationText =
        this.formatConversationForSummary(relevantMessages);

      // STEP 3: Request a new summary from the LLM
      // This will look up similar previous summaries and maintain continuity
      const summaryResult = await this.requestSummaryComparison(
        conversationText
      );

      // STEP 4: Track summary generation and handle periodic storage
      // Increment our counter for how many summaries have been generated
      this.summaryCounter++;

      // Store summaries to Pinecone on a schedule:
      // - Always store the first summary (to establish baseline)
      // - Then store every N summaries based on saveThreshold
      if (
        this.summaryCounter === 1 || // First summary
        this.summaryCounter >= this.saveThreshold // Every Nth summary
      ) {
        // Save the summary to Pinecone with metadata
        await this.saveSummaryToPinecone(this.conversationSummary);

        // Reset the counter if it reached the threshold
        if (this.summaryCounter >= this.saveThreshold) {
          this.summaryCounter = 0;
        }
      }

      // STEP 5: Update tracking information
      this.lastSummaryPoint = this.phrasesCounter;

      // STEP 6: Save state to persist across app restarts
      await this._saveState();

      // Return the updated summary and status
      return {
        updated: summaryResult.updated,
        summary: this.conversationSummary,
      };
    } catch (error) {
      // Handle and log errors, but don't crash the application
      console.error("Error processing new phrase:", error);
      return {
        error: error.message,
        updated: false,
        summary: this.conversationSummary,
      };
    }
  }

  /**
   * Format conversation history for summary by identifying sender types
   * @param {Array} messages - Array of message objects
   * @returns {string} Formatted conversation text
   */
  formatConversationForSummary(messages) {
    return messages
      .map((entry) => {
        if (entry.sender === "character" && entry.characterId) {
          return `${entry.characterId}: ${entry.text}`;
        }
        return `Traveller: ${entry.text}`;
      })
      .join("\n");
  }

  /**
   * Check if text contains important information that should trigger an immediate summary update
   * Uses a combination of keyword matching and semantic analysis
   * @param {string} text - The text to check
   * @returns {boolean} True if important information is found
   */
  containsImportantKeywords(text) {
    // Always return false to let the LLM decide what's important
    // This will be handled during the summarization process by the language model
    return false;
  }

  /**
   * Detect level up events in a message
   * @param {string} message - The message to check for level up events
   * @returns {string|null} Level up information or null if none detected
   */
  detectLevelUpEvent(message) {
    if (!message) return null;

    try {
      // Try to access ConversationController
      const controller = global.conversationController;

      // If we can't access the controller, log a warning and return null
      if (!controller) {
        console.log(
          "No access to conversationController for level up patterns"
        );
        return null;
      }

      // If the controller has a method to detect level-ups, use it
      if (typeof controller.detectLevelUpInMessage === "function") {
        const result = controller.detectLevelUpInMessage(message);
        if (result) {
          console.log("Level up detected via controller method:", result);
          return result;
        }
      }

      // As a fallback, check for basic level up phrases
      const lowerMessage = message.toLowerCase();
      if (
        lowerMessage.includes("level up") ||
        lowerMessage.includes("leveled up") ||
        lowerMessage.includes("gained a level")
      ) {
        // Try to extract character name
        let characterName = "Character";
        const characterMatch = message.match(
          /([A-Z][a-z]+) (?:has |have )?level(?:ed)? up/i
        );
        if (characterMatch && characterMatch[1]) {
          characterName = characterMatch[1];
        }

        return `${characterName} leveled up`;
      }

      return null;
    } catch (error) {
      console.error("Error detecting level up:", error);
      return null;
    }
  }

  /**
   * Request a summary comparison from ChatGPT
   * This method generates a new conversation summary by:
   * 1. Looking up previous similar summaries for context
   * 2. Sending the current conversation + previous summaries to the OpenAI API
   * 3. Applying automatic retries on failure
   *
   * @param {string} recentConversation - The recent conversation to summarize
   * @returns {Promise<object>} - Result object with summary and status information
   */
  async requestSummaryComparison(recentConversation) {
    console.log("--- requestSummaryComparison called ---");
    console.log(
      `Recent conversation length: ${recentConversation.length} chars`
    );

    // Maximum number of retry attempts
    const maxRetries = 3;
    let retryCount = 0;
    let success = false;
    // Variable to track whether previous summaries were found
    let previousSummaryContext = "";

    while (!success && retryCount < maxRetries) {
      try {
        // STEP 1: Look up similar previous summaries to maintain consistency
        try {
          // Get metadata necessary for filtering summaries
          const instanceId = conversationController.instanceId;
          // FIX: Changed from getActiveCharacter() to activeCharacter property
          const characterName = conversationController.activeCharacter?.name;

          if (instanceId) {
            console.log("Looking up previous similar summaries for context...");
            // Import searchSimilarTexts dynamically to avoid circular dependencies
            const {
              searchSimilarTexts,
            } = require("../services/PineconeDatabase");

            // Search for similar summaries with the same instanceId and character
            const similarSummaries = await searchSimilarTexts(
              // Use first part of conversation to find relevant summaries
              recentConversation.substring(0, 500),
              {
                instanceId,
                character: characterName,
              },
              2 // Get top 2 most similar summaries
            );

            // If similar summaries were found, prepare them as context
            if (similarSummaries && similarSummaries.length > 0) {
              previousSummaryContext =
                "PREVIOUS SUMMARIES:\n" +
                similarSummaries.join("\n\n") +
                "\n\n";
              console.log(
                `Found ${similarSummaries.length} previous summaries for context`
              );
              console.log(
                "SUMMARY STATUS: Using previous summaries for context"
              );
            } else {
              console.log("No previous similar summaries found");
              console.log("SUMMARY STATUS: No previous summaries available");
            }
          }
        } catch (searchError) {
          // Non-fatal error - continue without previous summaries
          console.warn(
            "Error searching for previous summaries:",
            searchError.message
          );
          console.log("SUMMARY STATUS: Error retrieving previous summaries");
        }

        // STEP 2: Create an appropriate prompt based on available context
        // If we have previous summaries, ask to maintain consistency with them
        const prompt = previousSummaryContext
          ? `Here are previous summaries of the conversation for context. Create an updated summary of the current conversation that maintains consistency with previous summaries but accurately reflects any new developments.`
          : `Summarize this conversation concisely.`;

        // Format the input with the conversation
        const inputText = `${recentConversation}`;

        console.log(`API request attempt ${retryCount + 1}/${maxRetries}...`);

        // STEP 3: Prepare the API request with appropriate system instruction
        const apiRequest = {
          model: "gpt-3.5-turbo", // Use a faster model for summaries
          messages: [
            {
              role: "system",
              content:
                "You are a summarization assistant. Provide only the summary without any additional text or mention of character levels or intentions. Create a cohesive, continuous summary that builds on previous context when available. ALWAYS refer to the player as 'Traveller' and NEVER as 'user' or 'human'.",
            },
            { role: "user", content: prompt },
            { role: "user", content: previousSummaryContext + inputText },
          ],
          temperature: 0.3,
          max_tokens: 150,
        };

        // STEP 4: Send the request to the OpenAI API
        const response = await fetchWithRetry(
          "https://api.openai.com/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${OPENAI_API_KEY}`,
            },
            body: JSON.stringify(apiRequest),
          }
        );

        // Check for API errors
        if (!response.ok) {
          const errorText = await response.text();
          console.error(
            `API response not OK (attempt ${retryCount + 1}):`,
            response.status,
            errorText
          );
          throw new Error(
            `OpenAI API error (${response.status}): ${errorText}`
          );
        }

        // Parse the response
        const data = await response.json();
        console.log(
          `Received API response (attempt ${retryCount + 1}):`,
          data.choices ? "success" : "failed"
        );

        // Validate response contains choices
        if (!data.choices || data.choices.length === 0) {
          console.error(
            `No choices in API response (attempt ${retryCount + 1}):`,
            data
          );
          throw new Error("No response content received from API");
        }

        // Extract the generated summary
        const summaryResponse = data.choices[0].message.content;
        console.log("API response content:", summaryResponse);

        // Update the stored summary
        this.conversationSummary = summaryResponse.trim();
        console.log("Updated conversation summary:", this.conversationSummary);

        // Add context status for summary generation
        console.log("=== SUMMARY GENERATION STATUS ===");
        console.log(
          `Summary generated ${
            previousSummaryContext ? "WITH" : "WITHOUT"
          } previous summary context`
        );
        console.log("=================================");

        // Mark as successful
        success = true;

        // Return result with the updated summary
        return {
          updated: true,
          summary: this.conversationSummary,
          status: "UPDATED",
          lastPhrases: [...this.lastPhrases],
          usedPreviousSummaries: !!previousSummaryContext,
        };
      } catch (error) {
        // Handle errors with automatic retry
        console.error(
          `Error requesting summary (attempt ${retryCount + 1}):`,
          error
        );
        retryCount++;

        if (retryCount < maxRetries) {
          // Implement exponential backoff (wait longer between retries)
          const backoffTime = 1000 * Math.pow(2, retryCount - 1); // 1s, 2s, 4s, etc.
          console.log(
            `Retrying API call in ${
              backoffTime / 1000
            } seconds... (${retryCount}/${maxRetries})`
          );
          // Wait before retrying
          await new Promise((resolve) => setTimeout(resolve, backoffTime));
        } else {
          console.error(
            "Maximum retry attempts reached. Unable to generate summary."
          );
          // Return the existing summary without updating it
          return {
            error: error.message,
            updated: false,
            summary: this.conversationSummary,
          };
        }
      }
    }
  }

  /**
   * Get the current rolling summary
   * @returns {object} The current summary and last five phrases
   */
  getCurrentSummary() {
    return {
      summary: this.conversationSummary,
      lastPhrases: [...this.lastPhrases],
    };
  }

  /**
   * Get just the conversation summary text
   * @returns {string} The current summary text
   */
  getConversationSummary() {
    return this.conversationSummary;
  }

  /**
   * Get formatted context for AI with summary and recent messages
   * @returns {string} Formatted context string with summary and recent messages
   */
  getFormattedContextForAI() {
    const summary = this.conversationSummary.trim();
    const recentPhrases = this.lastPhrases
      .map((phrase, index) => `Recent message ${index + 1}: ${phrase}`)
      .join("\n");

    if (!summary && this.lastPhrases.length === 0) {
      return "";
    }

    return `
CONVERSATION SUMMARY:
${summary || "No summary available yet."}

RECENT MESSAGES:
${recentPhrases || "No recent messages."}
`.trim();
  }

  /**
   * Clear the rolling summary
   */
  clearSummary() {
    this.lastPhrases = [];
    this.phrasesCounter = 0;
    this.conversationSummary = "";
    this.lastSummaryPoint = 0;
    this.summaryCounter = 0;

    // Save the cleared state
    this._saveState();
  }

  /**
   * Save the current state to storage
   * @private
   */
  async _saveState() {
    try {
      const state = {
        lastPhrases: this.lastPhrases,
        phrasesCounter: this.phrasesCounter,
        conversationSummary: this.conversationSummary,
        lastSummaryPoint: this.lastSummaryPoint,
        recentPhrasesCount: this.recentPhrasesCount,
        summaryInterval: this.summaryInterval,
        apiSettings: this.apiSettings,
        summaryCounter: this.summaryCounter,
        saveThreshold: this.saveThreshold,
      };

      const jsonString = JSON.stringify(state);
      await RNFS.writeFile(this.storagePath, jsonString, "utf8");
    } catch (error) {
      console.error("Failed to save rolling summary state:", error);
    }
  }

  /**
   * Handle a level-up event notification from ConversationController
   * @param {Object} levelUpData - Data about the level up event
   * @param {string} levelUpData.character - The character that leveled up
   * @param {string} levelUpData.type - Type of level up (e.g., 'level', 'skill', 'trust')
   * @param {any} levelUpData.details - Additional details about the level up
   * @param {Array} conversationHistory - Current conversation history
   * @returns {Promise<Object>} Result of handling the level up
   */
  async handleLevelUpEvent(levelUpData, conversationHistory) {
    console.log(
      "RollingSummaryController received level up notification:",
      levelUpData
    );

    try {
      if (!levelUpData || !conversationHistory) {
        console.warn("Missing data for level up handling");
        return { updated: false };
      }

      // Format the level up information
      const levelUpInfo = this.formatLevelUpInfo(levelUpData);
      console.log("Formatted level up info:", levelUpInfo);

      // Force a summary regeneration with the level up information
      const messagesToSummarize = Math.min(
        this.summaryInterval,
        conversationHistory.length
      );

      const relevantMessages = conversationHistory.slice(-messagesToSummarize);
      console.log(
        `Using ${relevantMessages.length} messages for level-up summary`
      );

      const conversationText = relevantMessages
        .map(
          (entry) =>
            `${
              entry.sender === "user"
                ? "User"
                : entry.sender === "character"
                ? entry.characterId || "AI"
                : "System"
            }: ${entry.text}`
        )
        .join("\n");

      // Add level up annotation to the conversation text
      const conversationWithLevelUp =
        conversationText + `\n\n[IMPORTANT LEVEL UP EVENT: ${levelUpInfo}]`;

      // Generate a new summary with level up information
      console.log("Generating new summary with level up information");
      const summaryResult = await this.requestSummaryComparison(
        conversationWithLevelUp
      );

      // Update tracking
      this.lastSummaryPoint = this.phrasesCounter;

      // Save state
      await this._saveState();

      return {
        updated: summaryResult.updated,
        summary: this.conversationSummary,
        levelUp: levelUpInfo,
      };
    } catch (error) {
      console.error("Error handling level up event:", error);
      v;
      return {
        error: error.message,
        updated: false,
      };
    }
  }

  /**
   * Format level up data into a human-readable string
   * This method takes structured level up data and converts it into a natural language sentence
   * It first tries to use the ConversationController's formatter if available,
   * otherwise falls back to a local implementation
   *
   * @param {Object} levelUpData - The level up data to format
   * @param {string} levelUpData.character - Name of the character that leveled up
   * @param {string} levelUpData.type - Type of progression (level, skill, ability, trust, stat)
   * @param {string|number} levelUpData.details - Additional details about the progression
   * @returns {string} Formatted level up information as a human-readable string
   */
  formatLevelUpInfo(levelUpData) {
    // Default message if no data is provided
    if (!levelUpData) return "Character experienced progression";

    try {
      // First try to delegate formatting to ConversationController if available
      // This allows for more customized formatting based on the game's needs
      const controller = global.conversationController;
      if (controller && typeof controller.formatLevelUpInfo === "function") {
        const formattedInfo = controller.formatLevelUpInfo(levelUpData);
        if (formattedInfo) {
          return formattedInfo;
        }
      }
    } catch (error) {
      console.error("Error using controller's formatLevelUpInfo:", error);
      // Continue to fallback implementation if controller method fails
    }

    // Fallback implementation if controller is not available or its method failed
    // Extract relevant data with defaults to prevent undefined errors
    const { character, type, details } = levelUpData;
    const characterName = character || "Character";

    // Format the message based on the type of progression
    switch (type) {
      case "level":
        return `${characterName} leveled up${
          details ? ` to level ${details}` : ""
        }`;
      case "skill":
        return `${characterName} improved their ${details || "skills"}`;
      case "ability":
        return `${characterName} gained a new ability: ${details || "ability"}`;
      case "trust":
        return `${characterName}'s trust level increased${
          details ? ` to ${details}` : ""
        }`;
      case "stat":
        return `${characterName}'s ${details || "stats"} increased`;
      default:
        // Generic message for unrecognized progression types
        return `${characterName} experienced progression: ${
          details || type || ""
        }`;
    }
  }

  /**
   * Saves the current conversation summary to Pinecone vector database
   * This allows for semantic search and retrieval of past conversation summaries
   * The summary is stored with metadata including character name and conversation instance ID
   * for filtered retrieval later
   *
   * @param {string} summaryText - The conversation summary text to store
   * @returns {Promise<void>} - A promise that resolves when the summary is saved
   */
  async saveSummaryToPinecone(summaryText) {
    try {
      // FIX: Changed from getActiveCharacter() to activeCharacter property
      const characterName = conversationController.activeCharacter?.name;

      // Get the instanceId directly from the imported controller
      const instanceId = conversationController.instanceId;

      // Prepare metadata to associate with this summary
      // This metadata enables filtered searches in the future
      const metadata = {
        character: characterName, // Character name for filtering by character
        instanceId: instanceId, // Unique conversation ID
      };

      console.log("Saving summary with metadata:", metadata);

      // Process the text, generate embedding, and store in Pinecone
      await processAndStoreText(summaryText, metadata);
      console.log(
        "Summary saved to Pinecone with character name and instanceId:",
        {
          characterName,
          instanceId,
        }
      );
    } catch (error) {
      // Log errors but don't throw to prevent blocking the main flow
      console.error("Error saving summary to Pinecone:", error);
    }
  }
}

export default RollingSummaryController;
