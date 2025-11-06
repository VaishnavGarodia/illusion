// src/components/CharacterSelector.jsx
import React from 'react';
import { View, Text, ScrollView, Button, StyleSheet } from 'react-native';

/**
 * Component for character selection
 */
const CharacterSelector = ({ 
  characters, 
  currentCharacter, 
  onCharacterChange 
}) => {
  return (
    <View style={styles.characterSelector}>
      <Text style={styles.characterLabel}>Character:</Text>
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false} 
        style={styles.characterScrollview}
      >
        {characters.map((char, index) => (
          <View key={index} style={styles.characterButtonContainer}>
            <Button
              title={char}
              onPress={() => onCharacterChange(index)}
              color={currentCharacter === char ? '#4169e1' : '#767577'}
            />
          </View>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  characterSelector: {
    width: "100%",
    marginTop: 5,
  },
  characterLabel: {
    fontSize: 16,
    marginBottom: 5,
    color: "#e1e1e1",
  },
  characterScrollview: {
    flexGrow: 0,
    marginBottom: 10,
  },
  characterButtonContainer: {
    marginRight: 8,
    minWidth: 100,
  }
});

export default CharacterSelector;