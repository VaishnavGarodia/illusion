// src/hooks/useMemoryLLM/index.js
import { useState, useEffect, useRef } from "react";
import conversationController from "../../controllers/ConversationController";
import fetchWithRetry from "../../utils/fetchWithRetry";

// Replace with your OpenAI API key or use environment variables
// For security, store your API key in a .env file and use a library like react-native-config
const OPENAI_API_KEY = "";

/**
 * Custom hook for memory-aware interactions with language models
 */
export const useMemoryLLM = () => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [memoryUpdates, setMemoryUpdates] = useState([]);

  // Keep track of memory update requests
  const pendingMemoryUpdatesRef = useRef([]);

  // Process any pending memory analysis tasks
  useEffect(() => {
    const processNextMemoryAnalysis = async () => {
      if (pendingMemoryUpdatesRef.current.length > 0 && !isAnalyzing) {
        setIsAnalyzing(true);

        try {
          const nextTask = pendingMemoryUpdatesRef.current.shift();
          const { userInput, aiResponse, character } = nextTask;

          const result = await analyzeConversationForMemoryUpdates(
            userInput,
            aiResponse,
            character
          );

          // Add the result to the memory updates history
          setMemoryUpdates((prev) => [...prev, result]);

          // Update character memory in the controller
          applyMemoryUpdates(result, character);
        } catch (err) {
          console.error("Memory analysis error:", err);
        } finally {
          setIsAnalyzing(false);
        }
      }
    };

    if (!isAnalyzing && pendingMemoryUpdatesRef.current.length > 0) {
      processNextMemoryAnalysis();
    }
  }, [isAnalyzing, pendingMemoryUpdatesRef.current.length]);

  /**
   * Apply detected memory updates to the character's memory
   * @param {Object} updates - Memory updates to apply
   * @param {Object} character - Character to update
   */
  const applyMemoryUpdates = (updates, character) => {
    try {
      // Apply physical state changes
      if (updates.physicalChanges) {
        // Add injuries or conditions
        updates.physicalChanges.injuries?.added?.forEach((injury) => {
          conversationController.recordStateChange("injury", injury, false);
        });

        // Remove injuries or conditions
        updates.physicalChanges.injuries?.removed?.forEach((injury) => {
          conversationController.recordStateChange("injury", injury, true);
        });

        // Update location if changed
        if (updates.physicalChanges.location) {
          conversationController.recordStateChange(
            "location",
            updates.physicalChanges.location,
            false
          );
        }

        // Update appearance if changed
        if (updates.physicalChanges.appearance) {
          conversationController.recordStateChange(
            "appearance",
            updates.physicalChanges.appearance,
            false
          );
        }
      }

      // Apply relationship changes
      if (updates.relationshipChanges) {
        // Update attitude if changed
        if (updates.relationshipChanges.attitude) {
          conversationController.recordStateChange(
            "attitude",
            updates.relationshipChanges.attitude,
            false
          );
        }

        // Add significant events
        updates.relationshipChanges.events?.forEach((event) => {
          conversationController.recordStateChange("event", event, false);
        });
      }

      console.log("Applied memory updates for character:", character.name);
    } catch (err) {
      console.error("Error applying memory updates:", err);
    }
  };

  /**
   * Analyze conversation for potential memory updates
   * @param {string} userInput - User's message
   * @param {string} aiResponse - AI's response
   * @param {Object} character - Character data
   * @returns {Promise<Object>} - Detected memory updates
   */
  const analyzeConversationForMemoryUpdates = async (
    userInput,
    aiResponse,
    character
  ) => {
    try {
      // Get current memory
      const memory = conversationController.characterMemory[character.name];
      if (!memory) return { physicalChanges: {}, relationshipChanges: {} };

      const analyzePrompt = `
Analyze this conversation exchange with ${
        character.name
      } for important memory updates.
Identify any changes to the character's physical state, location, significant events, 
or relationship with the player.

User message: "${userInput}"

Character response: "${aiResponse}"

Current character physical state:
- Location: ${memory.physicalState.location || "Unknown"}
- Appearance: ${memory.physicalState.appearance || "Default appearance"}
- Current injuries/conditions: ${
        memory.physicalState.injuries.join(", ") || "None"
      }

Current relationship with player:
- Attitude: ${memory.relationship.attitude || "Neutral"}
- Perception: ${memory.relationship.playerPerception || "New acquaintance"}

Return ONLY a JSON object with the following structure (include only fields that have changed):
{
  "physicalChanges": {
    "injuries": {
      "added": [], // list of new injuries/conditions
      "removed": [] // list of healed/removed injuries
    },
    "location": "", // new location if changed
    "appearance": "" // new appearance details if changed
  },
  "relationshipChanges": {
    "attitude": "", // new attitude if changed
    "events": [] // list of new significant events
  }
}
`;

      const response = await fetchWithRetry(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${OPENAI_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "gpt-4",
            messages: [
              {
                role: "system",
                content:
                  "You are a helpful AI assistant that analyzes conversations and extracts important details. Return only valid JSON as requested.",
              },
              { role: "user", content: analyzePrompt },
            ],
            temperature: 0.2, // Low temperature for more consistent JSON extraction
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.error?.message || "Failed to analyze conversation"
        );
      }

      const data = await response.json();
      const analysisText = data.choices[0]?.message?.content?.trim() || "{}";

      // Extract JSON from the response - necessary because sometimes the model adds explanatory text
      let jsonMatch = analysisText.match(/\{[\s\S]*\}/);
      const analysisJson = jsonMatch ? JSON.parse(jsonMatch[0]) : {};

      return {
        timestamp: new Date().toISOString(),
        characterId: character.name,
        userInput: userInput,
        aiResponse: aiResponse,
        physicalChanges: analysisJson.physicalChanges || {},
        relationshipChanges: analysisJson.relationshipChanges || {},
      };
    } catch (err) {
      console.error("Error analyzing conversation:", err);
      return {
        timestamp: new Date().toISOString(),
        characterId: character.name,
        error: err.message,
        physicalChanges: {},
        relationshipChanges: {},
      };
    }
  };

  /**
   * Queue a conversation exchange for memory analysis
   * @param {string} userInput - User's message
   * @param {string} aiResponse - AI's response
   * @param {Object} character - Character data
   */
  const queueMemoryAnalysis = (userInput, aiResponse, character) => {
    // Only queue if we have all the needed data
    if (userInput && aiResponse && character) {
      pendingMemoryUpdatesRef.current.push({
        userInput,
        aiResponse,
        character,
      });

      console.log(`Queued memory analysis for ${character.name}`);
    }
  };

  /**
   * Generates a response using OpenAI API
   * @param {string} userInput - The user's input text
   * @param {Object} character - Character data object
   * @returns {Promise<string>} - The AI-generated response
   */
  const generateResponse = async (userInput, character) => {
    if (!userInput) {
      console.log("No user input provided for LLM");
      return "";
    }

    console.log(
      `Generating LLM response for: "${userInput.substring(0, 50)}${
        userInput.length > 50 ? "..." : ""
      }"`
    );

    setIsProcessing(true);
    setError(null);

    try {
      // Get context from conversation controller
      const context = conversationController.generateLLMContext();

      const response = await fetchWithRetry(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${OPENAI_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "gpt-4",
            messages: [
              { role: "system", content: context },
              { role: "user", content: userInput },
            ],
            temperature: 0.7,
            max_tokens: 400,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.error?.message || "Failed to get response from OpenAI"
        );
      }

      const data = await response.json();
      const aiResponse = data.choices[0]?.message?.content?.trim() || "";

      console.log(
        `LLM response: "${aiResponse.substring(0, 50)}${
          aiResponse.length > 50 ? "..." : ""
        }"`
      );

      // Queue this conversation exchange for memory analysis
      queueMemoryAnalysis(userInput, aiResponse, character);

      return aiResponse;
    } catch (err) {
      console.error("Error generating LLM response:", err);
      setError(err.message || "Failed to generate response");
      throw err;
    } finally {
      setIsProcessing(false);
    }
  };

  /**
   * Get all memory updates for a specific character
   * @param {string} characterName - Name of the character
   * @returns {Array} Array of memory updates
   */
  const getMemoryUpdatesFor = (characterName) => {
    return memoryUpdates.filter(
      (update) => update.characterId === characterName
    );
  };

  /**
   * Clear all memory updates (mainly for testing)
   */
  const clearMemoryUpdates = () => {
    setMemoryUpdates([]);
  };

  return {
    generateResponse,
    isProcessing,
    error,
    isAnalyzing,
    memoryUpdates,
    getMemoryUpdatesFor,
    clearMemoryUpdates,
    queueMemoryAnalysis,
  };
};

export default useMemoryLLM;
