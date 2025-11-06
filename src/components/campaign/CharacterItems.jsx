import React from "react";
import { View, Text, Image, TouchableOpacity, StyleSheet } from "react-native";
import { getTimeElapsed } from "../../utils/dateUtils";

// Regular character item component
export const CharacterItem = ({ character, isSelected, onToggle }) => (
  <TouchableOpacity
    style={[styles.characterCard, isSelected && styles.selectedCharacterCard]}
    onPress={() => onToggle(character)}
  >
    <Image source={{ uri: character.image }} style={styles.characterImage} />
    <View style={styles.characterInfo}>
      <View style={styles.characterNameRow}>
        <Text
          style={styles.characterName}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {character.name}
        </Text>
        <Text style={styles.createdTag}>
          {getTimeElapsed(character.createdAt)}
        </Text>
      </View>
      <Text style={styles.characterDescription} numberOfLines={2}>
        {character.description}
      </Text>
      {isSelected && (
        <View style={styles.selectedIndicator}>
          <Text style={styles.selectedText}>✓ Selected</Text>
        </View>
      )}
    </View>
  </TouchableOpacity>
);

// Compact character item for keyboard visible state
export const CompactCharacterItem = ({ character, isSelected, onToggle }) => (
  <TouchableOpacity
    style={[styles.compactCard, isSelected && styles.compactCardSelected]}
    onPress={() => onToggle(character)}
  >
    <Image source={{ uri: character.image }} style={styles.compactImage} />
    <View style={styles.compactInfo}>
      <View style={styles.compactTopRow}>
        <Text style={styles.compactName} numberOfLines={1} ellipsizeMode="tail">
          {character.name}
        </Text>
        {isSelected && (
          <View style={styles.compactSelectedIndicator}>
            <Text style={styles.compactSelectedText}>✓</Text>
          </View>
        )}
      </View>
      <Text style={styles.compactCreatedTag}>
        {getTimeElapsed(character.createdAt)}
      </Text>
    </View>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  // Regular character card styles
  characterCard: {
    flexDirection: "row",
    backgroundColor: "#222",
    borderRadius: 12,
    marginBottom: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#333",
  },
  selectedCharacterCard: {
    borderColor: "#E17055",
    borderWidth: 2,
    backgroundColor: "#2A2420",
  },
  characterImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#333",
  },
  characterInfo: {
    flex: 1,
    marginLeft: 12,
    justifyContent: "center",
  },
  characterNameRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
    flexWrap: "nowrap",
  },
  characterName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#FFF",
    flex: 1,
    marginRight: 8,
  },
  createdTag: {
    fontSize: 11,
    color: "#E17055",
    backgroundColor: "rgba(225, 112, 85, 0.15)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: "hidden",
    flexShrink: 0,
  },
  characterDescription: {
    fontSize: 14,
    color: "#AAA",
    marginBottom: 4,
  },
  selectedIndicator: {
    backgroundColor: "rgba(225, 112, 85, 0.7)",
    borderRadius: 4,
    paddingVertical: 2,
    paddingHorizontal: 6,
    alignSelf: "flex-start",
  },
  selectedText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "bold",
  },

  // Compact card styles
  compactCard: {
    width: "48%",
    height: 84,
    backgroundColor: "#222",
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: "#333",
    flexDirection: "column",
  },
  compactCardSelected: {
    borderColor: "#E17055",
    borderWidth: 2,
    backgroundColor: "#2A2420",
  },
  compactImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#333",
    marginBottom: 4,
  },
  compactInfo: {
    flex: 1,
  },
  compactTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 2,
    flexWrap: "nowrap",
  },
  compactName: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#FFF",
    flex: 1,
    marginRight: 4,
  },
  compactCreatedTag: {
    fontSize: 10,
    color: "#E17055",
    opacity: 0.9,
    flexShrink: 0,
  },
  compactSelectedIndicator: {
    backgroundColor: "rgba(225, 112, 85, 0.7)",
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 4,
  },
  compactSelectedText: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "bold",
  },
});

export default {
  CharacterItem,
  CompactCharacterItem,
};
