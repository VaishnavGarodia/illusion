import supabase from "./supabaseService";
import { getCurrentUser } from "./supabaseService";
import mixpanel from "./mixpanelService";

/**
 * Fetch characters for the current user
 * @param {Array} fallbackData - Default data to return if fetch fails
 * @param {number} limit - Maximum number of characters to fetch
 * @returns {Promise<Array>} Array of characters
 */
export const fetchUserCharacters = async (fallbackData = [], limit = 50) => {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return fallbackData;
    }

    const { data, error } = await supabase
      .from("user_characters")
      .select(
        `
        id,
        voice_id,
        character_name,
        physical_description,
        image_url,
        type,
        race,
        class,
        level,
        background,
        alignment,
        inventory,
        traits,
        ideals,
        flaws,
        relationships,
        created_at,
        updated_at
      `
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) throw error;

    // Format the data to match the structure expected by the component
    const formattedCharacters = data.map((char) => ({
      id: char.id,
      name: char.character_name,
      description: char.physical_description,
      image: char.image_url,
      voiceId: char.voice_id,
      type: char.type,
      race: char.race,
      class: char.class,
      level: char.level,
      background: char.background,
      alignment: char.alignment,
      inventory: char.inventory,
      traits: char.traits,
      ideals: char.ideals,
      flaws: char.flaws,
      relationships: char.relationships,
    }));

    return formattedCharacters;
  } catch (error) {
    console.error("Error fetching user characters:", error);
    return fallbackData;
  }
};

/**
 * Save a new character
 * @param {string} voiceId - The voice ID
 * @param {string} characterName - The character name
 * @param {string} physicalDescription - The physical description
 * @param {number} characterType - The character type
 * @param {string} race - The character race (optional)
 * @param {string} charClass - The character class (optional)
 * @param {string} level - The character level (optional)
 * @param {string} background - The character background (optional)
 * @param {string} alignment - The character alignment (optional)
 * @param {string} imageUrl - The image URL (optional)
 * @param {string} inventory - The inventory (optional)
 * @param {string} traits - The traits (optional)
 * @param {string} ideals - The ideals (optional)
 * @param {string} flaws - The flaws (optional)
 * @param {string} relationships - The relationships (optional)
 * @returns {Promise<Object>} Saved character data
 */
export const saveUserCharacter = async (
  voiceId,
  characterName,
  physicalDescription,
  characterType,
  race = null,
  charClass = null,
  level = null,
  background = null,
  alignment = null,
  imageUrl = null,
  inventory = null,
  traits = null,
  ideals = null,
  flaws = null,
  relationships = null
) => {
  try {
    const user = await getCurrentUser();

    if (!user) {
      throw new Error("User not logged in");
    }

    // Ensure character_name is not null
    if (!characterName) {
      throw new Error("Character name cannot be empty");
    }

    const baseInsert = {
      user_id: user.id,
      voice_id: voiceId,
      character_name: characterName,
      physical_description: physicalDescription,
      type: characterType,
      image_url: imageUrl,
    };

    // Only add these fields when users want to add more complex fields
    if (characterType >= 2) {
      baseInsert.race = race;
      baseInsert.class = charClass;
      baseInsert.level = level;
      baseInsert.background = background;
      baseInsert.alignment = alignment;
      baseInsert.inventory = inventory;
      baseInsert.traits = traits;
      baseInsert.ideals = ideals;
      baseInsert.flaws = flaws;
      baseInsert.relationships = relationships;
    }

    const { data, error } = await supabase
      .from("user_characters")
      .insert(baseInsert)
      .select();

    if (error) throw error;

    // Track character creation in Mixpanel
    mixpanel.track("Create Character", {
      character_type: characterType,
      has_voice: !!voiceId,
      has_image: !!imageUrl,
    });

    return data;
  } catch (error) {
    console.error("Error saving user character:", error.message);
    throw error;
  }
};

/**
 * Delete a character
 * @param {string} characterId - ID of the character to delete
 * @returns {Promise<boolean>} Success status
 */
export const deleteUserCharacter = async (characterId) => {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new Error("User must be logged in to delete a character");
    }

    // Update campaign characters to remove reference to original
    const { error: campaignCharError } = await supabase
      .from("campaign_characters")
      .update({ original_id: null })
      .eq("original_id", characterId)
      .eq("user_id", user.id);

    if (campaignCharError) {
      console.error("Error updating campaign characters:", campaignCharError);
    }

    // Delete the character
    const { error } = await supabase
      .from("user_characters")
      .delete()
      .eq("id", characterId)
      .eq("user_id", user.id);

    if (error) throw error;

    // Track character deletion
    mixpanel.track("Delete Character", {
      character_id: characterId,
    });

    return true;
  } catch (error) {
    console.error("Error deleting character:", error.message);
    throw error;
  }
};

/**
 * Check if user has any characters
 * @returns {Promise<boolean>} Whether user has any characters
 */
export const checkUserHasAnyCharacters = async () => {
  try {
    const user = await getCurrentUser();
    if (!user) return false;

    const { error, count } = await supabase
      .from("user_characters")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .limit(1);

    if (error) {
      console.error("Error checking characters:", error);
      throw error;
    }

    return count > 0;
  } catch (error) {
    console.error("Error in checkUserHasAnyCharacters:", error);
    return true; // Safer default
  }
};

/**
 * Fetch a single character by ID
 * @param {string} characterId - ID of the character to fetch
 * @returns {Promise<Object|null>} Character data or null if not found
 */
export const getCharacterById = async (characterId) => {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return null;
    }

    const { data, error } = await supabase
      .from("user_characters")
      .select(
        `
        id,
        voice_id,
        character_name,
        physical_description,
        image_url,
        type,
        race,
        class,
        level,
        background,
        alignment,
        inventory,
        traits,
        ideals,
        flaws,
        relationships,
        created_at,
        updated_at
      `
      )
      .eq("id", characterId)
      .eq("user_id", user.id)
      .single();

    if (error) {
      console.error("Error fetching character by ID:", error);
      return null;
    }

    // Format the data to match the structure expected by components
    return {
      id: data.id,
      name: data.character_name,
      description: data.physical_description,
      image: data.image_url,
      voiceId: data.voice_id,
      type: data.type,
      race: data.race,
      class: data.class,
      level: data.level,
      background: data.background,
      alignment: data.alignment,
      inventory: data.inventory,
      traits: data.traits,
      ideals: data.ideals,
      flaws: data.flaws,
      relationships: data.relationships,
    };
  } catch (error) {
    console.error("Error fetching character by ID:", error);
    return null;
  }
};

export default {
  fetchUserCharacters,
  saveUserCharacter,
  deleteUserCharacter,
  checkUserHasAnyCharacters,
  getCharacterById,
};
