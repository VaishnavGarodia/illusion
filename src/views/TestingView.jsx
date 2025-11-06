// src/views/TestingView.jsx
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  StyleSheet,
  Text,
  ScrollView,
  Alert,
  Switch,
  Image,
  TouchableOpacity,
  SafeAreaView,
} from "react-native";
import RecordButton from "../components/RecordButton";
import TranscriptView from "../components/TranscriptView";
import useTranscription from "../hooks/useTranscription/index";
import useTextToSpeech from "../hooks/useTextToSpeech";
import useMemoryLLM from "../hooks/useMemoryLLM"; // Using the memory-based hook
import UPDATED_CHARACTER_DATA from "../data/updatedCharacters"; // Using updated character data
import conversationController from "../controllers/ConversationController";
import MemoryDiagnostics from "../components/MemoryDiagnostics"; // Memory diagnostics component
import RollingSummaryDisplay from "../components/RollingSummaryDisplay";

const TestingView = ({ onExit }) => {
  const {
    isRecording,
    tempPhrase,
    fullTranscript,
    startRecording,
    stopRecording,
    clearTranscript,
  } = useTranscription();
  const {
    speakText,
    stopSpeaking,
    testElevenLabs,
    isLoading,
    error: ttsError,
    segmentStats,
    isSpeaking,
  } = useTextToSpeech();
  const {
    generateResponse,
    isProcessing,
    error: llmError,
    memoryUpdates,
  } = useMemoryLLM();

  const [lastSpokenText, setLastSpokenText] = useState("");
  const [debugMode, setDebugMode] = useState(true);
  const [autoResponse, setAutoResponse] = useState(true);
  const [currentCharacter, setCurrentCharacter] = useState("Game Master");
  const [aiResponse, setAiResponse] = useState("");
  const [messages, setMessages] = useState([]);
  const [showMemoryDiagnostics, setShowMemoryDiagnostics] = useState(false);

  // Timing information tracking
  const [timingStats, setTimingStats] = useState([]);

  // These track the exact handoff points between components
  const sttStartTimeRef = useRef(0); // When stop recording is pressed
  const sttEndTimeRef = useRef(0); // When transcript is passed to LLM
  const llmStartTimeRef = useRef(0); // When LLM receives the transcript
  const llmEndTimeRef = useRef(0); // When LLM passes response to TTS
  const ttsStartTimeRef = useRef(0); // When TTS receives text to speak
  const ttsMeasurementInProgressRef = useRef(false);
  const scrollViewRef = useRef(null);

  // Add a ref to track if summary generation is in progress and pending operations
  const summaryGenerationRef = useRef(false);
  const summaryCancelTokenRef = useRef(null);

  // State for the independent summary
  const [independentSummaryText, setIndependentSummaryText] = useState("");
  const [isIndependentSummaryGenerating, setIsIndependentSummaryGenerating] =
    useState(false);

  // Find the current character data object
  const currentCharacterData =
    UPDATED_CHARACTER_DATA.find((char) => char.name === currentCharacter) ||
    UPDATED_CHARACTER_DATA[0];

  // Initialize conversation controller
  useEffect(() => {
    const initController = async () => {
      await conversationController.initialize();

      // Disable rolling summary by default
      conversationController.setRollingSummaryEnabled(false);

      // Set the active character from state
      if (currentCharacterData) {
        conversationController.setActiveCharacter(currentCharacterData);

        // Load history if any
        const history = conversationController.getConversationHistory();
        if (history.length > 0) {
          setMessages(history);

          // Set AI response to last character message for display if available
          const lastCharacterMessage = history
            .filter((m) => m.sender === "character")
            .pop();
          if (lastCharacterMessage) {
            setAiResponse(lastCharacterMessage.text);
          }
        }
      }
    };

    initController();

    return () => {
      console.log("TestingView unmounted");
      stopSpeaking();

      // Cancel any ongoing summary generation when component unmounts
      if (summaryCancelTokenRef.current) {
        summaryCancelTokenRef.current = true;
      }
    };
  }, []);

  // Watch for character changes
  useEffect(() => {
    if (currentCharacterData) {
      // If there's an ongoing summary generation, cancel it
      if (summaryCancelTokenRef.current) {
        summaryCancelTokenRef.current = true;
      }

      conversationController.setActiveCharacter(currentCharacterData);

      // Load conversation for this character
      const history = conversationController.getConversationHistory();
      setMessages(history);

      // Set AI response to last character message for display if available
      const lastCharacterMessage = history
        .filter((m) => m.sender === "character")
        .pop();
      if (lastCharacterMessage) {
        setAiResponse(lastCharacterMessage.text);
      } else {
        setAiResponse("");
      }

      // Apply initial state if available with the new memory system
      if (currentCharacterData.initialState) {
        // Apply initial state configurations
        Object.entries(currentCharacterData.initialState).forEach(
          ([key, value]) => {
            conversationController.recordStateChange(key, value);
          }
        );
      }

      // Apply initial injuries if provided
      if (
        currentCharacterData.injuries &&
        currentCharacterData.injuries.length > 0
      ) {
        currentCharacterData.injuries.forEach((injury) => {
          conversationController.recordStateChange("injury", injury, false);
        });
      }

      // Apply initial significant events if provided
      if (
        currentCharacterData.significantEvents &&
        currentCharacterData.significantEvents.length > 0
      ) {
        currentCharacterData.significantEvents.forEach((event) => {
          conversationController.recordStateChange("event", event, false);
        });
      }

      // Trigger a new summary generation for the changed character
      if (conversationController.useRollingSummary) {
        generateSummaryIndependently();
      }
    }
  }, [currentCharacter]);

  // Watch for segmentStats updates to update TTS timing
  useEffect(() => {
    // This effect runs whenever segmentStats changes (i.e., when TTS segments start playing)
    if (segmentStats.length > 0 && ttsMeasurementInProgressRef.current) {
      // The first segment's playbackDelay tells us how long it took from sending text to first audio
      const firstSegmentDelay = segmentStats[0].playbackDelay;

      console.log(`TTS playback delay detected: ${firstSegmentDelay}ms`);

      // Only update if we have a valid delay value
      if (firstSegmentDelay > 0) {
        // Update timing stats with the playback delay as TTS duration
        setTimingStats((prev) => {
          if (prev.length === 0) return prev;

          const updated = [...prev];
          const latest = updated[updated.length - 1];

          // Update the TTS duration
          latest.ttsDuration = firstSegmentDelay;

          // Recalculate total latency as the sum of all three components
          latest.totalLatency =
            latest.sttDuration + (latest.llmDuration || 0) + firstSegmentDelay;

          return updated;
        });

        // Mark measurement as complete now that we've updated the timing
        ttsMeasurementInProgressRef.current = false;
      }
    }
  }, [segmentStats]);

  // Watch for changes in the messages array to update the summary (if enabled)
  useEffect(() => {
    // Only update if there are messages in the conversation and rolling summary is enabled
    if (messages.length > 0 && conversationController.useRollingSummary) {
      generateSummaryIndependently();
    }
  }, [messages.length]);

  // Start recording
  const handleStartRecording = () => {
    console.log("Starting recording");
    stopSpeaking(); // Stop any ongoing speech
    clearTranscript(); // Clear previous transcript before starting new recording
    startRecording();
  };

  // Handle recording stop and process with LLM
  const handleStopRecording = async () => {
    console.log("Stopping recording");

    // Start STT timer precisely when recording stops
    sttStartTimeRef.current = Date.now();
    await stopRecording();

    // Wait a moment for the transcript to update
    setTimeout(async () => {
      // Get the combined transcript
      const combinedText = fullTranscript.map((entry) => entry.text).join(" ");

      // STT ends exactly when we get the transcript and are ready to pass it on
      sttEndTimeRef.current = Date.now();

      // Calculate precise STT duration - from button press to transcript ready
      const sttDuration = sttEndTimeRef.current - sttStartTimeRef.current;
      console.log(`Transcript ready: "${combinedText}"`);
      console.log(`STT duration: ${sttDuration}ms (stop → transcript ready)`);

      // Create new timing entry
      const newTiming = {
        id: timingStats.length + 1,
        timestamp: new Date().toLocaleTimeString(),
        transcript: combinedText,
        sttDuration: sttDuration,
        llmDuration: 0,
        ttsDuration: 0,
        totalLatency: 0,
        response: "",
      };

      // Add the initial timing entry with just STT data
      setTimingStats((prev) => [...prev, newTiming]);

      if (combinedText && combinedText !== lastSpokenText) {
        setLastSpokenText(combinedText);

        // Cancel any ongoing summary generation before adding new messages
        if (summaryCancelTokenRef.current) {
          summaryCancelTokenRef.current = true;
        }

        // Add user message to conversation controller
        conversationController.addUserMessage(combinedText);
        setMessages(conversationController.getConversationHistory());

        // Update our independent summary if enabled
        if (conversationController.useRollingSummary) {
          generateSummaryIndependently();
        }

        if (autoResponse) {
          try {
            // LLM starts precisely when we pass the transcript to it
            llmStartTimeRef.current = Date.now();
            console.log("Passing transcript to LLM");

            // Send to LLM for processing with the memory-based system
            const response = await generateResponse(
              combinedText,
              currentCharacterData
            );

            // LLM ends precisely when we get the response and are ready to pass it to TTS
            llmEndTimeRef.current = Date.now();

            // Calculate precise LLM duration - only the time spent in LLM processing
            const llmDuration = llmEndTimeRef.current - llmStartTimeRef.current;
            console.log(`LLM duration: ${llmDuration}ms (LLM processing only)`);
            console.log("LLM response received, ready for TTS");

            // Set response for display
            setAiResponse(response);

            // Add AI response to conversation controller
            conversationController.addAIResponse(response);
            setMessages(conversationController.getConversationHistory());

            // Update our independent summary if enabled
            if (conversationController.useRollingSummary) {
              generateSummaryIndependently();
            }

            // Update timing stats with precise LLM duration
            setTimingStats((prev) => {
              const updated = [...prev];
              const latest = updated[updated.length - 1];
              latest.llmDuration = llmDuration;
              latest.response = response;
              return updated;
            });

            // TTS starts precisely when we pass the response to it
            ttsStartTimeRef.current = Date.now();
            ttsMeasurementInProgressRef.current = true;
            console.log(
              `Passing response to TTS: "${response.substring(0, 50)}${
                response.length > 50 ? "..." : ""
              }"`
            );

            // Clean up response for TTS (remove text between asterisks)
            const cleanedResponse = response.replace(/\*[^*]*\*/g, "");

            // Speak the response with the character's voice ID
            await speakText(cleanedResponse, currentCharacterData.voiceId);

            // TTS timing will be updated via the segmentStats effect
          } catch (error) {
            console.error("Error in LLM processing:", error);
            Alert.alert(
              "Error",
              "Failed to generate AI response. Please try again."
            );
          }
        } else if (debugMode && !autoResponse) {
          // In debug mode without auto-response, just speak the transcript back
          console.log(`Speaking transcript directly`);

          // Skip LLM, go straight to TTS
          // TTS starts precisely when we pass text to it
          ttsStartTimeRef.current = Date.now();
          ttsMeasurementInProgressRef.current = true;

          // Speak the transcript with the character's voice ID
          await speakText(combinedText, currentCharacterData.voiceId);
        }
      } else {
        console.log("No new transcript to process");
      }
    }, 500);
  };

  // Handle manual speak response button
  const handleSpeakResponse = () => {
    if (aiResponse) {
      console.log(`Speaking AI response manually`);

      // Start TTS timer
      ttsStartTimeRef.current = Date.now();
      ttsMeasurementInProgressRef.current = true;

      // Clean up response for TTS (remove text between asterisks)
      const cleanedResponse = aiResponse.replace(/\*[^*]*\*/g, "");

      // Speak with the character's voice ID
      speakText(cleanedResponse, currentCharacterData.voiceId);
    } else {
      console.log("No AI response to speak");
      Alert.alert("No Response", "There is no AI response to speak yet.");
    }
  };

  // Test direct transcript speaking
  const handleSpeakTranscript = () => {
    if (fullTranscript.length > 0) {
      const combinedText = fullTranscript.map((entry) => entry.text).join(" ");

      console.log(`Speaking transcript manually`);

      // Start TTS timer
      ttsStartTimeRef.current = Date.now();
      ttsMeasurementInProgressRef.current = true;

      // Speak with the character's voice ID
      speakText(combinedText, currentCharacterData.voiceId);
    } else {
      console.log("No transcript to speak");
      Alert.alert(
        "No Transcript",
        "Please record something first before speaking."
      );
    }
  };

  // Test LLM response generation
  const handleTestLLM = async () => {
    try {
      const testPrompt = "Tell me a brief story about a wizard.";
      console.log("Testing LLM with prompt:", testPrompt);

      // Start LLM timer
      const testLlmStart = Date.now();

      // Use the character's prompt for the test
      const response = await generateResponse(testPrompt, currentCharacterData);

      // Calculate duration
      const duration = Date.now() - testLlmStart;

      setAiResponse(response);

      Alert.alert(
        "LLM Test Response",
        `Response generated in ${duration}ms:\n\n${response}`
      );
    } catch (error) {
      console.error("LLM test error:", error);
      Alert.alert(
        "LLM Test Error",
        error.message || "Failed to generate test response"
      );
    }
  };

  // Test ElevenLabs API connection
  const handleTestElevenLabs = async () => {
    console.log("Testing ElevenLabs API connection");

    // Start TTS timer
    ttsStartTimeRef.current = Date.now();
    ttsMeasurementInProgressRef.current = true;

    // Test with the character's voice ID
    await testElevenLabs(currentCharacterData.voiceId);
  };

  // Toggle debug mode
  const toggleDebugMode = () => {
    setDebugMode((prevMode) => !prevMode);
  };

  // Toggle auto-response mode
  const toggleAutoResponse = () => {
    setAutoResponse((prev) => !prev);
  };

  // Handle character selection
  const handleCharacterChange = (characterName) => {
    setCurrentCharacter(characterName);
    console.log(`Character changed to: ${characterName}`);
  };

  // Format time for display
  const formatTime = (ms) => {
    return `${ms.toFixed(0)}ms`;
  };

  // Clear timing stats
  const clearTimingStats = () => {
    setTimingStats([]);
  };

  // Clear conversation history
  const clearConversation = () => {
    Alert.alert(
      "Clear Conversation",
      "Are you sure you want to clear the conversation history with this character?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: () => {
            // Cancel any ongoing summary generation
            if (summaryCancelTokenRef.current) {
              summaryCancelTokenRef.current = true;
            }

            // Clear conversation in the controller
            conversationController.clearConversation();

            // Clear UI state
            setMessages([]);
            setAiResponse("");
            setIndependentSummaryText(""); // Clear the rolling summary text
            setIsIndependentSummaryGenerating(false); // Reset the generating state

            // Reset refs
            summaryGenerationRef.current = false;
            summaryCancelTokenRef.current = null;
          },
        },
      ]
    );
  };

  // Toggle memory diagnostics view
  const toggleMemoryDiagnostics = () => {
    setShowMemoryDiagnostics((prev) => !prev);
  };

  // Toggle rolling summary feature
  const toggleRollingSummary = () => {
    const newValue = !conversationController.useRollingSummary;
    conversationController.setRollingSummaryEnabled(newValue);

    if (newValue && messages.length > 0) {
      // If enabling and we have messages, generate a summary
      generateSummaryIndependently();
    }

    // Force update by setting the state to refresh
    setCurrentCharacter((prev) => prev);
  };

  // Function to generate summary independently (only if rolling summary is enabled)
  const generateSummaryIndependently = async () => {
    // Exit if rolling summary is disabled
    if (!conversationController.useRollingSummary) {
      setIndependentSummaryText("Rolling summary is disabled");
      return;
    }

    // If already generating, don't start a new one
    if (summaryGenerationRef.current) {
      console.log("Summary generation already in progress, skipping...");
      return;
    }

    // Set flags to indicate generation is starting
    summaryGenerationRef.current = true;
    setIsIndependentSummaryGenerating(true);

    // Create a new cancel token
    summaryCancelTokenRef.current = false;
    const myCancelToken = summaryCancelTokenRef.current;

    try {
      // Get summary from conversation controller
      const summary = conversationController.getRollingSummaryText();

      // If this request was canceled, exit early
      if (summaryCancelTokenRef.current === true) {
        console.log("Summary generation was canceled");
        return;
      }

      // If no summary is available, generate a default one
      if (!summary) {
        // Use setTimeout to add a slight delay and make UI feedback more visible
        setTimeout(() => {
          // Check if operation was canceled during timeout
          if (myCancelToken === summaryCancelTokenRef.current) {
            setIndependentSummaryText(
              "Start talking to generate a conversation summary."
            );
            setIsIndependentSummaryGenerating(false);
            summaryGenerationRef.current = false;
          }
        }, 1000);
      } else {
        // If this request was canceled, exit early
        if (summaryCancelTokenRef.current === true) {
          console.log("Summary generation was canceled");
          return;
        }

        setIndependentSummaryText(summary);
        setIsIndependentSummaryGenerating(false);
        summaryGenerationRef.current = false;
      }
    } catch (error) {
      console.error("Error generating summary:", error);

      // Only update state if this operation wasn't canceled
      if (myCancelToken === summaryCancelTokenRef.current) {
        setIndependentSummaryText("Error generating summary.");
        setIsIndependentSummaryGenerating(false);
        summaryGenerationRef.current = false;
      }
    }
  };

  // Get the character's current attitude from memory system
  const getCharacterAttitude = () => {
    if (!currentCharacterData) return "Unknown";

    const memory =
      conversationController.characterMemory?.[currentCharacterData.name];
    return memory?.relationship?.attitude || "Neutral";
  };

  // Get color for the character's attitude
  const getAttitudeColor = (attitude) => {
    if (!attitude) return "#888"; // Neutral gray

    // Map attitudes to colors
    const attitudeColors = {
      Hostile: "#e74c3c", // Red
      Unfriendly: "#e67e22", // Orange
      Cautious: "#f1c40f", // Yellow
      Neutral: "#3498db", // Blue
      Friendly: "#2ecc71", // Green
      Trusting: "#27ae60", // Dark Green
      Loyal: "#1abc9c", // Teal
    };

    // Check for exact matches
    if (attitudeColors[attitude]) return attitudeColors[attitude];

    // Check for partial matches
    for (const [key, color] of Object.entries(attitudeColors)) {
      if (attitude.toLowerCase().includes(key.toLowerCase())) {
        return color;
      }
    }

    return "#3498db"; // Default to blue
  };

  // Update the Exit button to use a safe navigation handler
  const handleExitButtonPress = () => {
    console.log("Exit button pressed in TestingView");
    try {
      // Make sure to stop any ongoing audio
      stopSpeaking();
      console.log("Using onExit to navigate back from TestingView");
      // Use the onExit function passed from App.jsx
      onExit();
    } catch (error) {
      console.error("Navigation error in TestingView:", error);
      // Try again with a small delay if it fails
      setTimeout(() => {
        try {
          onExit && onExit();
        } catch (e) {
          console.error("Final fallback navigation failed in TestingView:", e);
        }
      }, 100);
    }
  };

  return (
    <SafeAreaView style={tailwindStyles.safeArea}>
      <ScrollView
        style={tailwindStyles.container}
        contentContainerStyle={tailwindStyles.contentContainer}
        ref={scrollViewRef}
      >
        {/* Header Area */}
        <View style={tailwindStyles.header}>
          <Text style={tailwindStyles.headerTitle}>Illusionary</Text>
          <View style={tailwindStyles.debugToggle}>
            <Text style={tailwindStyles.debugLabel}>Debug</Text>
            <Switch
              value={debugMode}
              onValueChange={toggleDebugMode}
              trackColor={{ false: "#767577", true: "#E17055" }}
              thumbColor={debugMode ? "#fff" : "#f4f3f4"}
            />
          </View>
        </View>

        {/* Character Display */}
        <View style={tailwindStyles.characterContainer}>
          <Image
            source={{ uri: currentCharacterData.image }}
            style={tailwindStyles.characterImage}
          />
          <Text style={tailwindStyles.characterName}>{currentCharacter}</Text>
        </View>

        {/* Character Attitude Indicator Using Memory System */}
        <View style={tailwindStyles.attitudeContainer}>
          <Text style={tailwindStyles.attitudeLabel}>
            Current Attitude: {getCharacterAttitude()}
          </Text>
          <View style={tailwindStyles.attitudeBar}>
            <View
              style={[
                tailwindStyles.attitudeFill,
                {
                  backgroundColor: getAttitudeColor(getCharacterAttitude()),
                  width: "60%", // This could be dynamic based on attitude strength
                },
              ]}
            />
          </View>
        </View>

        {/* Mode and Options */}
        <View style={tailwindStyles.optionsContainer}>
          <View style={tailwindStyles.optionRow}>
            <Text style={tailwindStyles.optionLabel}>Auto-Response:</Text>
            <Switch
              value={autoResponse}
              onValueChange={toggleAutoResponse}
              trackColor={{ false: "#767577", true: "#4CAF50" }}
              thumbColor={autoResponse ? "#fff" : "#f4f3f4"}
            />
          </View>

          <View style={tailwindStyles.optionRow}>
            <Text style={tailwindStyles.optionLabel}>Rolling Summary:</Text>
            <Switch
              value={conversationController.useRollingSummary}
              onValueChange={toggleRollingSummary}
              trackColor={{ false: "#767577", true: "#4CAF50" }}
              thumbColor={
                conversationController.useRollingSummary ? "#fff" : "#f4f3f4"
              }
            />
          </View>

          <Text style={tailwindStyles.modeLabel}>
            {debugMode
              ? autoResponse
                ? "Debug + Auto-Response: Using LLM responses"
                : "Debug Mode: Speaking transcript back"
              : "Auto-Respond Mode: LLM generates responses"}
          </Text>
        </View>

        {/* Conversation History */}
        <View style={tailwindStyles.messagesContainer}>
          <View style={tailwindStyles.messagesHeader}>
            <Text style={tailwindStyles.messagesTitle}>
              Conversation History
            </Text>
            <TouchableOpacity
              onPress={clearConversation}
              style={tailwindStyles.clearButton}
            >
              <Text style={tailwindStyles.clearButtonText}>Clear</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={tailwindStyles.messagesScroll}
            contentContainerStyle={tailwindStyles.messagesScrollContent}
            nestedScrollEnabled={true}
          >
            {messages.length === 0 ? (
              <Text style={tailwindStyles.emptyMessagesText}>
                Start a conversation...
              </Text>
            ) : (
              messages.map((message, index) => (
                <View
                  key={index}
                  style={[
                    tailwindStyles.messageBubble,
                    message.sender === "user"
                      ? tailwindStyles.userMessage
                      : tailwindStyles.characterMessage,
                  ]}
                >
                  <Text style={tailwindStyles.messageText}>{message.text}</Text>
                </View>
              ))
            )}
          </ScrollView>
        </View>

        {/* Recording Button */}
        <TouchableOpacity
          style={[
            tailwindStyles.recordButton,
            isRecording ? tailwindStyles.recordingActive : {},
          ]}
          onPress={isRecording ? handleStopRecording : handleStartRecording}
        >
          <Text style={tailwindStyles.recordButtonText}>
            {isRecording ? "Stop Recording" : "Start Recording"}
          </Text>
        </TouchableOpacity>

        {/* Transcript View */}
        <View style={tailwindStyles.transcriptContainer}>
          <Text style={tailwindStyles.transcriptLabel}>Transcript:</Text>
          <ScrollView
            style={tailwindStyles.transcriptScroll}
            nestedScrollEnabled={true}
            showsVerticalScrollIndicator={true}
          >
            <Text style={tailwindStyles.transcriptText}>
              {tempPhrase ||
                fullTranscript.map((entry) => entry.text).join(" ") ||
                "Start recording to see transcription..."}
            </Text>
          </ScrollView>
        </View>

        {/* AI Response Display */}
        <View style={tailwindStyles.responseContainer}>
          <Text style={tailwindStyles.responseLabel}>
            {isProcessing ? "Processing..." : "AI Response:"}
          </Text>
          <ScrollView
            style={tailwindStyles.responseScroll}
            nestedScrollEnabled={true}
            showsVerticalScrollIndicator={true}
            persistentScrollbar={true}
          >
            <Text style={tailwindStyles.responseText}>
              {aiResponse || "No response generated yet."}
            </Text>
          </ScrollView>
        </View>

        {/* Rolling Summary (only displayed if enabled) */}
        {conversationController.useRollingSummary && (
          <RollingSummaryDisplay
            lastSummary={independentSummaryText}
            isGenerating={isIndependentSummaryGenerating}
          />
        )}

        {/* Character Selector (only in debug mode) */}
        {debugMode && (
          <View style={tailwindStyles.characterSelector}>
            <Text style={tailwindStyles.sectionTitle}>Character Selection</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={tailwindStyles.characterScroll}
            >
              {UPDATED_CHARACTER_DATA.map((char, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    tailwindStyles.characterCard,
                    currentCharacter === char.name
                      ? tailwindStyles.characterCardActive
                      : {},
                  ]}
                  onPress={() => handleCharacterChange(char.name)}
                >
                  <Image
                    source={{ uri: char.image }}
                    style={tailwindStyles.characterCardImage}
                  />
                  <Text style={tailwindStyles.characterCardName}>
                    {char.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Debug Timing Stats */}
        {debugMode && timingStats.length > 0 && (
          <View style={tailwindStyles.timingContainer}>
            <View style={tailwindStyles.timingHeader}>
              <Text style={tailwindStyles.sectionTitle}>Component Timing</Text>
              <TouchableOpacity
                onPress={clearTimingStats}
                style={tailwindStyles.clearButton}
              >
                <Text style={tailwindStyles.clearButtonText}>Clear</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              nestedScrollEnabled={true}
              style={tailwindStyles.timingScroll}
            >
              <View style={tailwindStyles.timingRow}>
                <Text
                  style={[
                    tailwindStyles.timingCell,
                    tailwindStyles.timingHeaderCell,
                    { flex: 0.6 },
                  ]}
                >
                  ID
                </Text>
                <Text
                  style={[
                    tailwindStyles.timingCell,
                    tailwindStyles.timingHeaderCell,
                    { flex: 1.2 },
                  ]}
                >
                  STT
                </Text>
                <Text
                  style={[
                    tailwindStyles.timingCell,
                    tailwindStyles.timingHeaderCell,
                    { flex: 1.2 },
                  ]}
                >
                  LLM
                </Text>
                <Text
                  style={[
                    tailwindStyles.timingCell,
                    tailwindStyles.timingHeaderCell,
                    { flex: 1.2 },
                  ]}
                >
                  TTS
                </Text>
                <Text
                  style={[
                    tailwindStyles.timingCell,
                    tailwindStyles.timingHeaderCell,
                    { flex: 1.2 },
                  ]}
                >
                  Total
                </Text>
              </View>

              {timingStats.map((stat, index) => (
                <View key={index} style={tailwindStyles.timingRow}>
                  <Text style={[tailwindStyles.timingCell, { flex: 0.6 }]}>
                    {stat.id}
                  </Text>
                  <Text style={[tailwindStyles.timingCell, { flex: 1.2 }]}>
                    {formatTime(stat.sttDuration)}
                  </Text>
                  <Text style={[tailwindStyles.timingCell, { flex: 1.2 }]}>
                    {formatTime(stat.llmDuration)}
                  </Text>
                  <Text style={[tailwindStyles.timingCell, { flex: 1.2 }]}>
                    {stat.ttsDuration > 0
                      ? formatTime(stat.ttsDuration)
                      : segmentStats.length > 0 &&
                        ttsMeasurementInProgressRef.current
                      ? formatTime(segmentStats[0].playbackDelay)
                      : "Waiting..."}
                  </Text>
                  <Text style={[tailwindStyles.timingCell, { flex: 1.2 }]}>
                    {stat.totalLatency > 0
                      ? formatTime(stat.totalLatency)
                      : "-"}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Debug Control Buttons */}
        {debugMode && (
          <View style={tailwindStyles.debugControls}>
            <Text style={tailwindStyles.sectionTitle}>Debug Controls</Text>

            <View style={tailwindStyles.buttonGrid}>
              <View style={tailwindStyles.buttonRow}>
                <TouchableOpacity
                  style={[
                    tailwindStyles.debugButton,
                    { backgroundColor: "#4169e1" },
                  ]}
                  onPress={handleSpeakResponse}
                  disabled={isLoading || !aiResponse}
                >
                  <Text style={tailwindStyles.debugButtonText}>
                    Speak Response
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    tailwindStyles.debugButton,
                    { backgroundColor: "#4169e1" },
                  ]}
                  onPress={handleSpeakTranscript}
                  disabled={isLoading || fullTranscript.length === 0}
                >
                  <Text style={tailwindStyles.debugButtonText}>
                    Speak Transcript
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={tailwindStyles.buttonRow}>
                <TouchableOpacity
                  style={[
                    tailwindStyles.debugButton,
                    { backgroundColor: "#ff6347" },
                  ]}
                  onPress={stopSpeaking}
                  disabled={!isLoading}
                >
                  <Text style={tailwindStyles.debugButtonText}>
                    Stop Speaking
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    tailwindStyles.debugButton,
                    { backgroundColor: "#808080" },
                  ]}
                  onPress={clearTranscript}
                  disabled={isRecording || fullTranscript.length === 0}
                >
                  <Text style={tailwindStyles.debugButtonText}>
                    Clear Transcript
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={tailwindStyles.buttonRow}>
                <TouchableOpacity
                  style={[
                    tailwindStyles.debugButton,
                    { backgroundColor: "#4682b4" },
                  ]}
                  onPress={handleTestLLM}
                  disabled={isProcessing}
                >
                  <Text style={tailwindStyles.debugButtonText}>Test LLM</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    tailwindStyles.debugButton,
                    { backgroundColor: "#2e8b57" },
                  ]}
                  onPress={handleTestElevenLabs}
                >
                  <Text style={tailwindStyles.debugButtonText}>Test TTS</Text>
                </TouchableOpacity>
              </View>

              <View style={tailwindStyles.buttonRow}>
                <TouchableOpacity
                  style={[
                    tailwindStyles.debugButton,
                    { backgroundColor: "#9370db" },
                  ]}
                  onPress={toggleMemoryDiagnostics}
                >
                  <Text style={tailwindStyles.debugButtonText}>
                    Memory Diagnostics
                  </Text>
                </TouchableOpacity>

                {conversationController.useRollingSummary && (
                  <TouchableOpacity
                    style={[
                      tailwindStyles.debugButton,
                      { backgroundColor: "#f39c12" },
                    ]}
                    onPress={generateSummaryIndependently}
                  >
                    <Text style={tailwindStyles.debugButtonText}>
                      Force Summary
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        )}

        {/* Status Messages */}
        {(ttsError || llmError) && (
          <Text style={tailwindStyles.errorText}>
            Error: {ttsError || llmError}
          </Text>
        )}

        {(isLoading || isProcessing) && (
          <Text style={tailwindStyles.loadingText}>
            {isProcessing ? "Generating response..." : "Speaking..."}
          </Text>
        )}

        {/* Exit Button */}
        <TouchableOpacity
          style={tailwindStyles.exitButton}
          onPress={handleExitButtonPress}
        >
          <Text style={tailwindStyles.exitButtonText}>Exit</Text>
        </TouchableOpacity>

        {/* Memory Diagnostics Modal */}
        {showMemoryDiagnostics && (
          <View style={tailwindStyles.modalOverlay}>
            <MemoryDiagnostics
              character={currentCharacterData}
              memoryUpdates={memoryUpdates}
              onClose={toggleMemoryDiagnostics}
            />
          </View>
        )}

        {/* Add some padding at the bottom to ensure everything is visible when scrolling */}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

// Tailwind-inspired styles using React Native StyleSheet
const tailwindStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#121212", // Match the container background
  },
  container: {
    flex: 1,
    backgroundColor: "#121212", // Dark background from the Tailwind design
  },
  contentContainer: {
    padding: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#E17055", // Orange accent color from the design
  },
  debugToggle: {
    flexDirection: "row",
    alignItems: "center",
  },
  debugLabel: {
    marginRight: 8,
    fontSize: 14,
    color: "#e1e1e1",
  },
  characterContainer: {
    alignItems: "center",
    marginBottom: 10,
  },
  characterImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: "#E17055",
    marginBottom: 8,
  },
  characterName: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#ffffff",
  },
  attitudeContainer: {
    marginTop: 10,
    marginBottom: 16,
    width: "80%",
    alignSelf: "center",
  },
  attitudeLabel: {
    color: "#e1e1e1",
    fontSize: 14,
    marginBottom: 4,
    textAlign: "center",
  },
  attitudeBar: {
    height: 8,
    backgroundColor: "#333",
    borderRadius: 4,
    overflow: "hidden",
  },
  attitudeFill: {
    height: "100%",
    borderRadius: 4,
  },
  optionsContainer: {
    marginBottom: 16,
  },
  optionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  optionLabel: {
    fontSize: 16,
    color: "#e1e1e1",
  },
  modeLabel: {
    fontSize: 14,
    fontStyle: "italic",
    color: "#aaa",
    textAlign: "center",
    marginVertical: 8,
  },
  messagesContainer: {
    backgroundColor: "#222",
    borderRadius: 8,
    padding: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#444",
    height: 200, // Fixed height to enable proper scrolling
  },
  messagesHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  messagesTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#e1e1e1",
  },
  messagesScroll: {
    flex: 1, // This allows the ScrollView to fill available space
    height: 150, // Set a fixed height for the ScrollView
  },
  messagesScrollContent: {
    paddingRight: 5, // Add some padding for comfort
  },
  emptyMessagesText: {
    color: "#888",
    fontStyle: "italic",
    textAlign: "center",
    padding: 20,
  },
  messageBubble: {
    padding: 10,
    borderRadius: 12,
    marginVertical: 4,
    maxWidth: "80%",
  },
  userMessage: {
    backgroundColor: "#1E3A8A",
    alignSelf: "flex-end",
    borderBottomRightRadius: 4,
  },
  characterMessage: {
    backgroundColor: "#0F172A",
    alignSelf: "flex-start",
    borderBottomLeftRadius: 4,
  },
  messageText: {
    color: "#fff",
    fontSize: 14,
  },
  recordButton: {
    backgroundColor: "#E17055", // Orange accent color
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 25,
    alignItems: "center",
    alignSelf: "center",
    marginBottom: 20,
  },
  recordingActive: {
    backgroundColor: "#ff6347", // Red for active recording
  },
  recordButtonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },
  transcriptContainer: {
    backgroundColor: "#222",
    padding: 15,
    borderRadius: 10,
    marginBottom: 16,
    height: 120, // Height for approximately 4 lines
    borderWidth: 1,
    borderColor: "#333",
  },
  transcriptLabel: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 6,
    color: "#e1e1e1",
  },
  transcriptScroll: {
    flex: 1,
  },
  transcriptText: {
    fontSize: 15,
    color: "#e1e1e1",
    lineHeight: 22,
  },
  responseContainer: {
    backgroundColor: "#222",
    padding: 15,
    borderRadius: 10,
    marginBottom: 16,
    height: 150, // Use fixed height instead of maxHeight
    borderWidth: 1,
    borderColor: "#E17055",
  },
  responseLabel: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 6,
    color: "#e1e1e1",
  },
  responseScroll: {
    flex: 1, // Use flex instead of maxHeight
    marginBottom: 5,
  },
  responseText: {
    fontSize: 15,
    color: "#E17055", // Orange text to match design
    lineHeight: 22,
  },
  characterSelector: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#E17055",
    marginBottom: 8,
  },
  characterScroll: {
    flexGrow: 0,
  },
  characterCard: {
    width: 100,
    marginRight: 12,
    alignItems: "center",
    backgroundColor: "#222",
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: "#333",
  },
  characterCardActive: {
    borderColor: "#E17055",
    borderWidth: 2,
    backgroundColor: "#2a2a2a",
  },
  characterCardImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginBottom: 6,
  },
  characterCardName: {
    fontSize: 12,
    color: "#e1e1e1",
    textAlign: "center",
  },
  timingContainer: {
    backgroundColor: "#222",
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#FFD700",
  },
  timingHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  clearButton: {
    backgroundColor: "#444",
    padding: 6,
    borderRadius: 6,
  },
  clearButtonText: {
    color: "#fff",
    fontSize: 14,
  },
  timingScroll: {
    maxHeight: 150,
  },
  timingRow: {
    flexDirection: "row",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#333",
  },
  timingCell: {
    color: "#e1e1e1",
    fontSize: 14,
  },
  timingHeaderCell: {
    fontWeight: "bold",
    color: "#FFD700",
  },
  debugControls: {
    marginBottom: 16,
  },
  buttonGrid: {
    width: "100%",
  },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  debugButton: {
    flex: 1,
    marginHorizontal: 5,
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  debugButtonText: {
    color: "#fff",
    fontWeight: "bold",
  },
  errorText: {
    color: "#ff6347",
    marginTop: 12,
    textAlign: "center",
  },
  loadingText: {
    color: "#4169e1",
    marginTop: 12,
    textAlign: "center",
  },
  exitButton: {
    backgroundColor: "#555",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignSelf: "center",
    marginTop: 16,
  },
  exitButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  modalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
});

export default TestingView;
