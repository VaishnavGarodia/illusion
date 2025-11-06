import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Image,
  SafeAreaView,
  Modal,
  Alert,
  ScrollView,
  Keyboard,
  Platform,
  Dimensions,
  KeyboardAvoidingView,
} from "react-native";
import EmptyState from "../components/common/EmptyState";
import KeyboardSpacerView from "../components/common/KeyboardSpacerView";
import { deleteUserCharacter } from "../services/characterService";
import CharacterCreationScreen from "./CharacterCreationScreen";
import {
  getCharactersList,
  subscribeToCharacterList,
  getCharactersEmpty,
  subscribeToCharacterState,
} from "../services/realtime/index.js";
import {
  preloadCharacterImages,
  areImagesPreloaded,
} from "../services/loadData";

const AllCharactersView = ({ onExit, navigation, isVisible }) => {
  const [characters, setCharacters] = useState(getCharactersList());
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState(null);
  const [showCreation, setShowCreation] = useState(false);
  const [sortOrder, setSortOrder] = useState("newest");
  const [selectedCharacter, setSelectedCharacter] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [compactViewForced, setCompactViewForced] = useState(false);
  const lastViewStateRef = useRef({ wasKeyboardVisible: false });

  useEffect(() => {
    const unsub = subscribeToCharacterList(setCharacters);
    return () => unsub();
  }, []);

  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      (e) => {
        // Direct state updates with no delays or animations
        setKeyboardVisible(true);

        // If opening details while keyboard is visible, force compact view
        if (showDetails) {
          setCompactViewForced(true);
        }
      }
    );

    const keyboardDidHideListener = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => {
        // Direct state updates with no transitions
        setKeyboardVisible(false);

        // If keyboard is hiding but details are still open, maintain compact view
        if (!showDetails) {
          setCompactViewForced(false);
        }
      }
    );

    return () => {
      keyboardDidShowListener.remove();
      keyboardDidHideListener.remove();
    };
  }, [showDetails]);

  // Filter and sort characters
  const processedCharacters = React.useMemo(() => {
    let result = [...characters];

    // Apply search filter
    if (searchQuery.trim()) {
      result = result.filter(
        (char) =>
          char.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          char.description?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Apply sorting
    result.sort((a, b) => {
      if (sortOrder === "alphabetical") {
        return (a.name || "").localeCompare(b.name || "");
      } else {
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      }
    });

    return result;
  }, [characters, searchQuery, sortOrder]);

  const handleCharacterCreated = async () => {
    setShowCreation(false);
    // No need to manually fetch - the realtime subscription will update the list
  };

  const handleDeleteCharacter = (character) => {
    Alert.alert(
      "Delete Character",
      `Are you sure you want to delete ${character.name}?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              // Optimistically update the UI by removing the character from local state
              setCharacters((prevCharacters) =>
                prevCharacters.filter((char) => char.id !== character.id)
              );

              // Close details modal if this character was being viewed
              if (selectedCharacter?.id === character.id) {
                setShowDetails(false);
              }

              // Then perform the actual deletion
              await deleteUserCharacter(character.id);

              // The real-time subscription will eventually sync the state
              console.log(
                `Character ${character.name} (${character.id}) deleted`
              );
            } catch (error) {
              // If deletion fails, restore the character to the list
              console.error("Error deleting character:", error);

              // Restore the character in the local state
              setCharacters((prevCharacters) => {
                // Only restore if it's not already in the list
                if (!prevCharacters.some((c) => c.id === character.id)) {
                  return [...prevCharacters, character];
                }
                return prevCharacters;
              });

              Alert.alert("Error", "Failed to delete character");
            }
          },
        },
      ]
    );
  };

  const handleCharacterPress = (character) => {
    setSelectedCharacter(character);
    setShowDetails(true);
    if (keyboardVisible) {
      // Force compact view when opening details while keyboard is visible
      setCompactViewForced(true);
    }
  };

  const closeDetails = () => {
    setShowDetails(false);
    // If keyboard was visible when details opened, restore view state after animation
    if (lastViewStateRef.current.wasKeyboardVisible && !keyboardVisible) {
      // Delay resetting compact view to prevent flash
      setTimeout(() => {
        setCompactViewForced(false);
        lastViewStateRef.current.wasKeyboardVisible = false;
      }, 250);
    } else {
      setCompactViewForced(false);
    }
  };

  // Use this for determining when to show compact view
  const shouldShowCompactView = keyboardVisible || compactViewForced;

  // Render standard character card
  const renderCharacterCard = ({ item }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => handleCharacterPress(item)}
    >
      <Image
        source={{ uri: item.image || "https://via.placeholder.com/150" }}
        style={styles.characterImage}
      />
      <View style={styles.cardContent}>
        <View style={styles.cardHeader}>
          <Text style={styles.characterName}>{item.name}</Text>
          <TouchableOpacity
            onPress={() => handleDeleteCharacter(item)}
            style={styles.deleteButton}
          >
            <Text style={styles.deleteButtonText}>×</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.characterDescription} numberOfLines={2}>
          {item.description}
        </Text>
      </View>
    </TouchableOpacity>
  );

  // Render compact character card for keyboard mode
  const renderCompactCharacterCard = ({ item }) => (
    <TouchableOpacity
      style={styles.compactCard}
      onPress={() => handleCharacterPress(item)}
    >
      <Image
        source={{ uri: item.image || "https://via.placeholder.com/150" }}
        style={styles.compactImage}
      />
      <Text style={styles.compactName} numberOfLines={1}>
        {item.name}
      </Text>
    </TouchableOpacity>
  );

  const renderCharacterDetails = () => {
    if (!selectedCharacter) return null;

    // Properties to exclude from display
    const excludedProperties = [
      "id",
      "image",
      "created_at",
      "updated_at",
      "voiceId",
    ];

    // Helper function to format property names
    const formatPropertyName = (key) => {
      return key
        .split("_")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
    };

    return (
      <Modal
        visible={showDetails}
        animationType="slide"
        transparent={true}
        onRequestClose={closeDetails}
      >
        <View style={styles.modalContainer}>
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={closeDetails}
          />
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{selectedCharacter.name}</Text>
              <TouchableOpacity
                onPress={closeDetails}
                style={styles.closeButton}
              >
                <Text style={styles.closeButtonText}>×</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.detailsScroll}>
              <Image
                source={{
                  uri:
                    selectedCharacter.image ||
                    "https://via.placeholder.com/150",
                }}
                style={styles.detailImage}
              />

              {Object.entries(selectedCharacter)
                .filter(
                  ([key, value]) =>
                    !excludedProperties.includes(key) &&
                    value !== null &&
                    value !== undefined &&
                    value !== ""
                )
                .map(([key, value]) => (
                  <View key={key} style={styles.detailSection}>
                    <Text style={styles.detailLabel}>
                      {formatPropertyName(key)}
                    </Text>
                    <Text style={styles.detailText}>
                      {typeof value === "object"
                        ? JSON.stringify(value, null, 2)
                        : value.toString()}
                    </Text>
                  </View>
                ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  // Update the back handler to use correct navigation paths
  const handleBackButtonPress = () => {
    console.log("Back button pressed in AllCharactersView");
    try {
      // In App.jsx, we can see that navigation is done through handleScreenChange
      // with specific screens like "home", "allCharacters", etc.
      if (navigation && navigation.navigate) {
        // Use the correct navigation pattern that's accepted by App.jsx
        console.log("Using navigation.navigate to go back");
        // Don't navigate directly to "home", as that's an internal screen name
        // Instead, call onExit which is set up correctly in MainListsView
        onExit();
      } else {
        console.log("Using onExit fallback");
        onExit();
      }
    } catch (error) {
      console.error("Navigation error:", error);
      // Ultimate fallback
      try {
        console.log("Using emergency fallback");
        onExit && onExit();
      } catch (e) {
        console.error("Final fallback navigation failed:", e);
      }
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#1A1A1A" }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
    >
      <View style={{ flex: 1, backgroundColor: "#1A1A1A" }}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleBackButtonPress}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Characters</Text>
          <TouchableOpacity
            onPress={() => setShowCreation(true)}
            style={styles.createButton}
          >
            <Text style={styles.createButtonText}>+</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search characters..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor="#666"
            autoCorrect={false}
          />
          <TouchableOpacity
            onPress={() =>
              setSortOrder((current) =>
                current === "newest" ? "alphabetical" : "newest"
              )
            }
            style={styles.sortButton}
          >
            <Text style={styles.sortButtonText}>
              {sortOrder === "newest" ? "Sort: Newest" : "Sort: A-Z"}
            </Text>
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.contentContainer,
            shouldShowCompactView && styles.compactContentContainer,
          ]}
        >
          {characters.length === 0 && searchQuery.trim() === "" ? (
            // Show "No Characters Yet" only if original list is empty AND search is empty
            <EmptyState
              title="No Characters Yet"
              message="Create your first character to bring your stories to life"
              buttonText="Create Character"
              onButtonPress={() => setShowCreation(true)}
            />
          ) : processedCharacters.length === 0 && searchQuery.trim() !== "" ? (
            // Show "No results" if search is active but yields no results
            <View style={styles.noResultsContainer}>
              <Text style={styles.noResultsText}>
                No characters found matching "{searchQuery}"
              </Text>
            </View>
          ) : (
            // Render lists (compact or standard) if characters exist and match filter
            <>
              {shouldShowCompactView ? (
                // Compact grid view
                <View style={[styles.compactContainer, { flex: 1 }]}>
                  <FlatList
                    data={processedCharacters}
                    renderItem={renderCompactCharacterCard}
                    keyExtractor={(item) => item.id}
                    numColumns={2}
                    key="compact-grid"
                    contentContainerStyle={styles.compactListContent}
                    columnWrapperStyle={styles.columnWrapper}
                    showsVerticalScrollIndicator={true}
                    keyboardShouldPersistTaps="handled"
                    initialNumToRender={6}
                    windowSize={3}
                  />
                </View>
              ) : (
                // Standard list view
                <FlatList
                  data={processedCharacters}
                  renderItem={renderCharacterCard}
                  keyExtractor={(item) => item.id}
                  contentContainerStyle={styles.list}
                  keyboardShouldPersistTaps="handled"
                />
              )}
            </>
          )}
        </View>

        <Modal
          visible={showCreation}
          animationType="slide"
          onRequestClose={() => setShowCreation(false)}
        >
          <CharacterCreationScreen
            onExit={() => {
              setShowCreation(false);
              // No need to call loadData - the realtime subscription will update automatically
            }}
          />
        </Modal>

        {renderCharacterDetails()}
      </View>

      <KeyboardSpacerView
        visible={keyboardVisible}
        color="#E17055"
        lineHeight={2}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1A1A1A",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#333",
  },
  backButton: {
    padding: 10,
  },
  backButtonText: {
    color: "#E17055",
    fontSize: 24,
  },
  title: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "bold",
    flex: 1,
    textAlign: "center",
  },
  createButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#E17055",
    alignItems: "center",
    justifyContent: "center",
  },
  createButtonText: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "bold",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    backgroundColor: "#333",
    color: "#fff",
    padding: 10,
    borderRadius: 8,
    fontSize: 16,
  },
  sortButton: {
    backgroundColor: "#333",
    padding: 10,
    borderRadius: 8,
  },
  sortButtonText: {
    color: "#E17055",
    fontSize: 14,
  },
  list: {
    padding: 15,
    paddingBottom: 15 + 85, // Add existing + nav bar height
  },
  card: {
    backgroundColor: "#2a2a2a",
    borderRadius: 10,
    marginBottom: 15,
    flexDirection: "row",
    overflow: "hidden",
  },
  characterImage: {
    width: 100,
    height: 100,
  },
  cardContent: {
    flex: 1,
    padding: 10,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 5,
  },
  characterName: {
    color: "#E17055",
    fontSize: 18,
    fontWeight: "bold",
    flex: 1,
  },
  deleteButton: {
    padding: 5,
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteButtonText: {
    color: "#ff6b6b",
    fontSize: 24,
    fontWeight: "bold",
  },
  characterDescription: {
    color: "#ccc",
    fontSize: 14,
    marginBottom: 5,
  },
  // Compact grid styles
  compactContainer: {
    flex: 1,
    marginBottom: 10,
    backgroundColor: "#1A1A1A",
  },
  compactListContent: {
    paddingVertical: 8,
    paddingHorizontal: 8,
    paddingBottom: 70 + 85, // Add existing + nav bar height
  },
  columnWrapper: {
    justifyContent: "space-between",
    marginBottom: 8,
  },
  compactCard: {
    width: "48%",
    backgroundColor: "#2a2a2a",
    borderRadius: 10,
    overflow: "hidden",
    position: "relative",
    marginBottom: 8,
  },
  compactImage: {
    width: "100%",
    height: 120,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  compactName: {
    color: "#E17055",
    fontSize: 14,
    fontWeight: "bold",
    padding: 8,
    textAlign: "center",
  },
  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  errorText: {
    color: "#ff6b6b",
    textAlign: "center",
    margin: 20,
  },
  modalContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  modalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
  },
  modalContent: {
    backgroundColor: "#2a2a2a",
    borderRadius: 15,
    width: "90%",
    maxHeight: "80%",
    padding: 20,
    zIndex: 1,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#444",
    paddingBottom: 10,
  },
  modalTitle: {
    color: "#E17055",
    fontSize: 22,
    fontWeight: "bold",
  },
  closeButton: {
    padding: 5,
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  closeButtonText: {
    color: "#ccc",
    fontSize: 24,
    fontWeight: "bold",
  },
  detailsScroll: {
    maxHeight: "90%",
  },
  detailImage: {
    width: "100%",
    height: 200,
    borderRadius: 10,
    marginBottom: 15,
    alignSelf: "center",
  },
  detailSection: {
    marginBottom: 15,
  },
  detailLabel: {
    color: "#E17055",
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 5,
  },
  detailText: {
    color: "#fff",
    fontSize: 14,
    lineHeight: 20,
  },
  contentContainer: {
    flex: 1,
    width: "100%",
    backgroundColor: "#1A1A1A",
  },
  // Add styles for "No results" message
  noResultsContainer: {
    alignItems: "center", // Keep horizontal centering
    padding: 20,
    marginTop: 40, // Add margin top
  },
  noResultsText: {
    color: "#999",
    fontSize: 16,
    textAlign: "center",
  },
  // Update the keyboardSpace style
  keyboardSpace: {
    backgroundColor: "#E17055", // Thin accent line matching the app's accent color
  },
  compactContentContainer: {
    paddingBottom: 0, // Remove padding at bottom when in compact mode
  },
});

export default AllCharactersView;
