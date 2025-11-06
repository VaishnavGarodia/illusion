import React from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";

/**
 * Component for displaying the rolling summary of conversations
 * An independent component that takes props and doesn't rely on external state
 */
const RollingSummaryDisplay = ({ lastSummary = "", isGenerating = false }) => {
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>
        {isGenerating ? "Generating Summary..." : "Rolling Summary"}
      </Text>
      <ScrollView
        style={styles.summaryScroll}
        nestedScrollEnabled={true}
        showsVerticalScrollIndicator={true}
      >
        <Text
          style={{
            ...styles.summaryText,
            fontStyle: isGenerating ? "italic" : "normal",
          }}
        >
          {lastSummary || "No summary available"}
        </Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#222",
    padding: 15,
    borderRadius: 10,
    marginVertical: 10,
    height: 150,
    borderWidth: 1,
    borderColor: "#E17055",
  },
  heading: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 6,
    color: "#e1e1e1",
  },
  summaryScroll: {
    flex: 1,
    marginBottom: 5,
  },
  summaryText: {
    fontSize: 15,
    color: "#E17055",
    lineHeight: 22,
  },
});

export default RollingSummaryDisplay;
