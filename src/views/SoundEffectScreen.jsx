// src/views/SoundEffectScreen.jsx
import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Alert,
  Platform,
  Switch,
  PanResponder,
} from "react-native";
import Sound from "react-native-sound";
import RNFS from "react-native-fs";
import soundEffectsService from "../services/soundEffectsService";

const SoundEffectScreen = ({ onBack }) => {
  const [soundDescription, setSoundDescription] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [soundHistory, setSoundHistory] = useState([]);
  const [savedSounds, setSavedSounds] = useState([]);
  const [error, setError] = useState(null);

  // Duration settings
  const [useDuration, setUseDuration] = useState(false);
  const [duration, setDuration] = useState(5); // Default duration in seconds

  // Prompt influence
  const [promptInfluence, setPromptInfluence] = useState(0.3); // Default prompt influence

  // Advanced mode toggle
  const [showAdvanced, setShowAdvanced] = useState(false);

  const soundRef = useRef(null);
  const durationSliderRef = useRef(null);
  const influenceSliderRef = useRef(null);

  // Load saved sounds on mount
  useEffect(() => {
    loadSavedSounds();
  }, []);

  // Load saved sounds from storage
  const loadSavedSounds = async () => {
    try {
      const savePath = getSavedSoundsPath();
      const exists = await RNFS.exists(savePath);

      if (exists) {
        const content = await RNFS.readFile(savePath, "utf8");
        const loadedSounds = JSON.parse(content);
        setSavedSounds(loadedSounds);
      }
    } catch (error) {
      console.error("Error loading saved sounds:", error);
    }
  };

  // Save sounds to storage
  const persistSavedSounds = async (sounds) => {
    try {
      const savePath = getSavedSoundsPath();
      await RNFS.writeFile(savePath, JSON.stringify(sounds), "utf8");
    } catch (error) {
      console.error("Error saving sounds:", error);
    }
  };

  // Get the path for saved sounds file
  const getSavedSoundsPath = () => {
    const baseDir =
      Platform.OS === "ios"
        ? RNFS.DocumentDirectoryPath
        : RNFS.CachesDirectoryPath;
    return `${baseDir}/saved_sounds.json`;
  };

  // Generate and play sound based on description
  const generateSound = async () => {
    if (!soundDescription.trim()) {
      Alert.alert("Error", "Please enter a sound description");
      return;
    }

    try {
      // Reset error state
      setError(null);

      // Stop any playing sound
      if (soundRef.current) {
        soundRef.current.stop();
        soundRef.current.release();
        soundRef.current = null;
      }

      setIsGenerating(true);

      console.log(`Generating sound effect: "${soundDescription}"`);

      // Use our service to generate the sound effect
      const filePath = await soundEffectsService.generateSoundEffect(
        soundDescription,
        // Only pass duration if enabled, otherwise null for auto-duration
        useDuration ? duration : null,
        promptInfluence
      );

      // Add to history
      const newHistoryItem = {
        id: new Date().getTime(),
        description: soundDescription,
        path: filePath,
        date: new Date().toLocaleString(),
        duration: useDuration ? duration : "auto",
        influence: promptInfluence,
      };

      setSoundHistory((prevHistory) => [newHistoryItem, ...prevHistory]);

      // Play the sound
      playSound(filePath);
    } catch (error) {
      console.error("Error generating sound:", error);
      setError(error.message || "Unknown error occurred");
      Alert.alert("Error", `Failed to generate sound: ${error.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  // Play a sound from file path
  const playSound = (filePath) => {
    // Configure sound
    Sound.setCategory("Playback");

    // Create new sound object
    const sound = new Sound(filePath, "", (error) => {
      if (error) {
        console.error("Error loading sound:", error);
        Alert.alert("Error", "Failed to load sound file");
        return;
      }

      // Store reference for cleanup
      soundRef.current = sound;

      // Play the sound
      sound.play((success) => {
        if (!success) {
          console.error("Sound playback failed");
        }

        // Avoid memory leaks
        sound.release();
        soundRef.current = null;
      });
    });
  };

  // Stop current sound playback
  const stopSound = () => {
    if (soundRef.current) {
      soundRef.current.stop();
      soundRef.current.release();
      soundRef.current = null;
    }
  };

  // Replay a sound from history
  const replaySound = (historyItem) => {
    playSound(historyItem.path);
  };

  // Save a sound to the saved sounds list
  const saveSound = (item) => {
    const isAlreadySaved = savedSounds.some((sound) => sound.id === item.id);

    if (isAlreadySaved) {
      Alert.alert(
        "Already Saved",
        "This sound is already in your saved sounds."
      );
      return;
    }

    const updatedSavedSounds = [...savedSounds, item];
    setSavedSounds(updatedSavedSounds);
    persistSavedSounds(updatedSavedSounds);

    Alert.alert("Saved", "Sound effect saved successfully.");
  };

  // Delete a sound from saved sounds
  const deleteSavedSound = (id) => {
    Alert.alert(
      "Delete Sound",
      "Are you sure you want to delete this saved sound?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            const updatedSavedSounds = savedSounds.filter(
              (sound) => sound.id !== id
            );
            setSavedSounds(updatedSavedSounds);
            persistSavedSounds(updatedSavedSounds);
          },
        },
      ]
    );
  };

  // Format the duration value for display
  const formatDuration = (value) => {
    if (value === "auto") return "Auto";
    return `${Number(value).toFixed(1)} sec`;
  };

  // Format the influence value for display
  const formatInfluence = (value) => {
    return value.toFixed(1);
  };

  // Create PanResponder for duration slider
  const createDurationPanResponder = () => {
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt, gestureState) => {
        // Remember the initial touch position
      },
      onPanResponderMove: (evt, gestureState) => {
        if (durationSliderRef.current) {
          durationSliderRef.current.measure(
            (x, y, width, height, pageX, pageY) => {
              // Calculate relative position (0-1)
              const relativeX = Math.max(
                0,
                Math.min(1, (evt.nativeEvent.pageX - pageX) / width)
              );

              // Convert to duration value (0.5-22)
              const newDuration = 0.5 + relativeX * 21.5;
              setDuration(newDuration);
            }
          );
        }
      },
      onPanResponderRelease: () => {
        // The user has released all touches
      },
    });
  };

  // Create PanResponder for influence slider
  const createInfluencePanResponder = () => {
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt, gestureState) => {
        // Remember the initial touch position
      },
      onPanResponderMove: (evt, gestureState) => {
        if (influenceSliderRef.current) {
          influenceSliderRef.current.measure(
            (x, y, width, height, pageX, pageY) => {
              // Calculate relative position (0-1)
              const relativeX = Math.max(
                0,
                Math.min(1, (evt.nativeEvent.pageX - pageX) / width)
              );

              // Set the influence value directly (it's already 0-1)
              setPromptInfluence(relativeX);
            }
          );
        }
      },
      onPanResponderRelease: () => {
        // The user has released all touches
      },
    });
  };

  // Initialize pan responders
  const durationPanResponder = createDurationPanResponder();
  const influencePanResponder = createInfluencePanResponder();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Sound Effects</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Main content */}
      <ScrollView style={styles.scrollView}>
        {/* Sound Generator */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Generate Sound Effects</Text>

          <Text style={styles.label}>Description:</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter sound description (e.g., 'Dog barking')"
            placeholderTextColor="#888"
            value={soundDescription}
            onChangeText={setSoundDescription}
            multiline
          />

          {/* Advanced Options Toggle */}
          <View style={styles.advancedToggle}>
            <Text style={styles.toggleLabel}>Advanced Options</Text>
            <Switch
              value={showAdvanced}
              onValueChange={setShowAdvanced}
              trackColor={{ false: "#444", true: "#9B59B6" }}
              thumbColor={"#fff"}
            />
          </View>

          {/* Advanced Options */}
          {showAdvanced && (
            <View style={styles.advancedOptions}>
              {/* Duration Controls */}
              <View style={styles.optionRow}>
                <Text style={styles.optionLabel}>Custom Duration:</Text>
                <Switch
                  value={useDuration}
                  onValueChange={setUseDuration}
                  trackColor={{ false: "#444", true: "#9B59B6" }}
                  thumbColor={"#fff"}
                />
              </View>

              {useDuration && (
                <View style={styles.sliderContainer}>
                  <Text style={styles.parameterLabel}>
                    Duration: {formatDuration(duration)}
                  </Text>
                  <View
                    style={styles.sliderTrack}
                    ref={durationSliderRef}
                    {...durationPanResponder.panHandlers}
                  >
                    <View
                      style={[
                        styles.sliderFill,
                        { width: `${((duration - 0.5) / 21.5) * 100}%` },
                      ]}
                    />
                    <View
                      style={[
                        styles.sliderThumb,
                        { left: `${((duration - 0.5) / 21.5) * 100}%` },
                      ]}
                    />
                  </View>
                  <View style={styles.sliderLabels}>
                    <Text style={styles.sliderMinLabel}>0.5s</Text>
                    <Text style={styles.sliderMaxLabel}>22s</Text>
                  </View>
                </View>
              )}

              {/* Prompt Influence */}
              <View style={styles.sliderContainer}>
                <Text style={styles.parameterLabel}>
                  Prompt Influence: {formatInfluence(promptInfluence)}
                </Text>
                <View
                  style={styles.sliderTrack}
                  ref={influenceSliderRef}
                  {...influencePanResponder.panHandlers}
                >
                  <View
                    style={[
                      styles.sliderFill,
                      { width: `${promptInfluence * 100}%` },
                    ]}
                  />
                  <View
                    style={[
                      styles.sliderThumb,
                      { left: `${promptInfluence * 100}%` },
                    ]}
                  />
                </View>
                <View style={styles.sliderLabels}>
                  <Text style={styles.sliderMinLabel}>0.0</Text>
                  <Text style={styles.sliderMaxLabel}>1.0</Text>
                </View>
                <Text style={styles.parameterHint}>
                  Higher values make the sound follow your description more
                  closely.
                </Text>
              </View>
            </View>
          )}

          <View style={styles.infoContainer}>
            <Text style={styles.infoText}>
              ℹ️ Be as descriptive as possible. For example, instead of just
              "thunder", try "rolling thunder with distant rumbles and rain".
            </Text>
          </View>

          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[
                styles.button,
                styles.generateButton,
                (isGenerating || !soundDescription.trim()) &&
                  styles.buttonDisabled,
              ]}
              onPress={generateSound}
              disabled={isGenerating || !soundDescription.trim()}
            >
              {isGenerating ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Generate & Play</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.button,
                styles.stopButton,
                (!soundRef.current || isGenerating) && styles.buttonDisabled,
              ]}
              onPress={stopSound}
              disabled={!soundRef.current || isGenerating}
            >
              <Text style={styles.buttonText}>Stop</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Sound History */}
        {soundHistory.length > 0 && (
          <View style={styles.historyContainer}>
            <Text style={styles.historyTitle}>Recent Sounds</Text>

            {soundHistory.map((item) => (
              <View key={item.id} style={styles.historyItem}>
                <View style={styles.historyTextContainer}>
                  <Text style={styles.historyDescription}>
                    {item.description}
                  </Text>
                  <Text style={styles.historyDetail}>
                    {formatDuration(item.duration)} • Influence:{" "}
                    {formatInfluence(item.influence)}
                  </Text>
                  <Text style={styles.historyDate}>{item.date}</Text>
                </View>

                <View style={styles.historyButtonsContainer}>
                  <TouchableOpacity
                    style={styles.saveButton}
                    onPress={() => saveSound(item)}
                  >
                    <Text style={styles.saveButtonText}>💾</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.playButton}
                    onPress={() => replaySound(item)}
                  >
                    <Text style={styles.playButtonText}>▶</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            {/* Clear history button */}
            <TouchableOpacity
              style={styles.clearButton}
              onPress={() => setSoundHistory([])}
            >
              <Text style={styles.clearButtonText}>Clear History</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Saved Sound Effects */}
        <View style={styles.savedContainer}>
          <Text style={styles.savedTitle}>Saved Sound Effects</Text>

          {savedSounds.length === 0 ? (
            <Text style={styles.emptySavedText}>
              No saved sound effects. Save sounds from the Recent Sounds list.
            </Text>
          ) : (
            savedSounds.map((item) => (
              <View key={item.id} style={styles.savedItem}>
                <View style={styles.savedTextContainer}>
                  <Text style={styles.savedDescription}>
                    {item.description}
                  </Text>
                  <Text style={styles.savedDetail}>
                    {formatDuration(item.duration)} • Influence:{" "}
                    {formatInfluence(item.influence)}
                  </Text>
                </View>

                <View style={styles.savedButtonsContainer}>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => deleteSavedSound(item.id)}
                  >
                    <Text style={styles.deleteButtonText}>🗑️</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.playButton}
                    onPress={() => replaySound(item)}
                  >
                    <Text style={styles.playButtonText}>▶</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#121212",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#2a2a2a",
    justifyContent: "center",
    alignItems: "center",
  },
  backButtonText: {
    fontSize: 24,
    color: "#9B59B6",
    fontWeight: "bold",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#9B59B6",
    textAlign: "center",
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  card: {
    backgroundColor: "#222",
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#9B59B6",
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#9B59B6",
    marginBottom: 16,
    textAlign: "center",
  },
  label: {
    fontSize: 16,
    color: "#e1e1e1",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#333",
    borderRadius: 8,
    padding: 12,
    color: "#fff",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#444",
    minHeight: 80,
  },
  advancedToggle: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#333",
  },
  toggleLabel: {
    fontSize: 16,
    color: "#e1e1e1",
  },
  advancedOptions: {
    marginBottom: 16,
    backgroundColor: "#2a2a2a",
    borderRadius: 8,
    padding: 12,
  },
  optionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  optionLabel: {
    fontSize: 14,
    color: "#e1e1e1",
  },
  sliderContainer: {
    marginBottom: 16,
  },
  sliderTrack: {
    height: 20,
    backgroundColor: "#444",
    borderRadius: 10,
    overflow: "hidden",
    position: "relative",
    marginVertical: 8,
  },
  sliderFill: {
    height: "100%",
    backgroundColor: "#9B59B6",
    borderRadius: 10,
    position: "absolute",
    left: 0,
    top: 0,
  },
  sliderThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#fff",
    position: "absolute",
    top: 0,
    marginLeft: -10,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
  },
  sliderLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  sliderMinLabel: {
    fontSize: 12,
    color: "#aaa",
  },
  sliderMaxLabel: {
    fontSize: 12,
    color: "#aaa",
  },
  parameterLabel: {
    fontSize: 14,
    color: "#e1e1e1",
    marginBottom: 4,
  },
  parameterHint: {
    fontSize: 12,
    color: "#999",
    marginTop: 4,
    fontStyle: "italic",
  },
  infoContainer: {
    backgroundColor: "rgba(155, 89, 182, 0.1)",
    borderRadius: 8,
    padding: 10,
    marginBottom: 16,
  },
  infoText: {
    color: "#b19cd9",
    fontSize: 12,
    lineHeight: 18,
  },
  errorContainer: {
    backgroundColor: "rgba(231, 76, 60, 0.1)",
    borderRadius: 8,
    padding: 10,
    marginBottom: 16,
  },
  errorText: {
    color: "#e74c3c",
    fontSize: 12,
    lineHeight: 18,
  },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  button: {
    flex: 1,
    borderRadius: 8,
    padding: 12,
    alignItems: "center",
    marginHorizontal: 5,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  generateButton: {
    backgroundColor: "#9B59B6",
  },
  stopButton: {
    backgroundColor: "#e74c3c",
  },
  buttonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
  historyContainer: {
    backgroundColor: "#222",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#555",
    marginBottom: 20,
  },
  historyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#e1e1e1",
    marginBottom: 12,
  },
  historyItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#333",
  },
  historyTextContainer: {
    flex: 1,
  },
  historyDescription: {
    fontSize: 16,
    color: "#e1e1e1",
    marginBottom: 4,
  },
  historyDetail: {
    fontSize: 12,
    color: "#9B59B6",
    marginBottom: 2,
  },
  historyDate: {
    fontSize: 12,
    color: "#888",
  },
  historyButtonsContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  saveButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#4682b4",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  saveButtonText: {
    fontSize: 18,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#9B59B6",
    justifyContent: "center",
    alignItems: "center",
  },
  playButtonText: {
    color: "#fff",
    fontSize: 18,
  },
  clearButton: {
    backgroundColor: "#444",
    padding: 8,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 16,
  },
  clearButtonText: {
    color: "#e1e1e1",
    fontSize: 14,
  },
  savedContainer: {
    backgroundColor: "#222",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#555",
    marginBottom: 20,
  },
  savedTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#e1e1e1",
    marginBottom: 12,
  },
  emptySavedText: {
    color: "#888",
    fontStyle: "italic",
    textAlign: "center",
    padding: 20,
  },
  savedItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#333",
  },
  savedTextContainer: {
    flex: 1,
  },
  savedDescription: {
    fontSize: 16,
    color: "#e1e1e1",
    marginBottom: 4,
  },
  savedDetail: {
    fontSize: 12,
    color: "#9B59B6",
    marginBottom: 2,
  },
  savedButtonsContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  deleteButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#e74c3c",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  deleteButtonText: {
    fontSize: 18,
  },
});

export default SoundEffectScreen;
