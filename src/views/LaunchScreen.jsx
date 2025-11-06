// src/views/LaunchScreen.jsx
import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";

/**
 * Launch Screen component that serves as the main entry point to the app
 * @param {Object} props - Component props
 * @param {Function} props.onScreenChange - Callback when a button is pressed
 */
const LaunchScreen = ({ onScreenChange }) => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Illusionary</Text>

      <TouchableOpacity
        style={[styles.optionButton, styles.allCharactersButton]}
        onPress={() => onScreenChange("allCharacters")}
      >
        <Text style={styles.optionText}>Characters</Text>
        <Text style={styles.optionSubtitle}>
          Create and manage your characters
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.optionButton, styles.campaignsListButton]}
        onPress={() => onScreenChange("campaignsList")}
      >
        <Text style={styles.optionText}>Your Campaigns</Text>
        <Text style={styles.optionSubtitle}>
          View and manage your campaigns
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.optionButton, styles.settingsButton]}
        onPress={() => onScreenChange("settings")}
      >
        <Text style={styles.optionText}>Settings</Text>
        <Text style={styles.optionSubtitle}>Configure your experience</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#121212",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#FFD700",
    marginBottom: 40,
  },
  optionButton: {
    width: "100%",
    padding: 20,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
  },
  allCharactersButton: {
    backgroundColor: "#1A1A1A",
    borderColor: "#E17055",
  },
  campaignsListButton: {
    backgroundColor: "#1A1A1A",
    borderColor: "#4CAF50",
  },
  settingsButton: {
    backgroundColor: "#1A1A1A",
    borderColor: "#64B5F6",
  },
  optionText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFF",
    marginBottom: 4,
  },
  optionSubtitle: {
    fontSize: 14,
    color: "#999",
  },
});

export default LaunchScreen;
