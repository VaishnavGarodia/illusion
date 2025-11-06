/**
 * @fileoverview Handlers for character-related realtime updates.
 * This module manages the processing of character data changes and updates
 * the global state accordingly.
 */

import { fetchUserCharacters } from "../characterService";
import globalState, { notifyListeners } from "./state";

/**
 * Validates if a database record contains all required character data.
 * @param {Object} record - Database character record
 * @returns {boolean} Whether the record has complete character data
 */
const hasCompleteCharacterData = (record) => {
  return (
    record && record.id && record.character_name && record.physical_description
  );
};

/**
 * Transforms a database character record to the client-side format.
 * Maps database field names to client field names and preserves additional fields.
 *
 * @param {Object} dbCharacter - Character record from database
 * @returns {Object|null} Transformed character object or null if invalid
 */
const mapDatabaseCharacterToClient = (dbCharacter) => {
  if (!dbCharacter || !dbCharacter.id) return null;

  // Map specific known fields that need name transformations
  const clientCharacter = {
    id: dbCharacter.id,
    name: dbCharacter.character_name,
    description: dbCharacter.physical_description,
    image: dbCharacter.image_url,
    voiceId: dbCharacter.voice_id,
  };

  // Copy all other fields directly
  Object.keys(dbCharacter).forEach((key) => {
    if (
      key !== "id" &&
      key !== "character_name" &&
      key !== "physical_description" &&
      key !== "image_url" &&
      key !== "voice_id"
    ) {
      clientCharacter[key] = dbCharacter[key];
    }
  });

  return clientCharacter;
};

/**
 * Updates a single character in the global state based on realtime changes.
 * Handles INSERT, UPDATE, and DELETE operations.
 *
 * @param {Object} payload - Realtime change payload
 * @param {string} payload.eventType - Type of change (INSERT/UPDATE/DELETE)
 * @param {Object} payload.new - New record data
 * @param {Object} payload.old - Old record data
 */
export const updateSingleCharacter = async (payload) => {
  console.log("[Realtime] updateSingleCharacter called with:", payload);
  try {
    const { eventType, new: newRecord, old: oldRecord } = payload;
    const recordId = newRecord?.id || oldRecord?.id;

    if (!recordId) {
      console.warn("Received character update without ID, skipping update");
      return;
    }

    console.log(`🔄 Processing character ${eventType} for ID: ${recordId}`);

    let updatedList = [...globalState.charactersList];

    if (eventType === "DELETE") {
      updatedList = updatedList.filter((char) => char.id !== recordId);
      console.log(`🗑️ Removed character ${recordId} from local state`);
      updateLocalCharacterState(updatedList);
      return;
    }

    // For INSERT operations, use payload data directly
    if (eventType === "INSERT" && newRecord) {
      const characterFromPayload = mapDatabaseCharacterToClient(newRecord);
      updatedList.unshift(characterFromPayload);
      console.log(`➕ Added new character ${recordId} directly from payload`);
      updateLocalCharacterState(updatedList);
      return;
    }

    // For UPDATE operations, update only changed fields
    if (eventType === "UPDATE" && newRecord) {
      const index = updatedList.findIndex((char) => char.id === recordId);

      if (index !== -1) {
        const existingCharacter = updatedList[index];
        const updatedCharacter = { ...existingCharacter };

        if (newRecord.character_name)
          updatedCharacter.name = newRecord.character_name;
        if (newRecord.physical_description)
          updatedCharacter.description = newRecord.physical_description;
        if (newRecord.image_url) updatedCharacter.image = newRecord.image_url;
        if (newRecord.voice_id) updatedCharacter.voiceId = newRecord.voice_id;

        Object.keys(newRecord).forEach((key) => {
          if (
            key !== "id" &&
            key !== "character_name" &&
            key !== "physical_description" &&
            key !== "image_url" &&
            key !== "voice_id"
          ) {
            updatedCharacter[key] = newRecord[key];
          }
        });

        updatedList[index] = updatedCharacter;
        console.log(`✏️ Updated character ${recordId} directly from payload`);
        updateLocalCharacterState(updatedList);
        return;
      }
    }
  } catch (error) {
    console.error(
      "Error updating single character:",
      error.message || String(error)
    );
  }
};

/**
 * Performs a full refresh of the character list from the database.
 * Fetches up to 50 characters and updates the global state.
 */
export const updateCharacterList = async () => {
  try {
    console.log("🔄 Performing full character list refresh (database fetch)");

    const list = await fetchUserCharacters([], 50);

    updateLocalCharacterState(list);
    return list;
  } catch (error) {
    console.error(
      "Error fetching character list:",
      error.message || String(error)
    );
    return [];
  }
};

/**
 * Updates the local character state and notifies all listeners.
 * Updates both the character list and empty state.
 *
 * @param {Array} list - Updated list of characters
 */
const updateLocalCharacterState = (list) => {
  globalState.charactersList = list;
  globalState.charactersEmpty = list.length === 0;
  notifyListeners(globalState.characterListListeners, list);
  notifyListeners(globalState.characterListeners, globalState.charactersEmpty);
  console.log(`🔄 Local character state updated: ${list.length} characters`);
};
