// src/hooks/useRecordingState.js
import { useState, useRef } from 'react';
import { Alert } from 'react-native';
import { createTimingEntry, updateWithLLMData, updateWithTTSData } from '../utils/timingUtils';
import { combineTranscript } from '../utils/formatUtils';

/**
 * Custom hook for managing recording state and handling speech pipeline
 * @param {Object} transcription - useTranscription hook instance
 * @param {Object} llm - useLLM hook instance
 * @param {Object} tts - useTextToSpeech hook instance
 * @returns {Object} Recording state and handlers
 */
const useRecordingState = (transcription, llm, tts) => {
  const { startRecording, stopRecording, clearTranscript, fullTranscript } = transcription;
  const { generateResponse, isProcessing } = llm;
  const { speakText, stopSpeaking, isLoading } = tts;
  
  const [lastSpokenText, setLastSpokenText] = useState("");
  const [debugMode, setDebugMode] = useState(true);
  const [autoResponse, setAutoResponse] = useState(true);
  const [aiResponse, setAiResponse] = useState("");
  const [currentCharacter, setCurrentCharacter] = useState("Game Master");
  const [timingStats, setTimingStats] = useState([]);

  // Timing references
  const sttStartTimeRef = useRef(0);
  const sttEndTimeRef = useRef(0);
  const llmStartTimeRef = useRef(0);
  const llmEndTimeRef = useRef(0);
  const ttsStartTimeRef = useRef(0);
  const ttsMeasurementInProgressRef = useRef(false);

  /**
   * Handles start recording button press
   */
  const handleStartRecording = () => {
    console.log("Starting recording");
    stopSpeaking(); // Stop any ongoing speech
    startRecording();
  };

  /**
   * Handles stop recording button press and initiates processing pipeline
   */
  const handleStopRecording = async () => {
    console.log("Stopping recording");
    
    // Start STT timer precisely when recording stops
    sttStartTimeRef.current = Date.now();
    await stopRecording();
    
    // Wait a moment for the transcript to update
    setTimeout(async () => {
      processTranscript();
    }, 500);
  };

  /**
   * Processes the transcript after recording stops
   */
  const processTranscript = async () => {
    // Get the combined transcript
    const combinedText = combineTranscript(fullTranscript);
    
    // STT ends exactly when we get the transcript and are ready to pass it on
    sttEndTimeRef.current = Date.now();
    
    // Calculate precise STT duration
    const sttDuration = sttEndTimeRef.current - sttStartTimeRef.current;
    console.log(`Transcript ready: "${combinedText}"`);
    console.log(`STT duration: ${sttDuration}ms (stop → transcript ready)`);
    
    // Create new timing entry
    const newTiming = createTimingEntry(
      timingStats.length + 1,
      combinedText,
      sttDuration
    );
    
    // Add the initial timing entry with just STT data
    setTimingStats(prev => [...prev, newTiming]);
    
    if (combinedText && combinedText !== lastSpokenText) {
      setLastSpokenText(combinedText);
      
      if (autoResponse) {
        try {
          // LLM starts precisely when we pass the transcript to it
          llmStartTimeRef.current = Date.now();
          console.log("Passing transcript to LLM");
          
          // Send to LLM for processing
          const useCharacter = currentCharacter !== "Game Master" ? currentCharacter : null;
          const response = await generateResponse(combinedText, useCharacter);
          
          // LLM ends precisely when we get the response and are ready to pass it to TTS
          llmEndTimeRef.current = Date.now();
          
          // Calculate precise LLM duration - only the time spent in LLM processing
          const llmDuration = llmEndTimeRef.current - llmStartTimeRef.current;
          console.log(`LLM duration: ${llmDuration}ms (LLM processing only)`);
          console.log("LLM response received, ready for TTS");
          
          // Set response for display
          setAiResponse(response);
          
          // Update timing stats with precise LLM duration
          setTimingStats(prev => {
            const updated = [...prev];
            const latest = updated[updated.length - 1];
            const updatedEntry = updateWithLLMData(latest, llmDuration, response);
            updated[updated.length - 1] = updatedEntry;
            return updated;
          });
          
          // TTS starts precisely when we pass the response to it
          ttsStartTimeRef.current = Date.now();
          ttsMeasurementInProgressRef.current = true;
          console.log(`Passing response to TTS: "${response.substring(0, 50)}${response.length > 50 ? '...' : ''}"`);
          
          // Speak the response
          await speakText(response);
          
          // TTS timing will be updated via the segmentStats effect
        } catch (error) {
          console.error("Error in LLM processing:", error);
          Alert.alert("Error", "Failed to generate AI response. Please try again.");
        }
      } else if (debugMode && !autoResponse) {
        // In debug mode without auto-response, just speak the transcript back
        console.log(`Speaking transcript directly`);
        
        // Skip LLM, go straight to TTS
        // TTS starts precisely when we pass text to it
        ttsStartTimeRef.current = Date.now();
        ttsMeasurementInProgressRef.current = true;
        
        // Speak the transcript
        await speakText(combinedText);
      }
    } else {
      console.log("No new transcript to process");
    }
  };

  /**
   * Handles manual speak response button
   */
  const handleSpeakResponse = () => {
    if (aiResponse) {
      console.log(`Speaking AI response manually`);
      
      // Start TTS timer
      ttsStartTimeRef.current = Date.now();
      ttsMeasurementInProgressRef.current = true;
      
      speakText(aiResponse);
    } else {
      console.log("No AI response to speak");
      Alert.alert("No Response", "There is no AI response to speak yet.");
    }
  };
  
  /**
   * Handles speaking the transcript directly
   */
  const handleSpeakTranscript = () => {
    if (fullTranscript.length > 0) {
      const combinedText = combineTranscript(fullTranscript);
      
      console.log(`Speaking transcript manually`);
      
      // Start TTS timer
      ttsStartTimeRef.current = Date.now();
      ttsMeasurementInProgressRef.current = true;
      
      speakText(combinedText);
    } else {
      console.log("No transcript to speak");
      Alert.alert("No Transcript", "Please record something first before speaking.");
    }
  };
  
  /**
   * Tests the LLM response generation
   */
  const handleTestLLM = async () => {
    try {
      const testPrompt = "Tell me a brief story about a wizard.";
      console.log("Testing LLM with prompt:", testPrompt);
      
      // Start LLM timer
      const testLlmStart = Date.now();
      
      const response = await generateResponse(testPrompt, currentCharacter);
      
      // Calculate duration
      const duration = Date.now() - testLlmStart;
      
      setAiResponse(response);
      
      Alert.alert("LLM Test Response", `Response generated in ${duration}ms:\n\n${response}`);
    } catch (error) {
      console.error("LLM test error:", error);
      Alert.alert("LLM Test Error", error.message || "Failed to generate test response");
    }
  };
  
  /**
   * Tests the TTS functionality
   */
  const handleTestTTS = async () => {
    console.log("Testing TTS API");
    
    // Start TTS timer
    ttsStartTimeRef.current = Date.now();
    ttsMeasurementInProgressRef.current = true;
    
    await speakText("This is a test of the text to speech system with low latency.");
  };

  /**
   * Updates TTS timing when segment stats are available
   * @param {Array} segmentStats - TTS segment statistics
   */
  const updateTTSTiming = (segmentStats) => {
    if (segmentStats.length > 0 && ttsMeasurementInProgressRef.current) {
      // The first segment's playbackDelay represents the time to first audio
      const firstSegmentDelay = segmentStats[0].playbackDelay;
      
      if (firstSegmentDelay > 0) {
        // Update timing stats with TTS duration
        setTimingStats(prev => {
          if (prev.length === 0) return prev;
          
          const updated = [...prev];
          const latest = updated[updated.length - 1];
          updated[updated.length - 1] = updateWithTTSData(latest, firstSegmentDelay);
          return updated;
        });
        
        ttsMeasurementInProgressRef.current = false;
      }
    }
  };

  /**
   * Toggles debug mode
   */
  const toggleDebugMode = () => {
    setDebugMode(prevMode => !prevMode);
  };
  
  /**
   * Toggles auto-response mode
   */
  const toggleAutoResponse = () => {
    setAutoResponse(prev => !prev);
  };
  
  /**
   * Handles character selection
   * @param {number} index - Index of selected character
   */
  const handleCharacterChange = (index) => {
    setCurrentCharacter(characterOptions[index]);
    console.log(`Character changed to: ${characterOptions[index]}`);
  };
  
  /**
   * Clears timing statistics
   */
  const clearTimingStats = () => {
    setTimingStats([]);
  };

  // Available character options
  const characterOptions = [
    "Game Master",
    "Snaggletooth McGee",
    "Jardoth the Elder",
    "Ragnar Bloodfury"
  ];

  return {
    // State
    debugMode,
    autoResponse,
    currentCharacter,
    aiResponse,
    timingStats,
    lastSpokenText,
    ttsMeasurementInProgressRef,
    
    // References
    sttStartTimeRef,
    sttEndTimeRef,
    llmStartTimeRef,
    llmEndTimeRef,
    ttsStartTimeRef,
    
    // Character options
    characterOptions,
    
    // Handlers
    handleStartRecording,
    handleStopRecording,
    handleSpeakResponse,
    handleSpeakTranscript,
    handleTestLLM,
    handleTestTTS,
    toggleDebugMode,
    toggleAutoResponse,
    handleCharacterChange,
    clearTimingStats,
    updateTTSTiming
  };
};

export default useRecordingState;