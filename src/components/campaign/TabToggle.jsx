import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";

/**
 * Toggle component for switching between New Campaign and Load Campaign tabs
 * @param {boolean} isNewCampaign - Whether the "New Campaign" tab is active
 * @param {function} setIsNewCampaign - Function to update the active tab state
 */
const TabToggle = ({ isNewCampaign, setIsNewCampaign }) => (
  <View style={styles.tabToggleContainer}>
    <TouchableOpacity
      style={[styles.tabButton, !isNewCampaign && styles.activeTabButton]}
      onPress={() => setIsNewCampaign(false)}
    >
      <Text style={styles.tabButtonText}>Load Campaign</Text>
    </TouchableOpacity>
    <TouchableOpacity
      style={[styles.tabButton, isNewCampaign && styles.activeTabButton]}
      onPress={() => setIsNewCampaign(true)}
    >
      <Text style={styles.tabButtonText}>New Campaign</Text>
    </TouchableOpacity>
  </View>
);

const styles = StyleSheet.create({
  tabToggleContainer: {
    flexDirection: "row",
    backgroundColor: "#1E1E1E",
    borderRadius: 12,
    margin: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
  },
  activeTabButton: {
    backgroundColor: "#2A1F1A",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E17055",
  },
  tabButtonText: {
    fontSize: 16,
    color: "#999",
    fontWeight: "500",
  },
});

export default TabToggle;
