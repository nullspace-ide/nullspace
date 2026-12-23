import React, { useState } from 'react';
import { Play, Terminal, Trash2, CircleDot } from 'lucide-react';
import { useIdeStore } from '../../store/ideStore';

export const DebugView: React.FC = () => {
  const runActiveFile = useIdeStore((s) => s.runActiveFile);
  const runCustomTask = useIdeStore((s) => s.runCustomTask);
  const breakpoints = useIdeStore((s) => s.breakpoints);
  const clearBreakpoints = useIdeStore((s) => s.clearBreakpoints);
  const openFile = useIdeStore((s) => s.openFile);

  const [customCmd, setCustomCmd] = useState('cargo check');

  const quickTasks = [
    { label: 'Run Active File', cmd: '__active__' },
    { label: 'Cargo Check (Rust)', cmd: 'cargo check' },
    { label: 'Cargo Test (Rust)', cmd: 'cargo test' },
    { label: 'TypeScript Typecheck', cmd: 'npx tsc --noEmit' },
    { label: 'Git Status', cmd: 'git status' },
  ];

  return (
    <div className="h-full flex flex-col bg-[#0f0f13] text-zinc-200 select-none">
      <div className="h-8 px-3 flex items-center justify-between border-b border-[#22222a] shrink-0">
        <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
          Run and Debug
        </span>
      </div>

      <div className="p-3 space-y-4 overflow-y-auto flex-1">
        <button
          onClick={runActiveFile}
          className="w-full flex items-center justify-center gap-2 py-2 bg-white text-black font-medium text-xs rounded hover:bg-zinc-200 transition-colors cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 fill-black" /> Run Active File (F5)
        </button>

        {/* Custom command runner */}
        <div className="space-y-1.5">
          <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
            Quick Task Runner
          </div>
          <div className="flex gap-1">
            <input
              type="text"
              value={customCmd}
              onChange={(e) => setCustomCmd(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && customCmd.trim() && runCustomTask(customCmd)}
              placeholder="Command to run..."
              className="flex-1 bg-black border border-zinc-800 focus:border-white rounded px-2 py-1 text-xs text-white font-mono outline-none"
            />
            <button
              onClick={() => customCmd.trim() && runCustomTask(customCmd)}
              className="px-2.5 bg-zinc-900 border border-zinc-800 hover:bg-white hover:text-black rounded text-xs cursor-pointer transition-colors"
              title="Execute Command"
            >
              <Terminal className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1 pt-1">
            {quickTasks.map((t) => (
              <button
                key={t.label}
                onClick={() => (t.cmd === '__active__' ? runActiveFile() : runCustomTask(t.cmd))}
                className="w-full flex items-center justify-between px-2.5 py-1.5 bg-[#0a0a0d] border border-zinc-900 hover:border-zinc-600 rounded text-xs text-zinc-300 hover:text-white cursor-pointer"
              >
                <span>{t.label}</span>
                <Play className="w-3 h-3 text-zinc-500" />
              </button>
            ))}
          </div>
        </div>

        {/* Breakpoints synced with Monaco glyph margin */}
        <div className="space-y-1.5 pt-2 border-t border-zinc-900">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
              Breakpoints ({breakpoints.length})
            </span>
            {breakpoints.length > 0 && (
              <button
                onClick={clearBreakpoints}
                title="Remove All Breakpoints"
                className="text-zinc-500 hover:text-white cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {breakpoints.length === 0 ? (
            <p className="text-[11px] text-zinc-600">
              Click the left gutter margin of any line in Monaco to toggle a breakpoint.
            </p>
          ) : (
            <div className="space-y-1">
              {breakpoints.map((bp) => (
                <button
                  key={bp.id}
                  onClick={() => openFile(bp.filePath, { line: bp.line })}
                  className="w-full flex items-center gap-2 px-2 py-1 hover:bg-zinc-900 rounded text-xs text-left cursor-pointer"
                >
                  <CircleDot className="w-3.5 h-3.5 text-white shrink-0" />
                  <span className="truncate text-zinc-200">{bp.fileName}</span>
                  <span className="ml-auto font-mono text-[10px] text-zinc-500">Ln {bp.line}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
