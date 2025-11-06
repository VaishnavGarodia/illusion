import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  TextInput,
  ActivityIndicator,
  Dimensions,
  Platform,
  Keyboard,
  KeyboardAvoidingView,
} from "react-native";
import { fetchUserCampaigns } from "../services/campaignService";
import EmptyState from "../components/common/EmptyState";
import KeyboardSpacerView from "../components/common/KeyboardSpacerView";
import { useNavigation } from "@react-navigation/native";

// ... rest of the imports and component code ...

// Inside the return statement of the component, add the KeyboardSpacerView
// right before closing the KeyboardAvoidingView (or as the last element)

// Find the KeyboardAvoidingView in the file and add the KeyboardSpacerView
// as its last child component, similar to:
//
// <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : "height"}>
//   <View style={{ flex: 1 }}>
//     {/* ... existing content ... */}
//   </View>
//   <KeyboardSpacerView color="#E17055" lineHeight={2} />
// </KeyboardAvoidingView>
//
// If there is no KeyboardAvoidingView yet, wrap the main content with one and add the KeyboardSpacerView
