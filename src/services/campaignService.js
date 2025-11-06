import supabase from "./supabaseService";
import { getCurrentUser } from "./supabaseService";
import mixpanel from "./mixpanelService";

/**
 * Create a new campaign with minimal fields
 * @param {string} campaignName - The name/title of the campaign
 * @returns {Object} Campaign data
 */
export const createCampaign = async (campaignName) => {
  try {
    const user = await getCurrentUser();

    if (!user) {
      throw new Error("User not logged in");
    }

    // Create the campaign with just user_id and name
    const { data, error } = await supabase
      .from("campaigns")
      .insert({
        user_id: user.id,
        name: campaignName,
      })
      .select()
      .single();

    if (error) {
      console.error("Error creating campaign:", error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error("Error creating campaign:", error);
    throw error;
  }
};

/**
 * Create new character records in campaign_characters linked to the campaign
 * @param {string} campaignId - The ID of the campaign
 * @param {Array} selectedCharacters - Array of character objects to create copies of
 * @returns {Object} Result with success status and created characters
 */
export const linkCharactersToCampaign = async (
  campaignId,
  selectedCharacters
) => {
  try {
    const user = await getCurrentUser();

    if (!user) {
      throw new Error("User not logged in");
    }

    if (!campaignId) {
      throw new Error("Campaign ID is required");
    }

    console.log(
      `Creating ${selectedCharacters.length} characters for campaign ${campaignId}`
    );

    // Create character entries with exact schema matching
    const charactersToInsert = selectedCharacters.map((character) => ({
      user_id: user.id,
      campaign_id: campaignId,
      original_id: character.id,
      character_name: character.name || "Unnamed Character",
      physical_description: character.description,
      image_url: character.image,
      voice_id: character.voiceId,
      type: character.type,
      race: character.race,
      class: character.class,
      level: character.level,
      background: character.background,
      alignment: character.alignment,
      inventory: character.inventory,
      traits: character.traits,
      ideals: character.ideals,
      flaws: character.flaws,
      relationships: character.relationships,
    }));

    // Insert all characters at once
    const { data, error } = await supabase
      .from("campaign_characters")
      .insert(charactersToInsert)
      .select();

    if (error) {
      console.error("Error creating characters for campaign:", error);
      throw error;
    }

    const createdCount = data ? data.length : 0;
    const allCharactersCreated = createdCount === selectedCharacters.length;

    console.log(
      `Successfully created ${createdCount}/${selectedCharacters.length} characters for campaign ${campaignId}`
    );

    if (!allCharactersCreated) {
      console.warn(
        `Not all characters were created: ${createdCount}/${selectedCharacters.length}`
      );
    }

    return {
      success: allCharactersCreated,
      createdCharacters: data || [],
      count: createdCount,
    };
  } catch (error) {
    console.error("Error creating characters for campaign:", error);
    return {
      success: false,
      error: error.message,
      count: 0,
    };
  }
};

/**
 * Fetch campaigns for the current user using streaming for better performance
 * @returns {Promise<Array>} User's campaigns
 */
export const fetchUserCampaigns = async () => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000); // Increased timeout to 10s

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      console.warn("No user found when fetching campaigns");
      return [];
    }

    // First fetch just the campaigns
    const { data: campaigns, error: campaignError } = await supabase
      .from("campaigns")
      .select(
        `
        id,
        name,
        created_at,
        user_id
      `
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (campaignError) {
      console.error("Error fetching campaigns:", campaignError);
      return [];
    }

    if (!campaigns?.length) {
      return [];
    }

    // Then fetch characters for these campaigns
    const { data: characters, error: characterError } = await supabase
      .from("campaign_characters")
      .select(
        `
        id,
        campaign_id,
        character_name,
        physical_description,
        image_url,
        voice_id,
        type,
        race,
        class,
        level,
        background,
        alignment,
        traits,
        ideals,
        flaws,
        relationships,
        created_at
      `
      )
      .in(
        "campaign_id",
        campaigns.map((c) => c.id)
      )
      .eq("user_id", user.id);

    if (characterError) {
      console.error("Error fetching campaign characters:", characterError);
      return campaigns;
    }

    // Map characters to their campaigns
    const campaignsWithCharacters = campaigns.map((campaign) => ({
      ...campaign,
      characters:
        characters?.filter((char) => char.campaign_id === campaign.id) || [],
    }));

    return campaignsWithCharacters;
  } catch (error) {
    if (error.name === "AbortError") {
      console.error("Campaign fetch timed out");
    } else {
      console.error("Error in fetchUserCampaigns:", error);
    }
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
};

/**
 * Delete a campaign and optionally its associated characters
 * @param {string} campaignId - ID of the campaign to delete
 * @param {boolean} deleteCharacters - Whether to delete characters associated with the campaign
 * @returns {Promise<boolean>} Success status
 */
export const deleteCampaign = async (campaignId, deleteCharacters = false) => {
  try {
    const user = await getCurrentUser();

    if (!user) {
      throw new Error("User must be logged in to delete a campaign");
    }

    // If deleteCharacters is true, delete associated characters
    if (deleteCharacters) {
      const { error: characterDeleteError } = await supabase
        .from("campaign_characters")
        .delete()
        .eq("campaign_id", campaignId)
        .eq("user_id", user.id);

      if (characterDeleteError) {
        console.error(
          "Error deleting campaign characters:",
          characterDeleteError
        );
      }
    }

    // Delete the campaign
    const { error: campaignDeleteError } = await supabase
      .from("campaigns")
      .delete()
      .eq("id", campaignId)
      .eq("user_id", user.id);

    if (campaignDeleteError) throw campaignDeleteError;

    // Track campaign deletion
    mixpanel.track("Delete Campaign", {
      campaign_id: campaignId,
      delete_characters: deleteCharacters,
    });

    return true;
  } catch (error) {
    console.error("Error deleting campaign:", error);
    return false;
  }
};

/**
 * Get a single campaign with its characters using optimized fetching
 * @param {string} campaignId - ID of the campaign to fetch
 * @returns {Promise<Object|null>} Campaign data or null if not found
 */
export const getCampaign = async (campaignId) => {
  try {
    if (!campaignId) return null;

    const user = await getCurrentUser();
    if (!user) return null;

    // Use a slightly longer timeout for campaign data with characters
    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), 5000); // 5s timeout

    // Using parallel requests to optimize loading speed
    const [campaignResult, charactersResult] = await Promise.all([
      // Fetch campaign - changed from .single() to handle empty results better
      supabase
        .from("campaigns")
        .select("id, name, created_at")
        .eq("id", campaignId)
        .eq("user_id", user.id),

      // Fetch characters in parallel
      supabase
        .from("campaign_characters")
        .select(
          `
          id, 
          campaign_id,
          character_name,
          physical_description,
          image_url,
          voice_id,
          type,
          race,
          class,
          level,
          background,
          alignment,
          traits,
          ideals,
          flaws,
          relationships,
          created_at
        `
        )
        .eq("campaign_id", campaignId)
        .eq("user_id", user.id),
    ]);

    clearTimeout(timeoutId);

    // Handle campaign fetch error
    if (campaignResult.error) {
      console.error("Error fetching campaign:", campaignResult.error);
      throw campaignResult.error;
    }

    // Check if campaign exists
    if (!campaignResult.data || campaignResult.data.length === 0) {
      console.log(
        `No campaign found with ID ${campaignId} for user ${user.id}`
      );
      return null;
    }

    // Create the response with campaign data and characters
    const campaign = campaignResult.data[0];
    const characters = charactersResult.error
      ? []
      : charactersResult.data || [];

    // Log character count for debugging
    console.log(
      `Campaign ${campaign.name} (${campaignId}) has ${characters.length} characters`
    );

    const campaignWithCharacters = {
      ...campaign,
      characters: characters,
    };

    return campaignWithCharacters;
  } catch (error) {
    if (error.name === "AbortError") {
      console.error("Get campaign timeout");
      return null;
    }
    console.error("Error in getCampaign:", error);
    return null;
  }
};

export default {
  createCampaign,
  linkCharactersToCampaign,
  fetchUserCampaigns,
  deleteCampaign,
  getCampaign,
};
