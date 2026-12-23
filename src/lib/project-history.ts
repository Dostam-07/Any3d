import type { SceneSession } from '../components/Sidebar';
import type { ChatMessage } from '../types';
import { unwrapCorePrompt } from '../../server/engine/semantics.js';

export const historyKey = 'any3d_saved_sessions';

export function readHistory(): SceneSession[] {
  const saved = localStorage.getItem(historyKey);
  const rows: SceneSession[] = saved === null ? [] : JSON.parse(saved);
  if (!Array.isArray(rows)) throw new Error('Unrecognized history data');
  if (saved === null) {
    const legacy: ChatMessage[] = JSON.parse(localStorage.getItem('any3d_chat_history') || '[]');
    const last = [...legacy].reverse().find((m) => m.codeSnapshot);
    if (last?.codeSnapshot)
      rows.push({
        id: 'sess-recovered',
        title: '',
        messages: legacy,
        updatedAt: last.timestamp,
        format: last.format || 'worlds',
        code: last.codeSnapshot,
      });
  }
  const seen = new Set<string>();
  return rows
    .filter((s) => {
      if (!s?.id || seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    })
    .map((s) => {
      const messages = Array.isArray(s.messages)
        ? s.messages.filter((m) => m && typeof m.content === 'string')
        : [];
      const first = messages.find((m) => m.role === 'user')?.content;
      const title =
        first && (!s.title || first.slice(0, 36) === s.title)
          ? unwrapCorePrompt(first).slice(0, 80)
          : s.title || 'Recovered project';
      const code = s.code || [...messages].reverse().find((m) => m.codeSnapshot)?.codeSnapshot || '';
      const format = (s.format as string) === 'dither' ? 'pixel' : s.format || 'worlds';
      if (code && !messages.some((m) => m.codeSnapshot)) {
        messages.push({
          id: s.id + '-saved',
          timestamp: s.updatedAt,
          role: 'assistant',
          content: 'Saved scene',
          version: 1,
          format,
          codeSnapshot: code,
        });
      }
      return { ...s, title, format, code, messages };
    });
}

// Merge changes by id. Opening an older tab and editing an unrelated project
// must never replace all projects added in the meantime.
export function persistHistory(previous: SceneSession[], next: SceneSession[]) {
  const stored = readHistory();
  const old = new Map(previous.map((s) => [s.id, s]));
  const ids = new Set(next.map((s) => s.id));
  const changed = next.filter((s) => old.get(s.id) !== s);
  const updated = new Set(changed.map((s) => s.id));
  const keep = stored.filter((s) => !updated.has(s.id) && (!old.has(s.id) || ids.has(s.id)));
  const rows = [...changed, ...keep].sort((a, b) => b.updatedAt - a.updatedAt);
  localStorage.setItem(historyKey, JSON.stringify(rows));
}

export function promptForScene(messages: ChatMessage[], code: string) {
  return (
    [...messages].reverse().find((m) => m.codeSnapshot === code && m.scenePrompt)?.scenePrompt ||
    messages.find((m) => m.role === 'user')?.content.replace(/^\/(?:worlds|pixel|svg)\s+/i, '') ||
    ''
  );
}
