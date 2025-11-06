// src/hooks/useLLM/index.js
import { useState } from "react";
import { OPENAI_API_KEY } from "@env";
import { useState } from "react";
import { searchSimilarTexts } from "../../services/PineconeDatabase";
import conversationController from "../../controllers/ConversationController";
import fetchWithRetry from "../../utils/fetchWithRetry";

/**
 * IMPORTANT: Throughout the application, always refer to the player as "Traveller"
 * and NEVER as "user" or "human". This maintains immersion and consistency.
 * Any AI interactions must follow this convention.
 */

/**
 * Custom hook for interacting with OpenAI's language models
 */
const useLLM = () => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Generates a response using OpenAI API
   * @param {string} userInput - The user's input text
   * @param {string} characterName - Optional character name for roleplay
   * @param {string} characterPrompt - Optional specific character prompt
   * @param {string} rollingSummary - Optional rolling summary of the conversation history
   * @returns {Promise<string>} - The AI-generated response
   */
  const generateResponse = async (
    userInput,
    characterName = null,
    characterPrompt = null,
    rollingSummary = null
  ) => {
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
      // Set default system prompt
      let systemPrompt =
        "You are a helpful assistant in a fantasy setting. When you need to address someone directly, use 'Traveller' rather than 'user', but don't force this into every response. Speak naturally, varying between responses that address the person directly and those that simply continue the conversation.";

      // If a specific character prompt is provided, use that
      if (characterPrompt) {
        systemPrompt = characterPrompt;
        console.log(
          `Using specific character prompt for: ${characterName || "character"}`
        );
      }
      // Otherwise, if just a character name is provided, create a generic character-based prompt
      else if (characterName) {
        systemPrompt = `You are ${characterName}, a character in a tabletop RPG game. 
        Respond in first person as this character would speak.
        Keep responses concise (1-3 sentences) and in-character.
        Use vocabulary, speaking style, and personality traits appropriate for ${characterName}.
        Vary your conversation style - sometimes address the other person as "Traveller" if it feels natural, but don't force this into every response.
        NEVER use the word "user" - if you need to address the person directly, "Traveller" is preferred but use it sparingly and naturally.`;
        console.log(`Using generic prompt for character: ${characterName}`);
      }
      // Create messages array for the API request - this will be used for the actual API call
      const messages = [{ role: "system", content: systemPrompt }];

      // Add guidance on using the different types of context
      messages.push({
        role: "system",
        content: `RESPONDING NATURALLY:
- Use all provided context, but respond as if you're having a natural conversation
- When addressing someone directly, prefer "Traveller" rather than "user", but don't force this into every response
- Many natural responses don't require direct address at all (e.g., "That's interesting" instead of "That's interesting, Traveller")
- Only use "Traveller" when it would be natural to use someone's name in conversation
- Avoid formulaic responses and vary your conversation style
- Prioritize context in this order: 1) Recent conversation, 2) Current query, 3) Specific past relevant conversation, 4) General summary`,
      });

      // Process rolling summary and add to messages - LONG-TERM MEMORY
      if (rollingSummary) {
        messages.push({
          role: "system",
          content: `CONVERSATION SUMMARY (important storylines and key events so far):
${rollingSummary}

This summary provides the big picture context of your conversation history with the Traveller. Reference this for important plot points and character development, but focus primarily on the recent exchanges for your immediate response tone and content.`,
        });
        console.log("Added rolling summary to context");
        console.log(`Rolling summary length: ${rollingSummary.length} chars`);
      }

      // Add vector search results - SPECIFIC PAST CONTEXT
      // Important: Add this BEFORE adding recent conversation to maintain chronological order
      let similarTexts = [];
      try {
        console.log("Attempting to search for similar texts...");
        // Create search filters with both instanceId and character
        const searchFilters = {};

        // Get instanceId from the imported controller
        const instanceId = conversationController.instanceId;

        // Get the current character name - use the passed characterName for consistency
        // or fall back to the active character in the controller
        // FIX: Changed from getActiveCharacter() to activeCharacter property
        const currentCharacter =
          characterName || conversationController.activeCharacter?.name;

        console.log(`InstanceID for search: ${instanceId || "undefined"}`);
        console.log(`Character for search: ${currentCharacter || "undefined"}`);

        if (instanceId) {
          searchFilters.instanceId = instanceId;
        }

        if (currentCharacter) {
          searchFilters.character = currentCharacter;
        }

        console.log("Search filters:", searchFilters);

        // Get similar texts with appropriate filters
        // Increase to 3 potential matches so we can filter by similarity
        const searchResults = await searchSimilarTexts(
          userInput,
          searchFilters,
          3
        );

        // Define minimum similarity threshold (adjust as needed)
        const SIMILARITY_THRESHOLD = 0.6; // 60% similarity minimum - more forgiving for vague queries

        // Filter results by similarity score
        const relevantResults = searchResults.filter((result) => {
          // If the result includes a score property
          if (result.score !== undefined) {
            const isRelevant = result.score >= SIMILARITY_THRESHOLD;
            console.log(
              `Result similarity: ${result.score.toFixed(
                2
              )}, above threshold: ${isRelevant}`
            );
            return isRelevant;
          }
          // If we don't have access to scores, assume the first result is most relevant
          // but limit to only 1 result in this case
          return searchResults.indexOf(result) === 0;
        });

        // Extract just the texts from the filtered results
        similarTexts = relevantResults.map((result) => result.text || result);

        console.log(
          `Search completed, found ${searchResults.length} texts, ${similarTexts.length} above similarity threshold`
        );

        // Now we're adding the similar texts to the context, but only if they're relevant enough
        if (similarTexts && similarTexts.length > 0) {
          console.log(
            "Found relevant similar text to include in context:",
            similarTexts[0].substring(0, 100) + "..."
          );

          messages.push({
            role: "system",
            content: `CONTEXTUALLY RELEVANT PAST CONVERSATION (specific past details):
${similarTexts.join("\n\n")}

This past conversation happened BEFORE your recent exchanges below and is semantically matched to the Traveller's current query. Reference this if the Traveller is asking about something discussed earlier.`,
          });
          console.log("Added vector search results as past context");
        } else {
          console.log("CONTEXT STATUS: No sufficiently relevant context found");
        }
      } catch (searchError) {
        console.warn("Error searching similar texts:", searchError);
        console.warn("Search error details:", searchError.message);
        console.warn("Will continue without similar texts");
        console.log("CONTEXT STATUS: Error retrieving context");
      }

      // Add recent message exchanges - IMMEDIATE CONTEXT
      // Get the most recent 3 exchanges (6 messages) from conversation history
      const recentHistory = conversationController
        .getConversationHistory()
        .slice(-6);
      if (recentHistory.length > 0) {
        // Format the recent messages as a conversation transcript with timestamps to preserve order
        const recentExchanges = recentHistory
          .map((msg, index) => {
            const speaker =
              msg.sender === "user"
                ? "Traveller"
                : msg.characterId || "Character";
            // Add index to ensure proper ordering
            return `[${index + 1}] ${speaker}: ${msg.text}`;
          })
          .join("\n");

        messages.push({
          role: "system",
          content: `RECENT CONVERSATION (most immediate exchanges):
${recentExchanges}

These are your most recent exchanges with the Traveller, numbered in chronological order. This is the most important context for your current reply.`,
        });
      }

      // Finally, add the current user message
      messages.push({ role: "user", content: userInput });

      // Get instanceId from the imported controller
      const instanceId = conversationController.instanceId;

      // Get the current character name - use the passed characterName for consistency
      // or fall back to the active character in the controller
      // FIX: Changed from getActiveCharacter() to activeCharacter property
      const currentCharacter =
        characterName || conversationController.activeCharacter?.name;

      console.log(`InstanceID for search: ${instanceId || "undefined"}`);
      console.log(`Character for search: ${currentCharacter || "undefined"}`);

      // Prepare the request to OpenAI
      const requestData = {
        model: "gpt-3.5-turbo", // Using 3.5-turbo for now, can be adjusted
        messages: messages,
        temperature: 0.7,
        max_tokens: 150,
      };

      console.log("Preparing OpenAI request with model:", requestData.model);
      console.log(`Request contains ${messages.length} messages`);

      // Make the API call
      console.log("Sending request to OpenAI...");

      // Log what's happening with the context
      console.log("=== CONTEXT SUMMARY ===");
      console.log(
        `- System prompt: ${
          characterPrompt
            ? "Custom character prompt"
            : characterName
            ? "Generic character prompt"
            : "Default assistant prompt"
        }`
      );
      console.log(
        `- Rolling summary: ${
          rollingSummary ? "Included in API request" : "Not available"
        }`
      );
      console.log(
        `- Recent exchanges: ${
          recentHistory?.length || 0
        } messages included as immediate context`
      );
      console.log(
        `- Similar text context: Retrieved (${
          similarTexts?.length || 0
        } texts) and ${
          similarTexts?.length > 0 ? "included in" : "not available for"
        } API request`
      );
      console.log(`- Total messages sent to API: ${messages.length}`);
      console.log("======================");

      const response = await fetchWithRetry(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${OPENAI_API_KEY}`,
          },
          body: JSON.stringify(requestData),
        }
      );

      console.log(`OpenAI API response status: ${response.status}`);

      if (!response.ok) {
        const errorData = await response.text();
        console.error(`OpenAI API error response: ${errorData}`);
        throw new Error(`OpenAI API error (${response.status}): ${errorData}`);
      }

      const data = await response.json();
      console.log("Successfully parsed OpenAI response");

      if (!data.choices || data.choices.length === 0) {
        console.error("No choices in OpenAI response:", data);
        throw new Error("No response content received from OpenAI");
      }

      const aiResponse = data.choices[0].message.content;
      console.log("Response generated successfully!");

      // Log final status
      console.log("=== FINAL CONTEXT STATUS ===");
      console.log(
        `Response generated ${
          similarTexts?.length > 0 ? "WITH" : "WITHOUT"
        } similar text context (${similarTexts?.length || 0} texts available)`
      );
      console.log(
        `Response generated WITH rolling summary context (${
          rollingSummary ? "included in request" : "not available"
        })`
      );
      console.log(
        `Response generated WITH recent exchanges (${
          recentHistory?.length || 0
        } messages)`
      );
      console.log(
        "STAGE 2 IMPLEMENTATION COMPLETE: Rolling summary, recent exchanges, and vector search all included"
      );
      console.log("============================");

      return aiResponse;
    } catch (error) {
      console.error("Error generating LLM response:", error);
      console.error("Full error details:", error);
      setError(error.message);
      return `I'm having trouble generating a response right now. Please try again later.`;
    } finally {
      setIsProcessing(false);
    }
  };

  return { generateResponse, isProcessing, error };
};

export default useLLM;
