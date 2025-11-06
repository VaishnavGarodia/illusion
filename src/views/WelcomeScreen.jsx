import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Animated,
} from "react-native";
import RecentCampaign from "../components/RecentCampaign";
import RecentCharacters from "../components/RecentCharacters";
import WelcomeMessage from "../components/WelcomeMessage";
import {
  getCharactersEmpty,
  subscribeToCharacterState,
  getCampaignsEmpty,
  subscribeToCampaignState,
} from "../services/realtime";

const WelcomeScreen = ({
  user,
  onSignOut,
  onCreateCharacter,
  onNavigate,
  fadeAnim,
  slideAnim,
}) => {
  const [charactersEmpty, setCharactersEmpty] = useState(getCharactersEmpty());
  const [campaignsEmpty, setCampaignsEmpty] = useState(getCampaignsEmpty());
  const showWelcomeCard = charactersEmpty && campaignsEmpty;

  useEffect(() => {
    const unsubCharacters = subscribeToCharacterState(setCharactersEmpty);
    const unsubCampaigns = subscribeToCampaignState(setCampaignsEmpty);
    return () => {
      unsubCharacters();
      unsubCampaigns();
    };
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <Animated.View
        style={{
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
          flex: 1,
        }}
      >
        {/* App Title and Welcome Message */}
        <View style={styles.headerSection}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.appTitle}>Illusionary</Text>
              <Text style={styles.welcomeText}>
                Hello,{" "}
                <Text style={styles.usernameText}>
                  {user?.email?.split("@")[0] || "User"}
                </Text>
              </Text>
            </View>
            <TouchableOpacity
              style={styles.devModeButton}
              onPress={() => onNavigate("testingMode")}
            >
              <Text style={styles.devModeText}>Developer Mode</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Separator bar */}
        <View style={styles.separatorBar} />

        <View style={styles.contentContainer}>
          {/* Show welcome message or recent activity */}
          {showWelcomeCard ? (
            <WelcomeMessage onNavigate={onNavigate} />
          ) : (
            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Recent Activity</Text>
              </View>

              {/* Recent Campaign */}
              <RecentCampaign onNavigate={onNavigate} />

              {/* Recent Characters */}
              <RecentCharacters onNavigate={onNavigate} />
            </View>
          )}
        </View>
      </Animated.View>

      {/* Fixed Sign Out Button */}
      <TouchableOpacity style={styles.signOutButton} onPress={onSignOut}>
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#121212",
  },
  headerSection: {
    marginBottom: 30,
    paddingTop: 15,
    paddingHorizontal: 32,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  appTitle: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#E17055",
    marginBottom: 10,
  },
  welcomeText: {
    fontSize: 18,
    color: "#AAA",
  },
  usernameText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  devModeButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: "#282828",
    borderWidth: 1,
    borderColor: "#444",
  },
  devModeText: {
    fontSize: 12,
    color: "#888",
    fontWeight: "500",
  },
  separatorBar: {
    height: 2,
    backgroundColor: "#333333",
    marginHorizontal: 32,
    marginBottom: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: 32,
    paddingBottom: 80,
  },
  section: {
    marginBottom: 30,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 3,
  },
  signOutButton: {
    borderRadius: 12,
    backgroundColor: "#282828",
    alignItems: "center",
    paddingVertical: 14,
    marginVertical: 16,
    marginHorizontal: 32,
  },
  signOutText: {
    fontSize: 15,
    color: "#AAA",
    fontWeight: "500",
  },
});

export default WelcomeScreen;
