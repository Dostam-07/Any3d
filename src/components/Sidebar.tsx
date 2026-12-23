import React from 'react';
import { Plus, Trash2, History, Search, X, Box, Grid3X3, Shapes } from 'lucide-react';
import { RenderFormat, LLMProvider, ChatMessage } from '../types';

export interface SceneSession {
  id: string;
  title: string;
  format: RenderFormat;
  size?: 'hero' | 'card';
  updatedAt: number;
  messages: ChatMessage[];
  code: string;
}

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  sessions: SceneSession[];
  currentSessionId: string;
  onSelectSession: (session: SceneSession) => void;
  onNewScene: () => void;
  onDeleteSession: (id: string, e: React.MouseEvent) => void;
  onOpenGallery: () => void;
  onOpenSettings: () => void;
  provider: LLMProvider;
  currentModelName: string;
  hasApiKey: boolean;
  presetsCount?: number;
  activeView: 'home' | 'studio' | 'project' | 'shared';
  onNavigateHome: () => void;
}

export function Sidebar(p: SidebarProps) {
  const [query, setQuery] = React.useState('');
  React.useEffect(() => {
    if (!p.isOpen) {
      setQuery('');
      return;
    }
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') p.onToggle();
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [p.isOpen, p.onToggle]);
  if (!p.isOpen) return null;
  const results = p.sessions
    .filter((s) =>
      [s.title, ...s.messages.filter((m) => m.role === 'user').map((m) => m.content)]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);
  return (
    <aside className="bench history-drawer" role="dialog" aria-label="Project history" aria-modal="true">
      <div className="history-head">
        <History />
        <h2>Project history</h2>
        <button title="Close history" onClick={p.onToggle}>
          <X />
        </button>
      </div>
      <label className="history-search">
        <Search />
        <input
          autoFocus
          type="search"
          placeholder="Search titles and prompts"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="history-list">
        {results.map((s) => {
          const count = s.messages.filter((m) => m.codeSnapshot).length;
          const Icon = s.format === 'worlds' ? Box : s.format === 'pixel' ? Grid3X3 : Shapes;
          return (
            <div className={'history-entry' + (p.currentSessionId === s.id ? ' selected' : '')} key={s.id}>
              <button onClick={() => p.onSelectSession(s)} title={s.title}>
                <Icon />
                <span>
                  <b>{s.title}</b>
                  <small>
                    {new Date(s.updatedAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}{' '}
                    · {count} {count === 1 ? 'version' : 'versions'}
                  </small>
                </span>
              </button>
              <button
                title="Delete project"
                onClick={(e) => {
                  if (window.confirm('Delete “' + s.title + '” and all its versions?'))
                    p.onDeleteSession(s.id, e);
                }}
              >
                <Trash2 />
              </button>
            </div>
          );
        })}
        {!results.length && (
          <p>
            {query
              ? 'No matching projects.'
              : 'Your projects will appear here when you generate a scene in this browser.'}
          </p>
        )}
      </div>
      <div className="history-footer">
        <span>Saved in this browser</span>
        <button
          className="primary"
          onClick={() => {
            p.onToggle();
            p.onNewScene();
          }}
        >
          <Plus />
          New project
        </button>
      </div>
    </aside>
  );
}
