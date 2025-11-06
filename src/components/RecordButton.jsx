import React from "react";
import { TouchableOpacity, Text, StyleSheet } from "react-native";

const RecordButton = ({ isRecording, onPress }) => (
  <TouchableOpacity
    style={[styles.button, isRecording && styles.buttonRecording]}
    onPress={onPress}
  >
    <Text style={styles.buttonText}>
      {isRecording ? "Stop Recording" : "Start Recording"}
    </Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  button: {
    backgroundColor: "#4CAF50",
    padding: 15,
    borderRadius: 25,
    marginBottom: 20,
  },
  buttonRecording: {
    backgroundColor: "#f44336",
  },
  buttonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },
});

export default RecordButton;
