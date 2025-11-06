import React from "react";
import { View, Text, StyleSheet } from "react-native";

const TranscriptView = ({ tempPhrase }) => (
  <View style={styles.transcriptContainer}>
    <Text style={styles.transcriptLabel}>Transcript:</Text>
    <Text style={styles.transcriptText}>
      {tempPhrase || "Start recording to see transcription..."}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  transcriptContainer: {
    backgroundColor: "white",
    padding: 15,
    borderRadius: 10,
    width: "100%",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  transcriptLabel: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 10,
    color: "#333",
  },
  transcriptText: {
    fontSize: 16,
    color: "#666",
    lineHeight: 24,
  },
});

export default TranscriptView;
