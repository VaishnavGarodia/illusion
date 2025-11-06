import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  ScrollView,
} from "react-native";
import { getRecentCampaigns } from "../services/loadData";

const RecentCampaign = ({ onNavigate }) => {
  // Get most recent campaign directly from realtimeService
  const recentCampaigns = getRecentCampaigns(5) || [];

  return (
    <View style={styles.recentSection}>
      <View style={styles.sectionCard}>
        <View style={styles.cardHeader}>
          <Text style={styles.mainSectionTitle}>Campaigns</Text>
          <TouchableOpacity
            style={styles.navigationButton}
            onPress={() => onNavigate("campaignsList")}
          >
            <Text style={styles.navigationButtonText}>Go to Campaigns</Text>
            <Text style={styles.arrowIcon}>→</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionLabel}>RECENTLY CREATED</Text>

        {recentCampaigns.length > 0 ? (
          recentCampaigns.slice(0, 1).map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.campaignPreviewItem}
              onPress={() =>
                onNavigate("characterForge", {
                  campaignId: item.id,
                  campaignName: item.name,
                })
              }
            >
              <View style={styles.campaignPreviewHeader}>
                <View style={styles.campaignPreviewContent}>
                  <Text style={styles.campaignPreviewName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.campaignPreviewInfo}>
                    {item.characters?.length || 0}{" "}
                    {item.characters?.length === 1 ? "character" : "characters"}
                  </Text>
                </View>
                <Text style={styles.campaignPlayButton}>▶</Text>
              </View>

              {Array.isArray(item.characters) && item.characters.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.campaignCharactersContainer}
                >
                  {item.characters.map((character) => (
                    <View
                      key={character.id}
                      style={styles.campaignCharacterAvatar}
                    >
                      {character.image_url ? (
                        <Image
                          source={{ uri: character.image_url }}
                          style={styles.campaignCharacterImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.campaignCharacterImageContainer}>
                          <Text style={styles.campaignCharacterInitial}>
                            {character.character_name
                              ? character.character_name.charAt(0).toUpperCase()
                              : "?"}
                          </Text>
                        </View>
                      )}
                    </View>
                  ))}
                </ScrollView>
              ) : (
                <Text style={styles.campaignNoCharacters}>
                  No characters in this campaign
                </Text>
              )}
            </TouchableOpacity>
          ))
        ) : (
          <Text style={styles.emptyStateText}>No campaigns created yet.</Text>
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
  campaignPreviewItem: {
    flexDirection: "column",
    backgroundColor: "#252525",
    marginTop: 10,
    marginBottom: 10,
    padding: 15,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: "#4682B4",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  campaignPreviewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    width: "100%",
  },
  campaignPreviewContent: {
    flex: 1,
    paddingRight: 10,
  },
  campaignPreviewName: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 5,
  },
  campaignPreviewInfo: {
    color: "#AAA",
    fontSize: 13,
  },
  campaignPlayButton: {
    color: "#4682B4",
    fontSize: 18,
    fontWeight: "bold",
    marginLeft: 12,
    backgroundColor: "rgba(70, 130, 180, 0.15)",
    width: 32,
    height: 32,
    borderRadius: 16,
    textAlign: "center",
    textAlignVertical: "center",
    lineHeight: 32,
  },
  campaignCharactersContainer: {
    paddingTop: 8,
    paddingBottom: 4,
  },
  campaignCharacterAvatar: {
    marginRight: 10,
  },
  campaignCharacterImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#444",
  },
  campaignCharacterImageContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#333",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#444",
  },
  campaignCharacterInitial: {
    color: "#E17055",
    fontSize: 18,
    fontWeight: "bold",
  },
  campaignNoCharacters: {
    color: "#777",
    fontStyle: "italic",
    fontSize: 13,
    marginTop: 8,
  },
});

export default RecentCampaign;
