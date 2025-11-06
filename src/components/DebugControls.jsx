// src/components/DebugControls.jsx
import React from 'react';
import { View, Button, StyleSheet } from 'react-native';

/**
 * Component for debug control buttons
 */
const DebugControls = ({ 
  isLoading,
  isProcessing,
  aiResponse,
  fullTranscript,
  onSpeakResponse,
  onSpeakTranscript,
  onStopSpeaking,
  onClearTranscript,
  onTestLLM,
  onTestTTS
}) => {
  return (
    <View style={styles.buttonGrid}>
      <View style={styles.buttonRow}>
        <View style={styles.gridButton}>
          <Button 
            title="Speak Response" 
            onPress={onSpeakResponse}
            disabled={isLoading || !aiResponse}
            color="#4169e1"
          />
        </View>
        
        <View style={styles.gridButton}>
          <Button 
            title="Speak Transcript" 
            onPress={onSpeakTranscript}
            disabled={isLoading || fullTranscript.length === 0}
            color="#4169e1"
          />
        </View>
      </View>
      
      <View style={styles.buttonRow}>
        <View style={styles.gridButton}>
          <Button 
            title="Stop Speaking" 
            onPress={onStopSpeaking}
            disabled={!isLoading}
            color="#ff6347"
          />
        </View>
        
        <View style={styles.gridButton}>
          <Button 
            title="Clear Transcript" 
            onPress={onClearTranscript}
            disabled={isLoading || fullTranscript.length === 0}
            color="#808080"
          />
        </View>
      </View>
      
      <View style={styles.buttonRow}>
        <View style={styles.gridButton}>
          <Button 
            title="Test LLM" 
            onPress={onTestLLM}
            disabled={isProcessing}
            color="#4682b4"
          />
        </View>
        
        <View style={styles.gridButton}>
          <Button 
            title="Test TTS" 
            onPress={onTestTTS}
            color="#2e8b57"
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  buttonGrid: {
    width: '100%',
    marginTop: 10,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  gridButton: {
    flex: 1,
    marginHorizontal: 5,
  },
});

export default DebugControls;