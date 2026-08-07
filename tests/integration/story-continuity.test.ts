// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { generateStoryBeat, normalizeGameState, setStoredApiKey, clearAllApiKeys } from '../../aiService.ts';
import { AIProvider } from '../../types.ts';
import { buildStoryPrompt, EIGHTIES_VHS_STYLE, SUPPORTED_LANGUAGES, PROFICIENCY_TIERS } from '../../prompts.ts';
import { ProficiencyLevel, type GameState, type VisualBible } from '../../types.ts';

interface ComboResult {
  seed: number;
  language: string;
  proficiency: ProficiencyLevel;
  genre: string;
  path: number[];
  provider: AIProvider;
  beats: number;
  hardFails: string[];
  softWarnings: string[];
  stats: {
    avgSentenceLength: number;
    avgWordLength: number;
    totalWords: number;
  };
  summary: string;
  timestamp: string;
}

const GENRES = ['High Fantasy', 'Cyberpunk 2099', '80s Sci-Fi Horror', 'Steampunk'];
const BEATS_PER_RUN = 3;
const NGRAM_LENGTH = 8;
const TEST_TIMEOUT = 120000;
const RESULTS_DIR = path.join(process.cwd(), 'test-results');
const RESULTS_FILE = path.join(RESULTS_DIR, 'continuity.ndjson');

const envProvider = process.env.CONTINUITY_TEST_PROVIDER as AIProvider | undefined;
const openAiKey = process.env.OPENAI_API_KEY;
const geminiKey = process.env.GEMINI_API_KEY;
const claudeKey = process.env.CLAUDE_API_KEY || process.env.ANTHROPIC_API_KEY;

function resolveProvider(): { provider: AIProvider; key: string } {
  if (envProvider) {
    switch (envProvider) {
      case AIProvider.OPENAI:
        if (!openAiKey) throw new Error(`CONTINUITY_TEST_PROVIDER=openai but OPENAI_API_KEY is not set`);
        return { provider: AIProvider.OPENAI, key: openAiKey };
      case AIProvider.GEMINI:
        if (!geminiKey) throw new Error(`CONTINUITY_TEST_PROVIDER=gemini but GEMINI_API_KEY is not set`);
        return { provider: AIProvider.GEMINI, key: geminiKey };
      case AIProvider.CLAUDE:
        if (!claudeKey) throw new Error(`CONTINUITY_TEST_PROVIDER=claude but CLAUDE_API_KEY/ANTHROPIC_API_KEY is not set`);
        return { provider: AIProvider.CLAUDE, key: claudeKey };
      default:
        throw new Error(`Unknown CONTINUITY_TEST_PROVIDER: ${envProvider}`);
    }
  }
  if (openAiKey) return { provider: AIProvider.OPENAI, key: openAiKey };
  if (geminiKey) return { provider: AIProvider.GEMINI, key: geminiKey };
  if (claudeKey) return { provider: AIProvider.CLAUDE, key: claudeKey };
  throw new Error('No API key found. Set OPENAI_API_KEY, GEMINI_API_KEY, or CLAUDE_API_KEY/ANTHROPIC_API_KEY.');
}

const hasApiKeyEnv = !!(openAiKey || geminiKey || claudeKey);
const shouldRunIntegration = hasApiKeyEnv && process.env.RUN_CONTINUITY_INTEGRATION_TEST === '1';

function resolveSeed(): number {
  const envSeed = process.env.CONTINUITY_TEST_SEED;
  if (envSeed) {
    const parsed = parseInt(envSeed, 10);
    if (!isNaN(parsed)) return parsed;
    let hash = 0;
    for (let i = 0; i < envSeed.length; i++) {
      hash = (hash << 5) - hash + envSeed.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }
  return Date.now();
}

function mulberry32(seed: number) {
  let t = (seed += 0x6d2b79f5);
  return function () {
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickFrom<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function getGenreStyleHint(genre: string): string | undefined {
  if (genre === '80s Sci-Fi Horror') return EIGHTIES_VHS_STYLE;
  return undefined;
}

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function findRepeatedNgrams(prev: string, next: string, n: number): string[] {
  const prevWords = normalizeWords(prev);
  const nextWords = normalizeWords(next);
  if (prevWords.length < n || nextWords.length < n) return [];

  const prevNgrams = new Set<string>();
  for (let i = 0; i <= prevWords.length - n; i++) {
    prevNgrams.add(prevWords.slice(i, i + n).join(' '));
  }

  const repeated: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i <= nextWords.length - n; i++) {
    const ngram = nextWords.slice(i, i + n).join(' ');
    if (prevNgrams.has(ngram) && !seen.has(ngram)) {
      repeated.push(ngram);
      seen.add(ngram);
    }
  }
  return repeated;
}

function mergeVisualBibles(old: VisualBible | undefined, next: VisualBible | undefined): VisualBible {
  if (!old) return next || { protagonist: '', recurringCharacters: {}, locations: {}, props: {}, outfits: {} };
  if (!next) return old;

  return {
    protagonist: next.protagonist || old.protagonist,
    recurringCharacters: { ...old.recurringCharacters, ...next.recurringCharacters },
    locations: { ...old.locations, ...next.locations },
    props: { ...old.props, ...next.props },
    outfits: { ...old.outfits, ...next.outfits }
  };
}

function checkVisualBibleRegression(old: VisualBible, next: VisualBible | undefined): { hard: string[]; soft: string[] } {
  const hard: string[] = [];
  const soft: string[] = [];
  if (!next) return { hard: ['visualBible missing entirely'], soft };

  for (const key of Object.keys(old.locations || {})) {
    if (!next.locations || !(key in next.locations)) hard.push(`location "${key}" lost`);
  }
  for (const key of Object.keys(old.props || {})) {
    if (!next.props || !(key in next.props)) hard.push(`prop "${key}" lost`);
  }
  for (const key of Object.keys(old.recurringCharacters || {})) {
    if (!next.recurringCharacters || !(key in next.recurringCharacters)) hard.push(`character "${key}" lost`);
  }
  for (const key of Object.keys(old.outfits || {})) {
    if (!next.outfits || !(key in next.outfits)) hard.push(`outfit "${key}" lost`);
  }
  if (old.protagonist && !next.protagonist) {
    hard.push('protagonist missing');
  } else if (old.protagonist && next.protagonist && old.protagonist !== next.protagonist) {
    soft.push(`protagonist reworded from "${old.protagonist}" to "${next.protagonist}"`);
  }
  return { hard, soft };
}

function wordStats(text: string) {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const words = normalizeWords(text);
  const totalChars = words.reduce((sum, w) => sum + w.length, 0);
  return {
    avgSentenceLength: sentences.length ? words.length / sentences.length : 0,
    avgWordLength: words.length ? totalChars / words.length : 0,
    totalWords: words.length
  };
}

function countLanguageMarkers(text: string, language: string): number {
  const words = normalizeWords(text);
  const markers = language === 'English'
    ? ['el', 'la', 'los', 'las', 'de', 'y', 'en', 'un', 'una', 'con', 'por', 'que', 'se', 'es', 'son']
    : ['the', 'and', 'of', 'to', 'in', 'is', 'it', 'he', 'she', 'that', 'with', 'for', 'as', 'on', 'at', 'by'];
  return words.filter(w => markers.includes(w)).length;
}

function logResult(result: ComboResult) {
  if (!fs.existsSync(RESULTS_DIR)) {
    fs.mkdirSync(RESULTS_DIR, { recursive: true });
  }
  const line = JSON.stringify(result) + '\n';
  fs.appendFileSync(RESULTS_FILE, line);
  console.log(line.trim());
}

async function runCombo(
  provider: AIProvider,
  language: string,
  proficiency: ProficiencyLevel,
  genre: string,
  seed: number,
  rng: () => number
): Promise<ComboResult> {
  const path: number[] = [];
  const hardFails: string[] = [];
  const softWarnings: string[] = [];
  const questLog: string[] = [];

  let current: GameState | null = null;
  let visualBible: VisualBible = { protagonist: '', recurringCharacters: {}, locations: {}, props: {}, outfits: {} };
  let previousStoryText = '';

  console.log(`Starting combo: ${language} / ${proficiency} / genre=${genre} / seed=${seed}`);

  const initialPrompt = buildStoryPrompt({
    genre,
    targetLanguage: language,
    proficiency,
    genreStyleHint: getGenreStyleHint(genre)
  });

  const initialResponse = await generateStoryBeat(initialPrompt, provider);
  current = normalizeGameState(initialResponse.data, {
    targetLanguage: language,
    proficiency,
    genre,
    worldStyle: genre
  });
  visualBible = current.visualBible || visualBible;

  if (!current.storyText || current.storyText.length < 50) hardFails.push('initial storyText missing or too short');
  if (!current.choices || current.choices.length < 2 || current.choices.length > 3) hardFails.push('initial choices count invalid');
  if (current.currentQuest === 'Unknown quest') hardFails.push('initial currentQuest is "Unknown quest"');

  questLog.push(current.currentQuest);
  previousStoryText = current.storyText;

  for (let beat = 0; beat < BEATS_PER_RUN - 1; beat++) {
    const choiceIndex = Math.floor(rng() * current.choices.length);
    const choice = current.choices[choiceIndex];
    path.push(choiceIndex);

    const prompt = buildStoryPrompt({
      genre: current.genre,
      targetLanguage: current.targetLanguage,
      proficiency: current.proficiency,
      previousState: current,
      choice
    });

    const response = await generateStoryBeat(prompt, provider);

    const rawVisualBible = response.data.visualBible;
    const rawRegression = checkVisualBibleRegression(visualBible, rawVisualBible).hard;
    if (rawRegression.length) {
      hardFails.push(`beat ${beat + 2} raw visualBible dropped entries: ${rawRegression.join('; ')}`);
    }

    const next = normalizeGameState(response.data, {
      targetLanguage: current.targetLanguage,
      proficiency: current.proficiency,
      genre: current.genre,
      worldStyle: current.worldStyle,
      protagonistVisualDescription: current.protagonistVisualDescription,
      recurringCharacters: current.recurringCharacters,
      visualBible
    });

    if (!next.storyText || next.storyText.length < 50) hardFails.push(`beat ${beat + 2} storyText missing or too short`);
    if (!next.choices || next.choices.length < 2 || next.choices.length > 3) hardFails.push(`beat ${beat + 2} choices count invalid`);
    if (next.currentQuest === 'Unknown quest') hardFails.push(`beat ${beat + 2} currentQuest is "Unknown quest"`);

    const repeated = findRepeatedNgrams(previousStoryText, next.storyText, NGRAM_LENGTH);
    if (repeated.length) {
      hardFails.push(`beat ${beat + 2} repeated ${NGRAM_LENGTH}-gram(s) from previous beat: ${repeated.slice(0, 3).join('; ')}`);
    }

    if (next.choices.some(c => c.toLowerCase() === choice.toLowerCase())) {
      softWarnings.push(`beat ${beat + 2} offers the same choice that was just taken: "${choice}"`);
    }

    const { hard: vbHard, soft: vbSoft } = checkVisualBibleRegression(visualBible, next.visualBible);
    if (vbHard.length) {
      hardFails.push(`beat ${beat + 2} visualBible regression: ${vbHard.join('; ')}`);
    }
    if (vbSoft.length) {
      softWarnings.push(`beat ${beat + 2} visualBible note: ${vbSoft.join('; ')}`);
    }

    if (next.currentQuest !== questLog[questLog.length - 1]) {
      const priorIndex = questLog.indexOf(next.currentQuest);
      if (priorIndex !== -1 && priorIndex !== questLog.length - 1) {
        hardFails.push(`beat ${beat + 2} quest cycled back to a prior quest: "${next.currentQuest}"`);
      }
      questLog.push(next.currentQuest);
    }

    const markerCount = countLanguageMarkers(next.storyText, next.targetLanguage);
    if (markerCount > 3) {
      hardFails.push(`beat ${beat + 2} appears to contain the wrong language markers for ${next.targetLanguage} (${markerCount} foreign markers)`);
    }

    const lostItems = (current.inventory || []).filter(item => !(next.inventory || []).includes(item));
    if (lostItems.length) {
      softWarnings.push(`beat ${beat + 2} inventory items dropped without explanation: ${lostItems.join(', ')}`);
    }

    const stats = wordStats(next.storyText);
    if (proficiency === ProficiencyLevel.SUPERBEGINNER && stats.avgSentenceLength > 20) {
      softWarnings.push(`beat ${beat + 2} Superbeginner avg sentence length is ${stats.avgSentenceLength.toFixed(1)}`);
    } else if (proficiency === ProficiencyLevel.BEGINNER && stats.avgSentenceLength > 25) {
      softWarnings.push(`beat ${beat + 2} Beginner avg sentence length is ${stats.avgSentenceLength.toFixed(1)}`);
    }

    visualBible = mergeVisualBibles(visualBible, next.visualBible);
    current = next;
    previousStoryText = next.storyText;
  }

  const finalStats = wordStats(current.storyText);
  const summary = `${language} / ${proficiency} / ${genre}: ${hardFails.length} hard fails, ${softWarnings.length} warnings. Path: [${path.join(',')}]. Quests: [${questLog.join(' -> ')}]`;

  return {
    seed,
    language,
    proficiency,
    genre,
    path,
    provider,
    beats: BEATS_PER_RUN,
    hardFails,
    softWarnings,
    stats: finalStats,
    summary,
    timestamp: new Date().toISOString()
  };
}

describe.runIf(shouldRunIntegration)('inter-beat story continuity (integration)', () => {
  let provider: AIProvider;
  let key: string;
  const suiteSeed = resolveSeed();

  beforeAll(() => {
    if (!globalThis.localStorage) {
      const store = new Map<string, string>();
      globalThis.localStorage = {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
        clear: () => store.clear(),
        length: 0,
        key: () => null
      } as Storage;
    }

    const resolved = resolveProvider();
    provider = resolved.provider;
    key = resolved.key;
    setStoredApiKey(provider, key);
  });

  afterAll(() => {
    clearAllApiKeys();
  });

  it(`reports deterministic suite seed: ${suiteSeed}`, () => {
    console.log(`CONTINUITY_TEST_SEED=${suiteSeed}`);
    expect(suiteSeed).toBeGreaterThan(0);
  });

  const languages = SUPPORTED_LANGUAGES.filter(l => ['English', 'Spanish'].includes(l));
  const proficiencies = PROFICIENCY_TIERS.map(t => t.level);
  let comboIndex = 0;

  for (const language of languages) {
    for (const proficiency of proficiencies) {
      const capturedIndex = comboIndex;
      it(`${language} / ${proficiency}`, async () => {
        const comboSeed = suiteSeed + capturedIndex;
        const rng = mulberry32(comboSeed);
        const genre = pickFrom(rng, GENRES);
        const result = await runCombo(provider, language, proficiency, genre, comboSeed, rng);
        logResult(result);
        expect(result.hardFails, result.summary).toEqual([]);
      }, TEST_TIMEOUT);
      comboIndex++;
    }
  }
});
