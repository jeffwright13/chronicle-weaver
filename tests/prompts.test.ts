import { describe, it, expect } from 'vitest';
import { buildStoryPrompt, buildImagePrompt, resolveRenderProps, validateVisualPrompt, buildChatSystemInstruction, ProficiencyLevel, SUPPORTED_LANGUAGES } from '../prompts.ts';
import { GameState } from '../types.ts';

describe('buildStoryPrompt', () => {
  it('should return an English prompt by default', () => {
    const prompt = buildStoryPrompt({ genre: 'Fantasy', targetLanguage: 'English', proficiency: ProficiencyLevel.BEGINNER });
    expect(prompt).toContain('in the "Fantasy" genre');
    expect(prompt).toContain('Write the story and choices in English');
    expect(prompt).toContain('Return output as JSON');
  });

  it('should apply proficiency constraints in English', () => {
    const prompt = buildStoryPrompt({ genre: 'Fantasy', targetLanguage: 'English', proficiency: ProficiencyLevel.SUPERBEGINNER });
    expect(prompt).toContain('superbeginner learner');
    expect(prompt).toContain('most common words');
    expect(prompt).toContain('very short sentences');
  });

  it('should request past tense for fantasy and present tense for other genres at intermediate and above', () => {
    const fantasy = buildStoryPrompt({ genre: 'High Fantasy', targetLanguage: 'English', proficiency: ProficiencyLevel.INTERMEDIATE });
    expect(fantasy).toContain('PAST TENSE');
    const cyberpunk = buildStoryPrompt({ genre: 'Cyberpunk', targetLanguage: 'English', proficiency: ProficiencyLevel.INTERMEDIATE });
    expect(cyberpunk).toContain('PRESENT TENSE');
  });

  it('should not add the genre tense directive for beginner or superbeginner', () => {
    const fantasy = buildStoryPrompt({ genre: 'High Fantasy', targetLanguage: 'English', proficiency: ProficiencyLevel.BEGINNER });
    expect(fantasy).not.toContain('Narrate the story in third-person');
    const cyberpunk = buildStoryPrompt({ genre: 'Cyberpunk', targetLanguage: 'English', proficiency: ProficiencyLevel.SUPERBEGINNER });
    expect(cyberpunk).not.toContain('Narrate the story in third-person');
  });

  it('should support all supported languages', () => {
    for (const language of SUPPORTED_LANGUAGES.filter(l => l !== 'English')) {
      const prompt = buildStoryPrompt({ genre: 'Fantasy', targetLanguage: language, proficiency: ProficiencyLevel.INTERMEDIATE });
      expect(prompt).toContain(language);
      expect(prompt).toContain('intermediate learner');
    }
  });

  it('should include superbeginner constraints', () => {
    const prompt = buildStoryPrompt({ genre: 'Fantasy', targetLanguage: 'Spanish', proficiency: ProficiencyLevel.SUPERBEGINNER });
    expect(prompt).toContain('superbeginner learner');
    expect(prompt).toContain('most common words');
  });

  it('should include beginner constraints', () => {
    const prompt = buildStoryPrompt({ genre: 'Fantasy', targetLanguage: 'Spanish', proficiency: ProficiencyLevel.BEGINNER });
    expect(prompt).toContain('beginner learner');
    expect(prompt).toContain('present-tense');
    expect(prompt).toContain('short sentences');
  });

  it('should include intermediate constraints', () => {
    const prompt = buildStoryPrompt({ genre: 'Cyberpunk', targetLanguage: 'French', proficiency: ProficiencyLevel.INTERMEDIATE });
    expect(prompt).toContain('intermediate learner');
    expect(prompt).toContain('past tenses');
  });

  it('should include advanced constraints', () => {
    const prompt = buildStoryPrompt({ genre: 'Steampunk', targetLanguage: 'German', proficiency: ProficiencyLevel.ADVANCED });
    expect(prompt).toContain('advanced learner');
    expect(prompt).toContain('subjunctive');
  });

  it('should include the chosen continuation', () => {
    const previous: GameState = {
      storyText: 'You are in a tavern.',
      choices: ['Leave', 'Stay'],
      inventory: ['sword'],
      currentQuest: 'Find the map',
      visualPrompt: 'A dark tavern',
      worldStyle: 'fantasy',
      genre: 'Fantasy',
      targetLanguage: 'Spanish',
      proficiency: ProficiencyLevel.BEGINNER,
    };
    const prompt = buildStoryPrompt({ genre: 'Fantasy', targetLanguage: 'Spanish', proficiency: ProficiencyLevel.BEGINNER, previousState: previous, choice: 'Leave' });
    expect(prompt).toContain('Choice: "Leave"');
    expect(prompt).toContain('Find the map');
    expect(prompt).toContain('beginner learner');
  });

  it('should include a genre style hint when provided', () => {
    const hint = 'Use pixel art style.';
    const prompt = buildStoryPrompt({ genre: '80s Sci-Fi Horror', targetLanguage: 'English', proficiency: ProficiencyLevel.BEGINNER, genreStyleHint: hint });
    expect(prompt).toContain('Use pixel art style.');
  });

  it('should require visualPrompt to be in English and match the story', () => {
    const prompt = buildStoryPrompt({ genre: 'Fantasy', targetLanguage: 'Spanish', proficiency: ProficiencyLevel.BEGINNER });
    expect(prompt).toContain('visualPrompt');
    expect(prompt).toContain('English');
    expect(prompt).toContain('same characters');
    expect(prompt).toContain('Do NOT include style adjectives');
  });

  it('should tell continuations to maintain visual continuity', () => {
    const previous: GameState = {
      storyText: 'You are in a tavern.',
      choices: ['Leave'],
      inventory: [],
      currentQuest: 'Find the map',
      visualPrompt: 'A dark tavern',
      worldStyle: 'fantasy',
      genre: 'Fantasy',
      targetLanguage: 'Spanish',
      proficiency: ProficiencyLevel.BEGINNER,
    };
    const prompt = buildStoryPrompt({ genre: 'Fantasy', targetLanguage: 'Spanish', proficiency: ProficiencyLevel.BEGINNER, previousState: previous, choice: 'Leave' });
    expect(prompt).toContain('visual continuity');
    expect(prompt).toContain('same characters and objects');
  });

  it('should ask the LLM to return character visual descriptions', () => {
    const prompt = buildStoryPrompt({ genre: 'Fantasy', targetLanguage: 'English', proficiency: ProficiencyLevel.BEGINNER });
    expect(prompt).toContain('protagonistVisualDescription');
    expect(prompt).toContain('recurringCharacters');
  });
});

describe('buildChatSystemInstruction', () => {
  it('should produce an English instruction by default', () => {
    const state: GameState = {
      storyText: 'A test scene.',
      choices: [],
      inventory: [],
      currentQuest: 'Test quest',
      visualPrompt: 'test',
      worldStyle: 'fantasy',
      genre: 'Fantasy',
      targetLanguage: 'English',
      proficiency: ProficiencyLevel.BEGINNER,
    };
    const instruction = buildChatSystemInstruction(state);
    expect(instruction).toContain('Respond in English');
    expect(instruction).toContain('Test quest');
  });

  it('should produce a Spanish instruction for the selected level', () => {
    const state: GameState = {
      storyText: 'A test scene.',
      choices: [],
      inventory: ['map'],
      currentQuest: 'Spanish quest',
      visualPrompt: 'test',
      worldStyle: 'fantasy',
      genre: 'Fantasy',
      targetLanguage: 'Spanish',
      proficiency: ProficiencyLevel.INTERMEDIATE,
    };
    const instruction = buildChatSystemInstruction(state);
    expect(instruction).toContain('intermediate learner');
    expect(instruction).toContain('Spanish quest');
    expect(instruction).toContain('map');
  });
});

describe('buildImagePrompt', () => {
  it('should fall back to visualPrompt when no renderSpecification is provided', () => {
    const state: GameState = {
      storyText: 'A test scene.',
      choices: [],
      inventory: [],
      currentQuest: 'Quest',
      visualPrompt: 'A dark forest',
      worldStyle: 'fantasy',
      genre: 'Fantasy',
      targetLanguage: 'English',
      proficiency: ProficiencyLevel.BEGINNER,
    };
    expect(buildImagePrompt(state)).toBe('A dark forest');
  });

  it('should compile an image prompt from the renderSpecification', () => {
    const state: GameState = {
      storyText: 'A test scene.',
      choices: [],
      inventory: ['lantern'],
      currentQuest: 'Quest',
      visualPrompt: 'A dark forest',
      worldStyle: 'Fantasy',
      genre: 'Fantasy',
      targetLanguage: 'English',
      proficiency: ProficiencyLevel.BEGINNER,
      visualBible: {
        protagonist: 'A young woman with a silver cloak',
        recurringCharacters: {},
        locations: { 'old forest': 'A twisted, moss-covered forest with crooked oaks' },
        props: {}
      },
      renderSpecification: {
        location: 'old forest',
        characters: [
          { name: 'Lyra', description: 'A young woman with a silver cloak', pose: 'standing alert' },
          { description: 'A raven perched on a branch' }
        ],
        props: [
          { name: 'lantern', state: 'held_right' },
          { name: 'dagger', state: 'worn' },
          { name: 'map', state: 'inventory_not_visible' }
        ],
        changes: ['The moon has risen', 'A raven has landed'],
        mood: 'tense'
      }
    };
    const prompt = buildImagePrompt(state);
    expect(prompt).toContain('IDENTITY REFERENCES');
    expect(prompt).toContain('A young woman with a silver cloak');
    expect(prompt).toContain('standing alert');
    expect(prompt).toContain('A raven perched on a branch');
    expect(prompt).toContain('OBJECT CONTINUITY');
    expect(prompt).toContain('lantern, held in the right hand');
    expect(prompt).toContain('CURRENT WARDROBE');
    expect(prompt).toContain('dagger');
    expect(prompt).not.toContain('dagger, worn');
    expect(prompt).not.toContain('map');
    expect(prompt).toContain('LOCATION CONTINUITY');
    expect(prompt).toContain('A twisted, moss-covered forest with crooked oaks');
    expect(prompt).toContain('tense');
    expect(prompt).toContain('CHANGES FOR THIS BEAT');
    expect(prompt).toContain('DO NOT CHANGE');
  });

  it('should include camera, time, weather, hands, expression, and wardrobe in the prompt', () => {
    const state: GameState = {
      storyText: 'A test scene.',
      choices: [],
      inventory: ['blue cloak'],
      currentQuest: 'Quest',
      visualPrompt: 'A test',
      worldStyle: 'Fantasy',
      genre: 'Fantasy',
      targetLanguage: 'English',
      proficiency: ProficiencyLevel.BEGINNER,
      visualBible: {
        protagonist: 'A young knight with a chin scar',
        recurringCharacters: {},
        locations: { 'ruined library': 'A ruined library' },
        props: {}
      },
      renderSpecification: {
        location: 'ruined library',
        time: 'late afternoon',
        weather: 'light rain',
        camera: { shot: 'medium-wide', angle: 'eye level', lens_feel: '35mm', axis: 'facing north wall' },
        wardrobe: 'blue cloak',
        characters: [
          { id: 'mara', name: 'Mara', description: 'A young knight', expression: 'wary concentration', gaze: 'toward the crystal', left_hand: 'lantern', right_hand: 'crystal' }
        ],
        props: [{ name: 'lantern', state: 'held_left' }],
        changes: ['chest is now open'],
        mood: 'tense'
      }
    };
    const prompt = buildImagePrompt(state);
    expect(prompt).toContain('late afternoon');
    expect(prompt).toContain('light rain');
    expect(prompt).toContain('medium-wide');
    expect(prompt).toContain('eye level');
    expect(prompt).toContain('35mm');
    expect(prompt).toContain('facing north wall');
    expect(prompt).toContain('wary concentration');
    expect(prompt).toContain('toward the crystal');
    expect(prompt).toContain('left hand: lantern');
    expect(prompt).toContain('right hand:');
    expect(prompt).toContain('CURRENT WARDROBE');
    expect(prompt).toContain('blue cloak');
    expect(prompt).toContain('MOOD');
    expect(prompt).toContain('tense');
  });

  it('should ask the story prompt to emit visualBible and renderSpecification', () => {
    const prompt = buildStoryPrompt({ genre: 'Fantasy', targetLanguage: 'English', proficiency: ProficiencyLevel.BEGINNER });
    expect(prompt).toContain('visualBible');
    expect(prompt).toContain('renderSpecification');
    expect(prompt).toContain('held_left');
    expect(prompt).toContain('inventory_not_visible');
  });

  it('should include the previous scene when provided', () => {
    const previous: GameState = {
      storyText: 'You are in a tavern.',
      choices: [],
      inventory: [],
      currentQuest: 'Quest',
      visualPrompt: 'A dark tavern',
      worldStyle: 'fantasy',
      genre: 'Fantasy',
      targetLanguage: 'English',
      proficiency: ProficiencyLevel.BEGINNER,
      renderSpecification: {
        location: 'tavern',
        characters: [],
        props: [],
        changes: []
      },
      visualBible: {
        protagonist: 'A cloaked figure',
        recurringCharacters: {},
        locations: { 'tavern': 'A smoky tavern' },
        props: {}
      }
    };
    const current: GameState = {
      storyText: 'You leave the tavern.',
      choices: [],
      inventory: [],
      currentQuest: 'Quest',
      visualPrompt: 'A forest path',
      worldStyle: 'fantasy',
      genre: 'Fantasy',
      targetLanguage: 'English',
      proficiency: ProficiencyLevel.BEGINNER,
      renderSpecification: {
        location: 'forest',
        characters: [],
        props: [],
        changes: ['You leave the tavern']
      },
      visualBible: {
        protagonist: 'A cloaked figure',
        recurringCharacters: {},
        locations: { 'forest': 'A forest path', 'tavern': 'A smoky tavern' },
        props: {}
      }
    };
    const prompt = buildImagePrompt(current, previous);
    expect(prompt).toContain('PREVIOUS BEAT');
    expect(prompt).toContain('A smoky tavern');
    expect(prompt).toContain('A forest path');
    expect((prompt.match(/TASK/g) || []).length).toBe(1);
    expect((prompt.match(/DO NOT CHANGE/g) || []).length).toBe(1);
  });

  it('should include camera guidance that faces the action for dramatic scenes', () => {
    const state: GameState = {
      storyText: 'A test scene.',
      choices: [],
      inventory: [],
      currentQuest: 'Quest',
      visualPrompt: 'A test',
      worldStyle: 'Fantasy',
      genre: 'Fantasy',
      targetLanguage: 'English',
      proficiency: ProficiencyLevel.BEGINNER,
      visualBible: {
        protagonist: 'A cloaked figure',
        recurringCharacters: {},
        locations: {},
        props: {}
      },
      renderSpecification: {
        location: 'forest',
        camera: { shot: 'medium', angle: 'eye level' },
        characters: [],
        props: [],
        changes: []
      }
    };
    const prompt = buildImagePrompt(state);
    expect(prompt).toContain('CAMERA');
    expect(prompt).toContain('faces and expressions are visible');
    expect(prompt).toContain('avoid having both characters turned away from the camera');
  });
});

describe('validateVisualPrompt', () => {
  const baseState: GameState = {
    storyText: 'A test scene.',
    choices: [],
    inventory: [],
    currentQuest: 'Quest',
    visualPrompt: 'A young woman with a silver cloak stands in an old forest holding a lantern and a raven perched on a branch',
    worldStyle: 'fantasy',
    genre: 'Fantasy',
    targetLanguage: 'English',
    proficiency: ProficiencyLevel.BEGINNER,
    visualBible: {
      protagonist: 'A young woman with a silver cloak',
      recurringCharacters: {},
      locations: { 'old forest': 'A twisted forest' },
      props: {}
    },
    renderSpecification: {
      location: 'old forest',
      characters: [
        { name: 'Lyra', description: 'A young woman with a silver cloak' },
        { description: 'A raven perched on a branch' }
      ],
      props: [
        { name: 'lantern', state: 'held_right' },
        { name: 'map', state: 'inventory_not_visible' }
      ],
      changes: []
    }
  };

  it('returns an empty array when everything is present', () => {
    expect(validateVisualPrompt(baseState)).toEqual([]);
  });

  it('returns warnings for missing elements', () => {
    const state: GameState = {
      ...baseState,
      visualPrompt: 'A mysterious scene'
    };
    const warnings = validateVisualPrompt(state);
    expect(warnings.some(w => w.includes('Protagonist'))).toBe(true);
    expect(warnings.some(w => w.includes('lantern'))).toBe(true);
    expect(warnings.some(w => w.includes('old forest'))).toBe(true);
  });

  it('ignores props marked as inventory_not_visible', () => {
    const state: GameState = {
      ...baseState,
      visualPrompt: baseState.visualPrompt.replace('lantern', '')
    };
    const warnings = validateVisualPrompt(state);
    expect(warnings.some(w => w.includes('map'))).toBe(false);
    expect(warnings.some(w => w.includes('lantern'))).toBe(true);
  });

  it('falls back to protagonistVisualDescription when visualBible is absent', () => {
    const state: GameState = {
      ...baseState,
      visualBible: undefined,
      protagonistVisualDescription: 'A young woman with a silver cloak',
      visualPrompt: 'A knight in armor'
    };
    const warnings = validateVisualPrompt(state);
    expect(warnings.some(w => w.includes('Protagonist'))).toBe(true);
  });
});

describe('resolveRenderProps', () => {
  const baseState: GameState = {
    storyText: 'A test scene.',
    choices: [],
    inventory: ['silver cloak', 'lantern', 'rusty key'],
    currentQuest: 'Quest',
    visualPrompt: 'A test',
    worldStyle: 'fantasy',
    genre: 'Fantasy',
    targetLanguage: 'English',
    proficiency: ProficiencyLevel.BEGINNER,
    renderSpecification: {
      location: 'old forest',
      characters: [],
      props: [
        { name: 'lantern', state: 'held_right' },
        { name: 'map', state: 'inventory_not_visible' }
      ],
      changes: []
    },
    visualBible: {
      protagonist: 'A young woman',
      recurringCharacters: {},
      locations: {},
      props: {
        'silver cloak': 'A shimmering silver cloak',
      }
    }
  };

  it('preserves explicit props from the renderSpecification', () => {
    const props = resolveRenderProps(baseState);
    expect(props.some(p => p.name === 'lantern' && p.state === 'held_right')).toBe(true);
    expect(props.some(p => p.name === 'map' && p.state === 'inventory_not_visible')).toBe(true);
  });

  it('does not duplicate items already in the renderSpecification', () => {
    const props = resolveRenderProps(baseState);
    expect(props.filter(p => p.name.toLowerCase() === 'lantern').length).toBe(1);
  });

  it('classifies wearable inventory as worn', () => {
    const props = resolveRenderProps(baseState);
    const cloak = props.find(p => p.name === 'silver cloak');
    expect(cloak?.state).toBe('worn');
  });

  it('hides non-wearable inventory by default', () => {
    const props = resolveRenderProps(baseState);
    const key = props.find(p => p.name === 'rusty key');
    expect(key?.state).toBe('inventory_not_visible');
  });

  it('does not misclassify words that merely contain a keyword', () => {
    const state: GameState = {
      ...baseState,
      inventory: ['a boring sword', 'earring', 'shoestring']
    };
    const props = resolveRenderProps(state);
    expect(props.find(p => p.name === 'a boring sword')?.state).toBe('inventory_not_visible');
    expect(props.find(p => p.name === 'earring')?.state).toBe('inventory_not_visible');
    expect(props.find(p => p.name === 'shoestring')?.state).toBe('inventory_not_visible');
  });
});
