import React, { useState } from 'react';
import {
  X,
  Trash2,
  AlertCircle,
  AlertTriangle,
  Info,
  ChevronRight,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { useIdeStore } from '../../store/ideStore';
import type { BottomPanelTab } from '../../types/ide';
import { TerminalPane } from './TerminalPane';

export const BottomPanel: React.FC = () => {
  const panelVisible = useIdeStore((s) => s.panelVisible);
  const panelHeight = useIdeStore((s) => s.panelHeight);
  const setPanelHeight = useIdeStore((s) => s.setPanelHeight);
  const activePanelTab = useIdeStore((s) => s.activePanelTab);
  const setActivePanelTab = useIdeStore((s) => s.setActivePanelTab);
  const togglePanel = useIdeStore((s) => s.togglePanel);

  const diagnostics = useIdeStore((s) => s.diagnostics);
  const outputLogs = useIdeStore((s) => s.outputLogs);
  const selectedOutputChannel = useIdeStore((s) => s.selectedOutputChannel);
  const setSelectedOutputChannel = useIdeStore((s) => s.setSelectedOutputChannel);
  const clearOutput = useIdeStore((s) => s.clearOutput);
  const openFile = useIdeStore((s) => s.openFile);

  const [maximized, setMaximized] = useState(false);
  const [replInput, setReplInput] = useState('');
  const [replHistory, setReplHistory] = useState<{ expr: string; result: string; isError?: boolean }[]>([]);

  if (!panelVisible) return null;

  const tabs: { id: BottomPanelTab; label: string; count?: number }[] = [
    { id: 'problems', label: 'Problems', count: diagnostics.length || undefined },
    { id: 'output', label: 'Output' },
    { id: 'debug-console', label: 'Debug Console' },
    { id: 'terminal', label: 'Terminal' },
    { id: 'ports', label: 'Ports' },
  ];

  const filteredOutput =
    selectedOutputChannel === 'All'
      ? outputLogs
      : outputLogs.filter((l) => l.channel === selectedOutputChannel);

  const handleReplSubmit = () => {
    const expr = replInput.trim();
    if (!expr) return;
    setReplInput('');
    try {
      const fn = new Function(`return (${expr})`);
      const val = fn();
      const formatted = typeof val === 'object' ? JSON.stringify(val, null, 2) : String(val);
      setReplHistory((prev) => [...prev, { expr, result: formatted }]);
    } catch (err) {
      setReplHistory((prev) => [...prev, { expr, result: String(err), isError: true }]);
    }
  };

  return (
    <div
      style={{ height: maximized ? '55vh' : panelHeight }}
      className="bg-[#111115] border-t border-[#22222a] flex flex-col shrink-0"
    >
      {/* Header bar */}
      <div className="h-8 px-3 bg-[#0e0e12] border-b border-[#22222a] flex items-center justify-between shrink-0 select-none">
        <div className="flex items-center gap-4 h-full">
          {tabs.map((t) => {
            const active = activePanelTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActivePanelTab(t.id)}
                className={`h-full flex items-center gap-1.5 text-[11px] uppercase tracking-wider relative cursor-pointer transition-colors ${
                  active ? 'text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span className="px-1.5 py-0.2 bg-[#2a2a36] text-zinc-200 rounded-full text-[9px] font-semibold">
                    {t.count}
                  </span>
                )}
                {active && <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-zinc-300" />}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {activePanelTab === 'output' && (
            <>
              <select
                value={selectedOutputChannel}
                onChange={(e) =>
                  setSelectedOutputChannel(
                    e.target.value as 'All' | 'Nullspace' | 'Git' | 'Tasks' | 'Runner',
                  )
                }
                className="bg-[#16161c] border border-[#2a2a34] rounded px-2 py-0.5 text-[11px] text-zinc-200 outline-none"
              >
                <option value="All">All Channels</option>
                <option value="Nullspace">Nullspace</option>
                <option value="Git">Git</option>
                <option value="Runner">Runner</option>
                <option value="Tasks">Tasks</option>
              </select>
              <button
                onClick={clearOutput}
                title="Clear Output"
                className="p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {activePanelTab === 'debug-console' && (
            <button
              onClick={() => setReplHistory([])}
              title="Clear Debug Console"
              className="p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={() => {
              setMaximized((m) => !m);
              if (maximized) setPanelHeight(240);
            }}
            title={maximized ? 'Restore Panel Size' : 'Maximize Panel Size'}
            className="p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
          >
            {maximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => togglePanel()}
            title="Close Panel (Ctrl+J)"
            className="p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-hidden relative">
        <div className={`w-full h-full ${activePanelTab === 'terminal' ? 'block' : 'hidden'}`}>
          <TerminalPane />
        </div>

        {activePanelTab === 'problems' && (
          <div className="w-full h-full overflow-y-auto p-2 font-mono text-xs select-text">
            {diagnostics.length === 0 ? (
              <div className="p-4 text-zinc-500">
                No problems have been detected in the open editors.
              </div>
            ) : (
              diagnostics.map((d) => (
                <button
                  key={d.id}
                  onClick={() => openFile(d.filePath, { line: d.line, column: d.column })}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 hover:bg-[#1c1c24] rounded text-left cursor-pointer"
                >
                  {d.severity === 'error' ? (
                    <AlertCircle className="w-3.5 h-3.5 text-[#f5a3b7] shrink-0" />
                  ) : d.severity === 'warning' ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-[#fcd38d] shrink-0" />
                  ) : (
                    <Info className="w-3.5 h-3.5 text-[#93c5fd] shrink-0" />
                  )}
                  <span className="text-zinc-200 truncate">{d.message}</span>
                  <span className="text-zinc-500 text-[11px] shrink-0">[{d.source}]</span>
                  <span className="ml-auto text-zinc-500 text-[11px] shrink-0">
                    {d.fileName}:{d.line}:{d.column}
                  </span>
                </button>
              ))
            )}
          </div>
        )}

        {activePanelTab === 'output' && (
          <div className="w-full h-full overflow-y-auto p-3 font-mono text-xs space-y-1 select-text">
            {filteredOutput.length === 0 ? (
              <div className="text-zinc-500">No output yet.</div>
            ) : (
              filteredOutput.map((log) => (
                <div key={log.id} className="whitespace-pre-wrap leading-relaxed">
                  <span className="text-zinc-600">[{log.timestamp}] </span>
                  <span className="text-zinc-400">[{log.channel}] </span>
                  <span
                    className={
                      log.level === 'error'
                        ? 'text-[#f5a3b7]'
                        : log.level === 'warn'
                          ? 'text-[#fcd38d]'
                          : 'text-zinc-200'
                    }
                  >
                    {log.text}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {activePanelTab === 'debug-console' && (
          <div className="w-full h-full flex flex-col font-mono text-xs select-text">
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {replHistory.length === 0 ? (
                <div className="text-zinc-500">
                  Evaluate JavaScript expressions directly in the Nullspace Debug Console.
                </div>
              ) : (
                replHistory.map((item, i) => (
                  <div key={i} className="space-y-0.5">
                    <div className="text-zinc-400">› {item.expr}</div>
                    <div className={item.isError ? 'text-[#f5a3b7] pl-3' : 'text-zinc-200 pl-3'}>
                      {item.result}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 border-t border-[#22222a] bg-[#0e0e12]">
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={replInput}
                onChange={(e) => setReplInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleReplSubmit()}
                placeholder="Evaluate expression (e.g. 2 ** 16, new Date().toISOString())..."
                className="flex-1 bg-transparent text-zinc-100 outline-none"
              />
            </div>
          </div>
        )}

        {activePanelTab === 'ports' && (
          <div className="w-full h-full p-4 text-xs text-zinc-500">
            <div className="border border-[#22222a] rounded overflow-hidden">
              <div className="grid grid-cols-3 bg-[#15151b] px-3 py-1.5 text-[11px] text-zinc-400 font-medium border-b border-[#22222a]">
                <span>Port</span>
                <span>Local Address</span>
                <span>Process</span>
              </div>
              <div className="grid grid-cols-3 px-3 py-2 font-mono text-[11px] text-zinc-300">
                <span>1420</span>
                <span>http://localhost:1420</span>
                <span>Nullspace Workbench (Vite)</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
