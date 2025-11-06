import React from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Keyboard,
  StyleSheet,
  Platform,
} from "react-native";

const AdvancedDetailsSection = ({
  styles,
  characterTypeSelected,
  inventoryInputRef,
  inventory,
  setInventory,
  traitsInputRef,
  traits,
  setTraits,
  idealsInputRef,
  ideals,
  setIdeals,
  flawsInputRef,
  flaws,
  setFlaws,
  relationshipsInputRef,
  relationships,
  setRelationships,
}) => {
  // Render nothing if character type doesn't require advanced stats
  if (characterTypeSelected < 2) {
    return null;
  }

  // Enhanced focus handling that works with KeyboardAwareScrollView
  // but doesn't create artifacts or issues when clicking
  const enhancedFocus = (e) => {
    // Don't stop propagation - let the keyboard aware scroll view work
    // Don't dismiss keyboard - let user interact normally
  };

  return (
    <View style={styles.sectionContainer}>
      <Text style={styles.sectionTitle}>
        Inventory (Weapons, Armor, Items, Gold):
      </Text>
      <View style={styles.sectionDivider} />
      <TextInput
        ref={inventoryInputRef}
        style={[styles.descriptionInput, { textAlign: "left" }]}
        multiline={true}
        value={inventory}
        onChangeText={setInventory}
        placeholder="ex: Longsword, Chainmail, Backpack, 15 GP"
        placeholderTextColor="#888"
        returnKeyType="done"
        blurOnSubmit={true}
        onSubmitEditing={Keyboard.dismiss}
        textAlignVertical="top"
        onFocus={enhancedFocus}
        autoCorrect={false}
        spellCheck={false}
      />

      <Text style={styles.sectionTitle}>Personality Traits:</Text>
      <View style={styles.sectionDivider} />
      <TextInput
        ref={traitsInputRef}
        style={[styles.descriptionInput, { textAlign: "left" }]}
        multiline={true}
        value={traits}
        onChangeText={setTraits}
        placeholder="ex: Brave but reckless"
        placeholderTextColor="#888"
        returnKeyType="done"
        blurOnSubmit={true}
        onSubmitEditing={Keyboard.dismiss}
        textAlignVertical="top"
        onFocus={enhancedFocus}
        autoCorrect={false}
        spellCheck={false}
      />

      <Text style={styles.sectionTitle}>Ideals:</Text>
      <View style={styles.sectionDivider} />
      <TextInput
        ref={idealsInputRef}
        style={[styles.descriptionInput, { textAlign: "left" }]}
        multiline={true}
        value={ideals}
        onChangeText={setIdeals}
        placeholder="ex: Justice above all"
        placeholderTextColor="#888"
        returnKeyType="done"
        blurOnSubmit={true}
        onSubmitEditing={Keyboard.dismiss}
        textAlignVertical="top"
        onFocus={enhancedFocus}
        autoCorrect={false}
        spellCheck={false}
      />

      <Text style={styles.sectionTitle}>Flaws:</Text>
      <View style={styles.sectionDivider} />
      <TextInput
        ref={flawsInputRef}
        style={[styles.descriptionInput, { textAlign: "left" }]}
        multiline={true}
        value={flaws}
        onChangeText={setFlaws}
        placeholder="ex: Impulsive and short-tempered"
        placeholderTextColor="#888"
        returnKeyType="done"
        blurOnSubmit={true}
        onSubmitEditing={Keyboard.dismiss}
        textAlignVertical="top"
        onFocus={enhancedFocus}
        autoCorrect={false}
        spellCheck={false}
      />

      <Text style={styles.sectionTitle}>Allies, Factions, Rivals:</Text>
      <View style={styles.sectionDivider} />
      <TextInput
        ref={relationshipsInputRef}
        style={[styles.descriptionInput, { textAlign: "left" }]}
        multiline={true}
        value={relationships}
        onChangeText={setRelationships}
        placeholder="ex: Member of the Thieves' Guild, Rival: Captain Jorik"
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

export default AdvancedDetailsSection;
