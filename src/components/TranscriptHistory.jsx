// src/components/TranscriptHistory.jsx
import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';

/**
 * Component for displaying transcript history
 */
const TranscriptHistory = ({ fullTranscript }) => {
  return (
    <View style={styles.transcriptContainer}>
      <Text style={styles.transcriptLabel}>Transcript History:</Text>
      <ScrollView style={styles.transcriptScroll}>
        {fullTranscript.map((item, index) => (
          <Text key={index} style={styles.transcriptItem}>
            {index + 1}. {item.text}
          </Text>
        ))}
        {fullTranscript.length === 0 && (
          <Text style={styles.emptyText}>
            No transcript yet. Start recording to see transcribed text.
          </Text>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  transcriptContainer: {
    width: "100%",
    marginVertical: 5,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: "#2e8b57",
    borderRadius: 8,
    padding: 10,
    backgroundColor: "#16213e",
  },
  transcriptLabel: {
    fontWeight: "bold",
    marginBottom: 5,
    color: "#e1e1e1",
  },
  transcriptScroll: {
    maxHeight: 60,
  },
  transcriptItem: {
    marginBottom: 3,
    fontSize: 14,
    color: "#e1e1e1",
  },
  emptyText: {
    fontStyle: "italic",
    color: "#888",
    textAlign: "center",
    marginTop: 10,
  },
});

export default TranscriptHistory;