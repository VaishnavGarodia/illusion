import React, { useState, useEffect, useRef } from "react";
import {
  View,
  StyleSheet,
  Keyboard,
  Platform,
  SafeAreaView,
  Dimensions,
  KeyboardAvoidingView,
} from "react-native";
import CampaignsList from "./CampaignsList";
import AllCharactersView from "./AllCharactersView";
import BottomNavBar from "../components/common/BottomNavBar";
import KeyboardSpacerView from "../components/common/KeyboardSpacerView";

const TAB_BAR_HEIGHT = 60;
const PADDING_BOTTOM = 25;
const NAV_BAR_TOTAL_HEIGHT = TAB_BAR_HEIGHT + PADDING_BOTTOM;

const MainView = ({ initialTab = "campaigns", onExit, navigation }) => {
  const [activeListTab, setActiveListTab] = useState(initialTab);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  // Add useEffect to sync internal state with prop changes
  useEffect(() => {
    console.log(`MainView: initialTab prop changed to: ${initialTab}`);
    setActiveListTab(initialTab);
  }, [initialTab]);

  // Monitor keyboard visibility to hide/show the bottom nav bar
  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => {
        setKeyboardVisible(true);
      }
    );
    const keyboardDidHideListener = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => {
        setKeyboardVisible(false);
      }
    );

    return () => {
      keyboardDidShowListener.remove();
      keyboardDidHideListener.remove();
    };
  }, []);

  const handleTabChange = (targetList) => {
    // Notify parent to update initialListTab in App.jsx
    if (navigation && navigation.navigate) {
      navigation.navigate(targetList);
    } else if (onExit) {
      onExit(targetList);
    }
    // Also update local activeListTab state for instant responsiveness
    const newTab = targetList === "campaignsList" ? "campaigns" : "characters";
    setActiveListTab(newTab);
  };

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={"padding"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <SafeAreaView style={styles.contentArea}>
          <View
            style={
              activeListTab === "campaigns"
                ? styles.visibleView
                : styles.hiddenView
            }
          >
            <CampaignsList
              onExit={onExit}
              navigation={navigation}
              isVisible={activeListTab === "campaigns"}
            />
          </View>
          <View
            style={
              activeListTab === "characters"
                ? styles.visibleView
                : styles.hiddenView
            }
          >
            <AllCharactersView
              onExit={onExit}
              navigation={navigation}
              isVisible={activeListTab === "characters"}
            />
          </View>
        </SafeAreaView>

        {/* Replace the animated separator with KeyboardSpacerView */}
        <KeyboardSpacerView
          visible={keyboardVisible}
          color="#E17055"
          lineHeight={2}
        />

        <BottomNavBar
          activeTab={activeListTab}
          onTabPress={handleTabChange}
          isVisible={!keyboardVisible}
        />
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#121212",
  },
  kav: {
    flex: 1,
  },
  contentArea: {
    flex: 1,
    position: "relative",
  },
  visibleView: {
    flex: 1,
    display: "flex",
  },
  hiddenView: {
    flex: 0,
    display: "none",
  },
  // Remove keyboardSeparatorLine style as it's now handled by KeyboardSpacerView
});

export default MainView;
