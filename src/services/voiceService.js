import supabase from "./supabaseService";
import { OPENAI_API_KEY } from "@env";
import mixpanel from "./mixpanelService";
import fetchWithRetry from "../utils/fetchWithRetry";

/**
 * Fetch all available voice options
 * @returns {Promise<Array>} Array of voice options
 */
export const fetchVoices = async () => {
  try {
    const { data, error } = await supabase
      .from("voices")
      .select("id, voice_id, voice_description")
      .order("created_at", { ascending: false });

    if (error) throw error;

    // Track voice fetch
    mixpanel.track("Fetch Voices");

    return data;
  } catch (error) {
    console.error("Error fetching voices:", error.message);
    throw error;
  }
};

/**
 * Find a similar voice based on description
 * @param {string} description - Voice description to match
 * @returns {Promise<Object>} Most similar voice
 */
export const findSimilarVoice = async (description) => {
  try {
    // First get the embedding for the input description
    const response = await fetchWithRetry(
      "https://api.openai.com/v1/embeddings",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "text-embedding-ada-002",
          input: description,
        }),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to generate embedding");
    }

    const result = await response.json();
    const queryEmbedding = result.data[0].embedding;

    // Query Supabase for the most similar voice using pgvector
    const { data, error } = await supabase.rpc("match_voice_description", {
      query_embedding: queryEmbedding,
      match_threshold: 0.5,
      match_count: 1,
    });

    if (error) throw error;

    // Track voice similarity search
    mixpanel.track("Find Similar Voice", {
      description_length: description.length,
      found_match: data.length > 0,
    });

    return data[0];
  } catch (error) {
    console.error("Error in voice similarity search:", error);
    throw error;
  }
};

/**
 * Fetch portrait images for characters
 * @returns {Promise<Array>} Array of portrait images
 */
export const fetchPortraitImages = async () => {
  try {
    const { data, error } = await supabase
      .from("images")
      .select("id, image_url")
      .order("created_at", { ascending: false });

    if (error) throw error;

    // Track portrait fetch
    mixpanel.track("Fetch Portraits");

    return data;
  } catch (error) {
    console.error("Error fetching portrait images:", error.message);
    throw error;
  }
};

export default {
  fetchVoices,
  findSimilarVoice,
  fetchPortraitImages,
};
