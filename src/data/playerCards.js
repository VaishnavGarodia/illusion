// src/data/playerCards.js
// Template for player character cards to hand out

/**
 * Example player character cards for the conversation game
 * These can be printed out and given to players before the conversation
 */
const PLAYER_CARDS = [
    // Card 1
    {
      class: "Wizard",
      abilities: [
        "You have powerful fire spells",
        "You can sense magical auras",
        "You are knowledgeable about ancient lore"
      ],
      weaknesses: [
        "You are physically weak",
        "Your spells require concentration"
      ],
      suggestedGoals: [
        "Find the Rat King to study its magical properties",
        "Discover the source of a magical disturbance",
        "Locate a rare spell component"
      ],
      npcHints: {
        "Snaggletooth McGee": "This goblin is fascinated by magic. Demonstrate your magic knowledge.",
        "Ragnar Bloodfury": "This warrior respects strength, not magic. Find common ground.",
        "Jardoth the Elder": "This knight values wisdom. Discuss magical theory respectfully."
      }
    },
    
    // Card 2
    {
      class: "Bard",
      abilities: [
        "You are charismatic and persuasive",
        "You know tales and legends of the realm",
        "You can read people's emotions"
      ],
      weaknesses: [
        "You rely on charm rather than force",
        "Your combat abilities are limited"
      ],
      suggestedGoals: [
        "Collect a story about the Rat King for an epic ballad",
        "Find inspiration for your next performance",
        "Uncover a legendary artifact to sing about"
      ],
      npcHints: {
        "Snaggletooth McGee": "Goblins enjoy flattery and entertainment. Tell a story.",
        "Ragnar Bloodfury": "Vikings value tales of heroism. Praise his deeds.",
        "Jardoth the Elder": "This knight appreciates history and lore. Discuss honorable tales."
      }
    },
    
    // Card 3
    {
      class: "Barbarian",
      abilities: [
        "You are incredibly strong",
        "You have battle experience from many fights",
        "You can intimidate others with your presence"
      ],
      weaknesses: [
        "You are impatient with complex discussions",
        "Subtle approaches are not your strength"
      ],
      suggestedGoals: [
        "Hunt the Rat King to prove your strength",
        "Find a legendary weapon worthy of your might",
        "Seek a worthy opponent to challenge"
      ],
      npcHints: {
        "Snaggletooth McGee": "This goblin respects strength but scares easily. Balance your approach.",
        "Ragnar Bloodfury": "This warrior values battle prowess. Discuss your combat experiences.",
        "Jardoth the Elder": "This knight respects discipline. Show restraint with your strength."
      }
    }
  ];
  
  export default PLAYER_CARDS;