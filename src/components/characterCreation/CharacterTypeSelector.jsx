import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
} from "react-native";
import mixpanel from "../../services/mixpanelService"; // Adjust path as needed

const CharacterTypeSelector = ({
  onSelectType,
  onBack,
  sourceScreen,
  styles, // Pass parent styles down
}) => {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            console.log(
              "Back from character type selection to:",
              sourceScreen || "home"
            );
            if (
              sourceScreen === "campaignBuilder" ||
              sourceScreen === "campaignsList"
            ) {
              onBack("campaignsList");
            } else if (sourceScreen === "home") {
              onBack("home");
            } else {
              onBack();
            }
          }}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Character Creation</Text>
      </View>

      <View style={styles.typeSelectionContainer}>
        <View style={styles.typeSelectionContent}>
          <Text style={styles.selectionTitle}>Character Type</Text>
          <Text style={styles.selectionSubtitle}>
            Choose how detailed your character should be
          </Text>

          {[1, 2, 3].map((type) => {
            const labels = [
              "Background Character",
              "Minor Character",
              "Major Character",
            ];
            const descriptions = [
              "Minimal input, good for flavor or world-building",
              "Occasional interactions, enriches the story",
              "High detail, frequent use, story-driving",
            ];

            return (
              <TouchableOpacity
                key={type}
                style={[
                  styles.selectionButton,
                  {
                    borderLeftWidth: 3,
                    borderLeftColor:
                      type === 1
                        ? "#6A8CAF"
                        : type === 2
                        ? "#E17055"
                        : "#7ABF8E",
                  },
                ]}
                onPress={() => {
                  onSelectType(type);
                  mixpanel.track("Select Character Type", { type });
                }}
              >
                <Text style={styles.selectionButtonText}>
                  {labels[type - 1]}
                </Text>
                <Text style={styles.selectionTooltip}>
                  {descriptions[type - 1]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
};

export default CharacterTypeSelector;
