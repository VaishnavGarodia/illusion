import React from "react";
import { View, StyleSheet } from "react-native";

/**
 * A super simple non-animated keyboard line separator that matches
 * the implementation in the Select Characters screen.
 * The parent component should handle keyboard visibility.
 */
const KeyboardSpacerView = ({
  visible = false,
  color = "#E17055",
  lineHeight = 2,
}) => {
  // Always return null to remove the orange line
  return null;
};

const styles = StyleSheet.create({
  keyboardSpacer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
  },
});

export default KeyboardSpacerView;
