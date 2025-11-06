import React, { useState, useEffect, useRef } from "react";

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  TextInput,
  Alert,
  SafeAreaView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  Switch,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useAuth } from "../context/AuthContext";
import { saveUserCharacter } from "../services/characterService";
import mixpanel, { trackError } from "../services/mixpanelService";
import {
  getCharactersList,
  subscribeToCharacterList,
} from "../services/realtime/index.js";
import CharacterTypeSelector from "../components/characterCreation/CharacterTypeSelector";
import PortraitSelector from "../components/characterCreation/PortraitSelector";
import VoiceSelector from "../components/characterCreation/VoiceSelector";
import BasicInfoSection from "../components/characterCreation/BasicInfoSection";
import CoreStatsSection from "../components/characterCreation/CoreStatsSection";
import AdvancedDetailsSection from "../components/characterCreation/AdvancedDetailsSection";
import CharacterSummary from "../components/characterCreation/CharacterSummary";
import {
  loadCharacterCreationResources,
  getVoicesFromCache,
  imageCache,
} from "../services/loadData";
import fetchWithRetry from "../utils/fetchWithRetry";
import Sound from "react-native-sound";
import RNFS from "react-native-fs";
import { ElevenLabsAPI } from "../hooks/useTextToSpeech/apiService";
import {
  playAudioSegment,
  getAudioFilePath,
  arrayBufferToBase64,
} from "../hooks/useTextToSpeech/audioUtils";

// For security, store your API key in a .env file and use a library like react-native-config
const OPENAI_API_KEY = "";
/**
 * Character Creation Screen component
 * Allows users to select a character, set a description, and save the character
 * @param {Object} props - Component props
 * @param {Function} props.onExit - Callback when back button is pressed
 * @param {Object} props.route - Route information including params
 */
const CharacterCreationScreen = ({ onExit, route }) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [portraits, setPortraits] = useState([]);
  const [voiceDescriptionInput, setVoiceDescriptionInput] = useState("");
  const [availableVoices, setAvailableVoices] = useState([]);

  const [selectedImage, setSelectedImage] = useState(null);

  const [physicalDescription, setPhysicalDescription] = useState("");
  const [voiceId, setVoiceId] = useState("");
  const [characterName, setCharacterName] = useState("");
  const [characterRace, setCharacterRace] = useState("");
  const [characterClass, setCharacterClass] = useState("");
  const [characterLevel, setCharacterLevel] = useState("");
  const [characterBackground, setCharacterBackground] = useState("");
  const [characterAlignment, setCharacterAlignment] = useState("");
  const [characterTypeSelected, setCharacterTypeSelected] = useState(null);

  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [voiceDropdownOpen, setVoiceDropdownOpen] = useState(false);
  const [inventory, setInventory] = useState("");
  const [traits, setTraits] = useState("");
  const [ideals, setIdeals] = useState("");
  const [flaws, setFlaws] = useState("");
  const [relationships, setRelationships] = useState("");

  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  const [currentPlayingVoice, setCurrentPlayingVoice] = useState(null);
  const soundRef = useRef(null);

  // Get source screen if available
  const sourceScreen = route?.params?.sourceScreen || "";

  // Add refs for TextInputs to allow programmatic focus
  const scrollRef = useRef(null);
  const voiceInputRef = useRef(null);
  const nameInputRef = useRef(null);
  const descriptionInputRef = useRef(null);
  // Add refs for all other inputs that might need focus handling
  const raceInputRef = useRef(null);
  const classInputRef = useRef(null);
  const levelInputRef = useRef(null);
  const backgroundInputRef = useRef(null);
  const alignmentInputRef = useRef(null);
  const inventoryInputRef = useRef(null);
  const traitsInputRef = useRef(null);
  const idealsInputRef = useRef(null);
  const flawsInputRef = useRef(null);
  const relationshipsInputRef = useRef(null);

  // Handle back navigation - respecting home screen navigation
  const handleBackNavigation = (afterSave = false) => {
    console.log(
      "Back navigation, source:",
      sourceScreen,
      "afterSave:",
      afterSave
    );

    if (afterSave) {
      // After saving, navigate based on source
      if (
        sourceScreen === "campaignBuilder" ||
        sourceScreen === "campaignsList"
      ) {
        // If came from campaigns, go back to campaigns
        console.log("Saving complete - returning to campaigns");
        onExit("campaignsList");
      } else {
        // For home or character sources, go to character list
        console.log("Saving complete - going to characters view");
        onExit("allCharacters");
      }
    } else if (sourceScreen === "home") {
      // If came from home screen, go back to home
      onExit("home");
    } else {
      // Default back behavior for all other screens
      onExit();
    }
  };

  useEffect(() => {
    // Load voices and images from loadData.js
    loadCharacterCreationResources(
      {
        setLoading: null,
        setPortraits,
        setVoices: setAvailableVoices,
        setSelectedImage,
      },
      (error) => {
        Alert.alert(
          "Error",
          "Failed to load resources for character creation. Please try again."
        );
      }
    );

    // Get initial data immediately from cache if available
    const voiceData = getVoicesFromCache();
    const imageData = imageCache.portraits || [];

    if (voiceData && voiceData.length > 0) {
      setAvailableVoices(voiceData);
      setLoading(false);
    }

    if (imageData && imageData.length > 0) {
      setPortraits(imageData);
      setSelectedImage(imageData[0]);
      setLoading(false);
    }

    // Subscribe to character list updates from realtime service
    const unsubscribe = subscribeToCharacterList((characters) => {
      // Handle any realtime updates if needed
      console.log("Character list updated:", characters.length, "characters");
    });

    // Reset all form state variables
    setCharacterTypeSelected(null);
    setVoiceDescriptionInput("");
    setVoiceId("");
    setCharacterName("");
    setPhysicalDescription("");
    setCharacterRace("");
    setCharacterClass("");
    setCharacterLevel("");
    setCharacterBackground("");
    setCharacterAlignment("");
    setInventory("");
    setTraits("");
    setIdeals("");
    setFlaws("");
    setRelationships("");
    setAdvancedOpen(false);
    setVoiceDropdownOpen(false);

    console.log("🔄 Character creation form state reset on startup");

    // Add Keyboard Listeners
    const keyboardDidShowListener = Keyboard.addListener(
      "keyboardDidShow",
      () => {
        console.log("Keyboard shown - enabling extra padding");
        setKeyboardVisible(true);
      }
    );
    const keyboardDidHideListener = Keyboard.addListener(
      "keyboardDidHide",
      () => {
        console.log("Keyboard hidden - disabling extra padding");
        setKeyboardVisible(false);
      }
    );

    return () => {
      keyboardDidHideListener.remove();
      keyboardDidShowListener.remove();
      unsubscribe(); // Clean up realtime subscription
    };
  }, []);

  const handleFindMatchingVoice = async () => {
    if (!voiceDescriptionInput.trim()) {
      Alert.alert("Please describe your character's voice.");
      return;
    }
    try {
      console.log(
        "Starting voice match with description:",
        voiceDescriptionInput
      );
      console.log("Available voices for matching:", availableVoices);

      if (!availableVoices || availableVoices.length === 0) {
        console.error("No voices available for matching!");
        Alert.alert("Error", "No voices available in the database.");
        return;
      }

      const systemPrompt = `You are a helpful assistant that matches character voice descriptions. A user will provide a desired voice description, and you will pick the most fitting voice from a list. You should match based on semantic similarity, considering similar character types, tones, and speaking styles. You will respond with only the corresponding voice ID. Do not include any labels, prefixes, explanations, or formatting — return only the raw ID string and nothing else.
          Example:
          Description: Deep and gravelly, like an old warrior.
          Response: q3W9fZk8MjD.
          
          Remember to match based on similar characteristics. For example, if a user asks for a "snarky goblin" and there's a voice for a "sneaky goblin who speaks in a low, scratchy voice", that would be a good match since both describe goblin characters with mischievous qualities.`;

      const voiceList = availableVoices
        .map((v) => `ID: ${v.voice_id}, Description: ${v.voice_description}`)
        .join("\n");

      console.log("Voice list being sent to OpenAI:", voiceList);

      console.log("Sending request to OpenAI...");
      const response = await fetchWithRetry(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: "gpt-3.5-turbo",
            messages: [
              {
                role: "system",
                content:
                  "You are a voice matching assistant. You will receive a voice description and a list of available voices. Your task is to return ONLY the voice_id of the best matching voice. Do not include any explanation or additional text.",
              },
              {
                role: "user",
                content: `Find the best matching voice for this description: "${voiceDescriptionInput}"\n\nAvailable voices:\n${voiceList}`,
              },
            ],
            temperature: 0.3,
            max_tokens: 20,
            top_p: 1,
            frequency_penalty: 0,
            presence_penalty: 0,
          }),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error("OpenAI API error response:", errorText);
        throw new Error(`OpenAI API error: ${response.status} ${errorText}`);
      }

      const result = await response.json();
      console.log("OpenAI API full response:", JSON.stringify(result, null, 2));

      if (result.error) {
        console.error("OpenAI returned an error:", result.error);
        throw new Error(result.error.message || "OpenAI returned an error");
      }

      const matchedVoiceId = result.choices?.[0]?.message?.content?.trim();
      console.log("Raw matched voice ID:", matchedVoiceId);

      // Clean up the voice ID - remove any quotes or extra characters
      const cleanVoiceId = matchedVoiceId?.replace(/['"]/g, "").trim();
      console.log("Cleaned voice ID:", cleanVoiceId);

      if (cleanVoiceId) {
        // Verify the matched ID exists in our available voices
        const matchExists = availableVoices.some(
          (v) => v.voice_id === cleanVoiceId
        );
        if (!matchExists) {
          console.error(
            "Available voice IDs:",
            availableVoices.map((v) => v.voice_id)
          );
          console.error(
            "OpenAI returned a voice ID that doesn't exist in our database:",
            cleanVoiceId
          );
          throw new Error("Invalid voice match returned");
        }

        setVoiceId(cleanVoiceId);
        mixpanel.track("Voice Match Selected", {
          matchedVoiceId: cleanVoiceId,
          inputDescription: voiceDescriptionInput,
        });
        Alert.alert("Voice Found", `Selected voice: ${cleanVoiceId}`);

        // Automatically play the voice sample after successful match
        playVoiceSample(cleanVoiceId);
      } else {
        throw new Error("No match returned");
      }
    } catch (error) {
      console.error("Error matching voice:", error);
      console.error("Error details:", error.message);
      Alert.alert("Error", "Could not find a matching voice.");
    }
  };

  const handleSaveCharacter = async () => {
    if (!user) {
      mixpanel.track("Save Attempt - Not Logged In");
      Alert.alert("Error", "You must be logged in to save a character.");
      return false;
    }
    if (!voiceId) {
      mixpanel.track("Save Attempt - Missing Voice");
      Alert.alert(
        "Error",
        "To save your character, you need to give your character a voice."
      );
      return false;
    }
    if (!characterName) {
      mixpanel.track("Save Attempt - Missing Name");
      Alert.alert(
        "Error",
        "To save your character, you need to give your character a name."
      );
      return false;
    }
    if (!physicalDescription) {
      mixpanel.track("Save Attempt - Missing Description");
      Alert.alert(
        "Error",
        "To save your character, you need to give your character a physical description."
      );
      return false;
    }

    try {
      setSaving(true);
      const startTime = Date.now();

      // Save the character to the database
      const result = await saveUserCharacter(
        voiceId,
        characterName,
        physicalDescription,
        characterTypeSelected,
        characterTypeSelected >= 2 ? characterRace : null,
        characterTypeSelected >= 2 ? characterClass : null,
        characterTypeSelected >= 2 ? characterLevel : null,
        characterTypeSelected >= 2 ? characterBackground : null,
        characterTypeSelected >= 2 ? characterAlignment : null,
        selectedImage?.image_url,
        characterTypeSelected >= 2 ? inventory : null,
        characterTypeSelected >= 2 ? traits : null,
        characterTypeSelected >= 2 ? ideals : null,
        characterTypeSelected >= 2 ? flaws : null,
        characterTypeSelected >= 2 ? relationships : null
      );

      const saveTime = Date.now() - startTime;
      console.log(`Character saved in ${saveTime}ms`);

      mixpanel.track("Save Character", {
        characterName: characterName,
        type: characterTypeSelected,
        save_time_ms: saveTime,
      });

      // Debug the sourceScreen value
      console.log("SAVE COMPLETE - Source screen at save time:", sourceScreen);

      // Determine if we should skip the confirmation dialog based on source screen
      const skipConfirmation = sourceScreen === "campaignBuilder";

      if (skipConfirmation) {
        // Immediately proceed to the next screen for better UX
        handleBackNavigation(true);
        return true;
      }

      // Show confirmation dialog in other cases
      Alert.alert(
        "Character Saved",
        `${characterName} has been saved to your collection.`,
        [
          {
            text: "OK",
            onPress: () => {
              console.log(
                "ALERT CLOSED - Navigating with source:",
                sourceScreen
              );
              handleBackNavigation(true);
            },
          },
        ]
      );

      return true;
    } catch (error) {
      console.error("Error saving character:", error);

      // Track the error
      trackError("character_save", error, "CharacterCreationScreen", {
        characterName,
        characterType: characterTypeSelected,
      });

      Alert.alert("Error", "Failed to save character. Please try again.");
      setSaving(false);
      return false;
    }
  };

  const playVoiceSample = async (selectedVoiceId) => {
    try {
      // Stop any currently playing voice samples
      if (soundRef.current) {
        soundRef.current.stop();
        soundRef.current.release();
        soundRef.current = null;
      }

      // Set the currently playing voice
      setCurrentPlayingVoice(selectedVoiceId);

      // Sample text for voice demonstration
      const sampleText = characterName
        ? `Greetings, adventurer! I'm ${characterName}, ready to embark on an adventure!`
        : "Oh hello there! Fancy meeting you here in this digital realm. Care for some adventure?";

      console.log(`Getting voice sample for voice ID: ${selectedVoiceId}`);

      // Initialize Sound to ensure it's ready
      Sound.setCategory("Playback");

      // Call the API to convert text to speech
      const audioData = await ElevenLabsAPI.textToSpeech(
        sampleText,
        selectedVoiceId
      );
      console.log("Audio data received, size:", audioData.byteLength);

      // Convert audio data to base64 and save to file
      const base64Data = arrayBufferToBase64(audioData);
      const audioFilePath = getAudioFilePath(
        `voice_sample_${selectedVoiceId}.mp3`
      );

      console.log("Saving audio to file:", audioFilePath);
      await RNFS.writeFile(audioFilePath, base64Data, "base64");

      // Verify file exists
      const fileExists = await RNFS.exists(audioFilePath);
      console.log(
        "File exists:",
        fileExists,
        "Size:",
        await RNFS.stat(audioFilePath).then((stat) => stat.size)
      );

      // Play the audio file with direct path format
      // For iOS, prepend 'file://' to ensure proper path formatting
      const formattedPath =
        Platform.OS === "ios"
          ? audioFilePath.replace("file://", "")
          : audioFilePath;

      console.log("Playing audio from path:", formattedPath);

      // Use a more direct approach to playing sound
      const sound = new Sound(formattedPath, "", (error) => {
        if (error) {
          console.error("Failed to load sound:", error);
          setCurrentPlayingVoice(null);
          Alert.alert("Error", `Could not play voice sample: ${error.message}`);
          return;
        }

        // Sound loaded successfully
        console.log("Sound loaded successfully");
        console.log("Sound duration:", sound.getDuration(), "seconds");

        // Set volume higher to ensure audibility
        sound.setVolume(3.0);

        // Play the sound
        sound.play((success) => {
          if (success) {
            console.log("Sound played successfully");
          } else {
            console.log("Sound playback failed");
          }

          sound.release();
          setCurrentPlayingVoice(null);
        });

        soundRef.current = sound;
      });
    } catch (error) {
      console.error("Error fetching voice sample:", error);
      setCurrentPlayingVoice(null);
      Alert.alert("Error", `Could not get voice sample: ${error.message}`);
    }
  };

  // Function to stop currently playing voice sample
  const stopVoiceSample = () => {
    if (soundRef.current) {
      console.log("Stopping voice sample playback");
      soundRef.current.stop();
      soundRef.current.release();
      soundRef.current = null;
      setCurrentPlayingVoice(null);
    }
  };

  // If no type selected, render the Type Selector component
  if (!characterTypeSelected) {
    return (
      <CharacterTypeSelector
        onSelectType={setCharacterTypeSelected}
        onBack={handleBackNavigation}
        sourceScreen={sourceScreen}
        styles={styles}
      />
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => {
              // Reset all form state when going back to type selection
              setCharacterTypeSelected(null);
              setSelectedImage(portraits.length > 0 ? portraits[0] : null);
              setVoiceDescriptionInput("");
              setVoiceId("");
              setCharacterName("");
              setPhysicalDescription("");
              setCharacterRace("");
              setCharacterClass("");
              setCharacterLevel("");
              setCharacterBackground("");
              setCharacterAlignment("");
              setInventory("");
              setTraits("");
              setIdeals("");
              setFlaws("");
              setRelationships("");
              setAdvancedOpen(false);
              setVoiceDropdownOpen(false);

              // Navigate back
              handleBackNavigation();
            }}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Character Creation</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            // Reset all form state when going back to type selection
            setCharacterTypeSelected(null);
            setSelectedImage(portraits.length > 0 ? portraits[0] : null);
            setVoiceDescriptionInput("");
            setVoiceId("");
            setCharacterName("");
            setPhysicalDescription("");
            setCharacterRace("");
            setCharacterClass("");
            setCharacterLevel("");
            setCharacterBackground("");
            setCharacterAlignment("");
            setInventory("");
            setTraits("");
            setIdeals("");
            setFlaws("");
            setRelationships("");
            setAdvancedOpen(false);
            setVoiceDropdownOpen(false);

            // Navigate back
            handleBackNavigation();
          }}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Character Creation</Text>
      </View>

      <KeyboardAwareScrollView
        ref={scrollRef}
        style={styles.characterInfoScrollView}
        contentContainerStyle={styles.characterInfoContentContainer}
        enableOnAndroid={true}
        enableAutomaticScroll={true}
        extraScrollHeight={120}
        extraHeight={200}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        keyboardOpeningTime={0}
        enableResetScrollToCoords={false}
        scrollToInputAdditionalOffset={90}
        keyboardDismissMode="interactive"
        maintainVisibleContentPosition={{
          minIndexForVisible: 0,
          autoscrollToTopThreshold: 10,
        }}
        scrollEventThrottle={16}
        scrollToOverflowEnabled={false}
      >
        <PortraitSelector
          portraits={portraits}
          selectedImage={selectedImage}
          onSelectImage={setSelectedImage}
          styles={styles}
        />

        <VoiceSelector
          styles={styles}
          voiceInputRef={voiceInputRef}
          voiceDescriptionInput={voiceDescriptionInput}
          setVoiceDescriptionInput={setVoiceDescriptionInput}
          handleFindMatchingVoice={handleFindMatchingVoice}
          voiceDropdownOpen={voiceDropdownOpen}
          setVoiceDropdownOpen={setVoiceDropdownOpen}
          availableVoices={availableVoices}
          voiceId={voiceId}
          setVoiceId={setVoiceId}
          playVoiceSample={playVoiceSample}
          currentPlayingVoice={currentPlayingVoice}
          stopVoiceSample={stopVoiceSample}
        />

        <BasicInfoSection
          styles={styles}
          nameInputRef={nameInputRef}
          characterName={characterName}
          setCharacterName={setCharacterName}
          descriptionInputRef={descriptionInputRef}
          physicalDescription={physicalDescription}
          setPhysicalDescription={setPhysicalDescription}
        />

        {/* Core Stats - Render if type >= 2 */}
        <CoreStatsSection
          styles={styles}
          characterTypeSelected={characterTypeSelected}
          raceInputRef={raceInputRef}
          characterRace={characterRace}
          setCharacterRace={setCharacterRace}
          classInputRef={classInputRef}
          characterClass={characterClass}
          setCharacterClass={setCharacterClass}
          levelInputRef={levelInputRef}
          characterLevel={characterLevel}
          setCharacterLevel={setCharacterLevel}
          backgroundInputRef={backgroundInputRef}
          characterBackground={characterBackground}
          setCharacterBackground={setCharacterBackground}
          alignmentInputRef={alignmentInputRef}
          characterAlignment={characterAlignment}
          setCharacterAlignment={setCharacterAlignment}
        />

        {/* Advanced Details - Render if type >= 2 AND toggle is ON */}
        {characterTypeSelected >= 2 && (
          <AdvancedDetailsSection
            styles={styles}
            characterTypeSelected={characterTypeSelected}
            advancedOpen={advancedOpen}
            setAdvancedOpen={setAdvancedOpen}
            inventoryInputRef={inventoryInputRef}
            inventory={inventory}
            setInventory={setInventory}
            traitsInputRef={traitsInputRef}
            traits={traits}
            setTraits={setTraits}
            idealsInputRef={idealsInputRef}
            ideals={ideals}
            setIdeals={setIdeals}
            flawsInputRef={flawsInputRef}
            flaws={flaws}
            setFlaws={setFlaws}
            relationshipsInputRef={relationshipsInputRef}
            relationships={relationships}
            setRelationships={setRelationships}
          />
        )}

        {/* Add visual separator before the character summary card */}
        <View
          style={{
            borderBottomWidth: 1,
            borderBottomColor: "#444",
            marginVertical: 20,
          }}
        />

        <CharacterSummary
          styles={styles}
          selectedImage={selectedImage}
          characterName={characterName}
          physicalDescription={physicalDescription}
          voiceDescriptionInput={voiceDescriptionInput}
          voiceId={voiceId}
          characterRace={characterRace}
          characterClass={characterClass}
          characterLevel={characterLevel}
          characterAlignment={characterAlignment}
          characterBackground={characterBackground}
          inventory={inventory}
          traits={traits}
          ideals={ideals}
          flaws={flaws}
          relationships={relationships}
          playVoiceSample={playVoiceSample}
          currentPlayingVoice={currentPlayingVoice}
          stopVoiceSample={stopVoiceSample}
        />

        <View style={styles.saveButtonContainer}>
          <TouchableOpacity
            style={[styles.saveButton, saving && styles.savingButton]}
            onPress={handleSaveCharacter}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Text style={styles.saveButtonText}>Save Character</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#121212",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    color: "#FFF",
    marginTop: 12,
    fontSize: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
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
    marginRight: 16,
  },
  backButtonText: {
    fontSize: 24,
    color: "#E17055",
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  sectionContainer: {
    backgroundColor: "#1E1E1E",
    borderRadius: 12,
    padding: 16,
    marginBottom: 30,
    borderWidth: 1,
    borderColor: "#2A2A2A",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#E17055",
    marginBottom: 12,
  },
  sectionDivider: {
    borderBottomWidth: 1,
    borderBottomColor: "#444",
    marginBottom: 20,
    paddingBottom: 2,
  },
  characterInfoScrollView: {
    flex: 1,
  },
  characterInfoContentContainer: {
    padding: 16,
    paddingBottom: 30,
  },
  characterHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  characterAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 12,
  },
  characterName: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFF",
  },
  inputLabel: {
    marginTop: 8,
    fontSize: 16,
    fontWeight: "bold",
    color: "#FFF",
    marginBottom: 8,
  },
  nameInput: {
    backgroundColor: "#2A2A2A",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#444",
    color: "#FFF",
    padding: 12,
    fontSize: 16,
    marginBottom: 30,
    textAlignVertical: "top",
    textAlign: "left",
    paddingTop: 12,
    includeFontPadding: false,
  },
  descriptionInput: {
    backgroundColor: "#2A2A2A",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#444",
    color: "#FFF",
    padding: 12,
    fontSize: 16,
    minHeight: 120,
    textAlignVertical: "top",
    marginBottom: 30,
    textAlign: "left",
    paddingTop: 12,
    includeFontPadding: false,
  },
  saveButtonContainer: {
    marginTop: 15,
    paddingTop: 20,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: "#2A2A2A",
    backgroundColor: "#1A1A1A",
  },
  saveButton: {
    backgroundColor: "#E17055",
    borderRadius: 8,
    padding: 16,
    alignItems: "center",
    height: 56,
    justifyContent: "center",
  },
  savingButton: {
    opacity: 0.7,
  },
  saveButtonText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFF",
  },
  typeSelectionContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#121212",
  },
  typeSelectionContent: {
    padding: 24,
    backgroundColor: "#1E1E1E",
    borderRadius: 16,
    maxWidth: 360,
    width: "100%",
    borderWidth: 1,
    borderColor: "#2A2A2A",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 5,
  },
  selectionTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#E17055",
    marginBottom: 8,
    textAlign: "center",
  },
  selectionSubtitle: {
    fontSize: 14,
    color: "#AAA",
    marginBottom: 24,
    lineHeight: 20,
    textAlign: "center",
  },
  selectionButton: {
    padding: 16,
    borderRadius: 10,
    marginBottom: 16,
    width: "100%",
    borderWidth: 1,
    borderColor: "#333",
    backgroundColor: "#252525",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  selectionButtonText: {
    fontSize: 17,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  selectionTooltip: {
    fontSize: 14,
    color: "#AAA",
    marginTop: 4,
    lineHeight: 20,
  },
  voiceIdDisplay: {
    marginTop: 8,
    marginBottom: 16,
    color: "#888",
    fontStyle: "italic",
    textAlign: "center",
  },
  label: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#FFF",
    marginBottom: 8,
    marginTop: 16,
  },
  voiceList: {
    maxHeight: 240,
    backgroundColor: "#1A1A1A",
    borderRadius: 10,
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  voiceOption: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 6,
    backgroundColor: "#2A2A2A",
    borderWidth: 1,
    borderColor: "#333",
  },
  selectedVoiceOption: {
    backgroundColor: "#333",
    borderColor: "#E17055",
  },
  voiceText: {
    fontSize: 15,
    color: "#DDD",
  },
  selectedVoiceText: {
    color: "#FFF",
    fontWeight: "bold",
  },
  inputWithHelperContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 15,
  },
  focusHelperButton: {
    marginLeft: 8,
    marginTop: 8,
    padding: 8,
    backgroundColor: "#333",
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  focusHelperButtonText: {
    fontSize: 16,
  },
  button: {
    backgroundColor: "#E17055",
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    marginTop: 15,
    marginBottom: 10,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#FFF",
  },
  collapsibleHeader: {
    paddingVertical: 12,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderColor: "#444",
  },
  collapsibleHeaderText: {
    color: "#E17055",
    fontSize: 16,
    fontWeight: "bold",
  },
  characterSelector: {
    paddingVertical: 10,
    maxHeight: 130,
  },
  characterCard: {
    width: 100,
    height: 100,
    marginHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#222",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#333",
    overflow: "hidden",
  },
  characterCardActive: {
    borderColor: "#E17055",
    borderWidth: 2,
  },
  characterCardImage: {
    width: "100%",
    height: "100%",
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#2A2A2A",
  },
  summaryLabel: {
    fontSize: 15,
    color: "#AAA",
    fontWeight: "600",
    marginRight: 10,
  },
  summaryValue: {
    fontSize: 15,
    color: "#FFF",
    textAlign: "right",
    flexShrink: 1, // Allow text to wrap/shrink if needed
  },
  summaryImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#444",
  },
});

export default CharacterCreationScreen;
