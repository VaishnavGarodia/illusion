// src/views/CharacterForge.jsx
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  Alert,
} from "react-native";
import RecordButton from "../components/RecordButton";
import useTranscription from "../hooks/useTranscription/index";
import useTextToSpeech from "../hooks/useTextToSpeech";
import useMemoryLLM from "../hooks/useMemoryLLM"; // Using the memory-based hook
import conversationController from "../controllers/ConversationController";
import mixpanel, { trackError } from "../services/mixpanelService";
import {
  getCharactersList,
  subscribeToCharacterList,
  getCharactersEmpty,
  subscribeToCharacterState,
  getCampaignsList,
} from "../services/realtime/index.js";

export default function CharacterForge({ onExit, route }) {
  console.log("CharacterForge mounted with route params:", route?.params);

  const {
    isRecording,
    tempPhrase,
    fullTranscript,
    startRecording,
    stopRecording,
    clearTranscript,
    error: transcriptionError,
  } = useTranscription();
  const { speakText, stopSpeaking, error: ttsError } = useTextToSpeech();
  const { generateResponse } = useMemoryLLM();

  const [currentCharacterId, setCurrentCharacterId] = useState(null);
  const [userCharacters, setUserCharacters] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // Add campaign-related state
  const [campaignId, setCampaignId] = useState(route?.params?.campaignId);
  const [campaignName, setCampaignName] = useState(route?.params?.campaignName);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [queuedCharacterId, setQueuedCharacterId] = useState(null);

  const queueLockRef = useRef(false); // synchronous lock: true during record/speak

  console.log("Initial state setup:", {
    campaignId,
    campaignName,
    isLoading,
    hasError: !!loadError,
  });

  // Find the current character data object using ID instead of name
  const currentCharacterData = currentCharacterId
    ? userCharacters.find((char) => char.id === currentCharacterId)
    : null;

  // Helper function to get conversation_id
  const getConversationId = () => {
    return conversationController.instanceId || `conv-${Date.now()}`;
  };

  // Track transcription errors
  useEffect(() => {
    if (transcriptionError) {
      trackError("transcription", transcriptionError, "CharacterForge", {
        character: currentCharacterId,
        conversation_id: getConversationId(),
      });
      console.error("Transcription error:", transcriptionError);
    }
  }, [transcriptionError, currentCharacterId]);

  // Track TTS errors
  useEffect(() => {
    if (ttsError) {
      trackError("text_to_speech", ttsError, "CharacterForge", {
        character: currentCharacterId,
        conversation_id: getConversationId(),
      });
      console.error("TTS error:", ttsError);
    }
  }, [ttsError, currentCharacterId]);

  // Load campaign data
  useEffect(() => {
    const loadCampaignCharacters = async () => {
      console.log("Starting to load campaign characters...");
      if (campaignId) {
        console.log("Campaign ID found:", campaignId);

        // Get campaign data from realtime service
        const campaignsList = getCampaignsList();
        const campaign = campaignsList.find((c) => c.id === campaignId);

        if (campaign && campaign.characters) {
          console.log("Using campaign data:", campaign.name);

          // Map database fields to component fields
          const mappedCharacters = campaign.characters.map((char) => ({
            id: char.id,
            name: char.character_name,
            description: char.physical_description,
            image: char.image_url,
            voiceId: char.voice_id,
            type: char.type,
            race: char.race,
            class: char.class,
            level: char.level,
            background: char.background,
            alignment: char.alignment,
            traits: char.traits,
            ideals: char.ideals,
            flaws: char.flaws,
            relationships: char.relationships,
          }));

          // Initialize characters in conversation controller
          initializeCharactersInController(mappedCharacters);

          // Set campaign data
          setUserCharacters(mappedCharacters);
          if (mappedCharacters.length > 0) {
            setCurrentCharacterId(mappedCharacters[0].id);
          }

          // No need to show loading state
          setIsLoading(false);
        } else {
          console.error("Campaign not found");
          setLoadError(new Error("Campaign not found"));
          setUserCharacters([]);
          setIsLoading(false);
        }
      } else {
        console.log("No campaign ID provided");
        setIsLoading(false);
      }
    };

    loadCampaignCharacters();
  }, [campaignId]);

  // Helper function to initialize characters in conversation controller
  const initializeCharactersInController = async (characters) => {
    // Reset conversation controller for clean state
    await conversationController.clearConversation();

    // Initialize all characters in conversation controller in one go
    await Promise.all(
      characters.map(async (char) => {
        // Create a truly unique identifier using ID as the primary key
        const uniqueCharacterKey = `character_${char.id}`;
        const characterWithID = {
          ...char,
          uniqueIdentifier: uniqueCharacterKey,
        };

        // Initialize character in memory but don't activate
        console.log(`Initializing character: ${char.name} (${char.id})`);
        await conversationController.setActiveCharacter(characterWithID);
      })
    );
  };

  // Subscribe to campaign list updates
  useEffect(() => {
    const handleCampaignListUpdate = (campaignsList) => {
      if (!campaignId) return;

      console.log("Campaign list updated from realtime service");
      const updatedCampaign = campaignsList.find(
        (campaign) => campaign.id === campaignId
      );

      if (updatedCampaign && updatedCampaign.characters) {
        const mappedCharacters = updatedCampaign.characters.map((char) => ({
          id: char.id,
          name: char.character_name,
          description: char.physical_description,
          image: char.image_url,
          voiceId: char.voice_id,
          type: char.type,
          race: char.race,
          class: char.class,
          level: char.level,
          background: char.background,
          alignment: char.alignment,
          traits: char.traits,
          ideals: char.ideals,
          flaws: char.flaws,
          relationships: char.relationships,
        }));

        setUserCharacters(mappedCharacters);

        if (mappedCharacters.length > 0 && !currentCharacterId) {
          setCurrentCharacterId(mappedCharacters[0].id);
        }

        if (
          currentCharacterId &&
          !mappedCharacters.find((char) => char.id === currentCharacterId)
        ) {
          if (mappedCharacters.length > 0) {
            setCurrentCharacterId(mappedCharacters[0].id);
          } else {
            setCurrentCharacterId(null);
          }
        }
      }
    };

    const campaignsList = getCharactersList();
    if (campaignsList.length > 0) {
      handleCampaignListUpdate(campaignsList);
    }

    const unsubscribe = subscribeToCharacterList(handleCampaignListUpdate);
    return () => unsubscribe();
  }, [campaignId, currentCharacterId]);

  // Initialize conversation controller
  useEffect(() => {
    const initController = async () => {
      try {
        await conversationController.initialize();
        // Disable rolling summary by default (flag-based)
        conversationController.setRollingSummaryEnabled(false);
      } catch (error) {
        console.error("Error initializing conversation controller:", error);
        // Track initialization error
        trackError("initialization", error, "CharacterForge", {
          error_message: error.message || "Unknown initialization error",
        });
      }
    };

    initController();

    return () => {
      stopSpeaking();
    };
  }, []);

  // Update conversation controller when character changes
  useEffect(() => {
    if (currentCharacterData) {
      // Create unique identifier consistently with how we initialized it
      const uniqueCharacterKey = `character_${currentCharacterData.id}`;
      const characterWithID = {
        ...currentCharacterData,
        uniqueIdentifier: uniqueCharacterKey,
      };

      // Set the active character with the proper unique identifier
      console.log(
        `Activating character: ${currentCharacterData.name} (${currentCharacterData.id})`
      );
      conversationController.setActiveCharacter(characterWithID);

      // Optionally, set initial state if available
      if (currentCharacterData.initialState) {
        // Apply any initial state configurations
        Object.entries(currentCharacterData.initialState).forEach(
          ([key, value]) => {
            conversationController.recordStateChange(key, value);
          }
        );
      }
    }
  }, [currentCharacterId, currentCharacterData]);

  // Start recording
  const handleStartRecording = () => {
    queueLockRef.current = true; // lock queue mode immediately
    try {
      stopSpeaking();
      clearTranscript();
      mixpanel.timeEvent("User Recording");
      startRecording();
    } catch (error) {
      console.error("Error starting recording:", error);
      trackError("recording", error, "CharacterForge", {
        error_message: "Microphone permission denied",
        character: currentCharacterData?.name,
        character_id: currentCharacterData?.id,
        conversation_id: getConversationId(),
      });
      queueLockRef.current = false;
    }
  };

  // Handle recording stop and process with LLM
  const handleStopRecording = async () => {
    queueLockRef.current = true; // ensure lock remains
    try {
      await stopRecording();
      setIsSpeaking(true);
      mixpanel.track("User Recording", {
        character: currentCharacterData?.name,
        character_id: currentCharacterData?.id,
        conversation_id: getConversationId(),
      });

      setTimeout(async () => {
        try {
          const combinedText = fullTranscript.map((e) => e.text).join(" ");
          if (!combinedText.trim()) {
            trackError("response", new Error("No message"), "CharacterForge", {
              character: currentCharacterData?.name,
              character_id: currentCharacterData?.id,
              conversation_id: getConversationId(),
            });
            setIsSpeaking(false);
            queueLockRef.current = false;
            return;
          }
          if (currentCharacterData) {
            let cleaned = "";
            conversationController.addUserMessage(combinedText);
            mixpanel.timeEvent("Character Response");
            try {
              const response = await generateResponse(
                combinedText,
                currentCharacterData
              );
              if (!response.trim()) {
                trackError(
                  "response",
                  new Error("No message"),
                  "CharacterForge",
                  {
                    character: currentCharacterData?.name,
                    character_id: currentCharacterData?.id,
                    conversation_id: getConversationId(),
                  }
                );
                setIsSpeaking(false);
                queueLockRef.current = false;
                return;
              }
              conversationController.addAIResponse(response);
              cleaned = response.replace(/\*[^*]*\*/g, "");
              setIsSpeaking(true);
              await speakText(cleaned, currentCharacterData.voiceId, () => {
                setIsSpeaking(false);
                queueLockRef.current = false;
              });
              mixpanel.track("Character Response", {
                character: currentCharacterData?.name,
                character_id: currentCharacterData?.id,
                response_length: cleaned.length,
                conversation_id: getConversationId(),
              });
            } catch (e) {
              console.error("TTS error:", e);
              trackError("text_to_speech", e, "CharacterForge", {
                error_message: e.message || "",
                character: currentCharacterData?.name,
                character_id: currentCharacterData?.id,
                response_length: cleaned.length,
                conversation_id: getConversationId(),
              });
              setIsSpeaking(false);
              queueLockRef.current = false;
            }
          }
        } catch (e) {
          console.error("Processing error:", e);
          trackError("processing", e, "CharacterForge", {
            error_message: e.message || "",
            character: currentCharacterData?.name,
            character_id: currentCharacterData?.id,
            conversation_id: getConversationId(),
          });
          setIsSpeaking(false);
          queueLockRef.current = false;
        }
      }, 500);
    } catch (e) {
      console.error("Stop recording error:", e);
      trackError("recording", e, "CharacterForge", {
        error_message: e.message || "",
        character: currentCharacterData?.name,
        character_id: currentCharacterData?.id,
        conversation_id: getConversationId(),
      });
      setIsSpeaking(false);
      queueLockRef.current = false;
    }
  };

  // Handle character selection - updated to use ID
  const handleCharacterSelect = (characterId) => {
    // Only track if we're changing characters (not initial selection)
    if (currentCharacterId) {
      const previousCharacter = userCharacters.find(
        (char) => char.id === currentCharacterId
      );
      const newCharacter = userCharacters.find(
        (char) => char.id === characterId
      );

      // Track character change as a subview change (not a full screen leave)
      // Use direct mixpanel.track instead of trackScreen to avoid timer issues
      mixpanel.track("Character Changed", {
        previous_character: previousCharacter?.name || "unknown",
        previous_character_id: previousCharacter?.id,
        new_character: newCharacter?.name || "unknown",
        new_character_id: newCharacter?.id,
        screen: "characterForge",
        conversation_id: getConversationId(),
      });

      console.log(
        `Changing character from ${previousCharacter?.name} (${previousCharacter?.id}) to ${newCharacter?.name} (${newCharacter?.id})`
      );
    }

    setCurrentCharacterId(characterId);
  };

  // Clear conversation
  const handleClearConversation = () => {
    Alert.alert(
      "Reset Campaign",
      "Are you sure you want to reset this campaign? This will clear all conversation history.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            // Track conversation clear before clearing
            mixpanel.track("Conversation Cleared", {
              character: currentCharacterData?.name,
              character_id: currentCharacterData?.id,
              conversation_id: getConversationId(),
            });

            await conversationController.clearConversation();

            // Re-initialize the current character to ensure state is reset properly
            if (currentCharacterData) {
              const uniqueCharacterKey = `character_${currentCharacterData.id}`;
              const characterWithID = {
                ...currentCharacterData,
                uniqueIdentifier: uniqueCharacterKey,
              };

              console.log(
                `Re-initializing character after reset: ${currentCharacterData.name} (${currentCharacterData.id})`
              );
              await conversationController.setActiveCharacter(characterWithID);
            }
          },
        },
      ]
    );
  };

  // When character finishes speaking, handle queued switch
  useEffect(() => {
    if (!isSpeaking && !isRecording && queuedCharacterId) {
      setCurrentCharacterId(queuedCharacterId);
      setQueuedCharacterId(null);
      // Do NOT auto-start recording; user must tap to speak
    }
  }, [isSpeaking, isRecording, queuedCharacterId]);

  // Update the back button to use context-aware navigation with better error handling
  const handleBackNavigation = () => {
    console.log("Back navigation triggered, params:", route?.params);

    // Extract sourceScreen and ensure it's a string
    const sourceScreen = route?.params?.sourceScreen || "";
    console.log("Source screen detected:", sourceScreen);

    // Check source screen with more robust conditions
    if (sourceScreen.includes("mainLists")) {
      // If came from campaigns list, go back there
      console.log("Navigating to campaigns list");
      onExit("campaignsList");
    } else if (sourceScreen === "home") {
      // If came from home screen, go back to home
      console.log("Navigating to home");
      onExit();
    } else {
      // Default fallback if source unknown
      console.log("Using default navigation to campaigns list");
      onExit("campaignsList");
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleBackNavigation}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {campaignName || "Character Forge"}
          </Text>
        </View>

        <View style={styles.contentContainer}>
          <Text style={styles.placeholderText}>Initializing campaign...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header with Back Button */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBackNavigation}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {campaignName || "Character Forge"}
        </Text>
        <TouchableOpacity
          style={styles.resetButton}
          onPress={handleClearConversation}
        >
          <Text style={styles.resetButtonText}>↺</Text>
        </TouchableOpacity>
      </View>

      {/* Character Selection */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.characterSelector}
      >
        {userCharacters.map((char, index) => (
          <View key={char.id} style={styles.cardWrapper}>
            <TouchableOpacity
              style={[
                styles.characterCard,
                currentCharacterId === char.id && styles.characterCardActive,
                currentCharacterId === char.id &&
                  isRecording &&
                  styles.characterCardRecording,
                currentCharacterId === char.id &&
                  isSpeaking &&
                  styles.characterCardSpeaking,
                (isRecording || isSpeaking) &&
                  queuedCharacterId === char.id &&
                  styles.characterCardQueued,
              ]}
              onPress={() => {
                handleCharacterSelect(char.id);
              }}
            >
              <Image
                source={{ uri: char.image }}
                style={styles.characterCardImage}
                resizeMode="cover"
              />
              <Text numberOfLines={1} style={styles.characterCardName}>
                {char.name}
              </Text>
            </TouchableOpacity>
            {(isRecording || isSpeaking) && (
              <TouchableOpacity
                style={styles.cardOverlay}
                onPress={() => {
                  if (char.id === currentCharacterId) {
                    // clicking the active card clears any queued character
                    setQueuedCharacterId(null);
                  } else {
                    // toggle queue on other cards
                    setQueuedCharacterId((prev) =>
                      prev === char.id ? null : char.id
                    );
                  }
                }}
              />
            )}
          </View>
        ))}
      </ScrollView>

      {/* Selected Character Display */}
      {currentCharacterData ? (
        <View style={styles.characterDisplay}>
          <Text
            style={[
              styles.characterName,
              {
                borderColor: isRecording
                  ? "#E17055"
                  : isSpeaking && !isRecording
                  ? "#4FC3F7"
                  : "#2ecc71",
                shadowColor: isRecording
                  ? "#E17055"
                  : isSpeaking && !isRecording
                  ? "#4FC3F7"
                  : "#2ecc71",
              },
            ]}
          >
            {currentCharacterData.name}
          </Text>
          <Text
            style={[
              styles.recordingText,
              isRecording
                ? { color: "#E17055" }
                : isSpeaking && !isRecording
                ? { color: "#4FC3F7" }
                : { color: "#2ecc71" },
            ]}
          >
            {isRecording
              ? "Tap to stop"
              : isSpeaking && !isRecording
              ? "Character talking"
              : "TAP TO SPEAK"}
          </Text>

          <View style={styles.portraitWrapper}>
            <TouchableOpacity
              style={[
                styles.portraitContainer,
                {
                  borderColor: isRecording
                    ? "rgba(225,112,85,0.6)"
                    : isSpeaking && !isRecording
                    ? "#4FC3F7"
                    : "rgba(46,204,113,0.5)",
                  borderWidth: 2,
                },
              ]}
              onPress={
                isSpeaking && !isRecording
                  ? null
                  : isRecording
                  ? handleStopRecording
                  : handleStartRecording
              }
              activeOpacity={0.7}
              disabled={isSpeaking && !isRecording}
            >
              <View
                style={[
                  styles.portraitRing,
                  {
                    borderColor: isRecording
                      ? "rgba(225,112,85,0.6)"
                      : isSpeaking && !isRecording
                      ? "#4FC3F7"
                      : "rgba(46,204,113,0.5)",
                    borderWidth: 1,
                  },
                ]}
              >
                <Image
                  source={{ uri: currentCharacterData.image }}
                  style={styles.characterPortrait}
                  resizeMode="cover"
                />
              </View>
            </TouchableOpacity>
          </View>

          <View style={styles.relationshipContainer}>
            <Text
              style={[
                styles.relationshipLabel,
                {
                  color: isRecording
                    ? "#E17055"
                    : getRelationshipColor(
                        conversationController.characterMemory[
                          `character_${currentCharacterData.id}`
                        ]?.relationship?.attitude || "FRIENDLY"
                      ),
                },
              ]}
            >
              {isRecording
                ? "RECORDING..."
                : (
                    conversationController.characterMemory[
                      `character_${currentCharacterData.id}`
                    ]?.relationship?.attitude || "FRIENDLY"
                  ).toUpperCase()}
            </Text>
            <View style={styles.relationshipBar}>
              <View
                style={[
                  styles.relationshipFill,
                  {
                    backgroundColor: isRecording
                      ? "#E17055"
                      : getRelationshipColor(
                          conversationController.characterMemory[
                            `character_${currentCharacterData.id}`
                          ]?.relationship?.attitude || "FRIENDLY"
                        ),
                    width: "60%",
                  },
                ]}
              />
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.placeholderContainer}>
          <Text style={styles.placeholderText}>
            {userCharacters.length > 0
              ? "Select a character above"
              : "No characters found. Create some in the Character Creation screen."}
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

// Helper function to get color based on attitude
const getAttitudeColor = (attitude) => {
  if (!attitude) return "#6c5ce7"; // Default purple instead of gray

  // Map attitudes to colors - more vibrant colors
  const attitudeColors = {
    Hostile: "#e74c3c", // Bright red
    Unfriendly: "#d35400", // Dark orange
    Cautious: "#f39c12", // Amber
    Neutral: "#6c5ce7", // Purple instead of gray
    Friendly: "#2ecc71", // Vibrant green
    Trusting: "#3498db", // Bright blue
    Loyal: "#9b59b6", // Purple
  };

  // Check for exact matches
  if (attitudeColors[attitude]) return attitudeColors[attitude];

  // Check for partial matches
  for (const [key, color] of Object.entries(attitudeColors)) {
    if (attitude.toLowerCase().includes(key.toLowerCase())) {
      return color;
    }
  }

  return "#6c5ce7"; // Default to purple instead of gray
};

// New helper function for relationship colors that never conflict with status colors
const getRelationshipColor = (attitude) => {
  if (!attitude) return "#00cec9"; // Default teal color

  // Map attitudes to colors that are completely distinct from status colors
  const relationshipColors = {
    HOSTILE: "#d63031", // Crimson red
    UNFRIENDLY: "#8d6e63", // Brown
    CAUTIOUS: "#ffb142", // Gold
    NEUTRAL: "#b2bec3", // Silver/slate
    FRIENDLY: "#00cec9", // Cyan/aqua (distinctly different from green)
    TRUSTING: "#0c2461", // Navy blue (much darker than light blue)
    LOYAL: "#6D214F", // Burgundy (different from purple)
  };

  // Check for exact matches with upper case
  const upperAttitude = attitude.toUpperCase();
  if (relationshipColors[upperAttitude])
    return relationshipColors[upperAttitude];

  // Check for partial matches
  for (const [key, color] of Object.entries(relationshipColors)) {
    if (upperAttitude.includes(key)) {
      return color;
    }
  }

  return "#00cec9"; // Default to teal
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#121212",
  },
  contentContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    backgroundColor: "#1E1E1E",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#333",
    justifyContent: "center",
    alignItems: "center",
  },
  backButtonText: {
    fontSize: 24,
    color: "#E17055",
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#FFFFFF",
    textAlign: "center",
  },
  resetButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#333",
    justifyContent: "center",
    alignItems: "center",
  },
  resetButtonText: {
    fontSize: 24,
    color: "#E17055",
  },
  characterSelector: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    backgroundColor: "#1A1A1A",
    maxHeight: 130,
    zIndex: 10,
    marginBottom: 15,
  },
  characterCard: {
    width: 120,
    height: 120,
    marginHorizontal: 6,
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#222",
    padding: 6,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#636e72",
  },
  characterCardActive: {
    borderColor: "#95a5a6",
    borderWidth: 3,
    backgroundColor: "#222",
  },
  characterCardRecording: {
    borderColor: "#E17055",
    borderWidth: 2,
  },
  characterCardSpeaking: {
    borderColor: "#4FC3F7", // Light blue
    borderWidth: 2,
    backgroundColor: "#232a3a", // Subtle blue background
  },
  characterCardQueued: {
    borderColor: "#a259f7", // Purple
    borderWidth: 3,
  },
  characterCardDisabled: {
    opacity: 0.5,
  },
  characterCardImage: {
    width: "100%",
    height: "75%",
    borderRadius: 12,
  },
  characterCardName: {
    fontSize: 10,
    textAlign: "center",
    color: "#FFFFFF",
    marginTop: 4,
  },
  recordingIndicator: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: "#E17055",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  recordingIndicatorSpeaking: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: "#4FC3F7",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  recordingIndicatorText: {
    color: "#FFFFFF",
    fontSize: 8,
    fontWeight: "600",
  },
  characterDisplay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-start",
    padding: 16,
    paddingTop: 20,
    zIndex: 1,
  },
  portraitWrapper: {
    alignItems: "center",
    marginBottom: 0,
    flex: 1,
    justifyContent: "flex-start",
    paddingTop: 10,
  },
  recordingText: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 5,
    textAlign: "center",
    opacity: 1,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    backgroundColor: "rgba(20, 25, 35, 0.9)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 3,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
  },
  portraitContainer: {
    width: "90%",
    aspectRatio: 1,
    borderRadius: 16,
    padding: 4,
    backgroundColor: "#1A1A1A",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  portraitRing: {
    width: "100%",
    height: "100%",
    borderRadius: 14,
    padding: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  characterPortrait: {
    width: "100%",
    height: "100%",
    borderRadius: 12,
  },
  characterName: {
    fontSize: 20,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 10,
    marginTop: 0,
    backgroundColor: "rgba(30, 40, 70, 0.7)",
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 20,
    overflow: "hidden",
    letterSpacing: 0.5,
    textAlign: "center",
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.15)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.6,
    shadowRadius: 3,
    elevation: 3,
  },
  relationshipContainer: {
    width: "95%",
    alignItems: "center",
    position: "absolute",
    bottom: 20,
    justifyContent: "center",
    flexDirection: "column",
    backgroundColor: "#1e1e25",
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 20,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    zIndex: 999,
  },
  relationshipBar: {
    width: "100%",
    height: 14,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#232336",
    marginTop: 12,
    position: "relative",
  },
  relationshipFill: {
    height: "100%",
    borderRadius: 20,
    backgroundColor: "#00cec9",
    position: "relative",
  },
  relationshipLabel: {
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 1,
    color: "#00cec9",
    textAlign: "center",
    marginBottom: 5,
    textTransform: "uppercase",
  },
  placeholderContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderText: {
    fontSize: 18,
    color: "#666",
    fontStyle: "italic",
  },
  queueIconButton: {
    position: "absolute",
    bottom: 6,
    right: 6,
    backgroundColor: "rgba(30,30,30,0.8)",
    borderRadius: 12,
    padding: 2,
    zIndex: 2,
  },
  nextTagSmall: {
    position: "absolute",
    bottom: 4,
    right: 4,
    backgroundColor: "#a259f7",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    zIndex: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 1,
    elevation: 2,
  },
  nextTagTextSmall: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  cardWrapper: {
    position: "relative",
  },
  cardOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "transparent",
    zIndex: 5,
  },
});
