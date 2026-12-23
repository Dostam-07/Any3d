import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Lock,
  LockOpen,
  ChevronDown,
  RefreshCw,
  Dice5,
  History,
  Plus,
  Minus,
  MessageSquare,
  Scan,
  Orbit,
  Rotate3D,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  ArrowUp,
  Cpu,
  SlidersHorizontal,
  Sparkles,
  Loader2,
  Code2,
  Eye,
  Download,
  Box,
  Wand2,
  AlertTriangle,
  Layers,
  RotateCcw,
  Share2,
  Copy,
  Check,
  X,
  ExternalLink,
  GitCompare,
  Sun,
  Moon,
  Settings2,
  Pencil,
  Image as ImageIcon,
} from 'lucide-react';
import { drawSurprise } from '../lib/surprise-deck';
import { unwrapCorePrompt } from '../../server/engine/semantics.js';
import { Wordmark } from './Homepage';
import { LookScrubber } from './LookScrubber';
import { CAMERA_PRESETS, cameraLabel, type CameraPreset } from '../lib/camera';
import './project.css';
import {
  ChatMessage,
  OllamaModelInfo,
  PresetScene,
  RenderFormat,
  SVGTheme,
  WorldFinish,
  WebPresentationSize,
} from '../types';
import { SandboxPreview, SandboxPreviewHandle } from './SandboxPreview';
import { ClipControl } from './ClipControl';
import { StoryboardControl } from './StoryboardControl';
import { PaletteFromPhoto } from './PaletteFromPhoto';
import {
  encodeScene,
  sceneShareUrl,
  SCENE_PAYLOAD_VERSION,
  SHARE_ROUTE_SOFT_LIMIT,
} from '../lib/scene-payload';
import { CodeEditor } from './CodeEditor';
import { VersionDiff } from './VersionDiff';
import { DEFAULT_LOOK, type SceneLook } from '../lib/look';
import type { CameraPick } from '../lib/camera';

/**
 * Dedicated project page.
 *
 * This is the surface that future improvements target: a full page that opens
 * when a project starts, with the conversation as the primary interface and the
 * live scene beside it. It deliberately does NOT reuse the Studio workspace.
 */

interface ProjectPageProps {
  projectId: string;
  title: string;
  messages: ChatMessage[];
  isProcessing: boolean;
  format: RenderFormat;
  onSelectFormat: (f: RenderFormat) => void;
  modelName: string;
  providerLabel: string;
  hasApiKey: boolean;
  provider?: 'gemini' | 'ollama';
  geminiModel?: string;
  ollamaModel?: string;
  ollamaHost?: string;
  apiKey?: string;
  onOpenSettings: () => void;
  models: OllamaModelInfo[];
  canSelectModel: boolean;
  onSelectModel: (name: string) => void;
  code: string;
  setCode: (c: string) => void;
  sceneName: string;
  html: string;
  isBundling: boolean;
  validationOk: boolean;
  /** Shared scenes run sandboxed; DOM-reaching exports are unavailable. */
  untrusted?: boolean;
  /** Controlled atmosphere, shared with the Studio so chat look edits apply here. */
  look?: SceneLook;
  onLookChange?: (look: SceneLook) => void;
  /** Camera the user framed; an export reopens at that angle. */
  camera?: CameraPick | null;
  onCameraChange?: (camera: CameraPick | null) => void;
  presets?: PresetScene[];
  onRemixPreset?: (preset: PresetScene) => void;
  onSendMessage: (text: string) => Promise<void>;
  onRestoreVersion: (msg: ChatMessage) => void;
  onEnhance: (text: string) => Promise<string | void>;
  /** Locked generation seed, shared with the Studio. */
  seed?: number;
  seedLocked?: boolean;
  onToggleSeedLock?: () => void;
  onExportHtml: () => void;
  onExportGlb: () => void;
  onBackHome: () => void;
  onRenameProject?: (title: string) => void;
  onOpenStudio?: () => void;
  onRefreshPreview: () => void;
  onResetCode: () => void;
  previewRef: React.RefObject<SandboxPreviewHandle | null>;
  colorMode: 'light' | 'dark';
  onToggleTheme: () => void;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  size?: WebPresentationSize;
  onSizeChange?: (s: WebPresentationSize) => void;
}

export const ProjectPage: React.FC<ProjectPageProps> = ({
  title,
  messages,
  isProcessing,
  format,
  onSelectFormat,
  modelName,
  providerLabel,
  hasApiKey,
  provider = 'gemini',
  geminiModel = 'gemini-2.5-flash',
  ollamaModel = '',
  ollamaHost = 'http://localhost:11434',
  apiKey = '',
  onOpenSettings,
  models,
  canSelectModel,
  onSelectModel,
  code,
  setCode,
  sceneName,
  html,
  isBundling,
  validationOk,
  untrusted = false,
  look: controlledLook,
  onLookChange,
  camera,
  onCameraChange,
  onSendMessage,
  onRestoreVersion,
  onEnhance,
  seed,
  seedLocked = false,
  onToggleSeedLock,
  onExportHtml,
  onExportGlb,
  onBackHome,
  onRenameProject,
  onRefreshPreview,
  onResetCode,
  previewRef,
  colorMode,
  onToggleTheme,
  onToggleSidebar,
  size,
  onSizeChange,
}) => {
  const [sizeState, setSizeState] = useState<WebPresentationSize>('card');
  const codeSize = useMemo<WebPresentationSize | null>(() => {
    const match = code?.match(/\bsize\s*:\s*['"](hero|card)['"]/i);
    return match ? (match[1].toLowerCase() as WebPresentationSize) : null;
  }, [code]);
  const currentSize = size ?? codeSize ?? sizeState;

  const handleSizeChange = (s: WebPresentationSize) => {
    setSizeState(s);
    onSizeChange?.(s);
    // The sandbox receives a `size` message, so the live scene reframes without
    // a reload and keeps its pose. The exported file is stamped separately.
  };

  const [draft, setDraft] = useState('');
  const [stage, setStage] = useState<'preview' | 'code'>('preview');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const titleInputRef = useRef<HTMLInputElement>(null);

  const startRename = () => {
    setTitleDraft(title || sceneName || 'Untitled project');
    setIsEditingTitle(true);
    setTimeout(() => titleInputRef.current?.select(), 50);
  };

  const saveRename = () => {
    const trimmed = titleDraft.trim();
    if (trimmed && onRenameProject) {
      onRenameProject(trimmed);
    }
    setIsEditingTitle(false);
  };

  // Look controls live here so they stay visible at any panel width.
  const [theme, setTheme] = useState<SVGTheme>('toy');
  const [accent, setAccent] = useState('#e0604b');
  const [finish, setFinish] = useState<WorldFinish>('miniature');

  // Share: a scene is small enough to live in a URL, so a link is the whole product.
  const [shareOpen, setShareOpen] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [localLook, setLocalLook] = useState<SceneLook>(DEFAULT_LOOK);
  const look = controlledLook ?? localLook;
  const changeLook = onLookChange ?? setLocalLook;
  const [shareUrl, setShareUrl] = useState('');
  const [shareError, setShareError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [diffOpen, setDiffOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  const openShare = async () => {
    setShareOpen(true);
    setCopied(false);
    setShareError(null);
    setShareUrl('');
    setShareBusy(true);
    try {
      // Prefer the user's own description over a command or a preset load.
      const prompt = [...messages]
        .reverse()
        .find((m) => m.role === 'user' && !/^\s*(\/|Load preset:)/i.test(m.content))?.content;
      const encoded = await encodeScene(
        {
          v: SCENE_PAYLOAD_VERSION,
          format,
          code,
          prompt,
          theme: format === 'svg' ? theme : undefined,
          finish: format === 'worlds' ? finish : undefined,
          look,
          camera: camera ?? undefined,
        },
        { compact: true },
      );
      setShareUrl(sceneShareUrl(encoded));
    } catch (err: any) {
      setShareError(err?.message || 'Could not build a share link');
    } finally {
      setShareBusy(false);
    }
  };

  const copyShare = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setShareError('Clipboard is blocked here — select the link and copy it manually');
    }
  };
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [shareCardBusy, setShareCardBusy] = useState(false);

  const shareCard = async () => {
    if (!code.trim()) return;
    setShareCardBusy(true);
    setShareError(null);
    try {
      const dataUrl = await previewRef.current?.snapshotPng();
      if (!dataUrl) throw new Error('The preview has no image yet');
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], `Any3d-${sceneName || 'scene'}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: title || 'Any3d scene' });
      } else {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = file.name;
        a.click();
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') setShareError(err?.message || 'Could not create a share card');
    } finally {
      setShareCardBusy(false);
    }
  };

  const [versions, setVersions] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  const codeVersions = useMemo(
    () => messages.filter((m) => m.role === 'assistant' && m.codeSnapshot),
    [messages],
  );

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages.length, isProcessing, versions]);

  // Auto-grow the composer up to ~7 lines.
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 168)}px`;
  }, [draft]);

  const submit = async (text?: string) => {
    const value = (text ?? draft).trim();
    if (!value || isProcessing) return;
    setDraft('');
    await onSendMessage(value);
  };

  const handleEnhanceDraft = async () => {
    if (!draft.trim() || isEnhancing) return;
    setIsEnhancing(true);
    try {
      const enhanced = await onEnhance(draft);
      if (typeof enhanced === 'string' && enhanced.trim()) setDraft(enhanced);
    } finally {
      setIsEnhancing(false);
    }
  };

  const [controls, setControls] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [view, setView] = useState({ az: 24, el: 15 });
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [restored, setRestored] = useState<ChatMessage>();
  const active =
    restored && restored.codeSnapshot === code && codeVersions.includes(restored)
      ? restored
      : [...codeVersions].reverse().find((m) => m.codeSnapshot === code);
  useEffect(() => {
    setRestored(undefined);
  }, [messages.length]);
  const send = (message: Record<string, unknown>) => previewRef.current?.send(message);
  const busy = isProcessing || isBundling;
  const downloadReady = !!html && !busy && !!code;
  const action = (fn: () => void) => () => {
    setMobileMenuOpen(false);
    fn();
  };
  const setCamera = (pick: CameraPick) => {
    if ('az' in pick) setView(pick);
    setSpinning(false);
    onCameraChange?.(pick);
    send({ camera: pick });
  };
  const toggleSpin = () => {
    send({ spin: !spinning });
    setSpinning(!spinning);
  };
  const restore = (m: ChatMessage) => {
    setRestored(m);
    onRestoreVersion(m);
    setStage('preview');
  };
  const regenerate = (value: string) => {
    setVersions(false);
    setStage('preview');
    void onSendMessage('/' + format + ' ' + value.replace(/^\/(?:worlds|pixel|svg)\s+/i, ''));
  };
  const promptFor = (m: ChatMessage) =>
    [...messages.slice(0, messages.indexOf(m))]
      .reverse()
      .find((row) => row.role === 'user')
      ?.content.replace(/^\/(?:worlds|svg|pixel)\s+/i, '');
  const toolsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setPaused(false);
    setSpinning(false);
    setCameraOpen(false);
    setSpeed(1);
  }, [html]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setControls(false);
        setCameraOpen(false);
        setExpanded(false);
      }
    };
    const outside = (e: PointerEvent) => {
      if (
        !(e.target as Element)?.closest?.('[data-any3d-panel]') &&
        !toolsRef.current?.contains(e.target as Node)
      ) {
        setControls(false);
        setCameraOpen(false);
      }
    };
    document.addEventListener('keydown', close);
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('keydown', close);
      document.removeEventListener('pointerdown', outside);
    };
  }, []);
  return (
    <div className="project-shell bench">
      <div className="project-head">
        <button aria-label="Back to home" onClick={onBackHome}>
          <Wordmark />
        </button>
        <span className="separator" />
        {isEditingTitle ? (
          <input
            ref={titleInputRef}
            className="project-name"
            aria-label="Project title"
            value={titleDraft}
            maxLength={100}
            autoFocus
            onBlur={saveRename}
            onChange={(e) => setTitleDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveRename();
              if (e.key === 'Escape') setIsEditingTitle(false);
            }}
          />
        ) : (
          <button
            className="project-name"
            title={title}
            aria-label="Rename project"
            onClick={startRename}
            disabled={untrusted}
          >
            <span>{title}</span>
            {!untrusted && <Pencil />}
          </button>
        )}
        <button aria-label="History" onClick={onToggleSidebar} className="history-button">
          <History />
          History
        </button>
        <button title="New project" aria-label="New project" onClick={onBackHome}>
          <Plus />
        </button>
        <span className="separator optional" />
        <button className="optional" title="Toggle theme" onClick={onToggleTheme}>
          {colorMode === 'dark' ? <Sun /> : <Moon />}
        </button>
        <button title="Settings" onClick={onOpenSettings}>
          <Settings2 />
        </button>
        <div ref={mobileMenuRef} className="export-wrap">
          <button
            className="primary"
            aria-label="Export"
            disabled={!downloadReady}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            <Download />
            <span>Export</span>
            <ChevronDown />
          </button>
          {mobileMenuOpen && (
            <div className="menu-pop">
              {format === 'worlds' && !untrusted && (
                <button className="project-glb" onClick={action(onExportGlb)}>
                  <Box />
                  3D model <small>GLB</small>
                </button>
              )}
              <button aria-label="HTML" onClick={action(onExportHtml)}>
                <Code2 />
                Interactive scene <small>HTML</small>
              </button>
              <button onClick={action(() => previewRef.current?.downloadPng())}>
                <ImageIcon />
                Current frame <small>PNG</small>
              </button>
              <ClipControl
                previewRef={previewRef}
                sceneName={sceneName}
                disabled={untrusted}
                variant="menu"
              />
              <StoryboardControl
                previewRef={previewRef}
                sceneName={sceneName}
                format={format}
                disabled={untrusted}
                variant="menu"
              />
              <button onClick={action(openShare)}>
                <Share2 />
                Share link
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="project-body">
        <div className="dialogue">
          <div className="chat-tabs">
            <button aria-pressed={!versions} onClick={() => setVersions(false)}>
              <MessageSquare />
              Chat
            </button>
            <button aria-pressed={versions} onClick={() => setVersions(true)}>
              <Layers />
              Versions <small>{codeVersions.length}</small>
            </button>
          </div>
          {versions ? (
            <div className="message-feed">
              {codeVersions.length > 1 && (
                <button className="compare" onClick={() => setDiffOpen(true)}>
                  <GitCompare />
                  Compare versions
                </button>
              )}
              {!codeVersions.length && <p>Your first version will appear here after generation.</p>}
              {[...codeVersions].reverse().map((m, i) => (
                <div key={m.id} className="revision" data-current={active === m}>
                  <div>
                    <b>Version {m.version || codeVersions.length - i}</b>
                    <small>{m.format?.toUpperCase()}</small>
                    {active === m && <strong>Current</strong>}
                  </div>
                  <p>{unwrapCorePrompt(promptFor(m) || m.summary || m.content)}</p>
                  <div>
                    <time>{new Date(m.timestamp).toLocaleString()}</time>
                    <button disabled={isProcessing || active === m} onClick={() => restore(m)}>
                      <RotateCcw />
                      Restore
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="message-feed" ref={scrollRef}>
              {!messages.length && (
                <div className="intro">
                  <Box />
                  <b>What would you like to build?</b>
                  <p>Describe the subject, its surroundings and how it moves.</p>
                </div>
              )}
              {messages.map((m) =>
                m.role === 'user' ? (
                  <div className="user-request" key={m.id}>
                    <p>{unwrapCorePrompt(m.content.replace(/^\/(?:worlds|svg|pixel)\s+/i, ''))}</p>
                    {!/^(?:Switch to |Load preset:|\/(?!worlds|pixel|svg))/.test(m.content) && (
                      <div>
                        <button
                          disabled={isProcessing}
                          title="Copy prompt to composer"
                          onClick={() => {
                            setDraft(unwrapCorePrompt(m.content.replace(/^\/(?:worlds|svg|pixel)\s+/i, '')));
                            textareaRef.current?.focus();
                          }}
                        >
                          <Pencil />
                          Edit
                        </button>
                        <button disabled={isProcessing} onClick={() => regenerate(m.content)}>
                          <RefreshCw />
                          Regenerate
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="assistant-reply" key={m.id}>
                    <div>
                      <Sparkles />
                      <b>Any3D</b>
                      <time>
                        {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </time>
                    </div>
                    <p>{m.content}</p>
                    {m.codeSnapshot && (
                      <div className="checkpoint">
                        <button
                          disabled={isProcessing}
                          onClick={() => {
                            restore(m);
                            setVersions(true);
                          }}
                        >
                          <Box />
                          Version {m.version || codeVersions.indexOf(m) + 1}
                          {active === m && <Check />}
                        </button>
                        <button
                          title="View code"
                          onClick={() => {
                            restore(m);
                            setStage('code');
                          }}
                          disabled={isProcessing}
                        >
                          <Code2 />
                        </button>
                        {active !== m && (
                          <button disabled={isProcessing} onClick={() => restore(m)}>
                            <RotateCcw />
                            Restore
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ),
              )}
              {isProcessing && (
                <div className="processing" role="status">
                  <Loader2 className="animate-spin" />
                  Building your scene…
                </div>
              )}
            </div>
          )}
          <form
            className="chat-compose"
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim() || isProcessing || isEnhancing) return;
              setVersions(false);
              setStage('preview');
              void submit(fresh ? '/' + format + ' ' + draft : draft);
              setFresh(false);
            }}
          >
            <div className="write-box">
              <textarea
                aria-label="Scene prompt"
                rows={2}
                placeholder={!code || fresh ? 'Describe a new scene…' : 'Describe a change or a new scene…'}
                ref={textareaRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
              />
              <div>
                <button
                  title="Enhance prompt"
                  type="button"
                  disabled={!draft.trim() || isEnhancing}
                  onClick={handleEnhanceDraft}
                >
                  {isEnhancing ? <Loader2 className="animate-spin" /> : <Wand2 />}
                </button>
                <button
                  title="Surprise me"
                  type="button"
                  onClick={() => {
                    setFresh(true);
                    setDraft(drawSurprise().prompt);
                  }}
                >
                  <Dice5 />
                </button>
                <PaletteFromPhoto
                  provider={provider}
                  geminiModel={geminiModel}
                  ollamaModel={ollamaModel}
                  ollamaModels={models}
                  ollamaHost={ollamaHost}
                  apiKey={apiKey}
                  hasApiKey={hasApiKey}
                  onOpenSettings={onOpenSettings}
                  onApply={(desc) => setDraft((prev) => [prev, desc].filter(Boolean).join('\n'))}
                  onApplyLook={changeLook}
                  disabled={isProcessing}
                />
                <button
                  type="submit"
                  aria-label="Send"
                  className="primary"
                  disabled={!draft.trim() || isProcessing || isEnhancing}
                >
                  <ArrowUp />
                </button>
              </div>
            </div>
            <div className="compose-info">
              <Cpu />
              {canSelectModel && models.length ? (
                <select
                  aria-label="Generation model"
                  value={modelName}
                  onChange={(e) => onSelectModel(e.target.value)}
                >
                  {models.map((m) => (
                    <option key={m.name}>{m.name}</option>
                  ))}
                </select>
              ) : (
                <button type="button" onClick={onOpenSettings}>
                  {modelName || providerLabel}
                </button>
              )}
              <button
                type="button"
                title={'Lock seed ' + seed}
                aria-pressed={seedLocked}
                onClick={onToggleSeedLock}
              >
                {seedLocked ? <Lock /> : <LockOpen />}
              </button>
              {!!code && (
                <button
                  type="button"
                  title="Always generate a new scene from the next prompt"
                  aria-pressed={fresh}
                  onClick={() => setFresh(!fresh)}
                >
                  {fresh ? <Check /> : <Plus />}New scene
                </button>
              )}
            </div>
          </form>
        </div>
        <div
          className={'artboard' + (expanded ? ' expanded' : '')}
          data-space={code.includes('spaceView: true')}
          data-model={code.includes('modelView: true')}
        >
          {stage === 'preview' && !busy && !validationOk && /name:\s*["']model-/.test(code) && (
            <div className="scene-warning" role="alert">
              <AlertTriangle />
              This version failed a scene check. Use Regenerate below the original prompt to try again.
            </div>
          )}
          <div className="canvas-nav">
            <div className="tool-strip">
              <button
                aria-label="Preview"
                aria-pressed={stage === 'preview'}
                onClick={() => setStage('preview')}
              >
                <Eye />
                <span>Preview</span>
              </button>
              <button
                aria-label="Code"
                aria-pressed={stage === 'code'}
                disabled={!code}
                onClick={() => setStage('code')}
              >
                <Code2 />
                <span>Code</span>
              </button>
            </div>
            <div className="tool-strip engines">
              {(['worlds', 'svg', 'pixel'] as const).map((f, i) => (
                <button
                  key={f}
                  disabled={isProcessing}
                  aria-label={'Switch engine to ' + ['Worlds 3D', 'SVG', 'Pixel'][i]}
                  aria-pressed={format === f}
                  onClick={() => onSelectFormat(f)}
                >
                  {['3D', 'SVG', 'Pixel'][i]}
                </button>
              ))}
            </div>
            <div className="tool-strip">
              <button
                title={expanded ? 'Exit fullscreen' : 'Fullscreen'}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? <Minimize2 /> : <Maximize2 />}
              </button>
            </div>
          </div>
          <div className="live-frame" style={{ visibility: stage === 'preview' ? 'visible' : 'hidden' }}>
            {html && code ? (
              <SandboxPreview
                workbench
                ref={previewRef}
                html={html}
                untrusted={untrusted}
                format={format}
                sceneName={sceneName}
                isLoading={isBundling}
                onRefresh={onRefreshPreview}
                theme={theme}
                accent={accent}
                finish={finish}
                look={look}
                onView={(pick, spin) => {
                  setView(pick);
                  setSpinning(spin);
                }}
                camera={camera}
                onCameraChange={onCameraChange}
                size={currentSize}
                code={code}
              />
            ) : (
              <div className="empty-frame">
                {busy ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Building your scene…
                  </>
                ) : (
                  <>
                    <Box />
                    {code
                      ? 'The preview could not load.'
                      : messages.length
                        ? 'No preview yet. Edit the prompt or regenerate.'
                        : 'Your scene will appear here'}
                    {code && (
                      <button onClick={onRefreshPreview}>
                        <RefreshCw />
                        Retry preview
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
          {stage === 'code' ? (
            <div className="project-code">
              <CodeEditor
                code={code}
                setCode={setCode}
                format={format}
                onReset={onResetCode}
                linesCount={code.split('\n').length}
              />
            </div>
          ) : (
            !!html &&
            !!code && (
              <div className="canvas-bottom" ref={toolsRef}>
                <div className="tool-strip">
                  <button
                    title={paused ? 'Play' : 'Pause'}
                    onClick={() => {
                      send({ still: !paused, paused: !paused });
                      setPaused(!paused);
                    }}
                  >
                    {paused ? <Play /> : <Pause />}
                  </button>
                  {format === 'worlds' && (
                    <>
                      <span className="separator" />
                      <button title="Zoom out" onClick={() => send({ zoom: 1.18 })}>
                        <Minus />
                      </button>
                      <button title="Zoom in" onClick={() => send({ zoom: 0.85 })}>
                        <Plus />
                      </button>
                    </>
                  )}
                  <button
                    title="Camera angles"
                    aria-label="Camera angles"
                    aria-expanded={cameraOpen}
                    aria-pressed={cameraOpen}
                    onClick={() => {
                      setControls(false);
                      setCameraOpen(!cameraOpen);
                    }}
                  >
                    <Orbit />
                    <span>Camera</span>
                  </button>
                  <button
                    title={spinning ? 'Stop rotation' : 'Auto rotate'}
                    aria-label="Auto rotate"
                    aria-pressed={spinning}
                    onClick={toggleSpin}
                  >
                    <Rotate3D />
                  </button>
                  <button title="Reset camera" onClick={() => setCamera({ reset: true })}>
                    <Scan />
                  </button>
                  <span className="separator" />
                  <button
                    title="Scene settings"
                    aria-pressed={controls}
                    onClick={() => {
                      setCameraOpen(false);
                      setControls(!controls);
                    }}
                  >
                    <SlidersHorizontal />
                    <span>Scene</span>
                  </button>
                </div>
                {cameraOpen && (
                  <div
                    className="menu-pop scene-options camera-options"
                    role="group"
                    aria-label="Camera angles"
                  >
                    <div className="camera-head">
                      <strong>Camera angles</strong>
                      <button title="Close camera angles" onClick={() => setCameraOpen(false)}>
                        <X />
                      </button>
                    </div>
                    <div className="angle-grid">
                      {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => (
                        <button
                          key={key}
                          aria-pressed={cameraLabel(camera ?? null) === key}
                          onClick={() => setCamera(CAMERA_PRESETS[key])}
                        >
                          {
                            {
                              iso: 'Default',
                              front: 'Front',
                              side: 'Right',
                              top: 'Top',
                              back: 'Back',
                              left: 'Left',
                            }[key]
                          }
                        </button>
                      ))}
                    </div>
                    {(['az', 'el'] as const).map((axis) => (
                      <label key={axis}>
                        {axis === 'az' ? 'Orbit' : 'Tilt'}
                        <input
                          type="range"
                          aria-label={axis === 'az' ? 'Orbit' : 'Tilt'}
                          min={axis === 'az' ? 0 : format === 'pixel' ? 5 : -80}
                          max={axis === 'az' ? 359 : 85}
                          value={view[axis]}
                          onChange={(e) => setCamera({ ...view, [axis]: Number(e.target.value) })}
                        />
                        <output>{view[axis]}°</output>
                      </label>
                    ))}
                    <button className="spin-toggle" aria-pressed={spinning} onClick={toggleSpin}>
                      <Rotate3D />
                      {spinning ? 'Stop rotation' : 'Rotate around vertical axis'}
                    </button>
                  </div>
                )}
                {controls && (
                  <div className="menu-pop scene-options">
                    {format === 'worlds' && (
                      <>
                        <label>
                          Finish
                          <select value={finish} onChange={(e) => setFinish(e.target.value as WorldFinish)}>
                            {['miniature', 'blueprint', 'halftone', 'pixel'].map((c) => (
                              <option key={c}>{c}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Playback
                          <select
                            value={speed}
                            onChange={(e) => {
                              setSpeed(+e.target.value);
                              send({ speed: +e.target.value });
                            }}
                          >
                            {[0.75, 1, 1.5].map((c) => (
                              <option key={c} value={c}>
                                {c}×
                              </option>
                            ))}
                          </select>
                        </label>
                      </>
                    )}
                    {format === 'svg' && (
                      <>
                        <label>
                          Theme
                          <select value={theme} onChange={(e) => setTheme(e.target.value as SVGTheme)}>
                            {['toy', 'soft', 'mono', 'line', 'night', 'print'].map((c) => (
                              <option key={c}>{c}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Accent
                          <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} />
                        </label>
                      </>
                    )}
                    <label>
                      Presentation
                      <select
                        value={currentSize}
                        onChange={(e) => handleSizeChange(e.target.value as WebPresentationSize)}
                      >
                        <option value="card">Card</option>
                        <option value="hero">Hero</option>
                      </select>
                    </label>
                    <LookScrubber look={look} onChange={changeLook} />
                    <button onClick={onRefreshPreview}>
                      <RefreshCw />
                      Reload preview
                    </button>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      </div>
      {shareOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Share this scene"
        >
          <div className="w-full max-w-lg rounded-2xl border border-white/[0.1] bg-[#0c0e17] shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08]">
              <p className="text-xs font-semibold text-zinc-200">Share this scene</p>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="p-1 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.06] transition cursor-pointer"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <p className="text-[11px] text-zinc-400">
                The whole scene travels inside the link — no account, no upload.
              </p>

              {shareBusy && (
                <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                  Compressing the scene…
                </div>
              )}

              {shareError && (
                <p className="text-[11px] text-amber-300 flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                  {shareError}
                </p>
              )}

              {shareUrl && (
                <>
                  <input
                    readOnly
                    value={shareUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full text-[10px] font-mono px-2.5 py-2 rounded-lg bg-black/40 border border-white/[0.08] text-zinc-300 outline-none focus:border-indigo-500/40"
                  />
                  <p className="text-[10px] text-zinc-500">
                    {shareUrl.length.toLocaleString()} characters
                    {shareUrl.length > SHARE_ROUTE_SOFT_LIMIT
                      ? ' — long enough that some chat apps may truncate it. Consider the HTML export instead.'
                      : ' — safe to paste in a chat message.'}
                  </p>
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="px-3 py-1.5 rounded-lg text-[11px] text-zinc-400 hover:text-white hover:bg-white/[0.06] transition cursor-pointer"
              >
                Done
              </button>
              {shareUrl && (
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] text-zinc-300 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open
                </a>
              )}
              {shareUrl.length > SHARE_ROUTE_SOFT_LIMIT && (
                <button
                  type="button"
                  onClick={onExportHtml}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-emerald-700 hover:bg-emerald-800 border border-emerald-400/20 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export HTML
                </button>
              )}
              <button
                type="button"
                onClick={() => void shareCard()}
                disabled={shareCardBusy || !code.trim()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium text-zinc-200 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition cursor-pointer disabled:opacity-40"
              >
                <Share2 className="w-3.5 h-3.5" />
                {shareCardBusy ? 'Preparing…' : 'Share card'}
              </button>
              <button
                type="button"
                onClick={copyShare}
                disabled={!shareUrl}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 border border-indigo-400/20 transition cursor-pointer disabled:opacity-40"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy link'}
              </button>
            </div>
          </div>
        </div>
      )}
      <VersionDiff
        open={diffOpen}
        onClose={() => setDiffOpen(false)}
        versions={codeVersions}
        currentCode={code}
        onApply={setCode}
      />
    </div>
  );
};
