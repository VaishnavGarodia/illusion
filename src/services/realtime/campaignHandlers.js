/**
 * @fileoverview Handlers for campaign-related realtime updates.
 * This module manages the processing of campaign data changes and updates
 * the global state accordingly, including handling campaign-character relationships.
 */

import { fetchUserCampaigns, getCampaign } from "../campaignService";
import globalState, { notifyListeners } from "./state";

/**
 * Preserves all fields from a database character record.
 * Used when we want to maintain all database fields without transformation.
 *
 * @param {Object} dbCharacter - Character record from database
 * @returns {Object|null} Preserved character object or null if invalid
 */
const preserveDatabaseCharacterFields = (dbCharacter) => {
  if (!dbCharacter || !dbCharacter.id) return null;
  return { ...dbCharacter };
};

/**
 * Updates a single campaign in the global state based on realtime changes.
 * Handles INSERT, UPDATE, and DELETE operations for both campaigns and campaign characters.
 *
 * @param {Object} payload - Realtime change payload
 * @param {string} payload.eventType - Type of change (INSERT/UPDATE/DELETE)
 * @param {Object} payload.new - New record data
 * @param {Object} payload.old - Old record data
 * @param {string} payload.table - Table name where change occurred
 */
export const updateSingleCampaign = async (payload) => {
  try {
    const { eventType, new: newRecord, old: oldRecord } = payload;
    const recordId = newRecord?.id || oldRecord?.id;

    if (!recordId) {
      console.warn("Received campaign update without ID, skipping update");
      return;
    }

    console.log(`🔄 Processing campaign ${eventType} for ID: ${recordId}`);

    let updatedList = [...globalState.campaignsList];

    if (eventType === "DELETE") {
      updatedList = updatedList.filter((camp) => camp.id !== recordId);
      console.log(`🗑️ Removed campaign ${recordId} from local state`);
      updateLocalCampaignState(updatedList);
      return;
    }

    // For INSERT operations, use payload data directly
    if (eventType === "INSERT" && newRecord) {
      if (payload.table === "campaign_characters") {
        await fetchAndUpdateCampaign(recordId, updatedList, eventType);
        return;
      }

      const campaignFromPayload = {
        id: newRecord.id,
        name: newRecord.name,
        created_at: newRecord.created_at,
        user_id: newRecord.user_id,
        characters: [],
      };

      updatedList.unshift(campaignFromPayload);
      console.log(
        `➕ Added new campaign ${recordId} to local state using payload data`
      );
      updateLocalCampaignState(updatedList);
      return;
    }

    // For UPDATE operations, merge the existing campaign data with payload updates
    if (eventType === "UPDATE" && newRecord) {
      if (payload.table === "campaign_characters") {
        await fetchAndUpdateCampaign(recordId, updatedList, eventType);
        return;
      }

      const index = updatedList.findIndex((camp) => camp.id === recordId);

      if (index !== -1) {
        updatedList[index] = {
          ...updatedList[index],
          name: newRecord.name || updatedList[index].name,
        };
        console.log(
          `✏️ Updated campaign ${recordId} in local state using payload data`
        );
        updateLocalCampaignState(updatedList);
        return;
      }
    }
  } catch (error) {
    console.error(
      "Error updating single campaign:",
      error.message || String(error)
    );
  }
};

/**
 * Fetches a campaign's full data and updates the local state.
 * Used when we need complete campaign data including characters.
 *
 * @param {string} recordId - ID of the campaign to fetch
 * @param {Array} updatedList - Current list of campaigns
 * @param {string} eventType - Type of change that triggered the fetch
 * @throws {Error} If campaign fetch fails
 */
const fetchAndUpdateCampaign = async (recordId, updatedList, eventType) => {
  try {
    // Use the getCampaign function to get full campaign data with characters
    const campaign = await getCampaign(recordId);

    if (!campaign) {
      console.warn(`⚠️ Failed to fetch campaign ${recordId}, skipping update`);
      return;
    }

    console.log(
      `✅ Fetched campaign ${recordId} with ${
        campaign.characters?.length || 0
      } characters`
    );

    if (eventType === "INSERT") {
      // For insert, add to beginning of list
      updatedList.unshift(campaign);
      console.log(`➕ Added new campaign ${recordId} to local state`);
    } else {
      // For update, replace existing or add if not found
      const index = updatedList.findIndex((camp) => camp.id === recordId);

      if (index !== -1) {
        updatedList[index] = campaign;
        console.log(`✏️ Updated campaign ${recordId} in local state`);
      } else {
        updatedList.unshift(campaign);
        console.log(
          `➕ Added updated campaign ${recordId} to local state (wasn't in list)`
        );
      }
    }

    // Update the local state with our modified list
    updateLocalCampaignState(updatedList);
  } catch (fetchError) {
    console.error(
      `❌ Error fetching campaign ${recordId}:`,
      fetchError.message || String(fetchError)
    );
    throw fetchError;
  }
};

/**
 * Processes changes to campaign-character relationships.
 * Handles adding, updating, and removing characters from campaigns.
 *
 * @param {Object} payload - Realtime change payload
 * @param {string} payload.eventType - Type of change (INSERT/UPDATE/DELETE)
 * @param {Object} payload.new - New record data
 * @param {Object} payload.old - Old record data
 */
export const processCampaignCharacterChange = async (payload) => {
  try {
    const { eventType, new: newRecord, old: oldRecord } = payload;

    // Get the affected campaign ID
    const campaignId = newRecord?.campaign_id || oldRecord?.campaign_id;
    if (!campaignId) {
      console.warn("Campaign character change without campaign_id, ignoring");
      return;
    }

    console.log(
      `Processing campaign_character ${eventType} for campaign ${campaignId}`
    );

    // Find the campaign in our local state
    const campaignIndex = globalState.campaignsList.findIndex(
      (camp) => camp.id === campaignId
    );

    if (campaignIndex === -1) {
      console.log(
        `Campaign ${campaignId} not in local state, fetching from database`
      );
      // We don't have this campaign locally, need to fetch it
      await fetchAndUpdateCampaign(
        campaignId,
        [...globalState.campaignsList],
        "UPDATE"
      );
      return;
    }

    // We have the campaign, update its characters
    const campaign = { ...globalState.campaignsList[campaignIndex] };

    // Make sure characters array exists
    if (!Array.isArray(campaign.characters)) {
      campaign.characters = [];
    }

    // Clone campaigns list for the update
    const updatedList = [...globalState.campaignsList];

    if (eventType === "DELETE") {
      // Remove the character
      const characterId = oldRecord.id;
      campaign.characters = campaign.characters.filter(
        (char) => char.id !== characterId
      );
      console.log(
        `Removed character ${characterId} from campaign ${campaignId}`
      );
    } else if (eventType === "INSERT") {
      // Add new character from payload - preserve all fields without hardcoding
      const newCharacter = preserveDatabaseCharacterFields(newRecord);
      campaign.characters.push(newCharacter);
      console.log(
        `Added character ${newRecord.id} to campaign ${campaignId} from payload`
      );
    } else if (eventType === "UPDATE") {
      // Update existing character
      const characterId = newRecord.id;
      const charIndex = campaign.characters.findIndex(
        (char) => char.id === characterId
      );

      if (charIndex !== -1) {
        // Get the existing character
        const existingChar = campaign.characters[charIndex];

        // Create updated character by merging existing with changes from payload
        const updatedChar = { ...existingChar };

        // Apply all changes from the payload
        Object.keys(newRecord).forEach((key) => {
          // Only update if the field exists in the payload
          if (newRecord[key] !== undefined) {
            updatedChar[key] = newRecord[key];
          }
        });

        // Update the character
        campaign.characters[charIndex] = updatedChar;
        console.log(
          `Updated character ${characterId} in campaign ${campaignId} from payload`
        );
      } else {
        // Character not in our list - fall back to payload if complete
        if (hasCompleteCharacterData(newRecord)) {
          // Add as new character with all fields from payload
          const newCharacter = preserveDatabaseCharacterFields(newRecord);
          campaign.characters.push(newCharacter);
          console.log(
            `Added missing character ${characterId} to campaign ${campaignId} from payload`
          );
        } else {
          // If we don't have complete data, fetch the whole campaign
          console.log(
            `Incomplete character data, fetching campaign ${campaignId}`
          );
          await fetchAndUpdateCampaign(campaignId, updatedList, "UPDATE");
          return;
        }
      }
    }

    // Update campaign in list and dispatch updates
    updatedList[campaignIndex] = campaign;
    updateLocalCampaignState(updatedList);
  } catch (error) {
    console.error(
      "Error processing campaign character change:",
      error.message || String(error)
    );
  }
};

/**
 * Performs a full refresh of the campaign list from the database.
 * Fetches up to 50 campaigns and updates the global state.
 */
export const updateCampaignList = async () => {
  try {
    console.log("🔄 Performing full campaign list refresh (database fetch)");

    const list = await fetchUserCampaigns();

    updateLocalCampaignState(list);
    return list;
  } catch (error) {
    console.error(
      "Error fetching campaign list:",
      error.message || String(error)
    );
    return [];
  }
};

/**
 * Updates the local campaign state and notifies all listeners.
 * Updates both the campaign list and empty state.
 *
 * @param {Array} list - Updated list of campaigns
 */
export const updateLocalCampaignState = (list) => {
  globalState.campaignsList = list;
  globalState.campaignsEmpty = list.length === 0;
  notifyListeners(globalState.campaignListListeners, list);
  notifyListeners(globalState.campaignListeners, globalState.campaignsEmpty);
  console.log(`🔄 Local campaign state updated: ${list.length} campaigns`);
};
