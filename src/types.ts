export type RenderFormat = 'svg' | 'worlds' | 'pixel';
export type SVGTheme = 'toy' | 'soft' | 'mono' | 'line' | 'night' | 'print';
export type WorldFinish = 'miniature' | 'pixel' | 'halftone' | 'blueprint';
export type LLMProvider = 'gemini' | 'ollama';

export interface ValidationCheck {
  id: number;
  label: string;
  ok: boolean;
  message: string;
}

export type WebPresentationSize = 'hero' | 'card';

export interface ValidationReport {
  valid: boolean;
  format: RenderFormat;
  name: string;
  size?: WebPresentationSize;
  checks: ValidationCheck[];
  fidelity?: {
    valid: boolean;
    score: number;
    summary: string;
    primarySubject?: { name: string; found: boolean };
    secondaryObjects?: { name: string; found: boolean }[];
    unrelatedObjects?: string[];
  };
}

export interface PresetScene {
  id: string;
  name: string;
  title: string;
  format: RenderFormat;
  code: string;
}

export interface OllamaModelInfo {
  name: string;
  size: number;
  modified_at: string;
  capabilities?: string[];
}

export interface GeneratorConfig {
  sourceCode?: string;
  provider: LLMProvider;
  geminiModel: string;
  ollamaModel: string;
  ollamaHost: string;
  apiKey: string;
  format: RenderFormat;
  size: WebPresentationSize;
  prompt: string;
  /** Locked generation seed: same model + seed + prompt should reproduce a scene. */
  seed?: number | null;
  /** Visual references from web image search to guide scene generation. */
  visualReferences?: VisualReference[];
}

export interface VisualReference {
  id: string;
  title: string;
  thumbnail: string;
  url: string;
  source: string;
  snippet?: string;
  width?: number;
  height?: number;
}

export interface VisualDecomposition {
  primarySubject: string;
  category?: string;
  components: string[];
  palette: string[];
  spatialLayout: string[];
  summary: string;
}

export interface VisualResearchData {
  query: string;
  count: number;
  references: VisualReference[];
  decomposition: VisualDecomposition;
}

export type SlashCommandType = '/svg' | '/worlds' | '/pixel' | '/enhance' | '/glb' | '/html' | '/undo' | '/clear';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  command?: SlashCommandType;
  timestamp: number;
  codeSnapshot?: string;
  scenePrompt?: string;
  format?: RenderFormat;
  version?: number;
  summary?: string;
  /** Seed this version was generated with, when the seed lock was on. */
  seed?: number;
  /** 'ask' messages are read-only answers: they never carry a code snapshot. */
  kind?: 'edit' | 'ask';
  visualReferences?: VisualReference[];
}
