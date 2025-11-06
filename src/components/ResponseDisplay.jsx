// src/components/ResponseDisplay.jsx
import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';

/**
 * Component for displaying AI responses
 */
const ResponseDisplay = ({ isProcessing, aiResponse }) => {
  return (
    <View style={styles.responseContainer}>
      <Text style={styles.responseLabel}>
        {isProcessing ? "Processing..." : "AI Response:"}
      </Text>
      <ScrollView style={styles.responseScroll}>
        <Text style={styles.responseText}>
          {aiResponse || "No response generated yet."}
        </Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  responseContainer: {
    width: "100%",
    marginVertical: 10,
    maxHeight: 80,
    borderWidth: 1,
    borderColor: "#4169e1",
    borderRadius: 8,
    padding: 10,
    backgroundColor: "#16213e",
  },
  responseLabel: {
    fontWeight: "bold",
    marginBottom: 5,
    color: "#e1e1e1",
  },
  responseScroll: {
    maxHeight: 50,
  },
  responseText: {
    fontSize: 15,
    color: "#e1e1e1",
  },
});

export default ResponseDisplay;