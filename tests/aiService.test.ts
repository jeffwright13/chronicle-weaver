import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { calculateEstimatedCost, GEMINI_STORY_SCHEMA, getStoredApiKey, setStoredApiKey, getEnvApiKey, clearAllApiKeys, hasApiKey } from '../aiService.ts';
import { Type } from '@google/genai';
import { AIProvider } from '../types.ts';

describe('AI Service - Cost Calculation', () => {
  describe('calculateEstimatedCost', () => {
    it('should calculate costs correctly for Gemini Flash', () => {
      const cost = calculateEstimatedCost(1000, 500, 2, 1, AIProvider.GEMINI, 'flash');
      const expectedCost = (1000 * 0.1 / 1000000) + (500 * 0.4 / 1000000) + (2 * 0.0008) + (1 * 0.0008);
      expect(cost).toBeCloseTo(expectedCost, 6);
    });

    it('should calculate costs correctly for Gemini Pro', () => {
      const cost = calculateEstimatedCost(1000, 500, 2, 1, AIProvider.GEMINI, 'pro');
      const expectedCost = (1000 * 1.25 / 1000000) + (500 * 5.0 / 1000000) + (2 * 0.04) + (1 * 0.04);
      expect(cost).toBeCloseTo(expectedCost, 6);
    });

    it('should calculate costs correctly for OpenAI standard', () => {
      const cost = calculateEstimatedCost(1000, 500, 2, 1, AIProvider.OPENAI, 'standard');
      const expectedCost = (1000 * 0.5 / 1000000) + (500 * 1.5 / 1000000) + (2 * 0.02) + (1 * 0.02);
      expect(cost).toBeCloseTo(expectedCost, 6);
    });

    it('should calculate costs correctly for OpenAI pro', () => {
      const cost = calculateEstimatedCost(1000, 500, 2, 1, AIProvider.OPENAI, 'pro');
      const expectedCost = (1000 * 10 / 1000000) + (500 * 30 / 1000000) + (2 * 0.04) + (1 * 0.04);
      expect(cost).toBeCloseTo(expectedCost, 6);
    });

    it('should calculate costs correctly for Claude Haiku', () => {
      const cost = calculateEstimatedCost(1000, 500, 0, 0, AIProvider.CLAUDE, 'flash');
      const expectedCost = (1000 * 0.25 / 1000000) + (500 * 1.25 / 1000000);
      expect(cost).toBeCloseTo(expectedCost, 6);
    });

    it('should calculate costs correctly for Claude Sonnet', () => {
      const cost = calculateEstimatedCost(1000, 500, 1, 0, AIProvider.CLAUDE, 'pro');
      const expectedCost = (1000 * 3 / 1000000) + (500 * 15 / 1000000) + (1 * 0.06);
      expect(cost).toBeCloseTo(expectedCost, 6);
    });

    it('should handle zero values', () => {
      const cost = calculateEstimatedCost(0, 0, 0, 0, AIProvider.GEMINI, 'flash');
      expect(cost).toBe(0);
    });

    it('should default to Gemini Flash for unknown provider', () => {
      const cost = calculateEstimatedCost(1000, 500, 1, 0, 'UNKNOWN' as AIProvider, 'flash');
      const expectedCost = (1000 * 0.1 / 1000000) + (500 * 0.4 / 1000000) + (1 * 0.0008);
      expect(cost).toBeCloseTo(expectedCost, 6);
    });
  });
});

describe('AI Provider Types', () => {
  it('should have correct provider values', () => {
    expect(AIProvider.GEMINI).toBe('gemini');
    expect(AIProvider.OPENAI).toBe('openai');
    expect(AIProvider.CLAUDE).toBe('claude');
  });
});

describe('Gemini story schema', () => {
  it('should include optional character visual description fields', () => {
    const properties = GEMINI_STORY_SCHEMA.properties;
    expect(properties.protagonistVisualDescription).toEqual({ type: Type.STRING });
    expect(properties.recurringCharacters).toEqual({
      type: Type.ARRAY,
      items: { type: Type.STRING }
    });
    expect(GEMINI_STORY_SCHEMA.required).not.toContain('protagonistVisualDescription');
    expect(GEMINI_STORY_SCHEMA.required).not.toContain('recurringCharacters');
  });

  it('should include visualBible and renderSpecification as optional fields', () => {
    const properties = GEMINI_STORY_SCHEMA.properties;
    expect(properties.visualBible).toEqual({ type: Type.OBJECT });
    expect(properties.renderSpecification.type).toBe(Type.OBJECT);
    expect(properties.renderSpecification.properties?.location).toEqual({ type: Type.STRING });
    expect(properties.renderSpecification.properties?.time).toEqual({ type: Type.STRING });
    expect(properties.renderSpecification.properties?.weather).toEqual({ type: Type.STRING });
    expect(properties.renderSpecification.properties?.camera?.properties?.shot).toEqual({ type: Type.STRING });
    expect(properties.renderSpecification.properties?.camera?.properties?.angle).toEqual({ type: Type.STRING });
    expect(properties.renderSpecification.properties?.camera?.properties?.lens_feel).toEqual({ type: Type.STRING });
    expect(properties.renderSpecification.properties?.camera?.properties?.axis).toEqual({ type: Type.STRING });
    expect(properties.renderSpecification.properties?.characters?.items?.properties?.left_hand).toEqual({ type: Type.STRING });
    expect(properties.renderSpecification.properties?.characters?.items?.properties?.right_hand).toEqual({ type: Type.STRING });
    expect(properties.renderSpecification.properties?.characters?.items?.properties?.expression).toEqual({ type: Type.STRING });
    expect(properties.renderSpecification.properties?.characters?.items?.properties?.gaze).toEqual({ type: Type.STRING });
    expect(properties.renderSpecification.properties?.props?.items?.properties?.state?.enum).toEqual([
      'held_left', 'held_right', 'worn', 'visible_nearby', 'inventory_not_visible'
    ]);
    expect(GEMINI_STORY_SCHEMA.required).not.toContain('visualBible');
    expect(GEMINI_STORY_SCHEMA.required).not.toContain('renderSpecification');
  });
});

describe('API key loading', () => {
  beforeEach(() => {
    clearAllApiKeys();
  });

  afterEach(() => {
    (globalThis as any).__APP_ENV__ = undefined;
  });

  it('should read localStorage when present', () => {
    setStoredApiKey(AIProvider.OPENAI, 'local-key');
    expect(getStoredApiKey(AIProvider.OPENAI)).toBe('local-key');
    expect(hasApiKey(AIProvider.OPENAI)).toBe(true);
  });

  it('should fall back to env keys', () => {
    const env = { OPENAI_API_KEY: 'plain-openai-key' };
    expect(getEnvApiKey(AIProvider.OPENAI, env)).toBe('plain-openai-key');
  });

  it('should fall back to ANTHROPIC_API_KEY for Claude', () => {
    const env = { ANTHROPIC_API_KEY: 'anthropic-key' };
    expect(getEnvApiKey(AIProvider.CLAUDE, env)).toBe('anthropic-key');
  });

  it('should prefer localStorage over env', () => {
    setStoredApiKey(AIProvider.OPENAI, 'local-key');
    (globalThis as any).__APP_ENV__ = { OPENAI_API_KEY: 'env-openai-key' };
    expect(getStoredApiKey(AIProvider.OPENAI)).toBe('local-key');
  });

  it('should fall back to __APP_ENV__ when localStorage is empty', () => {
    (globalThis as any).__APP_ENV__ = { OPENAI_API_KEY: 'env-openai-key' };
    expect(getStoredApiKey(AIProvider.OPENAI)).toBe('env-openai-key');
    expect(hasApiKey(AIProvider.OPENAI)).toBe(true);
  });

  it('should not claim a key is present when no local or env key exists', () => {
    expect(getStoredApiKey(AIProvider.OPENAI)).toBe('');
    expect(hasApiKey(AIProvider.OPENAI)).toBe(false);
  });

  it('should clear localStorage without affecting __APP_ENV__', () => {
    setStoredApiKey(AIProvider.GEMINI, 'local-gemini-key');
    (globalThis as any).__APP_ENV__ = { GEMINI_API_KEY: 'env-gemini-key' };
    clearAllApiKeys();
    expect(getStoredApiKey(AIProvider.GEMINI)).toBe('env-gemini-key');
  });
});
