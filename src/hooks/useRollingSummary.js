// src/hooks/useRollingSummary.js

import { useState, useEffect, useCallback } from "react";
import conversationController from "../controllers/ConversationController";
import RollingSummaryController from "../controllers/RollingSummaryController";

/**
 * Custom hook to manage rolling summary state and generation
 * Handles pending state and provides the most recent summary
 */
const useRollingSummary = () => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [lastSummary, setLastSummary] = useState("");
  const [error, setError] = useState(null);
  const [lastUpdateTime, setLastUpdateTime] = useState(null);
  const [forceRegenerate, setForceRegenerate] = useState(false);

  // Load initial summary on mount
  useEffect(() => {
    console.log("=== useRollingSummary hook mounted ===");
    const initialSummary = conversationController.getRollingSummaryText();
    console.log("Initial summary loaded:", initialSummary);
    console.log(
      "Initial summary length:",
      initialSummary ? initialSummary.length : 0
    );
    if (initialSummary) {
      setLastSummary(initialSummary);
      setLastUpdateTime(new Date());
      console.log("Set initial lastSummary state");
    } else {
      console.log("No initial summary available");
    }

    // Check controller settings
    const config = conversationController.getRollingSummaryConfig();
    console.log("Summary controller config:", config);

    return () => {
      console.log("=== useRollingSummary hook unmounting ===");
    };
  }, []);

  /**
   * Manually trigger a summary generation
   * @param {boolean} force - Whether to force generation regardless of history length
   * @returns {Promise<string>} The new summary or last available summary if generation fails
   */
  const generateSummary = useCallback(
    async (force = false) => {
      console.log("=== generateSummary called ===");
      console.log("Force generation:", force);

      if (isGenerating) {
        console.log(
          "Summary generation already in progress, using existing summary"
        );
        return lastSummary;
      }

      try {
        console.log("Setting isGenerating to true");
        setIsGenerating(true);
        setError(null);

        console.log("Attempting to regenerate rolling summary...");
        const historyLength =
          conversationController.getConversationHistory().length;
        console.log("Current conversation history length:", historyLength);

        // If history isn't long enough, but force is true, add dummy messages to meet the threshold
        if (
          force &&
          historyLength < RollingSummaryController.DEFAULT_SUMMARY_INTERVAL
        ) {
          console.log("Force generating summary despite short history");
          const neededMessages =
            RollingSummaryController.DEFAULT_SUMMARY_INTERVAL -
            historyLength +
            1;
          console.log(
            `Adding ${neededMessages} dummy messages to meet threshold`
          );

          for (let i = 0; i < neededMessages; i++) {
            conversationController.addUserMessage(
              `Dummy message for forced summary generation ${i + 1}`
            );
          }
        }

        const result = await conversationController.regenerateRollingSummary();
        console.log("regenerateRollingSummary result:", result);

        if (result.error) {
          console.warn("Error generating summary:", result.error);
          setError(result.error);
          return lastSummary;
        }

        if (result.updated) {
          console.log(
            "Setting new summary, length:",
            result.summary ? result.summary.length : 0
          );
          setLastSummary(result.summary || "");
          setLastUpdateTime(new Date());
          console.log("Generated new rolling summary:", result.summary);
          return result.summary || "";
        } else {
          console.log("Summary unchanged (similar to previous)");
          return lastSummary;
        }
      } catch (err) {
        console.error("Failed to generate summary:", err);
        console.error("Error stack:", err.stack);
        setError(err.message);
        return lastSummary;
      } finally {
        console.log("Setting isGenerating to false");
        setIsGenerating(false);
      }
    },
    [isGenerating, lastSummary]
  );

  /**
   * Get the appropriate summary for LLM context
   * @returns {string} The most recent summary or empty string if none available
   */
  const getSummaryForLLM = useCallback(() => {
    // If we're generating a new summary but need to send an immediate response,
    // just use the last available summary
    if (isGenerating) {
      console.log(
        "Summary generation in progress, using last available summary"
      );
    }
    return lastSummary || "";
  }, [lastSummary, isGenerating]);

  /**
   * Process a new message and update the summary if necessary
   * @param {string} message - The new message to process
   * @param {boolean} force - Whether to force generation regardless of history length
   * @returns {Object} The result of the update operation
   */
  const processNewMessage = useCallback(
    async (message, force = false) => {
      console.log("=== processNewMessage called ===");
      console.log("Message:", message);
      console.log("Force:", force);

      if (isGenerating) {
        console.log(
          "Summary already generating, queueing update for next cycle"
        );
        return { summary: lastSummary, isGenerating: true };
      }

      try {
        console.log("Processing new message for summary");
        const currentSummary = conversationController.getRollingSummaryText();
        console.log("Current controller summary:", currentSummary);
        console.log("Last summary in state:", lastSummary);

        const hasChanged = currentSummary !== lastSummary;
        console.log("Has summary changed?", hasChanged);

        if (hasChanged) {
          console.log("Summary changed, updating state");
          setLastSummary(currentSummary || "");
          setLastUpdateTime(new Date());
          console.log("Rolling summary has been updated:", currentSummary);
          return {
            summary: currentSummary || "",
            updated: true,
            isGenerating: false,
          };
        }

        // If force is true, generate summary regardless of history length
        if (force) {
          console.log(
            "Force flag is true, generating summary regardless of conditions"
          );
          return await generateSummary(true).then((summary) => ({
            summary,
            updated: true,
            isGenerating: false,
          }));
        }

        const historyLength =
          conversationController.getConversationHistory().length;
        const summaryInterval =
          conversationController.rollingSummaryController.summaryInterval || 30;

        console.log("History length:", historyLength);
        console.log("Summary interval:", summaryInterval);
        console.log("History % 5:", historyLength % 5);
        console.log(
          "Should check for regeneration?",
          historyLength % 5 === 0 && historyLength >= summaryInterval
        );

        if (historyLength % 5 === 0 && historyLength >= summaryInterval) {
          console.log("Checking if summary needs regeneration...");
          console.log("Setting isGenerating to true");
          setIsGenerating(true);

          console.log("Calling regenerateRollingSummary");
          const result =
            await conversationController.regenerateRollingSummary();
          console.log("regenerateRollingSummary result:", result);

          if (result.updated) {
            console.log("Summary was updated, updating state");
            setLastSummary(result.summary || "");
            setLastUpdateTime(new Date());
            console.log("Generated new rolling summary:", result.summary);
            return {
              summary: result.summary || "",
              updated: true,
              isGenerating: false,
            };
          } else {
            console.log("Summary was not updated");
          }
        } else {
          console.log("Not time to regenerate summary yet");
        }

        return {
          summary: lastSummary,
          updated: false,
          isGenerating: false,
        };
      } catch (err) {
        console.error("Error processing message for summary:", err);
        console.error("Error stack:", err.stack);
        setError(err.message);
        return {
          summary: lastSummary,
          error: err.message,
          isGenerating: false,
        };
      } finally {
        console.log("Setting isGenerating to false");
        setIsGenerating(false);
      }
    },
    [isGenerating, lastSummary, generateSummary]
  );

  return {
    isGenerating,
    lastSummary,
    lastUpdateTime,
    error,
    generateSummary,
    getSummaryForLLM,
    processNewMessage,
  };
};

export default useRollingSummary;
