import { describe, it, expect } from 'vitest';
import { normalizeGameState } from '../aiService.ts';
import { ProficiencyLevel } from '../types.ts';

describe('normalizeGameState', () => {
  it('should coerce choice objects to their text fields', () => {
    const state = normalizeGameState({
      storyText: 'A test scene',
      choices: [{ text: 'Go left' }, { choice: 'Go right' }, 'Go straight'],
      inventory: [],
      currentQuest: 'Escape',
      visualPrompt: 'A dark room',
      worldStyle: 'cyberpunk',
      genre: 'Cyberpunk',
    });
    expect(state.choices).toEqual(['Go left', 'Go right', 'Go straight']);
  });

  it('should fall back to defaults for missing fields', () => {
    const state = normalizeGameState({});
    expect(state.storyText).toBe('The story begins...');
    expect(state.choices).toEqual(['Continue']);
    expect(state.inventory).toEqual([]);
    expect(state.currentQuest).toBe('Unknown quest');
    expect(state.visualPrompt).toBe('A mysterious scene');
    expect(state.worldStyle).toBe('fantasy');
    expect(state.genre).toBe('Fantasy');
    expect(state.targetLanguage).toBe('English');
    expect(state.proficiency).toBe(ProficiencyLevel.BEGINNER);
  });

  it('should apply target language and proficiency overrides', () => {
    const state = normalizeGameState({
      storyText: 'A scene',
      choices: ['A'],
      inventory: [],
      currentQuest: 'Quest',
      visualPrompt: 'prompt',
      worldStyle: 'fantasy',
      genre: 'Fantasy',
      targetLanguage: 'English',
      proficiency: ProficiencyLevel.BEGINNER,
    }, { targetLanguage: 'Spanish', proficiency: ProficiencyLevel.ADVANCED });
    expect(state.targetLanguage).toBe('Spanish');
    expect(state.proficiency).toBe(ProficiencyLevel.ADVANCED);
  });

  it('should preserve and coerce character visual descriptions', () => {
    const state = normalizeGameState({
      storyText: 'A scene',
      choices: ['A'],
      inventory: [],
      currentQuest: 'Quest',
      visualPrompt: 'prompt',
      worldStyle: 'fantasy',
      genre: 'Fantasy',
      protagonistVisualDescription: 'A young woman in a leather jacket',
      recurringCharacters: [{ text: 'A tall robot' }, 'A small dog'],
    });
    expect(state.protagonistVisualDescription).toBe('A young woman in a leather jacket');
    expect(state.recurringCharacters).toEqual(['A tall robot', 'A small dog']);
  });

  it('should carry forward previous character descriptions when missing', () => {
    const state = normalizeGameState({
      storyText: 'A scene',
      choices: ['A'],
      inventory: [],
      currentQuest: 'Quest',
      visualPrompt: 'prompt',
      worldStyle: 'fantasy',
      genre: 'Fantasy',
    }, {
      protagonistVisualDescription: 'A young woman in a leather jacket',
      recurringCharacters: ['A tall robot'],
    });
    expect(state.protagonistVisualDescription).toBe('A young woman in a leather jacket');
    expect(state.recurringCharacters).toEqual(['A tall robot']);
  });
});
