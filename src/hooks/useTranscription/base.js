// src/hooks/useTranscription/base.js

import { useState, useEffect, useRef } from "react";

/**
 * Base hook implementation with shared state and utility functions
 * Used by platform-specific implementations
 */
const createTranscriptionHook = (implementation) => {
  return () => {
    // VARIABLE EXPLANATIONS:

    // isRecording: Boolean flag indicating whether recording is currently active
    // - true when the user is actively recording audio
    // - false when idle or stopped
    const [isRecording, setIsRecording] = useState(false);

    // Track the previous recording state to detect changes
    const [prevRecordingState, setPrevRecordingState] = useState(false);

    // tempPhrase: String containing ONLY the latest/most recent transcription text
    // - Gets overwritten with each new transcription update
    // - Shows what was just transcribed in real-time
    // - Does NOT maintain history - only current value
    const [tempPhrase, setTempPhrase] = useState("");

    // fullTranscript: Array that stores ALL transcribed phrases throughout the session
    // - Each object contains the text and when it was captured
    // - Grows over time as new transcriptions come in
    // - Preserves the complete history of everything transcribed
    // - Used to generate the full transcript at the end
    const [fullTranscript, setFullTranscript] = useState([]);

    // Timing metrics for STT component
    const [sttTimingMetrics, setSttTimingMetrics] = useState({
      stopClickTime: null,
      completionTime: null,
      processingTime: null,
    });

    // Store the stop time when recording is stopped
    const stopTimeRef = useRef(null);

    // Log the transcript when recording stops
    useEffect(() => {
      // Only run when recording state changes from true to false (stopping)
      if (
        prevRecordingState === true &&
        isRecording === false &&
        fullTranscript.length > 0
      ) {
        console.log("======== COMPLETE TRANSCRIPT ========");
        console.log(`Total phrases: ${fullTranscript.length}`);

        // Log each phrase with timestamp
        fullTranscript.forEach((entry, index) => {
          const time = new Date(entry.timestamp).toLocaleTimeString();
          console.log(`[${index + 1}] [${time}] ${entry.text}`);
        });

        // Log combined text
        const combinedText = fullTranscript
          .map((entry) => entry.text)
          .join(" ");
        console.log("\nCOMBINED TRANSCRIPT:");
        console.log(combinedText);
        console.log("====================================");

        // Mark the time when processing is complete
        const completionTime = Date.now();
        setSttTimingMetrics((prev) => ({
          ...prev,
          completionTime: completionTime,
          processingTime: stopTimeRef.current
            ? completionTime - stopTimeRef.current
            : null,
        }));

        console.log(
          `STT Processing Time: ${completionTime - stopTimeRef.current}ms`
        );
      }

      // Update previous recording state
      setPrevRecordingState(isRecording);
    }, [isRecording, fullTranscript, prevRecordingState]);

    // Custom temp phrase setter that also updates the full transcript history
    const updateTempPhrase = (newPhrase) => {
      // Only add to full transcript if it's a new non-empty phrase
      if (newPhrase && newPhrase !== tempPhrase) {
        const newPhraseEntry = {
          text: newPhrase,
          timestamp: new Date().toISOString(),
        };
        setFullTranscript((currentTranscript) => [
          ...currentTranscript,
          newPhraseEntry,
        ]);
      }
      setTempPhrase(newPhrase);
    };

    // Get platform-specific implementation
    const { startRecordingImpl, stopRecordingImpl } = implementation({
      setTempPhrase: updateTempPhrase,
    });

    const startRecording = async () => {
      if (isRecording) return; // Prevent multiple recordings

      try {
        // Reset timing metrics
        setSttTimingMetrics({
          stopClickTime: null,
          completionTime: null,
          processingTime: null,
        });

        await startRecordingImpl();
        setIsRecording(true);
        console.log("Recording started");
      } catch (error) {
        console.error("Failed to start recording:", error);
      }
    };

    const stopRecording = async () => {
      if (!isRecording) return; // Only stop if recording

      try {
        // Record when stop was clicked
        const stopTime = Date.now();
        stopTimeRef.current = stopTime;
        setSttTimingMetrics((prev) => ({
          ...prev,
          stopClickTime: stopTime,
        }));

        await stopRecordingImpl();
        setIsRecording(false);
        console.log("Recording stopped at:", stopTime);
      } catch (error) {
        console.error("Failed to stop recording:", error);
      }
    };

    // Clear all recorded phrases
    const clearTranscript = () => {
      setFullTranscript([]);
      setTempPhrase("");
      console.log("Transcript cleared");
    };

    // Get the final transcript as a string
    const getFinalTranscript = () => {
      return fullTranscript.map((entry) => entry.text).join(" ");
    };

    // Return values and functions accessible to components using this hook
    return {
      isRecording, // Boolean: Is recording currently active?
      tempPhrase, // String: The most recent transcription
      fullTranscript, // Array: All transcriptions with timestamps
      startRecording, // Function: Begin recording
      stopRecording, // Function: End recording
      clearTranscript, // Function: Reset all transcription history
      getFinalTranscript, // Function: Get combined transcript as a string
      sttTimingMetrics, // Object: Timing metrics for STT processing
    };
  };
};

export default createTranscriptionHook;
