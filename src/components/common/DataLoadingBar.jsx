import React, { useEffect, useRef, useState } from "react";
import { View, StyleSheet, Animated } from "react-native";

const DataLoadingBar = ({ progress = 0 }) => {
  const [isVisible, setIsVisible] = useState(false);
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (progress > 0 && progress < 100) {
      setIsVisible(true);
      Animated.timing(opacity, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }).start();
    } else if (progress >= 100) {
      // Delay hiding the bar
      setTimeout(() => {
        Animated.timing(opacity, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }).start(() => {
          setIsVisible(false);
        });
      }, 500); // Show for half a second after completion
    }
  }, [progress]);

  if (!isVisible) return null;

  return (
    <Animated.View style={[styles.container, { opacity }]}>
      <View style={styles.bar} />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: "transparent",
    zIndex: 9999,
  },
  bar: {
    height: "100%",
    width: "100%",
    backgroundColor: "#FF6B6B",
    shadowColor: "#FF6B6B",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 4,
  },
});

export default React.memo(DataLoadingBar);
