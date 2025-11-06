import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
} from "react-native";

const TAB_BAR_HEIGHT = 60; // Define height for calculations
const PADDING_BOTTOM = 25; // Increased safe area padding simulation

const BottomNavBar = ({ activeTab, onTabPress, isVisible }) => {
  const slideAnim = useRef(
    new Animated.Value(TAB_BAR_HEIGHT + PADDING_BOTTOM)
  ).current; // Start off-screen

  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: isVisible ? 0 : TAB_BAR_HEIGHT + PADDING_BOTTOM,
      duration: 250,
      useNativeDriver: true, // Use native driver for performance
    }).start();
  }, [isVisible]);

  return (
    <Animated.View
      style={[styles.container, { transform: [{ translateY: slideAnim }] }]}
    >
      <TouchableOpacity
        style={[
          styles.tabButton,
          activeTab === "campaigns" && styles.activeTabButton,
        ]}
        onPress={() => onTabPress("campaignsList")} // Target screen name
        disabled={activeTab === "campaigns"}
      >
        <Text
          style={[
            styles.tabText,
            activeTab === "campaigns" && styles.activeTabText,
          ]}
        >
          Campaigns
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[
          styles.tabButton,
          activeTab === "characters" && styles.activeTabButton,
        ]}
        onPress={() => onTabPress("allCharacters")} // Target screen name
        disabled={activeTab === "characters"}
      >
        <Text
          style={[
            styles.tabText,
            activeTab === "characters" && styles.activeTabText,
          ]}
        >
          Characters
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: TAB_BAR_HEIGHT + PADDING_BOTTOM,
    flexDirection: "row",
    backgroundColor: "#1E1E1E", // Dark background
    borderTopWidth: 1,
    borderTopColor: "#333", // Subtle separator
    paddingBottom: PADDING_BOTTOM, // Space for home indicator etc.
    paddingHorizontal: 10, // Side padding
    zIndex: 10, // Ensure it's above list content
  },
  tabButton: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    height: TAB_BAR_HEIGHT, // Height of the touchable area
    borderRadius: 8, // Slightly rounded corners for active state
    marginHorizontal: 5, // Space between buttons
  },
  activeTabButton: {
    backgroundColor: "#333", // Highlight background for active tab
  },
  tabText: {
    fontSize: 14,
    color: "#999", // Default text color
    fontWeight: "600",
  },
  activeTabText: {
    color: "#E17055", // Theme color for active text
  },
});

export default BottomNavBar;
