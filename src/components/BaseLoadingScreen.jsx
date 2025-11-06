import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  StyleSheet,
} from "react-native";

const BaseLoadingScreen = ({
  title = "Starting your adventure...",
  subtitle = "Preparing your world...",
  progressValue = 10,
  debugControls = null,
  children,
}) => {
  return (
    <SafeAreaView style={styles.loadingContainer}>
      <StatusBar barStyle="light-content" />
      <View style={styles.splashContainer}>
        <Text style={styles.splashLogo}>Illusionary</Text>
        <ActivityIndicator
          size="large"
          color="#E17055"
          style={styles.splashLoader}
        />
        <Text style={styles.splashText}>{title}</Text>
        <Text style={styles.splashSubtext}>{subtitle}</Text>
        <View style={styles.progressContainer}>
          <View style={[styles.progressBar, { width: `${progressValue}%` }]} />
        </View>

        {debugControls}
        {children}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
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
    fontSize: 20,
    color: "#FFF",
    textAlign: "center",
    marginBottom: 10,
  },
  splashSubtext: {
    fontSize: 16,
    color: "#AAA",
    textAlign: "center",
    marginTop: 5,
  },
  progressContainer: {
    height: 8,
    width: "80%",
    backgroundColor: "#2A2A2A",
    borderRadius: 10,
    marginTop: 30,
    marginHorizontal: 20,
    overflow: "hidden",
  },
  progressBar: {
    height: "100%",
    backgroundColor: "#E17055",
    borderRadius: 10,
  },
});

export default BaseLoadingScreen;
