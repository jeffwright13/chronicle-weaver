import { describe, it, expect } from 'vitest';
import { buildStoryPrompt, buildChatSystemInstruction, SpanishLevel } from '../prompts.ts';
import { GameState, AIProvider } from '../types.ts';

describe('buildStoryPrompt', () => {
  it('should return an English prompt when no Spanish level is set', () => {
    const prompt = buildStoryPrompt({ genre: 'Fantasy' });
    expect(prompt).toContain('in the "Fantasy" genre');
    expect(prompt).toContain('Write the story and choices in English');
    expect(prompt).toContain('Return output as JSON');
  });

  it('should include beginner Spanish constraints', () => {
    const prompt = buildStoryPrompt({ genre: 'Fantasy', spanishLevel: SpanishLevel.BEGINNER });
    expect(prompt).toContain('Spanish');
    expect(prompt).toContain('present-tense');
    expect(prompt).toContain('short sentences');
  });

  it('should include intermediate Spanish constraints', () => {
    const prompt = buildStoryPrompt({ genre: 'Cyberpunk', spanishLevel: SpanishLevel.INTERMEDIATE });
    expect(prompt).toContain('intermediate learner');
    expect(prompt).toContain('preterite');
  });

  it('should include advanced Spanish constraints', () => {
    const prompt = buildStoryPrompt({ genre: 'Steampunk', spanishLevel: SpanishLevel.ADVANCED });
    expect(prompt).toContain('sophisticated, natural Spanish');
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
      spanishLevel: SpanishLevel.BEGINNER,
    };
    const prompt = buildStoryPrompt({ genre: 'Fantasy', previousState: previous, choice: 'Leave' });
    expect(prompt).toContain('Choice: "Leave"');
    expect(prompt).toContain('Find the map');
    expect(prompt).toContain('beginner');
  });

  it('should include a genre style hint when provided', () => {
    const hint = 'Use pixel art style.';
    const prompt = buildStoryPrompt({ genre: '80s Sci-Fi Horror', genreStyleHint: hint });
    expect(prompt).toContain('Use pixel art style.');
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
      spanishLevel: SpanishLevel.INTERMEDIATE,
    };
    const instruction = buildChatSystemInstruction(state);
    expect(instruction).toContain('intermediate Spanish');
    expect(instruction).toContain('Spanish quest');
    expect(instruction).toContain('map');
  });
});
