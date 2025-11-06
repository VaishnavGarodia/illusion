// src/components/MemoryDiagnostics.jsx
import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import conversationController from '../controllers/ConversationController';

/**
 * Component for visualizing and analyzing character memory
 * Useful for debugging and development
 */
const MemoryDiagnostics = ({ character, memoryUpdates = [], onClose }) => {
  const [selectedTab, setSelectedTab] = useState('current');
  const [memorySnapshot, setMemorySnapshot] = useState(null);
  
  // Load current memory on mount and when character changes
  useEffect(() => {
    if (character) {
      const memory = conversationController.characterMemory[character.name];
      setMemorySnapshot(memory);
    }
  }, [character]);
  
  // Early return if no character selected
  if (!character) {
    return (
      <View style={styles.container}>
        <Text style={styles.noCharacterText}>No character selected</Text>
        <TouchableOpacity style={styles.closeButton} onPress={onClose}>
          <Text style={styles.buttonText}>Close</Text>
        </TouchableOpacity>
      </View>
    );
  }
  
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Memory Diagnostics</Text>
        <Text style={styles.characterName}>{character.name}</Text>
      </View>
      
      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        <TouchableOpacity 
          style={[styles.tab, selectedTab === 'current' && styles.activeTab]} 
          onPress={() => setSelectedTab('current')}
        >
          <Text style={[styles.tabText, selectedTab === 'current' && styles.activeTabText]}>Current Memory</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, selectedTab === 'updates' && styles.activeTab]} 
          onPress={() => setSelectedTab('updates')}
        >
          <Text style={[styles.tabText, selectedTab === 'updates' && styles.activeTabText]}>Memory Updates</Text>
        </TouchableOpacity>
      </View>
      
      {/* Tab Content */}
      <ScrollView style={styles.contentContainer}>
        {selectedTab === 'current' ? (
          <CurrentMemoryView memory={memorySnapshot} />
        ) : (
          <MemoryUpdatesView updates={memoryUpdates} characterName={character.name} />
        )}
      </ScrollView>
      
      <TouchableOpacity style={styles.closeButton} onPress={onClose}>
        <Text style={styles.buttonText}>Close</Text>
      </TouchableOpacity>
    </View>
  );
};

/**
 * Component to display current memory state
 */
const CurrentMemoryView = ({ memory }) => {
  if (!memory) {
    return <Text style={styles.emptyText}>No memory data available</Text>;
  }
  
  return (
    <View style={styles.memoryContainer}>
      {/* Identity Section */}
      <View style={styles.memorySection}>
        <Text style={styles.sectionTitle}>Identity</Text>
        <MemoryItem label="Name" value={memory.identity.name} />
        <MemoryItem label="Personality" value={memory.identity.basePersonality} />
        <MemoryItem label="Origins" value={memory.identity.origins || 'Unknown'} />
      </View>
      
      {/* Physical State Section */}
      <View style={styles.memorySection}>
        <Text style={styles.sectionTitle}>Physical State</Text>
        <MemoryItem label="Location" value={memory.physicalState.location || 'Unknown'} />
        <MemoryItem label="Appearance" value={memory.physicalState.appearance || 'Default appearance'} />
        
        <Text style={styles.subSectionTitle}>Injuries/Conditions:</Text>
        {memory.physicalState.injuries.length > 0 ? (
          memory.physicalState.injuries.map((injury, index) => (
            <Text key={index} style={styles.listItem}>• {injury}</Text>
          ))
        ) : (
          <Text style={styles.emptyText}>No injuries or conditions</Text>
        )}
      </View>
      
      {/* Relationship Section */}
      <View style={styles.memorySection}>
        <Text style={styles.sectionTitle}>Relationship</Text>
        <MemoryItem label="Attitude" value={memory.relationship.attitude || 'Neutral'} />
        <MemoryItem label="Player Perception" value={memory.relationship.playerPerception || 'New acquaintance'} />
        
        <Text style={styles.subSectionTitle}>Significant Events:</Text>
        {memory.relationship.significantEvents.length > 0 ? (
          memory.relationship.significantEvents.map((event, index) => (
            <Text key={index} style={styles.listItem}>• {event}</Text>
          ))
        ) : (
          <Text style={styles.emptyText}>No significant events recorded</Text>
        )}
      </View>
      
      {/* Conversation Highlights Section */}
      <View style={styles.memorySection}>
        <Text style={styles.sectionTitle}>Conversation Highlights</Text>
        {memory.conversationHighlights.length > 0 ? (
          memory.conversationHighlights.map((highlight, index) => (
            <Text key={index} style={styles.listItem}>• {highlight}</Text>
          ))
        ) : (
          <Text style={styles.emptyText}>No conversation highlights saved</Text>
        )}
      </View>
      
      <View style={styles.memorySection}>
        <Text style={styles.sectionTitle}>Last Interaction</Text>
        <MemoryItem 
          label="Date/Time" 
          value={memory.lastInteraction ? new Date(memory.lastInteraction).toLocaleString() : 'Never'} 
        />
      </View>
    </View>
  );
};

/**
 * Component to display memory update history
 */
const MemoryUpdatesView = ({ updates, characterName }) => {
  // Filter updates for this character
  const characterUpdates = updates.filter(update => update.characterId === characterName);
  
  if (characterUpdates.length === 0) {
    return <Text style={styles.emptyText}>No memory updates recorded yet</Text>;
  }
  
  return (
    <View style={styles.updatesContainer}>
      {characterUpdates.map((update, index) => (
        <View key={index} style={styles.updateCard}>
          <Text style={styles.updateTimestamp}>
            {new Date(update.timestamp).toLocaleString()}
          </Text>
          
          <View style={styles.conversationSummary}>
            <Text style={styles.updateLabel}>User said:</Text>
            <Text style={styles.updateText}>{update.userInput}</Text>
            
            <Text style={styles.updateLabel}>Character responded:</Text>
            <Text style={styles.updateText}>{update.aiResponse}</Text>
          </View>
          
          <Text style={styles.updateSectionTitle}>Detected Changes:</Text>
          
          {/* Physical Changes */}
          {hasPhysicalChanges(update) ? (
            <View style={styles.changeSection}>
              <Text style={styles.changeSectionTitle}>Physical Changes:</Text>
              
              {update.physicalChanges.location && (
                <Text style={styles.changeItem}>📍 New location: {update.physicalChanges.location}</Text>
              )}
              
              {update.physicalChanges.appearance && (
                <Text style={styles.changeItem}>👁️ Appearance changed: {update.physicalChanges.appearance}</Text>
              )}
              
              {update.physicalChanges.injuries?.added?.length > 0 && (
                <>
                  <Text style={styles.changeSubtitle}>New injuries/conditions:</Text>
                  {update.physicalChanges.injuries.added.map((injury, i) => (
                    <Text key={i} style={styles.changeItem}>➕ {injury}</Text>
                  ))}
                </>
              )}
              
              {update.physicalChanges.injuries?.removed?.length > 0 && (
                <>
                  <Text style={styles.changeSubtitle}>Healed/removed injuries:</Text>
                  {update.physicalChanges.injuries.removed.map((injury, i) => (
                    <Text key={i} style={styles.changeItem}>➖ {injury}</Text>
                  ))}
                </>
              )}
            </View>
          ) : null}
          
          {/* Relationship Changes */}
          {hasRelationshipChanges(update) ? (
            <View style={styles.changeSection}>
              <Text style={styles.changeSectionTitle}>Relationship Changes:</Text>
              
              {update.relationshipChanges.attitude && (
                <Text style={styles.changeItem}>🧠 Attitude changed: {update.relationshipChanges.attitude}</Text>
              )}
              
              {update.relationshipChanges.events?.length > 0 && (
                <>
                  <Text style={styles.changeSubtitle}>New significant events:</Text>
                  {update.relationshipChanges.events.map((event, i) => (
                    <Text key={i} style={styles.changeItem}>📝 {event}</Text>
                  ))}
                </>
              )}
            </View>
          ) : (
            <Text style={styles.noChangesText}>No significant changes detected</Text>
          )}
        </View>
      ))}
    </View>
  );
};

/**
 * Helper component for displaying memory items
 */
const MemoryItem = ({ label, value }) => (
  <View style={styles.memoryItem}>
    <Text style={styles.memoryLabel}>{label}:</Text>
    <Text style={styles.memoryValue}>{value}</Text>
  </View>
);

/**
 * Helper function to check if update has physical changes
 */
const hasPhysicalChanges = (update) => {
  return (
    update.physicalChanges.location ||
    update.physicalChanges.appearance ||
    (update.physicalChanges.injuries?.added?.length > 0) ||
    (update.physicalChanges.injuries?.removed?.length > 0)
  );
};

/**
 * Helper function to check if update has relationship changes
 */
const hasRelationshipChanges = (update) => {
  return (
    update.relationshipChanges.attitude ||
    (update.relationshipChanges.events?.length > 0)
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#121212',
    borderRadius: 8,
    padding: 16,
    maxHeight: '80%',
    width: '90%',
    alignSelf: 'center',
  },
  header: {
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#E17055',
    textAlign: 'center',
  },
  characterName: {
    fontSize: 16,
    color: '#fff',
    textAlign: 'center',
    marginTop: 4,
  },
  tabContainer: {
    flexDirection: 'row',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#E17055',
  },
  tabText: {
    color: '#ccc',
    fontSize: 14,
  },
  activeTabText: {
    color: '#E17055',
    fontWeight: 'bold',
  },
  contentContainer: {
    flex: 1,
    marginBottom: 16,
  },
  closeButton: {
    backgroundColor: '#333',
    paddingVertical: 10,
    borderRadius: 4,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  emptyText: {
    color: '#888',
    fontStyle: 'italic',
    textAlign: 'center',
    padding: 20,
  },
  noCharacterText: {
    color: '#E17055',
    fontStyle: 'italic',
    textAlign: 'center',
    padding: 20,
    fontSize: 16,
  },
  memoryContainer: {
    padding: 8,
  },
  memorySection: {
    marginBottom: 20,
    backgroundColor: '#222',
    borderRadius: 8,
    padding: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#E17055',
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    paddingBottom: 4,
  },
  subSectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#ddd',
    marginTop: 12,
    marginBottom: 4,
  },
  memoryItem: {
    flexDirection: 'row',
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  memoryLabel: {
    color: '#ccc',
    width: 120,
    fontSize: 14,
  },
  memoryValue: {
    color: '#fff',
    flex: 1,
    fontSize: 14,
  },
  listItem: {
    color: '#bbb',
    marginLeft: 8,
    marginBottom: 4,
    fontSize: 14,
  },
  updatesContainer: {
    padding: 8,
  },
  updateCard: {
    backgroundColor: '#222',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderLeftWidth: 3,
    borderLeftColor: '#E17055',
  },
  updateTimestamp: {
    color: '#aaa',
    fontSize: 12,
    marginBottom: 8,
  },
  conversationSummary: {
    backgroundColor: '#1a1a1a',
    borderRadius: 4,
    padding: 8,
    marginBottom: 12,
  },
  updateLabel: {
    color: '#ccc',
    fontSize: 12,
    marginBottom: 2,
  },
  updateText: {
    color: '#ddd',
    fontSize: 14,
    marginBottom: 8,
  },
  updateSectionTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#E17055',
    marginBottom: 8,
  },
  changeSection: {
    backgroundColor: '#2a2a2a',
    borderRadius: 4,
    padding: 8,
    marginBottom: 8,
  },
  changeSectionTitle: {
    color: '#ddd',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  changeSubtitle: {
    color: '#bbb',
    fontSize: 13,
    fontStyle: 'italic',
    marginTop: 4,
    marginBottom: 2,
  },
  changeItem: {
    color: '#ccc',
    marginLeft: 8,
    marginBottom: 4,
    fontSize: 13,
  },
  noChangesText: {
    color: '#888',
    fontStyle: 'italic',
    textAlign: 'center',
    padding: 8,
    fontSize: 13,
  },
});

export default MemoryDiagnostics;