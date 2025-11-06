import React from "react";
import {
  View,
  Text,
  TextInput,
  Keyboard,
  StyleSheet,
  Platform,
} from "react-native";

const BasicInfoSection = ({
  styles,
  nameInputRef,
  characterName,
  setCharacterName,
  descriptionInputRef,
  physicalDescription,
  setPhysicalDescription,
}) => {
  // Enhanced focus handling to work better with KeyboardAwareScrollView
  const enhancedFocus = (e) => {
    // Don't stop propagation - let the keyboard aware scroll view work naturally
    // Don't dismiss keyboard - let user interact normally
  };

  return (
    <View style={styles.sectionContainer}>
      <Text style={styles.sectionTitle}>Character Name</Text>
      <View style={styles.sectionDivider} />
      <TextInput
        ref={nameInputRef}
        style={[styles.nameInput, { textAlign: "left" }]}
        multiline={true}
        value={characterName}
        onChangeText={setCharacterName}
        placeholder="ex: Jardoth the Elder"
        placeholderTextColor="#888"
        returnKeyType="done"
        blurOnSubmit={true}
        onSubmitEditing={Keyboard.dismiss}
        textAlignVertical="top"
        onFocus={enhancedFocus}
        autoCorrect={false}
        spellCheck={false}
      />

      <Text style={styles.sectionTitle}>Physical Description</Text>
      <View style={styles.sectionDivider} />
      <TextInput
        ref={descriptionInputRef}
        style={[styles.descriptionInput, { textAlign: "left" }]}
        multiline={true}
        value={physicalDescription}
        onChangeText={setPhysicalDescription}
        placeholder="ex: An ancient wizard of considerable power."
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

export default BasicInfoSection;
