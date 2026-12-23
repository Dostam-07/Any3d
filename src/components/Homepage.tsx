import { useState, useRef } from 'react';
import {
  Check,
  ChevronDown,
  Cpu,
  Dice5,
  History,
  LayoutGrid,
  Loader2,
  Moon,
  Settings2,
  Sparkles,
  Sun,
  WandSparkles,
  X,
  ArrowUpRight,
  PanelsTopLeft,
} from 'lucide-react';
import type { RenderFormat, LLMProvider, OllamaModelInfo, WebPresentationSize } from '../types';
import { ModelViewport, samples } from './ModelViewport';
import './home.css';

interface Props {
  format: RenderFormat;
  setFormat: (f: RenderFormat) => void;
  size: WebPresentationSize;
  setSize: (s: WebPresentationSize) => void;
  provider: LLMProvider;
  setProvider: (p: LLMProvider) => void;
  ollamaModel: string;
  setOllamaModel: (m: string) => void;
  ollamaModels: OllamaModelInfo[];
  geminiModel: string;
  setGeminiModel: (m: string) => void;
  hasApiKey: boolean;
  onOpenApiKey: () => void;
  onOpenGallery: () => void;
  recent?: string;
  onProjects: () => void;
  onStudio: () => void;
  theme: string;
  onTheme: () => void;
  isGenerating: boolean;
  onStartScene: (text: string, f: RenderFormat, s: WebPresentationSize) => void;
  onEnhancePrompt: (text: string) => Promise<string | void>;
}

function StyleIcon({ mode }: { mode: RenderFormat }) {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true">
      {mode === 'pixel' ? (
        Array.from({ length: 36 }, (_, i) => {
          const x = i % 6,
            y = Math.floor(i / 6);
          const color = ['  aa  ', ' abba ', 'abbbaa', 'cccdde', 'cccdee', ' ccee '][y][x];
          return color === ' ' ? null : (
            <rect
              key={i}
              x={4 + x * 6}
              y={4 + y * 6}
              width="6"
              height="6"
              fill={['#ffc574', '#ffe1aa', '#f68a39', '#d8612f', '#aa431f'][color.charCodeAt(0) - 97]}
            />
          );
        })
      ) : mode === 'svg' ? (
        <g stroke="#51dec3" strokeWidth="2" fill="#51dec3" fillOpacity=".09" strokeLinejoin="round">
          <path d="M22 3 39 12.5V31L22 41 5 31V12.5Z" />
          <path d="m5 12.5 17 10 17-10M22 22.5V41" fill="none" />
          <path d="m5 31 17-10 17 10M22 21V3" strokeDasharray="3 3" opacity=".48" fill="none" />
        </g>
      ) : (
        <g strokeLinejoin="round" strokeWidth="2.6">
          <path fill="#c7baff" stroke="#c7baff" d="m22 4 16 9-16 10-16-10Z" />
          <path fill="#9785ff" stroke="#9785ff" d="m6 13 16 9v18L6 31Z" />
          <path fill="#6948e5" stroke="#6948e5" d="m38 13-16 9v18l16-9Z" />
        </g>
      )}
    </svg>
  );
}

export function Wordmark() {
  return (
    <div className="wordmark">
      <svg viewBox="0 0 36 38" aria-hidden="true" fill="currentColor">
        <path d="M18 0 35 9.5l-7 4L18 8l-10 5.6V25l-7 4V9.5Z" />
        <path d="m11 15.3 7-4 7 4-7 4Z" />
        <path d="M35 13v15.6L18 38 4 30.1l7-4 7 4L28 24.4V17Z" />
        <path d="m11 19 5.5 3v5.7L11 24.6Zm14 0-5.5 3v5.7l5.5-3.1Z" />
      </svg>
      Any3D
    </div>
  );
}
export function Homepage(p: Props) {
  const [sample, setSample] = useState(0);
  const [text, setText] = useState(samples[0][2]);
  const [enhancing, setEnhancing] = useState(false);
  const [original, setOriginal] = useState('');
  const [error, setError] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);
  const pick = (n: number) => {
    setSample(n);
    setText(samples[n][2]);
    setOriginal('');
    setError('');
  };
  const submit = () => {
    if (text.trim() && !p.isGenerating && !enhancing) p.onStartScene(text.trim(), p.format, p.size);
    else input.current?.focus();
  };
  const enhance = async () => {
    if (original) {
      setText(original);
      setOriginal('');
      return;
    }
    setError('');
    setEnhancing(true);
    try {
      const result = await p.onEnhancePrompt(text);
      if (result) {
        setOriginal(text);
        setText(result);
      }
    } catch {
      setError('Could not enhance this prompt. Check model settings or generate it as written.');
    } finally {
      setEnhancing(false);
    }
  };
  const gemini = p.provider === 'gemini';
  const ready = gemini ? p.hasApiKey : p.ollamaModels.length > 0;
  const model = gemini ? p.geminiModel : p.ollamaModel;
  return (
    <div className="workbench">
      <header>
        <Wordmark />
        <nav>
          <button
            className="active"
            onClick={() => {
              input.current?.focus();
              input.current?.select();
            }}
          >
            <WandSparkles />
            Create
          </button>
          <button onClick={p.onProjects}>
            <History />
            History
          </button>
          <button onClick={p.onOpenGallery}>
            <LayoutGrid />
            Presets
          </button>
        </nav>
        <div className="prefs">
          <button className="connection" onClick={p.onOpenApiKey}>
            <i className={ready ? 'ready' : ''} />
            {ready ? (gemini ? 'Gemini' : 'Ollama') : 'Local builder'}
          </button>
          <button title="Open studio" onClick={p.onStudio}>
            <PanelsTopLeft />
          </button>
          <button title="Switch theme" onClick={p.onTheme}>
            {p.theme === 'dark' ? <Sun /> : <Moon />}
          </button>
          <button title="Settings" onClick={p.onOpenApiKey}>
            <Settings2 />
          </button>
        </div>
      </header>
      <main>
        <section className="composer">
          <h1>Text to 3D</h1>
          <div className="prompt-label">
            <label htmlFor="describe">Prompt</label>
            <button
              disabled={enhancing}
              onClick={() =>
                pick((sample + 1 + Math.floor(Math.random() * (samples.length - 1))) % samples.length)
              }
            >
              <Dice5 /> Surprise me
            </button>
          </div>
          <div className="prompt-box">
            <textarea
              id="describe"
              aria-label="Describe the 3D scene you want to create"
              ref={input}
              value={text}
              placeholder="Describe anything you want to create…"
              maxLength={2000}
              onChange={(e) => {
                setText(e.target.value);
                setOriginal('');
              }}
              disabled={enhancing}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit();
                }
              }}
            />
            <div>
              <button disabled={!text.trim() || enhancing} onClick={enhance}>
                {enhancing ? <Loader2 className="animate-spin" /> : <Sparkles />}
                {original ? 'Undo' : enhancing ? 'Enhancing…' : 'Enhance'}
              </button>
              {text && (
                <button
                  title="Clear prompt"
                  disabled={enhancing}
                  onClick={() => {
                    setText('');
                    setOriginal('');
                    input.current?.focus();
                  }}
                >
                  <X />
                </button>
              )}
            </div>
          </div>
          {error && <p role="alert">{error}</p>}
          <h2>Render style</h2>
          <div className="styles">
            {(
              [
                ['worlds', '3D'],
                ['svg', 'Vector'],
                ['pixel', 'Pixel'],
              ] as const
            ).map(([mode, label]) => (
              <button key={mode} aria-pressed={p.format === mode} onClick={() => p.setFormat(mode)}>
                <StyleIcon mode={mode} />
                {label}
                {p.format === mode && <Check />}
              </button>
            ))}
          </div>
          <h2>Aspect ratio</h2>
          <div className="ratios">
            {(
              [
                ['card', '4:3'],
                ['hero', '16:9'],
              ] as const
            ).map(([size, label]) => (
              <button key={size} aria-pressed={p.size === size} onClick={() => p.setSize(size)}>
                <i />
                {label}
              </button>
            ))}
          </div>
          <h2>AI model</h2>
          <div className="model-select">
            <Cpu />
            <select
              aria-label="AI model"
              value={gemini ? model : ready ? model : 'ollama'}
              onChange={(e) => {
                const name = e.target.value;
                if (name.startsWith('gemini-')) {
                  p.setProvider('gemini');
                  p.setGeminiModel(name);
                  if (!p.hasApiKey) p.onOpenApiKey();
                } else {
                  p.setProvider('ollama');
                  if (name !== 'ollama') p.setOllamaModel(name);
                  else p.onOpenApiKey();
                }
              }}
            >
              {!p.ollamaModels.length && <option value="ollama">Ollama · Connect</option>}
              {p.ollamaModels.map((m) => (
                <option value={m.name} key={m.name}>
                  {m.name}
                </option>
              ))}
              <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
              <option value="gemini-2.5-pro">Gemini 2.5 Pro</option>
            </select>
            <ChevronDown />
          </div>
          {!ready && (
            <button className="connect-link" onClick={p.onOpenApiKey}>
              Connect AI for custom models <ArrowUpRight />
            </button>
          )}
          <button
            className="generate"
            onClick={submit}
            disabled={enhancing || !text.trim() || p.isGenerating}
          >
            {p.isGenerating ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {p.isGenerating ? 'Generating…' : 'Generate model'}
          </button>
          {p.recent && (
            <button className="recent-link" onClick={p.onProjects}>
              <History />
              Recent · <span>{p.recent}</span>
              <ArrowUpRight />
            </button>
          )}
        </section>
        <div className="work-area">
          <ModelViewport index={sample} text={text} />
          <section className="examples">
            <div>
              <h2>Try an example</h2>
              <button onClick={p.onOpenGallery}>
                All presets <ArrowUpRight />
              </button>
            </div>
            <div className="sample-list">
              {samples.map(([key, title], i) => (
                <button
                  disabled={enhancing}
                  key={key}
                  aria-pressed={i === sample && text === samples[i][2]}
                  onClick={() => pick(i)}
                >
                  <img src={'/models/' + key + '.webp'} alt="" />
                  <span>{title}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
