import React from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Keyboard,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from "react-native";
import mixpanel from "../../services/mixpanelService"; // Adjust path

const VoiceSelector = ({
  styles, // Use styles from parent
  voiceInputRef,
  voiceDescriptionInput,
  setVoiceDescriptionInput,
  handleFindMatchingVoice,
  voiceDropdownOpen,
  setVoiceDropdownOpen,
  availableVoices,
  voiceId,
  setVoiceId,
  playVoiceSample, // New prop for playing voice samples
  currentPlayingVoice, // New prop for tracking currently playing voice
  stopVoiceSample, // New prop for stopping voice playback
}) => {
  // Enhanced focus handling to work better with KeyboardAwareScrollView
  const enhancedFocus = (e) => {
    // Don't stop propagation - let the keyboard aware scroll view work naturally
    // Don't dismiss keyboard - let user interact normally
  };

  // Helper to truncate text in the middle for display
  const truncateMid = (text, maxLength) => {
    if (!text) return "";
    if (text.length <= maxLength) return text;

    const halfLength = Math.floor((maxLength - 3) / 2);
    return (
      text.substring(0, halfLength) +
      "..." +
      text.substring(text.length - halfLength)
    );
  };

  return (
    <View style={styles.sectionContainer}>
      <Text style={styles.sectionTitle}>Describe Character's Voice</Text>
      <View style={styles.sectionDivider} />
      <TextInput
        ref={voiceInputRef}
        style={[styles.descriptionInput, { textAlign: "left" }]}
        multiline={true}
        value={voiceDescriptionInput}
        onChangeText={setVoiceDescriptionInput}
        placeholder="ex: Soft and mysterious, like a whisper in the dark"
        placeholderTextColor="#888"
        returnKeyType="done"
        blurOnSubmit={true}
        onSubmitEditing={Keyboard.dismiss}
        textAlignVertical="top"
        onFocus={enhancedFocus}
        autoCorrect={true}
        spellCheck={true}
      />

      <TouchableOpacity
        style={styles.button}
        onPress={handleFindMatchingVoice}
      >
        <Text style={styles.buttonText}>Find Matching Voice</Text>
      </TouchableOpacity>

      {/* Show stop button if any voice is currently playing */}
      {currentPlayingVoice && (
        <TouchableOpacity
          style={voiceRowStyles.stopButton}
          onPress={stopVoiceSample}
        >
          <Text style={voiceRowStyles.stopButtonText}>Stop Playback</Text>
        </TouchableOpacity>
      )}

      {/* Collapsible Voice Selection */}
      <TouchableOpacity
        onPress={() => {
          Keyboard.dismiss(); // Dismiss keyboard when toggling voice selection
          setVoiceDropdownOpen((prev) => !prev);
        }}
        style={styles.collapsibleHeader}
      >
        <Text style={styles.collapsibleHeaderText}>
          {voiceDropdownOpen ? "▼" : "▶"} Or Select Voice Manually (Will Update
          Description)
        </Text>
      </TouchableOpacity>
      {voiceDropdownOpen && (
        <View style={styles.voiceList}>
          <ScrollView nestedScrollEnabled={true}>
            {availableVoices.map((voice) => (
              <View key={voice.voice_id} style={voiceRowStyles.container}>
                <TouchableOpacity
                  style={[
                    styles.voiceOption,
                    voice.voice_id === voiceId && styles.selectedVoiceOption,
                    { flex: 1, marginRight: 8 }
                  ]}
                  onPress={() => {
                    setVoiceId(voice.voice_id);
                    setVoiceDescriptionInput(voice.voice_description);
                    // Don't close dropdown after selection
                    mixpanel.track("Select Voice Manually", {
                      selectedVoiceId: voice.voice_id,
                    });
                  }}
                >
                  <Text
                    style={[
                      styles.voiceText,
                      voice.voice_id === voiceId && styles.selectedVoiceText,
                    ]}
                  >
                    {voice.voice_description}
                  </Text>
                </TouchableOpacity>
                
                {/* Play/Stop button for voice sample */}
                <TouchableOpacity
                  style={[
                    voiceRowStyles.playButton,
                    voice.voice_id === currentPlayingVoice && voiceRowStyles.playingButton
                  ]}
                  onPress={() => {
                    if (voice.voice_id === currentPlayingVoice) {
                      stopVoiceSample();
                    } else {
                      playVoiceSample(voice.voice_id);
                    }
                  }}
                  disabled={currentPlayingVoice !== null && currentPlayingVoice !== voice.voice_id}
                >
                  {currentPlayingVoice === voice.voice_id ? (
                    <Text style={voiceRowStyles.playButtonText}>■</Text>
                  ) : (
                    <Text style={voiceRowStyles.playButtonText}>▶</Text>
                  )}
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
      
      {/* Add guidance text about playing samples */}
      {voiceDropdownOpen && (
        <Text style={voiceRowStyles.helpText}>
          Tap the play button to hear a sample of each voice. Tap again to stop.
        </Text>
      )}
      
      <Text style={styles.voiceIdDisplay}>
        {voiceId
          ? `Selected Voice: "${truncateMid(
              voiceDescriptionInput,
              40
            )}" (ID: ${voiceId})`
          : "No Voice Selected"}
      </Text>
    </View>
  );
};

// Custom styles for voice row layout
const voiceRowStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  playButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E17055',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playingButton: {
    backgroundColor: '#888',
  },
  playButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  stopButton: {
    backgroundColor: '#555',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  stopButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  helpText: {
    fontSize: 12,
    color: '#888',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 8,
    fontStyle: 'italic',
  }
});

export default VoiceSelector;
