import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  FlatList,
  ActivityIndicator,
  Image,
  Alert,
  TextInput,
  Keyboard,
  Platform,
  Animated,
  Dimensions,
  ScrollView,
} from "react-native";
import { deleteCampaign } from "../services/campaignService";
import { useAuth } from "../context/AuthContext";
import mixpanel from "../services/mixpanelService";
import EmptyState from "../components/common/EmptyState";
import KeyboardSpacerView from "../components/common/KeyboardSpacerView";
import Colors from "../constants/Colors";
import {
  getCampaignsList,
  subscribeToCampaignList,
  getCampaignsEmpty,
  subscribeToCampaignState,
  getCharactersEmpty,
  subscribeToCharacterState,
} from "../services/realtime";
import {
  loadCampaigns,
  preloadCharacterImages,
  areImagesPreloaded,
} from "../services/loadData";

/**
 * CampaignsList component - Displays all user campaigns with their characters
 */
const CampaignsList = ({ onExit, navigation, isVisible }) => {
  const [campaigns, setCampaigns] = useState(getCampaignsList());
  const [error, setError] = useState(null);
  const [expandedCampaign, setExpandedCampaign] = useState(null);
  const [expandedCharacters, setExpandedCharacters] = useState(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const { user } = useAuth();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [charactersEmpty, setCharactersEmpty] = useState(getCharactersEmpty());

  // Subscribe to global campaign list and characters empty state
  useEffect(() => {
    const unsubCampaigns = subscribeToCampaignList((updatedCampaigns) => {
      setCampaigns(updatedCampaigns || []);
    });
    const unsubCharactersEmpty = subscribeToCharacterState(setCharactersEmpty);
    return () => {
      unsubCampaigns();
      unsubCharactersEmpty();
    };
  }, []);

  // Add keyboard listeners
  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => {
        console.log("Keyboard shown in CampaignsList");
        setKeyboardVisible(true);
      }
    );

    const keyboardDidHideListener = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => {
        console.log("Keyboard hidden in CampaignsList");
        setKeyboardVisible(false);
      }
    );

    return () => {
      keyboardDidShowListener.remove();
      keyboardDidHideListener.remove();
    };
  }, []);

  // Toggle campaign expansion
  const toggleCampaignExpansion = (campaignId) => {
    if (expandedCampaign === campaignId) {
      setExpandedCampaign(null);
    } else {
      setExpandedCampaign(campaignId);
      // Clear any expanded characters when switching campaigns
      setExpandedCharacters(new Set());
    }
  };

  // Toggle character expansion
  const toggleCharacterExpansion = (characterId) => {
    setExpandedCharacters((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(characterId)) {
        newSet.delete(characterId);
      } else {
        newSet.add(characterId);
      }
      return newSet;
    });
  };

  // Handle campaign deletion
  const handleDeleteCampaign = (campaignId, campaignName) => {
    Alert.alert(
      "Delete Campaign",
      `Are you sure you want to delete the campaign "${campaignName}"? This will remove all characters associated with this campaign.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              // Find the campaign to be able to restore if needed
              const campaignToDelete = campaigns.find(
                (c) => c.id === campaignId
              );

              // Optimistically update the UI by removing the campaign from local state
              setCampaigns((prevCampaigns) =>
                prevCampaigns.filter((campaign) => campaign.id !== campaignId)
              );

              // If this campaign was expanded, reset expansion state
              if (expandedCampaign === campaignId) {
                setExpandedCampaign(null);
              }

              // Then perform the actual deletion
              const success = await deleteCampaign(campaignId, true);

              if (success) {
                // The real-time subscription will eventually sync the state
                console.log(`Campaign ${campaignName} (${campaignId}) deleted`);
              } else {
                throw new Error("Failed to delete campaign");
              }
            } catch (error) {
              console.error("Error deleting campaign:", error);

              // Restore the campaign in the local state if deletion failed
              setCampaigns((prevCampaigns) => {
                // Only restore if it's not already in the list
                const campaignToRestore = campaigns.find(
                  (c) => c.id === campaignId
                );
                if (
                  campaignToRestore &&
                  !prevCampaigns.some((c) => c.id === campaignId)
                ) {
                  return [...prevCampaigns, campaignToRestore];
                }
                return prevCampaigns;
              });

              Alert.alert("Error", "Failed to delete campaign");
            }
          },
        },
      ]
    );
  };

  // Add navigation handler for campaign creation
  const handleCreateCampaign = () => {
    // If no characters exist, go to characters list instead of character creation
    if (charactersEmpty) {
      if (navigation?.navigate) {
        navigation.navigate("allCharacters");
      } else if (onExit) {
        onExit("allCharacters");
      }
      return;
    }

    // Normal flow - go to campaign builder
    if (navigation?.navigate) {
      navigation.navigate("campaignBuilder");
    } else if (onExit) {
      onExit("campaignBuilder");
    }
  };

  // Handle navigation to character creation
  const handleCreateCharacter = () => {
    console.log("Navigating to all characters from CampaignsList");
    if (navigation?.navigate) {
      navigation.navigate("allCharacters");
    } else if (onExit) {
      onExit("allCharacters");
    }
  };

  // Filter campaigns based on search query
  const filteredCampaigns = campaigns.filter((campaign) =>
    campaign.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Add a safer back handler with logging
  const handleBackButtonPress = () => {
    console.log("Back button pressed in CampaignsList");
    try {
      // Just use the onExit function passed from parent which is properly set up
      console.log("Using onExit to navigate back from CampaignsList");
      onExit();
    } catch (error) {
      console.error("Navigation error in CampaignsList:", error);
      // Try emergency fallback if something goes wrong
      try {
        console.log("Using emergency fallback in CampaignsList");
        if (navigation && navigation.navigate) {
          navigation.navigate("home");
        } else {
          onExit && onExit();
        }
      } catch (e) {
        console.error("Final fallback navigation failed in CampaignsList:", e);
      }
    }
  };

  // Update dragon button press handler to navigate like the Characters button in App.jsx
  const handleDragonPress = () => {
    console.log("Dragon clicked - Using same navigation as Characters button");
    if (navigation && navigation.navigate) {
      navigation.navigate("allCharacters");
    } else if (onExit) {
      // This is the same way the main Characters button would work in App.jsx
      onExit("allCharacters");
    }
  };

  // Render a single character item
  const renderCharacterItem = ({ item }) => {
    const isExpanded = expandedCharacters.has(item.id);

    // Properties to exclude from display
    const excludedProperties = [
      "id",
      "image_url",
      "created_at",
      "updated_at",
      "voice_id",
      "user_id",
      "campaign_id",
    ];

    // Helper function to format property names
    const formatPropertyName = (key) => {
      return key
        .split("_")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
    };

    return (
      <View style={styles.characterItem}>
        <TouchableOpacity
          style={styles.characterHeader}
          onPress={() => toggleCharacterExpansion(item.id)}
        >
          {item.image_url ? (
            <Image
              source={{ uri: item.image_url }}
              style={styles.characterAvatar}
              resizeMode="cover"
            />
          ) : (
            <View style={[styles.characterAvatar, styles.placeholderAvatar]}>
              <Text style={styles.avatarInitial}>
                {item.character_name?.charAt(0) || "?"}
              </Text>
            </View>
          )}
          <View style={styles.characterInfo}>
            <Text style={styles.characterName}>
              {item.character_name || "Unnamed Character"}
            </Text>
            <Text style={styles.characterDate}>
              Created: {new Date(item.created_at).toLocaleDateString()}
            </Text>
          </View>
          <Text style={styles.expandIcon}>{isExpanded ? "▲" : "▼"}</Text>
        </TouchableOpacity>

        {isExpanded && (
          <View style={styles.characterDetails}>
            {Object.entries(item)
              .filter(
                ([key, value]) =>
                  !excludedProperties.includes(key) &&
                  value !== null &&
                  value !== undefined &&
                  value !== ""
              )
              .map(([key, value]) => (
                <View key={key} style={styles.propertyRow}>
                  <Text style={styles.propertyLabel}>
                    {formatPropertyName(key)}:
                  </Text>
                  <Text style={styles.propertyValue}>
                    {typeof value === "object"
                      ? JSON.stringify(value, null, 2)
                      : value.toString()}
                  </Text>
                </View>
              ))}
          </View>
        )}
      </View>
    );
  };

  /** @type {(props: { item: Campaign }) => React.ReactElement} */
  const renderCampaignItem = useCallback(
    function renderCampaignItem({ item }) {
      // More robust handling of characters array
      const characters = Array.isArray(item.characters) ? item.characters : [];
      const charactersCount = characters.length;

      // For debugging purposes
      if (charactersCount === 0) {
        console.log(`Rendering campaign ${item.name} with 0 characters`);
      }

      return (
        <View style={styles.campaignContainer}>
          <TouchableOpacity
            style={styles.campaignHeader}
            onPress={() => toggleCampaignExpansion(item.id)}
          >
            <View style={styles.campaignInfo}>
              <Text style={styles.campaignName}>{item.name}</Text>
              <Text style={styles.campaignMeta}>
                {charactersCount}{" "}
                {charactersCount === 1 ? "character" : "characters"} • Created{" "}
                {new Date(item.created_at).toLocaleDateString()}
              </Text>
            </View>
            <View style={styles.campaignActions}>
              <TouchableOpacity
                style={styles.playButton}
                onPress={() => {
                  console.log("Play campaign:", item.id);
                  const params = {
                    campaignId: item.id,
                    campaignName: item.name,
                  };
                  if (navigation?.navigate) {
                    navigation.navigate("characterForge", params);
                  } else if (onExit) {
                    onExit("characterForge", params);
                  }
                }}
              >
                <Text style={styles.playButtonText}>Play</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => handleDeleteCampaign(item.id, item.name)}
              >
                <Text style={styles.deleteButtonText}>Delete</Text>
              </TouchableOpacity>
              <Text style={styles.expandIcon}>
                {expandedCampaign === item.id ? "▲" : "▼"}
              </Text>
            </View>
          </TouchableOpacity>

          {expandedCampaign === item.id && (
            <View style={styles.campaignDetails}>
              {Array.isArray(item.characters) && item.characters.length > 0 ? (
                <FlatList
                  data={item.characters}
                  renderItem={renderCharacterItem}
                  keyExtractor={(charItem) =>
                    charItem.id?.toString() || Math.random().toString()
                  }
                  scrollEnabled={false}
                />
              ) : (
                <Text style={styles.noCharactersText}>
                  No characters in this campaign
                </Text>
              )}
            </View>
          )}
        </View>
      );
    },
    [
      expandedCampaign,
      handleDeleteCampaign,
      navigation,
      onExit,
      renderCharacterItem,
      toggleCampaignExpansion,
    ]
  );

  // Render a compact campaign item when keyboard is visible
  const renderCompactCampaignItem = ({ item }) => {
    // Ensure characters array exists and get actual number of characters
    const characters = Array.isArray(item.characters) ? item.characters : [];
    const createdDate = new Date(item.created_at).toLocaleDateString();

    return (
      <View style={styles.compactCampaignContainer}>
        <View style={styles.compactCampaignHeader}>
          <Text style={styles.compactCampaignName}>{item.name}</Text>
          <Text style={styles.compactCampaignDate}>Created {createdDate}</Text>
        </View>

        <View style={styles.compactCampaignContent}>
          {characters.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.characterAvatarScroll}
              contentContainerStyle={styles.characterAvatarScrollContent}
            >
              {characters.map((character) => (
                <View key={character.id} style={styles.miniAvatarContainer}>
                  {character.image_url ? (
                    <Image
                      source={{ uri: character.image_url }}
                      style={styles.miniAvatar}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.miniAvatarPlaceholder}>
                      <Text style={styles.miniAvatarInitial}>
                        {character.character_name?.charAt(0) || "?"}
                      </Text>
                    </View>
                  )}
                </View>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.noCharactersContainer}>
              <Text style={styles.compactCampaignMeta}>No characters</Text>
            </View>
          )}
        </View>

        <View style={styles.compactCampaignActions}>
          <TouchableOpacity
            style={styles.compactPlayButton}
            onPress={() => {
              const params = {
                campaignId: item.id,
                campaignName: item.name,
              };
              if (navigation?.navigate) {
                navigation.navigate("characterForge", params);
              } else if (onExit) {
                onExit("characterForge", params);
              }
            }}
          >
            <Text style={styles.compactPlayText}>▶</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => {
            // Subscribe to global campaign list again
            subscribeToCampaignList((updatedCampaigns) => {
              console.log("Campaign list updated:", updatedCampaigns?.length);
              setCampaigns(updatedCampaigns || []);
            });
          }}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBackButtonPress}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Campaigns</Text>
        <View style={styles.createButtonContainer}>
          {charactersEmpty ? (
            /* Dragon Button - when no characters exist */
            <TouchableOpacity
              style={[styles.createButton, styles.createButtonDisabled]}
              onPress={handleDragonPress}
            >
              <Text style={styles.createButtonText}>🐉</Text>
              <View style={styles.buttonBadge}>
                <Text style={styles.buttonBadgeText}>!</Text>
              </View>
            </TouchableOpacity>
          ) : (
            /* Default Button - when characters exist */
            <TouchableOpacity
              style={styles.createButton}
              onPress={handleCreateCampaign}
            >
              <Text style={styles.createButtonText}>+</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search campaigns..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor="#666"
          autoCorrect={false}
        />
      </View>

      {/* List Area */}
      <View style={{ flex: 1 }}>
        {(() => {
          // No campaigns and no search
          if (campaigns.length === 0 && searchQuery.trim() === "") {
            if (!charactersEmpty) {
              return (
                <EmptyState
                  title="No Campaigns Yet"
                  message="Create your first campaign to start your adventure"
                  buttonText="Create Campaign"
                  onButtonPress={handleCreateCampaign}
                />
              );
            }
            return (
              <EmptyState
                title="You Need Characters First"
                message="You need to create characters before creating a campaign. Characters are the building blocks of your adventures!"
                buttonText="Create Your First Character"
                onButtonPress={handleCreateCharacter}
              />
            );
          }

          // No search results
          if (filteredCampaigns.length === 0 && searchQuery.trim() !== "") {
            return (
              <View style={styles.noResultsContainer}>
                <Text style={styles.noResultsText}>
                  No campaigns found matching "{searchQuery}"
                </Text>
              </View>
            );
          }

          // Has campaigns to display
          if (filteredCampaigns.length > 0) {
            if (keyboardVisible) {
              return (
                <View style={styles.compactContainer}>
                  <FlatList
                    data={filteredCampaigns}
                    renderItem={renderCompactCampaignItem}
                    keyExtractor={(item) => item.id.toString()}
                    contentContainerStyle={styles.compactListContent}
                    keyboardShouldPersistTaps="handled"
                    numColumns={2}
                    columnWrapperStyle={styles.columnWrapper}
                  />
                </View>
              );
            }
            return (
              <FlatList
                data={filteredCampaigns}
                renderItem={renderCampaignItem}
                keyExtractor={(item) => item.id.toString()}
                contentContainerStyle={styles.listContent}
                keyboardShouldPersistTaps="handled"
                refreshing={false}
              />
            );
          }

          return null;
        })()}
      </View>

      {/* Replace the animated separator with the KeyboardSpacerView */}
      <KeyboardSpacerView
        visible={keyboardVisible}
        color="#E17055"
        lineHeight={2}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1a1a1a",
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
  createButtonContainer: {
    alignItems: "center",
    position: "relative",
  },
  createButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  createButtonDisabled: {
    backgroundColor: Colors.muted,
  },
  createButtonText: {
    color: "white",
    fontSize: 20,
    textAlign: "center",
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
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  errorText: {
    fontSize: 16,
    color: "red",
    marginBottom: 16,
  },
  retryButton: {
    padding: 12,
    backgroundColor: "#0000ff",
    borderRadius: 8,
  },
  retryButtonText: {
    color: "white",
    fontSize: 16,
  },
  listContent: {
    padding: 15,
    paddingBottom: 100 + 85, // Add existing + nav bar height
  },
  campaignContainer: {
    backgroundColor: "#2a2a2a",
    borderRadius: 10,
    marginBottom: 15,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#333",
  },
  campaignHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
  },
  campaignInfo: {
    flex: 1,
  },
  campaignName: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#E17055",
    marginBottom: 4,
  },
  campaignMeta: {
    fontSize: 14,
    color: "#999",
  },
  campaignActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  playButton: {
    marginRight: 8,
    padding: 6,
    paddingHorizontal: 10,
    backgroundColor: "#1A3A1A",
    borderRadius: 4,
  },
  playButtonText: {
    color: "#4CAF50",
    fontSize: 12,
    fontWeight: "bold",
  },
  deleteButton: {
    marginRight: 8,
    padding: 6,
    paddingHorizontal: 10,
    backgroundColor: "#3A1A1A",
    borderRadius: 4,
  },
  deleteButtonText: {
    color: "#E17055",
    fontSize: 12,
    fontWeight: "bold",
  },
  expandIcon: {
    fontSize: 16,
    color: "#999",
  },
  campaignDetails: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#333",
  },
  characterItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#333",
  },
  characterHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
  },
  characterDetails: {
    padding: 12,
    backgroundColor: "#333",
    marginTop: 4,
    borderRadius: 4,
  },
  propertyRow: {
    flexDirection: "row",
    marginBottom: 8,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: "#444",
  },
  propertyLabel: {
    color: "#E17055",
    fontSize: 14,
    fontWeight: "bold",
    width: "40%",
  },
  propertyValue: {
    color: "#fff",
    fontSize: 14,
    flex: 1,
  },
  characterAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  placeholderAvatar: {
    backgroundColor: "#333",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarInitial: {
    color: "#E17055",
    fontSize: 18,
    fontWeight: "bold",
  },
  characterInfo: {
    flex: 1,
  },
  characterName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#FFF",
    marginBottom: 2,
  },
  characterDate: {
    fontSize: 12,
    color: "#999",
  },
  noCharactersText: {
    fontSize: 14,
    color: "#999",
    fontStyle: "italic",
    textAlign: "center",
    padding: 16,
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
  compactContainer: {
    flex: 1,
    backgroundColor: "#1A1A1A", // Match app background
    paddingTop: 12,
    paddingHorizontal: 8,
  },
  compactListContent: {
    paddingBottom: 100,
  },
  columnWrapper: {
    justifyContent: "space-between",
    marginBottom: 8,
  },
  compactCampaignContainer: {
    width: "48%",
    height: 170, // Increased from 150 to provide more space
    backgroundColor: "#262626",
    borderRadius: 15,
    marginBottom: 12,
    overflow: "hidden",
    borderWidth: 0,
    flexDirection: "column",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 5,
    elevation: 8,
  },
  compactCampaignHeader: {
    padding: 10,
    paddingBottom: 6,
  },
  compactCampaignContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 6,
  },
  compactCampaignName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#E17055", // App's orange accent color
    marginBottom: 8,
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  compactCampaignMeta: {
    fontSize: 12,
    color: "#AAAAAA", // Light gray for secondary text
    textAlign: "center",
  },
  compactCampaignActions: {
    borderTopWidth: 0,
    backgroundColor: "#222222", // Slightly darker footer
    padding: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  compactPlayButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#2A2A2A", // Dark gray background
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    borderWidth: 2,
    borderColor: "#333333",
  },
  compactPlayText: {
    color: "#E17055", // App's orange accent color
    fontSize: 16,
    fontWeight: "bold",
  },
  compactCampaignDate: {
    fontSize: 11,
    color: "#999999",
    textAlign: "center",
    marginBottom: 4,
  },
  noCharactersContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  characterAvatarScroll: {
    height: 40,
    width: "100%",
  },
  characterAvatarScrollContent: {
    alignItems: "center",
    paddingHorizontal: 2,
  },
  miniAvatarContainer: {
    marginHorizontal: 2,
  },
  miniAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#444",
  },
  miniAvatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#333",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#444",
  },
  miniAvatarInitial: {
    color: "#E17055",
    fontSize: 14,
    fontWeight: "bold",
  },
  buttonBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.error,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#fff",
  },
  buttonBadgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
  },
});

export default CampaignsList;
