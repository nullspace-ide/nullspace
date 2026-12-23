import React, { useMemo, useState } from 'react';
import { Braces, StickyNote, X } from 'lucide-react';
import { useIdeStore, extractOutlineSymbols } from '../../store/ideStore';
import { revealInActiveEditor } from '../editor/editorRegistry';

export const SecondarySidebar: React.FC = () => {
  const visible = useIdeStore((s) => s.secondarySidebarVisible);
  const width = useIdeStore((s) => s.secondarySidebarWidth);
  const toggleSecondarySidebar = useIdeStore((s) => s.toggleSecondarySidebar);
  const editorGroups = useIdeStore((s) => s.editorGroups);
  const activeGroupId = useIdeStore((s) => s.activeGroupId);

  const [tab, setTab] = useState<'outline' | 'notes'>('outline');
  const [notes, setNotes] = useState(
    () => localStorage.getItem('nullspace_scratchpad') || '// Nullspace Scratchpad\n',
  );

  const activeGroup = editorGroups.find((g) => g.id === activeGroupId) || editorGroups[0];
  const activeTab = activeGroup?.tabs.find((t) => t.id === activeGroup.activeTabId) || null;

  const symbols = useMemo(() => {
    if (!activeTab || activeTab.kind !== 'file') return [];
    return extractOutlineSymbols(activeTab.content, activeTab.language);
  }, [activeTab]);

  if (!visible) return null;

  return (
    <div
      style={{ width }}
      className="h-full shrink-0 bg-[#0f0f13] border-l border-[#22222a] flex flex-col select-none"
    >
      <div className="h-8 px-2 flex items-center justify-between border-b border-zinc-900 shrink-0">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setTab('outline')}
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] uppercase tracking-wider cursor-pointer ${
              tab === 'outline' ? 'text-white bg-zinc-900' : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <Braces className="w-3 h-3" /> Outline
          </button>
          <button
            onClick={() => setTab('notes')}
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] uppercase tracking-wider cursor-pointer ${
              tab === 'notes' ? 'text-white bg-zinc-900' : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <StickyNote className="w-3 h-3" /> Notes
          </button>
        </div>
        <button
          onClick={toggleSecondarySidebar}
          className="p-1 text-zinc-500 hover:text-white cursor-pointer"
          title="Close Secondary Sidebar"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {tab === 'outline' ? (
        <div className="flex-1 overflow-y-auto py-1">
          {symbols.length === 0 ? (
            <div className="p-4 text-xs text-zinc-600">
              No symbols detected in the active file.
            </div>
          ) : (
            symbols.map((s, idx) => (
              <button
                key={`${s.name}-${s.line}-${idx}`}
                onClick={() => revealInActiveEditor(s.line, 1)}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-900 hover:text-white text-left cursor-pointer"
              >
                <span className="text-[9px] font-mono uppercase px-1 py-0.2 bg-zinc-900 border border-zinc-800 rounded text-zinc-400">
                  {s.kind.slice(0, 3)}
                </span>
                <span className="truncate">{s.name}</span>
                <span className="ml-auto text-[10px] font-mono text-zinc-600">Ln {s.line}</span>
              </button>
            ))
          )}
        </div>
      ) : (
        <textarea
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            localStorage.setItem('nullspace_scratchpad', e.target.value);
          }}
          className="flex-1 w-full bg-black text-zinc-200 p-3 text-xs font-mono outline-none resize-none select-text"
          placeholder="Workspace scratchpad notes..."
        />
      )}
    </div>
  );
};
