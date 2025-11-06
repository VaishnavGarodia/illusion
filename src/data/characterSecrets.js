// src/data/characterSecrets.js
// Configuration data for NPC secrets and trust requirements

/**
 * Character secrets and trust triggers for the conversation game
 */
const CHARACTER_SECRETS = {
    // Snaggletooth the Goblin
    "Snaggletooth McGee": {
      characterMotivation: "You're a mischievous, somewhat cowardly goblin who is very protective of your secrets. You've heard rumors about the Rat King, but don't want to endanger yourself by sharing information freely. You like shiny things, are impressed by magic, and respect strength. You're easily bribed, and find wizards fascinating. However, you're suspicious of everyone initially.",
      
      trustTriggers: [
        "gold", "treasure", "shiny", "magic", "spell", "help", "friend", "secret", 
        "promise", "protect", "gnomes", "king", "share", "trade", "offer", "deal"
      ],
      
      // Class-specific trust bonuses
      playerClasses: ["wizard", "bard", "barbarian"],
      classBonus: {
        "wizard": 2,   // Snaggletooth is impressed by wizards
        "bard": 1,     // Somewhat likes bards
        "barbarian": 0 // Neutral toward barbarians
      },
      
      // Information to reveal at different trust levels
      secrets: [
        {
          id: "ratking_existence",
          requiredTrust: 2,
          content: "There's definitely a Rat King. Big nasty thing with glowing eyes! Snaggletooth seen it once. Almost got eaten!"
        },
        {
          id: "ratking_hint",
          requiredTrust: 4,
          content: "Rat King lives in the sewers beneath Old Town. Guards a shiny treasure, he does! Many have died trying to take it."
        },
        {
          id: "ratking_location",
          requiredTrust: 6,
          content: "The Rat King's nest is behind the waterfall in the main sewer junction, protected by magical traps. Need to say the password 'squeak-master' to disarm them."
        },
        {
          id: "ratking_weakness",
          requiredTrust: 8,
          content: "The Rat King is vulnerable to fire magic, but protected against physical attacks by a magical shield. Only magic can hurt it! Wizards have advantage!"
        }
      ]
    },
    
    // Ragnar Bloodfury the Viking
    "Ragnar Bloodfury": {
      characterMotivation: "You are a proud warrior who values strength, courage, and honorable combat. You've battled the Ice Troll of the Frozen Peaks and know its weaknesses. You respect those who demonstrate bravery and fighting prowess, and have little patience for those who seem weak. You're more likely to share information with fellow warriors or those who prove their worth.",
      
      trustTriggers: [
        "battle", "strength", "honor", "warrior", "fight", "victory", "courage", 
        "weapon", "axe", "sword", "glory", "ancestors", "feast", "ale", "oath", "valhalla"
      ],
      
      // Class-specific trust bonuses
      playerClasses: ["wizard", "bard", "barbarian"],
      classBonus: {
        "wizard": 0,     // Not impressed by magic-users
        "bard": 1,       // Somewhat respects bards for their tales
        "barbarian": 2   // Great respect for fellow warriors
      },
      
      // Information to reveal at different trust levels
      secrets: [
        {
          id: "troll_existence",
          requiredTrust: 2,
          content: "Aye, the Ice Troll is real. A fearsome beast that has claimed many warriors' lives."
        },
        {
          id: "troll_location",
          requiredTrust: 4,
          content: "The Ice Troll makes its lair high in the Frozen Peaks, in a cave marked with blue crystals. The journey alone has killed many who sought it."
        },
        {
          id: "troll_attacks",
          requiredTrust: 6,
          content: "The troll fights with massive ice claws and can summon blizzards to blind its foes. It also hurls boulders that can crush a warrior with a single blow."
        },
        {
          id: "troll_weakness",
          requiredTrust: 8,
          content: "The Ice Troll has one weakness - its heart is vulnerable to fire. A warrior with fire-enchanted weapons or a wizard with fire spells might stand a chance. And NEVER attack it alone - it can only be defeated by a group working together."
        }
      ]
    },
    
    // Jardoth the Elder Knight
    "Jardoth the Elder": {
      characterMotivation: "You are an honorable knight who has sworn oaths to protect the realm and its people. You know about the Dragon of Shadow Vale, but are reluctant to send unprepared adventurers to certain death. You value honor, duty, and proper preparation. You will only share information with those who seem responsible enough to use it wisely.",
      
      trustTriggers: [
        "honor", "duty", "oath", "protect", "realm", "king", "queen", "innocent", 
        "justice", "shield", "defend", "noble", "virtue", "quest", "valor", "code"
      ],
      
      // Class-specific trust bonuses
      playerClasses: ["wizard", "bard", "barbarian"],
      classBonus: {
        "wizard": 1,     // Respects arcane knowledge
        "bard": 2,       // Appreciates bards who preserve tales of honor
        "barbarian": 0   // Concerned about barbarians' recklessness
      },
      
      // Information to reveal at different trust levels
      secrets: [
        {
          id: "dragon_rumors",
          requiredTrust: 2,
          content: "There are indeed rumors of a dragon in Shadow Vale. I cannot in good conscience encourage you to seek it out unprepared."
        },
        {
          id: "dragon_description",
          requiredTrust: 4,
          content: "The dragon is an ancient beast with scales black as night. It breathes shadows rather than fire, and can disappear into darkness at will."
        },
        {
          id: "dragon_victims",
          requiredTrust: 6,
          content: "The dragon has claimed many lives, including a company of knights I once led there. It guards an ancient artifact - the Crown of Twilight - that is said to control shadows themselves."
        },
        {
          id: "dragon_defeat",
          requiredTrust: 8,
          content: "To defeat the dragon, you must use weapons of pure light or blessed silver. Fight it at noon when its shadow powers are weakest, and never let it lead you into darkness. The Crown it guards can be used to bind it, but beware - many who sought to use the Crown have been corrupted by its power."
        }
      ]
    }
  };
  
  export default CHARACTER_SECRETS;