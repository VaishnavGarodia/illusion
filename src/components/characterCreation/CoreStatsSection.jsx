import React from "react";
import {
  View,
  Text,
  TextInput,
  Keyboard,
  StyleSheet,
  Platform,
} from "react-native";

const CoreStatsSection = ({
  styles,
  characterTypeSelected,
  raceInputRef,
  characterRace,
  setCharacterRace,
  classInputRef,
  characterClass,
  setCharacterClass,
  levelInputRef,
  characterLevel,
  setCharacterLevel,
  backgroundInputRef,
  characterBackground,
  setCharacterBackground,
  alignmentInputRef,
  characterAlignment,
  setCharacterAlignment,
}) => {
  // Render nothing if character type doesn't require core stats
  if (characterTypeSelected < 2) {
    return null;
  }

  // Enhanced focus handling to work better with KeyboardAwareScrollView
  const enhancedFocus = (e) => {
    // Don't stop propagation - let the keyboard aware scroll view work naturally
    // Don't dismiss keyboard - let user interact normally
  };

  return (
    <View style={styles.sectionContainer}>
      <Text style={styles.sectionTitle}>Race</Text>
      <View style={styles.sectionDivider} />
      <TextInput
        ref={raceInputRef}
        style={[styles.nameInput, { textAlign: "left" }]}
        value={characterRace}
        onChangeText={setCharacterRace}
        placeholder="ex: Elf"
        placeholderTextColor="#888"
        returnKeyType="done"
        blurOnSubmit={true}
        onSubmitEditing={Keyboard.dismiss}
        onFocus={enhancedFocus}
        autoCorrect={false}
        spellCheck={false}
      />

      <Text style={styles.sectionTitle}>Class</Text>
      <View style={styles.sectionDivider} />
      <TextInput
        ref={classInputRef}
        style={[styles.nameInput, { textAlign: "left" }]}
        value={characterClass}
        onChangeText={setCharacterClass}
        placeholder="ex: Ranger"
        placeholderTextColor="#888"
        returnKeyType="done"
        blurOnSubmit={true}
        onSubmitEditing={Keyboard.dismiss}
        textAlignVertical="top"
        onFocus={enhancedFocus}
        autoCorrect={false}
        spellCheck={false}
      />

      <Text style={styles.sectionTitle}>Level</Text>
      <View style={styles.sectionDivider} />
      <TextInput
        ref={levelInputRef}
        style={[styles.nameInput, { textAlign: "left" }]}
        value={characterLevel}
        onChangeText={setCharacterLevel}
        placeholder="ex: 5"
        keyboardType="numeric"
        placeholderTextColor="#888"
        returnKeyType="done"
        blurOnSubmit={true}
        onSubmitEditing={Keyboard.dismiss}
        textAlignVertical="top"
        onFocus={enhancedFocus}
        autoCorrect={false}
        spellCheck={false}
      />

      <Text style={styles.sectionTitle}>Background</Text>
      <View style={styles.sectionDivider} />
      <TextInput
        ref={backgroundInputRef}
        style={[styles.nameInput, { textAlign: "left" }]}
        value={characterBackground}
        onChangeText={setCharacterBackground}
        placeholder="ex: Outlander"
        placeholderTextColor="#888"
        returnKeyType="done"
        blurOnSubmit={true}
        onSubmitEditing={Keyboard.dismiss}
        textAlignVertical="top"
        onFocus={enhancedFocus}
        autoCorrect={false}
        spellCheck={false}
      />

      <Text style={styles.sectionTitle}>Alignment</Text>
      <View style={styles.sectionDivider} />
      <TextInput
        ref={alignmentInputRef}
        style={[styles.nameInput, { textAlign: "left" }]}
        value={characterAlignment}
        onChangeText={setCharacterAlignment}
        placeholder="ex: Chaotic Good"
        placeholderTextColor="#888"
        returnKeyType="done"
        blurOnSubmit={true}
        onSubmitEditing={Keyboard.dismiss}
        textAlignVertical="top"
        onFocus={enhancedFocus}
        autoCorrect={false}
        spellCheck={false}
      />
    </View>
  );
};

export default CoreStatsSection;
