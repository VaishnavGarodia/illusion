import React, { useEffect } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Animated,
} from "react-native";

const LoadingScreen = ({
  message = "Reconnecting...",
  progressValue = 0,
  transitionMode = false,
}) => {
  // For smooth fade-in
  const fadeAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Start fade-in animation
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 150,
      useNativeDriver: true,
    }).start();

    // Ensure status bar is set correctly
    StatusBar.setBarStyle("light-content");
    StatusBar.setBackgroundColor("#121212");

    return () => {
      // Clean up any animation to prevent memory leaks
      fadeAnim.stopAnimation();
    };
  }, []);

  return (
    <View style={styles.outerContainer}>
      <StatusBar barStyle="light-content" backgroundColor="#121212" />
      <Animated.View style={[styles.loadingContainer, { opacity: fadeAnim }]}>
        <SafeAreaView style={styles.splashContainer}>
          {!transitionMode && (
            <Text style={styles.splashLogo}>Illusionary</Text>
          )}
          <ActivityIndicator
            size={transitionMode ? "small" : "large"}
            color="#E17055"
            style={styles.splashLoader}
          />
          {!transitionMode && <Text style={styles.splashText}>{message}</Text>}
        </SafeAreaView>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#121212",
    zIndex: 9999,
  },
  loadingContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#121212",
    zIndex: 10000,
  },
  splashContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#121212",
    padding: 20,
    width: "100%",
    height: "100%",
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
