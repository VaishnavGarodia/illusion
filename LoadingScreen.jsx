import React from "react";
import {
  View,
  Text,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  StyleSheet,
} from "react-native";

const LoadingScreen = ({ message = "Reconnecting...", progressValue = 0 }) => {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#121212" />
      <SafeAreaView style={styles.splashContainer}>
        <Text style={styles.splashLogo}>Illusionary</Text>
        <ActivityIndicator
          size="large"
          color="#E17055"
          style={styles.splashLoader}
        />
        <Text style={styles.splashText}>{message}</Text>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#121212",
  },
  splashContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#121212",
    padding: 20,
  },
  splashLogo: {
    fontSize: 42,
    fontWeight: "bold",
    color: "#E17055",
    marginBottom: 30,
    textShadowColor: "rgba(225, 112, 85, 0.4)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  splashLoader: {
    marginVertical: 30,
  },
  splashText: {
    fontSize: 24,
    fontWeight: "600",
    color: "#FFF",
    textAlign: "center",
  },
});

export default LoadingScreen;
