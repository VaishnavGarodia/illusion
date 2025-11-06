import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";

const EmptyState = ({
  title,
  message,
  buttonText,
  onButtonPress,
  hideContentWhenKeyboardVisible,
}) => {
  return (
    <View style={styles.emptyStateContainer}>
      {!hideContentWhenKeyboardVisible && (
        <>
          <Text style={styles.emptyStateTitle}>{title}</Text>
          <Text style={styles.emptyStateText}>{message}</Text>
          <TouchableOpacity
            style={styles.emptyStateButton}
            onPress={onButtonPress}
          >
            <Text style={styles.emptyStateButtonText}>{buttonText}</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  emptyStateContainer: {
    alignItems: "center",
    alignSelf: "stretch",
    padding: 32,
    backgroundColor: "#1A1A1A",
    margin: 16,
    marginTop: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#333",
  },
  emptyStateTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#E17055",
    marginBottom: 12,
    textAlign: "center",
  },
  emptyStateText: {
    fontSize: 16,
    color: "#999",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 22,
  },
  emptyStateButton: {
    backgroundColor: "#E17055",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginTop: 8,
  },
  emptyStateButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "bold",
  },
});

export default EmptyState;
