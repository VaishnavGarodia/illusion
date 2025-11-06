import React from "react";
import { View, StyleSheet, SafeAreaView } from "react-native";
import RecordButton from "../components/RecordButton";
import TranscriptView from "../components/TranscriptView";
import useTranscription from "../hooks/useTranscription/index";

const RecordingView = () => {
  const { isRecording, tempPhrase, startRecording, stopRecording } =
    useTranscription();

  return (
    <SafeAreaView style={styles.container}>
      <RecordButton
        isRecording={isRecording}
        onPress={isRecording ? stopRecording : startRecording}
      />
      <TranscriptView tempPhrase={tempPhrase} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#F5F5F5",
  },
});

export default RecordingView;
