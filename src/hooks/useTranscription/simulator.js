// src/hooks/useTranscription/simulator.js
import { useRef } from "react";
import createTranscriptionHook from "./base";

// Simulator-specific implementation that generates fake transcriptions
const simulatorImplementation = ({ setTempPhrase }) => {
  // Store timer reference for cleanup
  const transcriptionTimerRef = useRef(null);

  // Sample phrases that will be used for simulating transcription
  const samplePhrases = [
    "Welcome to the simulated transcription service.",
    "This is a test of the automated transcription system.",
    "No actual microphone or speech recognition is being used.",
    "Each phrase appears as if it were transcribed in real-time.",
    "You can use this for testing the app without actual audio input.",
    "The transcript history is still being built normally in the background.",
    "All of the hook's functions work the same way as with real transcription.",
    "Try stopping and starting the recording to see how it behaves.",
    "Each time you record, you'll get a different sequence of phrases.",
    "This simulated version can be useful during development and testing.",
  ];

  const startRecordingImpl = async () => {
    // Start generating simulated transcriptions
    let phraseIndex = 0;

    // Send the first phrase immediately
    setTempPhrase(samplePhrases[0]);

    // Set up timer to periodically send new phrases
    transcriptionTimerRef.current = setInterval(() => {
      // Move to next phrase, wrapping around if needed
      phraseIndex = (phraseIndex + 1) % samplePhrases.length;

      // Send new phrase
      setTempPhrase(samplePhrases[phraseIndex]);
    }, 3000); // New phrase every 3 seconds

    return true;
  };

  const stopRecordingImpl = async () => {
    // Stop simulating transcriptions
    if (transcriptionTimerRef.current) {
      clearInterval(transcriptionTimerRef.current);
      transcriptionTimerRef.current = null;
    }

    return true;
  };

  return { startRecordingImpl, stopRecordingImpl };
};

// Create the simulator-specific hook using the base implementation
export default createTranscriptionHook(simulatorImplementation);
