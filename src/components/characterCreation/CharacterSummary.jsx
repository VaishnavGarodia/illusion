import React from "react";
import { View, Text, Image, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";

const CharacterSummary = ({
  styles,
  selectedImage,
  characterName,
  physicalDescription,
  voiceDescriptionInput,
  voiceId,
  characterRace,
  characterClass,
  characterLevel,
  characterAlignment,
  characterBackground,
  inventory,
  traits,
  ideals,
  flaws,
  relationships,
  playVoiceSample, // New prop to play voice sample
  currentPlayingVoice, // New prop to track currently playing voice
  stopVoiceSample, // New prop to stop voice playback
}) => {
  return (
    <View style={styles.sectionContainer}>
      <Text style={styles.sectionTitle}>Character Summary</Text>
      <View style={styles.sectionDivider} />

      <View style={{ flexDirection: "row", marginBottom: 20 }}>
        {selectedImage && (
          <Image
            source={{ uri: selectedImage.image_url }}
            style={styles.summaryImage}
          />
        )}
        <View style={{ marginLeft: 10, flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: "bold", color: "#FFF" }}>
            {characterName || "Unnamed Character"}
          </Text>
          <Text style={{ fontSize: 14, color: "#AAA", marginTop: 5 }}>
            {characterRace && characterClass
              ? `${characterRace} ${characterClass}`
              : "Character"}
          </Text>
        </View>
      </View>

      {/* Core Info */}
      {characterName && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Name</Text>
          <Text style={styles.summaryValue}>{characterName}</Text>
        </View>
      )}

      {/* Voice Info with Play Button */}
      {voiceId && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Voice</Text>
          <View style={summaryStyles.voiceContainer}>
            <Text style={styles.summaryValue} numberOfLines={1}>
              {voiceDescriptionInput || "Custom Voice"}
            </Text>
            {playVoiceSample && (
              <TouchableOpacity
                style={[
                  summaryStyles.playButton,
                  currentPlayingVoice === voiceId && summaryStyles.playingButton
                ]}
                onPress={() => {
                  if (currentPlayingVoice === voiceId) {
                    stopVoiceSample();
                  } else {
                    playVoiceSample(voiceId);
                  }
                }}
                disabled={currentPlayingVoice !== null && currentPlayingVoice !== voiceId}
              >
                {currentPlayingVoice === voiceId ? (
                  <Text style={summaryStyles.playButtonText}>■</Text>
                ) : (
                  <Text style={summaryStyles.playButtonText}>▶</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Description summary */}
      {physicalDescription && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Description</Text>
          <Text style={styles.summaryValue} numberOfLines={2}>
            {physicalDescription}
          </Text>
        </View>
      )}

      {/* Only show these fields if they have values */}
      {characterRace && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Race</Text>
          <Text style={styles.summaryValue}>{characterRace}</Text>
        </View>
      )}

      {characterClass && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Class</Text>
          <Text style={styles.summaryValue}>{characterClass}</Text>
        </View>
      )}

      {characterLevel && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Level</Text>
          <Text style={styles.summaryValue}>{characterLevel}</Text>
        </View>
      )}

      {characterAlignment && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Alignment</Text>
          <Text style={styles.summaryValue}>{characterAlignment}</Text>
        </View>
      )}

      {characterBackground && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Background</Text>
          <Text style={styles.summaryValue}>{characterBackground}</Text>
        </View>
      )}

      {/* Advanced Details */}
      {inventory && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Inventory</Text>
          <Text style={styles.summaryValue} numberOfLines={1}>
            {inventory}
          </Text>
        </View>
      )}

      {traits && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Traits</Text>
          <Text style={styles.summaryValue} numberOfLines={1}>
            {traits}
          </Text>
        </View>
      )}

      {ideals && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Ideals</Text>
          <Text style={styles.summaryValue} numberOfLines={1}>
            {ideals}
          </Text>
        </View>
      )}

      {flaws && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Flaws</Text>
          <Text style={styles.summaryValue} numberOfLines={1}>
            {flaws}
          </Text>
        </View>
      )}

      {relationships && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Relationships</Text>
          <Text style={styles.summaryValue} numberOfLines={1}>
            {relationships}
          </Text>
        </View>
      )}

      {/* Show incomplete message if missing required fields */}
      {(!characterName || !voiceId || !physicalDescription) && (
        <Text
          style={{
            color: "#E17055",
            fontStyle: "italic",
            marginTop: 15,
            textAlign: "center",
          }}
        >
          * Complete required fields to save this character
        </Text>
      )}
    </View>
  );
};

// Custom styles for voice playback
const summaryStyles = StyleSheet.create({
  voiceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'flex-end',
  },
  playButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#E17055',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
  playingButton: {
    backgroundColor: '#888',
  },
  playButtonText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
});

export default CharacterSummary;
