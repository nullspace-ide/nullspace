import React, { useEffect, useRef, useState } from 'react';
import * as monaco from 'monaco-editor';
import { Columns2, Rows2 } from 'lucide-react';
import { useIdeStore } from '../../store/ideStore';
import type { EditorTab } from '../../types/ide';

interface Props {
  tab: EditorTab;
}

export const MonacoDiffPane: React.FC<Props> = ({ tab }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const diffRef = useRef<monaco.editor.IStandaloneDiffEditor | null>(null);
  const [sideBySide, setSideBySide] = useState(true);
  const settings = useIdeStore((s) => s.settings);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const diffEditor = monaco.editor.createDiffEditor(el, {
      theme: settings.theme,
      fontSize: settings.fontSize,
      fontFamily: settings.fontFamily,
      lineHeight: settings.lineHeight,
      automaticLayout: true,
      readOnly: true,
      renderSideBySide: sideBySide,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      originalEditable: false,
    });

    const originalModel = monaco.editor.createModel(tab.originalContent || '', tab.language);
    const modifiedModel = monaco.editor.createModel(tab.content || '', tab.language);
    diffEditor.setModel({ original: originalModel, modified: modifiedModel });
    diffRef.current = diffEditor;

    return () => {
      diffEditor.dispose();
      originalModel.dispose();
      modifiedModel.dispose();
      diffRef.current = null;
    };
  }, [tab.id, tab.originalContent, tab.content, tab.language, settings.theme, settings.fontSize, settings.fontFamily, settings.lineHeight, sideBySide]);

  return (
    <div className="flex flex-col w-full h-full bg-[#121215]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#0f0f13] border-b border-[#22222a] text-xs text-zinc-400">
        <span className="font-mono truncate text-zinc-200">{tab.diffTitle || tab.title}</span>
        <button
          onClick={() => setSideBySide((v) => !v)}
          className="flex items-center gap-1.5 px-2 py-0.5 border border-zinc-800 hover:border-zinc-500 hover:text-white rounded text-[11px] transition-colors cursor-pointer"
        >
          {sideBySide ? <Rows2 className="w-3.5 h-3.5" /> : <Columns2 className="w-3.5 h-3.5" />}
          {sideBySide ? 'Inline View' : 'Side-by-Side'}
        </button>
      </div>
      <div ref={containerRef} className="flex-1 min-h-0" />
    </div>
  );
};
