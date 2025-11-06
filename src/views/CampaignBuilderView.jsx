import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  TextInput,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
  Keyboard,
  Platform,
  Dimensions,
  FlatList,
} from "react-native";
import {
  createCampaign,
  linkCharactersToCampaign,
} from "../services/campaignService";
import { useAuth } from "../context/AuthContext";
import mixpanel from "../services/mixpanelService";
import KeyboardSpacerView from "../components/common/KeyboardSpacerView";
import {
  getCharactersList,
  subscribeToCharacterList,
} from "../services/realtime/index.js";

// Import extracted components
import {
  CharacterItem,
  CompactCharacterItem,
} from "../components/campaign/CharacterItems";

// Create campaign
const createCampaignHandler = async (title, selectedCharacters) => {
  try {
    console.log(
      `Starting campaign creation: "${title}" with ${selectedCharacters.length} characters`
    );

    // 1. First create the campaign to get its ID
    const campaignData = await createCampaign(title);
    console.log("Campaign created successfully:", campaignData);

    // 2. Create new character entries for each selected character
    const linkResult = await linkCharactersToCampaign(
      campaignData.id,
      selectedCharacters
    );
    console.log(
      `Character linking result: ${linkResult.count} characters linked to campaign ${campaignData.id}`
    );

    // Check if we successfully created all characters
    if (!linkResult.success) {
      console.warn("Not all characters were created for campaign:", linkResult);
      // Return true even with partial success
      return true;
    }

    console.log(
      `Campaign created successfully with ${linkResult.count} characters!`
    );
    return true;
  } catch (error) {
    console.error("Error creating campaign:", error);
    return false;
  }
};

/**
 * Campaign Builder View component
 * Allows users to create new campaigns and select characters
 */
const CampaignBuilderView = ({ onExit, navigation }) => {
  // Main states
  const [page, setPage] = useState("main");
  const [title, setTitle] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [characters, setCharacters] = useState([]);
  const [selectedCharacters, setSelectedCharacters] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const { user } = useAuth();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isCreatingCampaign, setIsCreatingCampaign] = useState(false);

  // Get screen dimensions for calculations
  const screenHeight = Dimensions.get("window").height;
  const screenWidth = Dimensions.get("window").width;

  // Estimate footer height for padding calculations
  const footerHeight = Platform.OS === "ios" ? 84 : 76;
  // Header height (header + search box + selection info)
  const headerHeight = 180;

  // Fetch characters on load and subscribe to updates
  useEffect(() => {
    // Initialize with cached data from realtime service
    const cachedData = getCharactersList();
    if (cachedData.length > 0) {
      console.log(
        "Using cached character data:",
        cachedData.length,
        "characters"
      );

      // Add working creation dates if they're missing
      const dataWithDates = cachedData.map((char) => {
        if (!char.createdAt) {
          return {
            ...char,
            createdAt: new Date().toISOString(),
          };
        }
        return char;
      });

      setCharacters(dataWithDates);
      setIsLoading(false);

      mixpanel.track("View Campaign Builder", {
        character_count: cachedData.length,
      });
    } else {
      setIsLoading(false);
    }

    // Subscribe to character list updates
    const unsubscribe = subscribeToCharacterList((updatedCharacters) => {
      console.log(
        "Character list updated:",
        updatedCharacters.length,
        "characters"
      );
      const dataWithDates = updatedCharacters.map((char) => {
        if (!char.createdAt) {
          return {
            ...char,
            createdAt: new Date().toISOString(),
          };
        }
        return char;
      });
      setCharacters(dataWithDates);
    });

    return () => unsubscribe();
  }, []);

  // Add keyboard event listeners
  useEffect(() => {
    const keyboardDidShowListener =
      Platform.OS === "ios"
        ? Keyboard.addListener("keyboardWillShow", (e) => {
            setKeyboardVisible(true);
            setKeyboardHeight(e.endCoordinates.height);
          })
        : Keyboard.addListener("keyboardDidShow", (e) => {
            setKeyboardVisible(true);
            setKeyboardHeight(e.endCoordinates.height);
          });

    const keyboardDidHideListener =
      Platform.OS === "ios"
        ? Keyboard.addListener("keyboardWillHide", () => {
            setKeyboardVisible(false);
            setKeyboardHeight(0);
          })
        : Keyboard.addListener("keyboardDidHide", () => {
            setKeyboardVisible(false);
            setKeyboardHeight(0);
          });

    return () => {
      keyboardDidShowListener.remove();
      keyboardDidHideListener.remove();
    };
  }, []);

  // Filter characters based on search
  const filteredCharacters = searchQuery.trim()
    ? characters.filter(
        (char) =>
          char.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          char.description?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : characters;

  // Navigation handlers
  const goToCharacters = () => {
    if (title.trim()) {
      setPage("characters");
    } else {
      Alert.alert(
        "Missing Information",
        "Please enter a title for your campaign"
      );
    }
  };

  const goBack = () => {
    setPage("main");
    setSelectedCharacters([]);
  };

  // Character selection
  const toggleCharacter = (character) => {
    setSelectedCharacters((prev) => {
      if (prev.some((c) => c.id === character.id)) {
        return prev.filter((c) => c.id !== character.id);
      } else {
        return [...prev, character];
      }
    });
  };

  // Create campaign
  const handleCreateCampaign = async () => {
    if (isCreatingCampaign) return; // Prevent multiple submissions

    setIsCreatingCampaign(true);
    try {
      console.log("Creating campaign...");
      const success = await createCampaignHandler(title, selectedCharacters);

      if (success) {
        console.log(
          "Campaign created successfully, navigating to campaigns list"
        );
        // First try navigation.navigate if available
        if (navigation && typeof navigation.navigate === "function") {
          try {
            navigation.navigate("campaignsList");
            return;
          } catch (navError) {
            console.error(
              "Failed to navigate via navigation.navigate:",
              navError
            );
            // Continue to fallback methods
          }
        }

        // If navigation.navigate fails or isn't available, try onExit with parameter
        try {
          console.log("Using onExit to navigate to campaigns list");
          onExit && onExit("campaignsList");
        } catch (exitError) {
          console.error("Failed to navigate via onExit:", exitError);
          // Final fallback - just exit to home
          setTimeout(() => onExit && onExit(), 100);
        }
      } else {
        // If not successful, just reset the loading state
        console.log("Campaign creation failed");
        setIsCreatingCampaign(false);
      }
    } catch (error) {
      console.error("Error in handleCreateCampaign:", error);
      setIsCreatingCampaign(false);
      Alert.alert("Error", "Failed to create campaign. Please try again.");
    }
  };

  // Render compact character item for FlatList
  const renderCompactItem = ({ item }) => (
    <CompactCharacterItem
      character={item}
      isSelected={selectedCharacters.some((c) => c.id === item.id)}
      onToggle={toggleCharacter}
    />
  );

  // Update the back navigation handler to handle context-specific navigation
  const handleBackNavigation = () => {
    console.log("Back navigation from CampaignBuilderView, page:", page);
    try {
      // First clear any keyboard that might be visible
      Keyboard.dismiss();

      // If we're on the character selection page, go back to main page
      if (page === "characters") {
        console.log("Going back to campaign details page");
        goBack();
        return;
      }

      // Otherwise we're on the main page, so navigate to campaigns list
      console.log("Using navigation to go to campaigns list");

      // Try using navigation first if available
      if (navigation && typeof navigation.navigate === "function") {
        try {
          navigation.navigate("campaignsList");
          return;
        } catch (navError) {
          console.error(
            "Failed to navigate via navigation.navigate:",
            navError
          );
          // Fall back to onExit
        }
      }

      // Use onExit with campaignsList parameter
      console.log("Using onExit to navigate to campaigns list");
      onExit && onExit("campaignsList");
    } catch (error) {
      console.error("Navigation error in CampaignBuilderView:", error);
      // Final fallback - try direct home navigation as last resort
      try {
        console.log("Using emergency fallback navigation");
        setTimeout(() => onExit && onExit(), 100);
      } catch (e) {
        console.error(
          "All navigation methods failed in CampaignBuilderView:",
          e
        );
      }
    }
  };

  // Main page render
  if (page === "main") {
    // Show empty state on main page if there are no characters
    if (!isLoading && characters.length === 0) {
      return (
        <SafeAreaView style={styles.container}>
          <View style={styles.header}>
            <TouchableOpacity
              onPress={handleBackNavigation}
              style={styles.backButton}
            >
              <Text style={styles.backButtonText}>←</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Create Campaign</Text>
          </View>

          <View style={styles.contentContainer}>
            <View style={styles.emptyStateContainer}>
              <Text style={styles.emptyStateText}>
                You need to create characters before creating a campaign.
              </Text>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() =>
                  onExit("characterCreation", {
                    sourceScreen: "campaignBuilder",
                  })
                }
              >
                <Text style={styles.actionButtonText}>
                  Create Characters First
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      );
    }

    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleBackNavigation}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {page === "main" ? "Create Campaign" : "Select Characters"}
          </Text>
        </View>

        <View style={styles.contentContainer}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Campaign Details</Text>
            <Text style={styles.inputLabel}>Campaign Title:</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="Enter campaign title"
              placeholderTextColor="#666"
            />
            <TouchableOpacity
              style={styles.nextButton}
              onPress={goToCharacters}
            >
              <Text style={styles.buttonText}>Next</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // Calculate available height for character list
  const availableHeight = keyboardVisible
    ? screenHeight - keyboardHeight - footerHeight - headerHeight
    : screenHeight - footerHeight - headerHeight;

  // Character selection page
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBackNavigation}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {page === "main" ? "Create Campaign" : "Select Characters"}
        </Text>
      </View>

      <View style={styles.contentContainer}>
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search characters..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor="#666"
          />
        </View>

        <TouchableOpacity
          activeOpacity={1}
          style={{ flex: 1 }}
          onPress={() => Keyboard.dismiss()}
        >
          {characters.length === 0 ? (
            <View style={styles.emptyStateContainer}>
              <Text style={styles.emptyStateText}>
                You haven't created any characters yet.
              </Text>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() =>
                  onExit("characterCreation", {
                    sourceScreen: "campaignBuilder",
                  })
                }
              >
                <Text style={styles.actionButtonText}>
                  Create Characters First
                </Text>
              </TouchableOpacity>
            </View>
          ) : filteredCharacters.length === 0 ? (
            <View style={styles.emptyStateContainer}>
              <Text style={styles.emptyStateText}>
                No characters match your search
              </Text>
            </View>
          ) : keyboardVisible ? (
            // Compact character list when keyboard is visible - Using FlatList with fixed item sizes
            <View
              style={[styles.compactListContainer, { height: availableHeight }]}
            >
              <View style={styles.selectionInfo}>
                <Text style={styles.selectionCount}>
                  {selectedCharacters.length} characters selected
                </Text>
              </View>
              <FlatList
                data={filteredCharacters}
                renderItem={renderCompactItem}
                keyExtractor={(item) => item.id.toString()}
                numColumns={2}
                key="compact-grid"
                contentContainerStyle={styles.flatListContent}
                columnWrapperStyle={styles.columnWrapper}
                showsVerticalScrollIndicator={true}
                keyboardShouldPersistTaps="handled"
                initialNumToRender={6}
                windowSize={3}
                removeClippedSubviews={false}
                ListFooterComponent={<View style={{ height: 60 }} />}
              />
            </View>
          ) : (
            // Regular character list
            <ScrollView
              style={styles.characterList}
              contentContainerStyle={{
                padding: 16,
                paddingBottom: 100,
              }}
              keyboardShouldPersistTaps="handled"
            >
              {filteredCharacters.map((character) => (
                <CharacterItem
                  key={character.id}
                  character={character}
                  isSelected={selectedCharacters.some(
                    (c) => c.id === character.id
                  )}
                  onToggle={toggleCharacter}
                />
              ))}
            </ScrollView>
          )}
        </TouchableOpacity>
      </View>

      {/* Add KeyboardSpacerView just before the footer */}
      <KeyboardSpacerView
        visible={keyboardVisible}
        color="#E17055"
        lineHeight={2}
      />

      <View
        style={[
          styles.footer,
          keyboardVisible && {
            position: "absolute",
            bottom: keyboardHeight,
          },
        ]}
      >
        <TouchableOpacity style={styles.backButtonLarge} onPress={goBack}>
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>

        {isCreatingCampaign ? (
          <View style={styles.buttonWithLoader}>
            <ActivityIndicator size="small" color="#fff" />
            <Text style={[styles.buttonText, styles.buttonTextWithLoader]}>
              Creating Campaign...
            </Text>
          </View>
        ) : (
          <TouchableOpacity
            style={[
              styles.createButton,
              (selectedCharacters.length === 0 || isCreatingCampaign) &&
                styles.disabledButton,
            ]}
            onPress={handleCreateCampaign}
            disabled={selectedCharacters.length === 0 || isCreatingCampaign}
          >
            <Text style={styles.buttonText}>
              Create Campaign ({selectedCharacters.length})
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
};

export default CampaignBuilderView;

// Styles for the Campaign Builder
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#121212",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#1E1E1E",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#333",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  backButtonText: {
    fontSize: 24,
    color: "#E17055",
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  contentContainer: {
    flex: 1,
    padding: 16,
  },
  card: {
    backgroundColor: "#1A1A1A",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#333",
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFF",
    marginBottom: 16,
  },
  inputLabel: {
    color: "#CCC",
    fontSize: 14,
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#222",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#444",
    color: "#FFF",
    fontSize: 16,
    padding: 12,
  },
  nextButton: {
    backgroundColor: "#E17055",
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 24,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#FFF",
  },
  searchContainer: {
    backgroundColor: "#222",
    borderRadius: 8,
    marginBottom: 16,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  searchInput: {
    height: 40,
    color: "#FFF",
    fontSize: 16,
    flex: 1,
  },
  characterList: {
    flex: 1,
  },
  // Compact list styles
  compactListContainer: {
    backgroundColor: "#1A1A1A",
    borderBottomWidth: 1,
    borderBottomColor: "#333",
  },
  selectionInfo: {
    padding: 10,
    backgroundColor: "#2A2420",
    borderBottomWidth: 1,
    borderBottomColor: "#333",
  },
  selectionCount: {
    color: "#E17055",
    fontSize: 14,
    fontWeight: "bold",
    textAlign: "center",
  },
  flatListContent: {
    paddingVertical: 8,
    paddingHorizontal: 8,
    paddingBottom: 70,
  },
  columnWrapper: {
    justifyContent: "space-between",
    marginBottom: 8,
  },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    backgroundColor: "rgba(18, 18, 18, 0.95)",
    borderTopWidth: 1,
    borderTopColor: "#333",
    padding: 16,
    paddingBottom: Platform.OS === "ios" ? 24 : 16,
  },
  backButtonLarge: {
    backgroundColor: "#333",
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
    alignItems: "center",
    width: "30%",
    marginRight: 10,
  },
  backText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#FFF",
  },
  createButton: {
    backgroundColor: "#E17055",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    flex: 1,
  },
  buttonWithLoader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  buttonTextWithLoader: {
    marginLeft: 8,
  },
  disabledButton: {
    backgroundColor: "#555",
    opacity: 0.7,
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  emptyStateText: {
    fontSize: 16,
    color: "#AAA",
    textAlign: "center",
    marginBottom: 24,
  },
  actionButton: {
    backgroundColor: "#E17055",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#FFF",
  },
});
