import React, { useCallback, useEffect, useRef } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { Plus, Trash2, Terminal as TerminalIcon } from 'lucide-react';
import { useIdeStore } from '../../store/ideStore';
import { backend } from '../../services/backend';

interface ManagedTerm {
  xterm: XTerm;
  fit: FitAddon;
  container: HTMLDivElement;
  simBuffer?: string;
}

export const TerminalPane: React.FC = () => {
  const hostRef = useRef<HTMLDivElement>(null);
  const termsRef = useRef<Map<string, ManagedTerm>>(new Map());
  const spawningRef = useRef(false);
  const initializedRef = useRef(false);

  const workspacePath = useIdeStore((s) => s.workspacePath);
  const terminals = useIdeStore((s) => s.terminals);
  const activeTerminalId = useIdeStore((s) => s.activeTerminalId);
  const panelVisible = useIdeStore((s) => s.panelVisible);
  const activePanelTab = useIdeStore((s) => s.activePanelTab);
  const addTerminalSession = useIdeStore((s) => s.addTerminalSession);
  const removeTerminalSession = useIdeStore((s) => s.removeTerminalSession);
  const setActiveTerminalId = useIdeStore((s) => s.setActiveTerminalId);
  const fontSize = useIdeStore((s) => s.settings.terminalFontSize);

  const isTerminalVisible = panelVisible && activePanelTab === 'terminal';

  const spawnTerminal = useCallback(async () => {
    if (spawningRef.current || !hostRef.current) return;
    spawningRef.current = true;

    try {
      const cwd = useIdeStore.getState().workspacePath || '.';

      // Create DOM container & XTerm FIRST so FitAddon computes true cols/rows for ConPTY
      const div = document.createElement('div');
      div.className = 'w-full h-full';
      hostRef.current.appendChild(div);

      const xterm = new XTerm({
        cursorBlink: true,
        cursorStyle: 'bar',
        fontSize: useIdeStore.getState().settings.terminalFontSize,
        lineHeight: 1.35,
        fontFamily: '"JetBrains Mono", ui-monospace, Consolas, monospace',
        convertEol: false,
        windowsPty: {
          backend: 'conpty',
        },
        theme: {
          background: '#111115',
          foreground: '#e4e4e9',
          cursor: '#d4d4dc',
          cursorAccent: '#111115',
          selectionBackground: 'rgba(147, 197, 253, 0.25)',
          black: '#18181f',
          brightBlack: '#5c6070',
          red: '#f5a3b7',
          brightRed: '#fca5a5',
          green: '#a7e3b8',
          brightGreen: '#bbf7d0',
          yellow: '#fcd38d',
          brightYellow: '#fde68a',
          blue: '#93c5fd',
          brightBlue: '#bfdbfe',
          magenta: '#c4b5fd',
          brightMagenta: '#ddd6fe',
          cyan: '#99e2e8',
          brightCyan: '#bae6fd',
          white: '#e4e4e9',
          brightWhite: '#f4f4f7',
        },
      });

      const fit = new FitAddon();
      xterm.loadAddon(fit);
      xterm.loadAddon(new WebLinksAddon());
      xterm.open(div);

      let cols = 100;
      let rows = 24;
      try {
        fit.fit();
        if (xterm.cols >= 20 && xterm.rows >= 4) {
          cols = xterm.cols;
          rows = xterm.rows;
        }
      } catch {
        // Fallback to 100x24
      }

      const created = await backend.createTerminal(cwd, cols, rows);
      const id = created.id;

      const managed: ManagedTerm = { xterm, fit, container: div, simBuffer: '' };
      termsRef.current.set(id, managed);

      if (backend.isNative()) {
        xterm.onData((data) => {
          backend.writeTerminal(id, data).catch(() => {});
        });
      } else {
        xterm.writeln('\x1b[1;37mNullspace Terminal\x1b[0m \x1b[90m(browser preview)\x1b[0m');
        xterm.writeln('\x1b[90mLaunch with "pnpm.cmd tauri:dev" for full native Rust PTY shell.\x1b[0m');
        xterm.write('\r\n\x1b[34mnullspace\x1b[0m \x1b[90m❯\x1b[0m ');
        xterm.onData((data) => {
          if (data === '\r') {
            const cmd = (managed.simBuffer || '').trim();
            managed.simBuffer = '';
            xterm.write('\r\n');
            if (cmd === 'clear' || cmd === 'cls') {
              xterm.clear();
            } else if (cmd === 'help') {
              xterm.writeln('Available commands: help, ls, pwd, clear, whoami, version');
            } else if (cmd === 'pwd') {
              xterm.writeln(cwd);
            } else if (cmd === 'whoami') {
              xterm.writeln('nullspace-developer');
            } else if (cmd === 'version') {
              xterm.writeln('Nullspace IDE v0.1.0 (Monaco + TypeScript + Rust + Tailwind)');
            } else if (cmd === 'ls') {
              const files = useIdeStore.getState().fileTree.map((f) => (f.isDir ? `${f.name}/` : f.name));
              xterm.writeln(files.join('   '));
            } else if (cmd) {
              xterm.writeln(`nullsh: command simulated in browser preview: ${cmd}`);
            }
            xterm.write('\x1b[34mnullspace\x1b[0m \x1b[90m❯\x1b[0m ');
          } else if (data === '\x7f') {
            if (managed.simBuffer && managed.simBuffer.length > 0) {
              managed.simBuffer = managed.simBuffer.slice(0, -1);
              xterm.write('\b \b');
            }
          } else {
            managed.simBuffer = (managed.simBuffer || '') + data;
            xterm.write(data);
          }
        });
      }

      addTerminalSession({
        id,
        name: created.shell,
        shell: created.shell,
        cwd,
      });
    } finally {
      spawningRef.current = false;
    }
  }, [addTerminalSession]);

  const killTerminal = async (id: string) => {
    const entry = termsRef.current.get(id);
    if (entry) {
      entry.xterm.dispose();
      entry.container.remove();
      termsRef.current.delete(id);
    }
    await backend.closeTerminal(id).catch(() => {});
    removeTerminalSession(id);
  };

  // Subscribe to Rust PTY output & exit events with StrictMode-safe cancellation
  useEffect(() => {
    let disposed = false;
    let unlistenOut: (() => void) | null = null;
    let unlistenExit: (() => void) | null = null;

    backend
      .onTerminalOutput(({ id, data }) => {
        if (disposed) return;
        const t = termsRef.current.get(id);
        if (t) t.xterm.write(data);
      })
      .then((fn) => {
        if (disposed) fn();
        else unlistenOut = fn;
      });

    backend
      .onTerminalExit(({ id }) => {
        if (disposed) return;
        const t = termsRef.current.get(id);
        if (t) t.xterm.writeln('\r\n\x1b[90m[Process exited]\x1b[0m');
      })
      .then((fn) => {
        if (disposed) fn();
        else unlistenExit = fn;
      });

    return () => {
      disposed = true;
      unlistenOut?.();
      unlistenExit?.();
    };
  }, []);

  // Spawn initial terminal once visible (and after workspacePath loads)
  useEffect(() => {
    if (!isTerminalVisible) return;
    if (initializedRef.current || terminals.length > 0) return;
    initializedRef.current = true;
    spawnTerminal();
  }, [isTerminalVisible, terminals.length, workspacePath, spawnTerminal]);

  // Toggle visible terminal DOM & fit size cleanly
  useEffect(() => {
    if (!isTerminalVisible) return;
    for (const [id, entry] of termsRef.current.entries()) {
      if (id === activeTerminalId) {
        entry.container.classList.remove('hidden');
        requestAnimationFrame(() => {
          try {
            entry.fit.fit();
            entry.xterm.focus();
            if (entry.xterm.cols >= 10 && entry.xterm.rows >= 2) {
              backend.resizeTerminal(id, entry.xterm.cols, entry.xterm.rows).catch(() => {});
            }
          } catch {
            // ignore
          }
        });
      } else {
        entry.container.classList.add('hidden');
      }
    }
  }, [activeTerminalId, terminals, isTerminalVisible]);

  // Update terminal font size live
  useEffect(() => {
    for (const [id, entry] of termsRef.current.entries()) {
      entry.xterm.options.fontSize = fontSize;
      if (id === activeTerminalId && isTerminalVisible) {
        try {
          entry.fit.fit();
          backend.resizeTerminal(id, entry.xterm.cols, entry.xterm.rows).catch(() => {});
        } catch {
          // ignore
        }
      }
    }
  }, [fontSize, activeTerminalId, isTerminalVisible]);

  // Debounced resize observer to avoid flooding ConPTY resize calls
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    let timer: number | null = null;
    const ro = new ResizeObserver(() => {
      if (!isTerminalVisible || !activeTerminalId) return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const entry = termsRef.current.get(activeTerminalId);
        if (!entry) return;
        try {
          entry.fit.fit();
          if (entry.xterm.cols >= 10 && entry.xterm.rows >= 2) {
            backend.resizeTerminal(activeTerminalId, entry.xterm.cols, entry.xterm.rows).catch(() => {});
          }
        } catch {
          // ignore
        }
      }, 60);
    });
    ro.observe(el);
    return () => {
      if (timer) window.clearTimeout(timer);
      ro.disconnect();
    };
  }, [activeTerminalId, isTerminalVisible]);

  return (
    <div className="w-full h-full flex bg-[#111115]">
      <div ref={hostRef} className="flex-1 min-w-0 h-full px-3 py-2 overflow-hidden bg-[#111115]" />

      {/* Right terminal instances sidebar */}
      <div className="w-40 border-l border-[#22222a] bg-[#0e0e12] flex flex-col shrink-0">
        <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-[#22222a]">
          <span className="text-[10px] uppercase tracking-wider text-zinc-500">Terminals</span>
          <button
            onClick={spawnTerminal}
            title="New Terminal"
            className="p-0.5 text-zinc-400 hover:text-zinc-100 cursor-pointer rounded hover:bg-[#1e1e26]"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto py-1">
          {terminals.map((t, idx) => (
            <div
              key={t.id}
              onClick={() => setActiveTerminalId(t.id)}
              className={`group flex items-center justify-between px-2.5 py-1 text-xs cursor-pointer ${
                t.id === activeTerminalId
                  ? 'bg-[#1f1f27] text-zinc-100'
                  : 'text-zinc-500 hover:bg-[#17171d] hover:text-zinc-200'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                <TerminalIcon className="w-3 h-3 shrink-0" />
                <span className="truncate font-mono text-[11px]">
                  {t.name} #{idx + 1}
                </span>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  killTerminal(t.id);
                }}
                title="Kill Terminal"
                className="opacity-0 group-hover:opacity-100 hover:text-zinc-100"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
