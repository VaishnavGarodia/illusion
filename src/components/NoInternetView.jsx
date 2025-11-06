import React from "react";
import { View, Text, StyleSheet } from "react-native";

const NoInternetView = () => (
  <View style={styles.container}>
    <View style={styles.textContainer}>
      <Text style={styles.title}>Check your internet connection...</Text>
      <Text style={styles.subtitle}>
        We'll automatically reconnect when your connection is restored.
      </Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#181818",
    alignItems: "center",
    justifyContent: "center",
  },
  textContainer: {
    padding: 40,
    alignItems: "center",
    justifyContent: "center",
    maxWidth: "85%",
  },
  title: {
    fontSize: 24,
    fontWeight: "600",
    color: "#E17055",
    marginBottom: 24,
    textAlign: "center",
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 16,
    color: "#fff",
    textAlign: "center",
    lineHeight: 24,
    opacity: 0.9,
    letterSpacing: 0.3,
  },
});

export default NoInternetView;
