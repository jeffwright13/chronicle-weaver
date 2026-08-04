
export enum AIProvider {
  GEMINI = 'gemini',
  OPENAI = 'openai',
  CLAUDE = 'claude'
}

export enum ImageSize {
  K1 = '1K',
  K2 = '2K',
  K4 = '4K'
}

export enum ProficiencyLevel {
  SUPERBEGINNER = 'superbeginner',
  BEGINNER = 'beginner',
  INTERMEDIATE = 'intermediate',
  ADVANCED = 'advanced'
}

export interface VisualBible {
  protagonist: string;
  recurringCharacters: Record<string, string>;
  locations: Record<string, string>;
  props: Record<string, string>;
}

export interface RenderCharacter {
  name?: string;
  description: string;
  pose?: string;
}

export type PropState = 'held_left' | 'held_right' | 'worn' | 'visible_nearby' | 'inventory_not_visible';

export interface RenderProp {
  name: string;
  state: PropState;
}

export interface RenderSpecification {
  location: string;
  camera?: string;
  characters: RenderCharacter[];
  props: RenderProp[];
  changes: string[];
  mood?: string;
}

export interface GameState {
  storyText: string;
  choices: string[];
  inventory: string[];
  currentQuest: string;
  visualPrompt: string;
  worldStyle: string;
  genre: string;
  targetLanguage: string;
  proficiency: ProficiencyLevel;
  protagonistVisualDescription?: string;
  recurringCharacters?: string[];
  visualBible?: VisualBible;
  renderSpecification?: RenderSpecification;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface GameHistoryItem {
  text: string;
  choice: string;
  imageUrl?: string;
  state?: GameState; // Optional state for restoring to this point
}

export interface UsageStats {
  inputTokens: number;
  outputTokens: number;
  imageCount: number;
  premiumImageCount: number;
  estimatedCost: number;
}

export interface SaveSlot {
  id: string;
  name: string;
  genre: string;
  lastUpdated: number;
  gameState: GameState;
  history: GameHistoryItem[];
  chatMessages: ChatMessage[];
  usageStats: UsageStats;
}
