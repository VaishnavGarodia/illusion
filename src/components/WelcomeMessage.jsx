import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";

const WelcomeMessage = ({ onNavigate }) => {
  return (
    <View style={styles.welcomeCardContainer}>
      <Text style={styles.welcomeCardTitle}>Let's Get Started!</Text>
      <Text style={styles.welcomeCardDescription}>
        Create your first character to begin your adventure. Your characters can
        be added to different campaigns.
      </Text>

      <TouchableOpacity
        style={styles.welcomePrimaryButton}
        onPress={() => onNavigate("characterCreation")}
      >
        <Text style={styles.welcomePrimaryButtonText}>
          Create Your First Character
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  welcomeCardContainer: {
    backgroundColor: "#1E1E1E",
    borderRadius: 20,
    padding: 30,
    width: "100%",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#333",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  welcomeCardTitle: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#E17055",
    marginBottom: 20,
    textAlign: "center",
  },
  welcomeCardDescription: {
    fontSize: 16,
    color: "#CCC",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 30,
  },
  welcomePrimaryButton: {
    backgroundColor: "#E17055",
    paddingVertical: 16,
    paddingHorizontal: 30,
    borderRadius: 12,
    width: "100%",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  welcomePrimaryButtonText: {
    fontSize: 18,
    color: "#FFFFFF",
    fontWeight: "700",
  },
});

export default WelcomeMessage;
