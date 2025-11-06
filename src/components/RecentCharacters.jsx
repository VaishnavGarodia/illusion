import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  FlatList,
  ActivityIndicator,
} from "react-native";
import {
  getCharactersList,
  subscribeToCharacterList,
} from "../services/realtime/index.js";

const RecentCharacters = ({ onNavigate }) => {
  const [characters, setCharacters] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Get initial data from cache
    const cachedCharacters = getCharactersList();
    setCharacters(cachedCharacters);
    setIsLoading(false);

    // Subscribe to updates
    const unsubscribe = subscribeToCharacterList((updatedCharacters) => {
      setCharacters(updatedCharacters || []);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Get the 5 most recent characters
  const recentCharacters = characters.slice(0, 5);

  if (isLoading) {
    return (
      <View style={styles.recentSection}>
        <View style={styles.sectionCard}>
          <ActivityIndicator size="large" color="#E17055" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.recentSection}>
      <View style={styles.sectionCard}>
        <View style={styles.cardHeader}>
          <Text style={styles.mainSectionTitle}>Characters</Text>
          <TouchableOpacity
            style={styles.navigationButton}
            onPress={() => onNavigate("allCharacters")}
          >
            <Text style={styles.navigationButtonText}>Go to Characters</Text>
            <Text style={styles.arrowIcon}>→</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionLabel}>RECENTLY CREATED</Text>

        {recentCharacters.length > 0 ? (
          <FlatList
            data={recentCharacters}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.previewItem}
                onPress={() => onNavigate("allCharacters")}
              >
                <Image
                  source={{
                    uri: item.image || "https://via.placeholder.com/100",
                  }}
                  style={styles.previewImage}
                />
                <Text style={styles.previewName} numberOfLines={1}>
                  {item.name}
                </Text>
              </TouchableOpacity>
            )}
            keyExtractor={(item) => item.id.toString()}
            horizontal={true}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.previewListContent}
          />
        ) : (
          <Text style={styles.emptyStateText}>No characters created yet.</Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  recentSection: {
    marginBottom: 30,
  },
  sectionCard: {
    backgroundColor: "#1E1E1E",
    borderRadius: 16,
    padding: 16,
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#2A2A2A",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 5,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
    paddingBottom: 4,
  },
  mainSectionTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  sectionLabel: {
    fontSize: 14,
    color: "#888",
    marginBottom: 14,
    marginTop: 2,
    borderBottomWidth: 1,
    borderBottomColor: "#2A2A2A",
    paddingBottom: 10,
  },
  navigationButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E17055",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 16,
  },
  navigationButtonText: {
    fontSize: 15,
    color: "#FFFFFF",
    fontWeight: "600",
    marginRight: 8,
  },
  arrowIcon: {
    fontSize: 16,
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  emptyStateText: {
    color: "#777",
    fontStyle: "italic",
    marginVertical: 16,
    textAlign: "center",
    fontSize: 15,
  },
  previewListContent: {
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 16,
  },
  previewItem: {
    alignItems: "center",
    marginRight: 20,
    width: 85,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 3,
  },
  previewImage: {
    width: 75,
    height: 75,
    borderRadius: 38,
    backgroundColor: "#333",
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#444",
  },
  previewName: {
    color: "#AAA",
    fontSize: 14,
    maxWidth: 85,
    textAlign: "center",
  },
});

export default RecentCharacters;
