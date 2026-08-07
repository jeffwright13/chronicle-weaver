import { GoogleGenAI, Type } from "@google/genai";
import { GameState, ImageSize, AIProvider, ProficiencyLevel, VisualBible, RenderCharacter, RenderSpecification } from "./types";
import { buildChatSystemInstruction, getImageStylePrompt } from "./prompts";

const PRICING = {
  GEMINI_FLASH: { input: 0.1 / 1000000, output: 0.4 / 1000000, image: 0.0008 },
  GEMINI_PRO: { input: 1.25 / 1000000, output: 5.0 / 1000000, image: 0.04 },
  OPENAI_GPT4: { input: 10 / 1000000, output: 30 / 1000000, image: 0.04 },
  OPENAI_GPT3_5: { input: 0.5 / 1000000, output: 1.5 / 1000000, image: 0.02 },
  CLAUDE_HAIKU: { input: 0.25 / 1000000, output: 1.25 / 1000000, image: 0.03 },
  CLAUDE_SONNET: { input: 3 / 1000000, output: 15 / 1000000, image: 0.06 }
};

export interface ServiceResponse<T> {
  data: T;
  usage: {
    inputTokens: number;
    outputTokens: number;
    isPremium?: boolean;
    provider: AIProvider;
  };
}

const handleGeminiError = (error: any) => {
  console.error("Gemini Error:", error);
  const errorMessage = (error?.message || error?.error?.message || "").toLowerCase();
  const errorCode = error?.code || error?.error?.code;

  if (
    errorCode === 403 || 
    errorCode === 404 ||
    errorMessage.includes("permission") || 
    errorMessage.includes("not found") ||
    errorMessage.includes("api_key_invalid")
  ) {
    throw new Error("API_KEY_ERROR");
  }
  throw error;
};

const handleOpenAIError = (error: any) => {
  console.error("OpenAI Error:", error);
  if (error?.status === 401) {
    throw new Error("API_KEY_ERROR");
  }
  throw error;
};

const handleClaudeError = (error: any) => {
  console.error("Claude Error:", error);
  if (error?.status === 401) {
    throw new Error("API_KEY_ERROR");
  }
  throw error;
};

declare const __APP_ENV__: Record<string, string | undefined> | undefined;

const API_KEY_STORAGE_PREFIX = 'CHRONICLE_WEAVER_API_KEY_';

const ENV_API_KEY_MAP: Record<AIProvider, string[]> = {
  [AIProvider.OPENAI]: ['OPENAI_API_KEY'],
  [AIProvider.GEMINI]: ['GEMINI_API_KEY'],
  [AIProvider.CLAUDE]: ['CLAUDE_API_KEY', 'ANTHROPIC_API_KEY']
};

const getRuntimeEnv = (): Record<string, string | undefined> => {
  try {
    if (typeof __APP_ENV__ !== 'undefined') {
      return __APP_ENV__;
    }
  } catch {
    // `__APP_ENV__` is only defined by the Vite build.
  }
  return {};
};

export const getEnvApiKey = (provider: AIProvider, env?: Record<string, string | undefined>): string => {
  const source = env ?? getRuntimeEnv();
  for (const key of ENV_API_KEY_MAP[provider]) {
    const value = source[key];
    if (typeof value === 'string' && value) return value;
  }
  return '';
};

export const getStoredApiKey = (provider: AIProvider): string => {
  const key = localStorage.getItem(`${API_KEY_STORAGE_PREFIX}${provider}`);
  return key || getEnvApiKey(provider) || '';
};

export const setStoredApiKey = (provider: AIProvider, key: string): void => {
  if (key) {
    localStorage.setItem(`${API_KEY_STORAGE_PREFIX}${provider}`, key);
  } else {
    localStorage.removeItem(`${API_KEY_STORAGE_PREFIX}${provider}`);
  }
};

export const hasApiKey = (provider: AIProvider): boolean => {
  return getStoredApiKey(provider).length > 0;
};

export const clearAllApiKeys = (): void => {
  Object.values(AIProvider).forEach(provider => {
    localStorage.removeItem(`${API_KEY_STORAGE_PREFIX}${provider}`);
  });
};

const getProviderKey = (provider: AIProvider): string => {
  return getStoredApiKey(provider);
};

const PROP_STATES: string[] = ['held_left', 'held_right', 'worn', 'visible_nearby', 'inventory_not_visible'];

const isPropState = (value: unknown): value is RenderSpecification['props'][number]['state'] =>
  typeof value === 'string' && PROP_STATES.includes(value);

// VisualBible uses arbitrary string-keyed maps (Record<string, string>) for
// recurringCharacters, locations, and props. The Gemini SDK's Schema type does
// not support additionalProperties, so those maps cannot be fully constrained
// in the response schema; we leave visualBible as a bare OBJECT and validate
// and coerce the shape in normalizeGameState.

export const GEMINI_CAMERA_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    shot: { type: Type.STRING },
    angle: { type: Type.STRING },
    lens_feel: { type: Type.STRING },
    axis: { type: Type.STRING }
  }
};

export const GEMINI_RENDER_SPECIFICATION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    location: { type: Type.STRING },
    time: { type: Type.STRING },
    weather: { type: Type.STRING },
    camera: GEMINI_CAMERA_SCHEMA,
    wardrobe: { type: Type.STRING },
    characters: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          position: { type: Type.STRING },
          pose: { type: Type.STRING },
          expression: { type: Type.STRING },
          gaze: { type: Type.STRING },
          left_hand: { type: Type.STRING },
          right_hand: { type: Type.STRING }
        },
        required: ['description']
      }
    },
    props: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          state: { type: Type.STRING, enum: PROP_STATES }
        },
        required: ['name']
      }
    },
    visible_objects: { type: Type.ARRAY, items: { type: Type.STRING } },
    changes: { type: Type.ARRAY, items: { type: Type.STRING } },
    mood: { type: Type.STRING }
  },
  required: ['location', 'characters', 'props', 'changes']
};

export const GEMINI_STORY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    storyText: { type: Type.STRING },
    choices: { type: Type.ARRAY, items: { type: Type.STRING } },
    inventory: { type: Type.ARRAY, items: { type: Type.STRING } },
    currentQuest: { type: Type.STRING },
    visualPrompt: { type: Type.STRING },
    worldStyle: { type: Type.STRING },
    genre: { type: Type.STRING },
    protagonistVisualDescription: { type: Type.STRING },
    recurringCharacters: { type: Type.ARRAY, items: { type: Type.STRING } },
    visualBible: { type: Type.OBJECT },
    renderSpecification: GEMINI_RENDER_SPECIFICATION_SCHEMA
  },
  required: ["storyText", "choices", "inventory", "currentQuest", "visualPrompt", "worldStyle", "genre"]
};

// Gemini Functions
const geminiGenerateStory = async (prompt: string): Promise<ServiceResponse<GameState>> => {
  const ai = new GoogleGenAI({ apiKey: getProviderKey(AIProvider.GEMINI) });

  const response = await ai.models.generateContent({
    model: 'gemini-2.0-flash-exp',
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: GEMINI_STORY_SCHEMA
    }
  });

  const metadata = response.usageMetadata;
  return {
    data: normalizeGameState(JSON.parse(response.text || '{}')),
    usage: {
      inputTokens: metadata?.promptTokenCount || 0,
      outputTokens: metadata?.candidatesTokenCount || 0,
      provider: AIProvider.GEMINI
    }
  };
};

const geminiGenerateImage = async (prompt: string, style: string, quality: 'standard' | 'fast' = 'standard'): Promise<ServiceResponse<string | undefined>> => {
  const ai = new GoogleGenAI({ apiKey: getProviderKey(AIProvider.GEMINI) });
  const stylePhrase = getImageStylePrompt(style);
  const fullPrompt = quality === 'fast'
    ? `Style: ${stylePhrase}. ${prompt}. Minimal detail, basic colors.`
    : `${stylePhrase}. ${prompt}. Cinematic lighting, evocative mood.`;
  
  const response = await ai.models.generateContent({
    model: 'gemini-2.0-flash-exp',
    contents: { parts: [{ text: fullPrompt }] }
  });

  let imageData: string | undefined;
  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      imageData = `data:image/png;base64,${part.inlineData.data}`;
      break;
    }
  }

  const metadata = response.usageMetadata;
  return {
    data: imageData,
    usage: {
      inputTokens: metadata?.promptTokenCount || 0,
      outputTokens: metadata?.candidatesTokenCount || 0,
      isPremium: false,
      provider: AIProvider.GEMINI
    }
  };
};

// OpenAI Functions
const openaiGenerateStory = async (prompt: string): Promise<ServiceResponse<GameState>> => {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${getProviderKey(AIProvider.OPENAI)}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' }
    })
  });

  if (!response.ok) throw new Error(`OpenAI API error: ${response.statusText}`);
  
  const data = await response.json();
  let gameState: GameState;
  
  try {
    const parsed = JSON.parse(data.choices[0].message.content);
    gameState = normalizeGameState(parsed);
  } catch (parseError) {
    console.error('Failed to parse OpenAI response:', parseError);
    throw new Error('Invalid response format from OpenAI');
  }
  
  return {
    data: gameState,
    usage: {
      inputTokens: data.usage.prompt_tokens,
      outputTokens: data.usage.completion_tokens,
      provider: AIProvider.OPENAI
    }
  };
};

const openaiGenerateImage = async (prompt: string, style: string, quality: 'standard' | 'fast' = 'standard'): Promise<ServiceResponse<string | undefined>> => {
  const stylePhrase = getImageStylePrompt(style);
  const fullPrompt = quality === 'fast'
    ? `Style: ${stylePhrase}. ${prompt}. Minimal detail, flat colors.`
    : `${stylePhrase}. ${prompt}. Cinematic lighting, evocative mood.`;

  const response = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${getProviderKey(AIProvider.OPENAI)}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-image-1',
      prompt: fullPrompt,
      n: 1,
      size: '1024x1024',
      quality: quality === 'fast' ? 'low' : 'medium',
      output_format: 'png',
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('OpenAI API error response:', errorText);
    throw new Error(`OpenAI API error: ${response.statusText} - ${errorText}`);
  }

  const data = await response.json();
  const b64 = data.data?.[0]?.b64_json;

  return {
    data: b64 ? `data:image/png;base64,${b64}` : undefined,
    usage: {
      inputTokens: 0,
      outputTokens: 0,
      isPremium: true,
      provider: AIProvider.OPENAI
    }
  };
};

// Claude Functions (text only)
const claudeGenerateStory = async (prompt: string): Promise<ServiceResponse<GameState>> => {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': getProviderKey(AIProvider.CLAUDE),
      'Content-Type': 'application/json',
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: 'claude-3-5-haiku-20241022',
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }]
    })
  });

  if (!response.ok) throw new Error(`Claude API error: ${response.statusText}`);
  
  const data = await response.json();
  let gameState: GameState;
  
  try {
    const parsed = JSON.parse(data.content[0].text);
    gameState = normalizeGameState(parsed);
  } catch (parseError) {
    console.error('Failed to parse Claude response:', parseError);
    throw new Error('Invalid response format from Claude');
  }
  
  return {
    data: gameState,
    usage: {
      inputTokens: data.usage.input_tokens,
      outputTokens: data.usage.output_tokens,
      provider: AIProvider.CLAUDE
    }
  };
};

const claudeGenerateImage = async (): Promise<ServiceResponse<string | undefined>> => {
  // Claude doesn't support image generation, return placeholder
  return {
    data: undefined,
    usage: {
      inputTokens: 0,
      outputTokens: 0,
      provider: AIProvider.CLAUDE
    }
  };
};

// Main Export Functions
export const generateStoryBeat = async (
  prompt: string,
  provider: AIProvider = AIProvider.GEMINI
): Promise<ServiceResponse<GameState>> => {
  try {
    switch (provider) {
      case AIProvider.GEMINI:
        return await geminiGenerateStory(prompt);
      case AIProvider.OPENAI:
        return await openaiGenerateStory(prompt);
      case AIProvider.CLAUDE:
        return await claudeGenerateStory(prompt);
      default:
        throw new Error(`Unsupported provider: ${provider}`);
    }
  } catch (error) {
    switch (provider) {
      case AIProvider.GEMINI:
        return handleGeminiError(error);
      case AIProvider.OPENAI:
        return handleOpenAIError(error);
      case AIProvider.CLAUDE:
        return handleClaudeError(error);
      default:
        throw error;
    }
  }
};

export const generateImage = async (
  prompt: string,
  style: string,
  provider: AIProvider = AIProvider.GEMINI,
  quality: 'standard' | 'fast' = 'standard'
): Promise<ServiceResponse<string | undefined>> => {
  try {
    switch (provider) {
      case AIProvider.GEMINI:
        return await geminiGenerateImage(prompt, style, quality);
      case AIProvider.OPENAI:
        return await openaiGenerateImage(prompt, style, quality);
      case AIProvider.CLAUDE:
        return await claudeGenerateImage();
      default:
        throw new Error(`Unsupported provider: ${provider}`);
    }
  } catch (error) {
    switch (provider) {
      case AIProvider.GEMINI:
        return handleGeminiError(error);
      case AIProvider.OPENAI:
        return handleOpenAIError(error);
      case AIProvider.CLAUDE:
        return handleClaudeError(error);
      default:
        throw error;
    }
  }
};

export const getChatResponse = async (
  message: string,
  gameContext: GameState,
  provider: AIProvider = AIProvider.GEMINI
): Promise<ServiceResponse<string>> => {
  try {
    switch (provider) {
      case AIProvider.GEMINI:
        const geminiAi = new GoogleGenAI({ apiKey: getProviderKey(AIProvider.GEMINI) });
        const geminiChat = geminiAi.chats.create({
          model: 'gemini-2.0-flash-exp',
          config: {
            systemInstruction: buildChatSystemInstruction(gameContext)
          }
        });
        const geminiResponse = await geminiChat.sendMessage({ message });
        const geminiMetadata = geminiResponse.usageMetadata;
        return {
          data: geminiResponse.text || "I apologize, my vision is clouded...",
          usage: {
            inputTokens: geminiMetadata?.promptTokenCount || 0,
            outputTokens: geminiMetadata?.candidatesTokenCount || 0,
            provider: AIProvider.GEMINI
          }
        };

      case AIProvider.OPENAI:
        const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${getProviderKey(AIProvider.OPENAI)}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [
              {
                role: 'system',
                content: buildChatSystemInstruction(gameContext)
              },
              { role: 'user', content: message }
            ]
          })
        });
        
        if (!openaiResponse.ok) throw new Error(`OpenAI API error: ${openaiResponse.statusText}`);
        const openaiData = await openaiResponse.json();
        
        return {
          data: openaiData.choices[0].message.content,
          usage: {
            inputTokens: openaiData.usage.prompt_tokens,
            outputTokens: openaiData.usage.completion_tokens,
            provider: AIProvider.OPENAI
          }
        };

      case AIProvider.CLAUDE:
        const claudeResponse = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': getProviderKey(AIProvider.CLAUDE),
            'Content-Type': 'application/json',
            'anthropic-version': '2023-06-01'
          },
          body: JSON.stringify({
            model: 'claude-3-5-haiku-20241022',
            max_tokens: 1000,
            system: buildChatSystemInstruction(gameContext),
            messages: [{ role: 'user', content: message }]
          })
        });
        
        if (!claudeResponse.ok) throw new Error(`Claude API error: ${claudeResponse.statusText}`);
        const claudeData = await claudeResponse.json();
        
        return {
          data: claudeData.content[0].text,
          usage: {
            inputTokens: claudeData.usage.input_tokens,
            outputTokens: claudeData.usage.output_tokens,
            provider: AIProvider.CLAUDE
          }
        };

      default:
        throw new Error(`Unsupported provider: ${provider}`);
    }
  } catch (error) {
    switch (provider) {
      case AIProvider.GEMINI:
        return handleGeminiError(error);
      case AIProvider.OPENAI:
        return handleOpenAIError(error);
      case AIProvider.CLAUDE:
        return handleClaudeError(error);
      default:
        throw error;
    }
  }
};

export const calculateEstimatedCost = (
  inputTokens: number, 
  outputTokens: number, 
  images: number, 
  premiumImages: number,
  provider: AIProvider = AIProvider.GEMINI,
  modelType: 'flash' | 'pro' | 'standard' = 'flash'
): number => {
  let pricing;
  switch (provider) {
    case AIProvider.GEMINI:
      pricing = modelType === 'pro' ? PRICING.GEMINI_PRO : PRICING.GEMINI_FLASH;
      break;
    case AIProvider.OPENAI:
      pricing = modelType === 'pro' ? PRICING.OPENAI_GPT4 : PRICING.OPENAI_GPT3_5;
      break;
    case AIProvider.CLAUDE:
      pricing = modelType === 'pro' ? PRICING.CLAUDE_SONNET : PRICING.CLAUDE_HAIKU;
      break;
    default:
      pricing = PRICING.GEMINI_FLASH;
  }
  
  const textCost = (inputTokens * pricing.input) + (outputTokens * pricing.output);
  const imageCost = (images * pricing.image) + (premiumImages * pricing.image);
  return textCost + imageCost;
};

const coerceToStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value.map(item => {
    if (typeof item === 'string') return item;
    if (item && typeof item === 'object') {
      const candidate = (item as any).text ?? (item as any).choice ?? (item as any).label;
      if (candidate !== undefined) return String(candidate);
    }
    return String(item);
  }).filter(s => s.length > 0);
};

const isProficiencyLevel = (value: unknown): value is ProficiencyLevel =>
  typeof value === 'string' && Object.values(ProficiencyLevel).includes(value as ProficiencyLevel);

const coerceToStringRecord = (value: unknown): Record<string, string> | undefined => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(value)) {
    if (typeof val === 'string') {
      result[key] = val;
    }
  }
  return Object.keys(result).length ? result : undefined;
};

const mergeStringRecord = (
  override: Record<string, string> | undefined,
  update: Record<string, string> | undefined
): Record<string, string> => ({
  ...override,
  ...update
});

const coerceVisualBible = (value: unknown, overrides?: VisualBible): VisualBible | undefined => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return overrides;
  }
  const raw = value as Record<string, unknown>;
  const protagonist = typeof raw.protagonist === 'string'
    ? raw.protagonist
    : overrides?.protagonist;
  const recurringCharacters = mergeStringRecord(overrides?.recurringCharacters, coerceToStringRecord(raw.recurringCharacters));
  const locations = mergeStringRecord(overrides?.locations, coerceToStringRecord(raw.locations));
  const props = mergeStringRecord(overrides?.props, coerceToStringRecord(raw.props));
  const outfits = mergeStringRecord(overrides?.outfits, coerceToStringRecord(raw.outfits));

  // If nothing was provided and we have no overrides, treat the whole field as absent.
  if (
    !protagonist &&
    !Object.keys(recurringCharacters).length &&
    !Object.keys(locations).length &&
    !Object.keys(props).length &&
    !Object.keys(outfits).length &&
    !overrides
  ) {
    return undefined;
  }

  return {
    protagonist: protagonist ?? '',
    recurringCharacters,
    locations,
    props,
    outfits
  };
};

const coerceCamera = (value: unknown): RenderSpecification['camera'] => {
  if (typeof value === 'string') {
    return value ? { shot: value } : undefined;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const shot = typeof raw.shot === 'string' ? raw.shot : undefined;
  const angle = typeof raw.angle === 'string' ? raw.angle : undefined;
  const lens_feel = typeof raw.lens_feel === 'string' ? raw.lens_feel : undefined;
  const axis = typeof raw.axis === 'string' ? raw.axis : undefined;
  if (!shot && !angle && !lens_feel && !axis) return undefined;
  return { shot, angle, lens_feel, axis };
};

const coerceRenderCharacter = (value: unknown): RenderCharacter | undefined => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const description = typeof raw.description === 'string' ? raw.description : '';
  if (!description) return undefined;
  return {
    id: typeof raw.id === 'string' ? raw.id : undefined,
    name: typeof raw.name === 'string' ? raw.name : undefined,
    description,
    position: typeof raw.position === 'string' ? raw.position : undefined,
    pose: typeof raw.pose === 'string' ? raw.pose : undefined,
    expression: typeof raw.expression === 'string' ? raw.expression : undefined,
    gaze: typeof raw.gaze === 'string' ? raw.gaze : undefined,
    left_hand: typeof raw.left_hand === 'string' ? raw.left_hand : undefined,
    right_hand: typeof raw.right_hand === 'string' ? raw.right_hand : undefined
  };
};

const coerceRenderSpecification = (value: unknown): RenderSpecification | undefined => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const characters = Array.isArray(raw.characters)
    ? raw.characters.map(coerceRenderCharacter).filter((c): c is RenderCharacter => c !== undefined)
    : [];
  const props = Array.isArray(raw.props)
    ? raw.props.filter(p => p && typeof p === 'object').map(p => {
        const prop = p as Record<string, unknown>;
        return {
          name: typeof prop.name === 'string' ? prop.name : '',
          state: isPropState(prop.state) ? prop.state : 'visible_nearby'
        };
      }).filter(p => p.name)
    : [];
  const changes = Array.isArray(raw.changes) ? raw.changes.filter(s => typeof s === 'string').map(String) : [];
  const location = typeof raw.location === 'string' ? raw.location : '';
  const time = typeof raw.time === 'string' ? raw.time : undefined;
  const weather = typeof raw.weather === 'string' ? raw.weather : undefined;
  const camera = coerceCamera(raw.camera);
  const wardrobe = typeof raw.wardrobe === 'string' ? raw.wardrobe : undefined;
  const visible_objects = Array.isArray(raw.visible_objects)
    ? raw.visible_objects.filter(s => typeof s === 'string').map(String)
    : undefined;
  const mood = typeof raw.mood === 'string' ? raw.mood : undefined;
  if (!location && !characters.length && !props.length && !changes.length && !camera && !mood && !time && !weather) {
    return undefined;
  }
  return {
    location,
    time,
    weather,
    camera,
    wardrobe,
    characters,
    props,
    visible_objects,
    changes,
    mood
  };
};

export const normalizeGameState = (
  raw: unknown,
  overrides?: { targetLanguage?: string; proficiency?: ProficiencyLevel; genre?: string; worldStyle?: string; protagonistVisualDescription?: string; recurringCharacters?: string[]; visualBible?: VisualBible }
): GameState => {
  const parsed = raw as any;
  const targetLanguage = overrides?.targetLanguage
    ?? (typeof parsed?.targetLanguage === 'string' ? parsed.targetLanguage : undefined)
    ?? (parsed?.spanishLevel !== undefined ? 'Spanish' : 'English');
  const proficiency = overrides?.proficiency
    ?? (isProficiencyLevel(parsed?.proficiency) ? parsed.proficiency : undefined)
    ?? (isProficiencyLevel(parsed?.spanishLevel) ? parsed.spanishLevel : ProficiencyLevel.BEGINNER);
  const genre = overrides?.genre ?? String(parsed?.genre || 'Fantasy');
  const worldStyle = overrides?.worldStyle ?? String(parsed?.worldStyle || 'fantasy');
  const choices = coerceToStringArray(parsed?.choices);
  const inventory = coerceToStringArray(parsed?.inventory);
  const protagonistVisualDescription = typeof parsed?.protagonistVisualDescription === 'string'
    ? parsed.protagonistVisualDescription
    : overrides?.protagonistVisualDescription;
  const recurringCharacters = parsed?.recurringCharacters !== undefined
    ? coerceToStringArray(parsed.recurringCharacters)
    : overrides?.recurringCharacters;
  const visualBible = parsed?.visualBible !== undefined
    ? coerceVisualBible(parsed.visualBible, overrides?.visualBible)
    : overrides?.visualBible;
  const renderSpecification = coerceRenderSpecification(parsed?.renderSpecification);
  if (overrides !== undefined && 'visualBible' in overrides && renderSpecification === undefined) {
    console.warn('RenderSpecification missing from continuation response; image prompt will fall back to visualPrompt');
  }

  return {
    storyText: String(parsed?.storyText || 'The story begins...'),
    choices: choices.length ? choices : ['Continue'],
    inventory,
    currentQuest: String(parsed?.currentQuest || 'Unknown quest'),
    visualPrompt: String(parsed?.visualPrompt || 'A mysterious scene'),
    worldStyle,
    genre,
    targetLanguage,
    proficiency,
    protagonistVisualDescription,
    recurringCharacters,
    visualBible,
    renderSpecification
  };
};
