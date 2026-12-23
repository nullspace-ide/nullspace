import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Command,
  FileCode2,
  Braces,
  Hash,
  Palette,
  GitBranch,
  Plus,
} from 'lucide-react';
import { useIdeStore, basename, extractOutlineSymbols } from '../../store/ideStore';
import { useAgentStore } from '../../store/agentStore';
import { backend } from '../../services/backend';
import { formatActiveDocument, revealInActiveEditor, runEditorAction } from '../editor/editorRegistry';
import type { NullspaceThemeId } from '../../monaco/setup';

interface PaletteOption {
  id: string;
  label: string;
  detail?: string;
  shortcut?: string;
  icon: React.ReactNode;
  run: () => void | Promise<void>;
}

export const CommandPalette: React.FC = () => {
  const paletteOpen = useIdeStore((s) => s.paletteOpen);
  const paletteMode = useIdeStore((s) => s.paletteMode);
  const closePalette = useIdeStore((s) => s.closePalette);

  const workspacePath = useIdeStore((s) => s.workspacePath);
  const allWorkspaceFiles = useIdeStore((s) => s.allWorkspaceFiles);
  const gitBranches = useIdeStore((s) => s.gitBranches);
  const gitStatus = useIdeStore((s) => s.gitStatus);
  const settings = useIdeStore((s) => s.settings);

  const openFile = useIdeStore((s) => s.openFile);
  const openNewUntitledFile = useIdeStore((s) => s.openNewUntitledFile);
  const openWorkspaceFolder = useIdeStore((s) => s.openWorkspaceFolder);
  const saveActiveFile = useIdeStore((s) => s.saveActiveFile);
  const saveAllFiles = useIdeStore((s) => s.saveAllFiles);
  const splitEditorRight = useIdeStore((s) => s.splitEditorRight);
  const toggleSidebar = useIdeStore((s) => s.toggleSidebar);
  const toggleSecondarySidebar = useIdeStore((s) => s.toggleSecondarySidebar);
  const togglePanel = useIdeStore((s) => s.togglePanel);
  const toggleZenMode = useIdeStore((s) => s.toggleZenMode);
  const openSettingsTab = useIdeStore((s) => s.openSettingsTab);
  const openSettingsJsonTab = useIdeStore((s) => s.openSettingsJsonTab);
  const openKeybindingsTab = useIdeStore((s) => s.openKeybindingsTab);
  const openWelcomeTab = useIdeStore((s) => s.openWelcomeTab);
  const openMarkdownPreview = useIdeStore((s) => s.openMarkdownPreview);
  const runActiveFile = useIdeStore((s) => s.runActiveFile);
  const updateSettings = useIdeStore((s) => s.updateSettings);
  const setActiveView = useIdeStore((s) => s.setActiveView);
  const checkoutGitBranch = useIdeStore((s) => s.checkoutGitBranch);
  const openInputModal = useIdeStore((s) => s.openInputModal);
  const getActiveTab = useIdeStore((s) => s.getActiveTab);

  const [input, setInput] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!paletteOpen) return;
    const prefix =
      paletteMode === 'commands'
        ? '>'
        : paletteMode === 'symbols'
          ? '@'
          : paletteMode === 'goto-line'
            ? ':'
            : '';
    setInput(prefix);
    setSelectedIndex(0);
    setTimeout(() => inputRef.current?.focus(), 10);
  }, [paletteOpen, paletteMode]);

  const commands: PaletteOption[] = useMemo(
    () => [
      {
        id: 'cmd-new-file',
        label: 'File: New Untitled Text File',
        shortcut: 'Ctrl+N',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: openNewUntitledFile,
      },
      {
        id: 'cmd-open-file',
        label: 'File: Open File...',
        shortcut: 'Ctrl+O',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: async () => {
          const p = await backend.pickFile();
          if (p) await openFile(p);
        },
      },
      {
        id: 'cmd-open-folder',
        label: 'File: Open Folder...',
        shortcut: 'Ctrl+K Ctrl+O',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: () => openWorkspaceFolder(),
      },
      {
        id: 'cmd-save',
        label: 'File: Save',
        shortcut: 'Ctrl+S',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: saveActiveFile,
      },
      {
        id: 'cmd-save-all',
        label: 'File: Save All',
        shortcut: 'Ctrl+Shift+S',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: saveAllFiles,
      },
      {
        id: 'cmd-format',
        label: 'Format Document',
        shortcut: 'Shift+Alt+F',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: formatActiveDocument,
      },
      {
        id: 'cmd-split',
        label: 'View: Split Editor Right',
        shortcut: 'Ctrl+\\',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: splitEditorRight,
      },
      {
        id: 'cmd-toggle-sidebar',
        label: 'View: Toggle Primary Side Bar',
        shortcut: 'Ctrl+B',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: toggleSidebar,
      },
      {
        id: 'cmd-toggle-secondary',
        label: 'View: Toggle Secondary Side Bar (Outline & Notes)',
        shortcut: 'Ctrl+Alt+B',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: toggleSecondarySidebar,
      },
      {
        id: 'cmd-toggle-agent',
        label: 'Agent: Toggle Local AI Agent (Ollama)',
        shortcut: 'Ctrl+I',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: () => useAgentStore.getState().toggleOpen(),
      },
      {
        id: 'cmd-toggle-terminal',
        label: 'Terminal: Toggle Integrated Terminal',
        shortcut: 'Ctrl+`',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: () => togglePanel('terminal'),
      },
      {
        id: 'cmd-problems',
        label: 'View: Toggle Problems Panel',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: () => togglePanel('problems'),
      },
      {
        id: 'cmd-output',
        label: 'View: Toggle Output Panel',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: () => togglePanel('output'),
      },
      {
        id: 'cmd-zen',
        label: 'View: Toggle Zen Mode',
        shortcut: 'Ctrl+K Z',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: toggleZenMode,
      },
      {
        id: 'cmd-wrap',
        label: 'View: Toggle Word Wrap',
        shortcut: 'Alt+Z',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: () => updateSettings({ wordWrap: settings.wordWrap === 'on' ? 'off' : 'on' }),
      },
      {
        id: 'cmd-minimap',
        label: 'View: Toggle Minimap',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: () => updateSettings({ minimap: !settings.minimap }),
      },
      {
        id: 'cmd-md-preview',
        label: 'Markdown: Open Preview to the Side',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: () => openMarkdownPreview(),
      },
      {
        id: 'cmd-run-file',
        label: 'Run: Run Active File',
        shortcut: 'F5',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: runActiveFile,
      },
      {
        id: 'cmd-settings',
        label: 'Preferences: Open Settings (UI)',
        shortcut: 'Ctrl+,',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: openSettingsTab,
      },
      {
        id: 'cmd-settings-json',
        label: 'Preferences: Open User Settings (JSON)',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: openSettingsJsonTab,
      },
      {
        id: 'cmd-keybindings',
        label: 'Preferences: Open Keyboard Shortcuts',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: openKeybindingsTab,
      },
      {
        id: 'cmd-welcome',
        label: 'Help: Welcome',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: openWelcomeTab,
      },
      {
        id: 'cmd-search',
        label: 'Search: Find in Files',
        shortcut: 'Ctrl+Shift+F',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: () => setActiveView('search'),
      },
      {
        id: 'cmd-fold-all',
        label: 'Editor: Fold All',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: () => runEditorAction('editor.foldAll'),
      },
      {
        id: 'cmd-unfold-all',
        label: 'Editor: Unfold All',
        icon: <Command className="w-3.5 h-3.5 text-zinc-400" />,
        run: () => runEditorAction('editor.unfoldAll'),
      },
    ],
    [
      openNewUntitledFile,
      openFile,
      openWorkspaceFolder,
      saveActiveFile,
      saveAllFiles,
      splitEditorRight,
      toggleSidebar,
      toggleSecondarySidebar,
      togglePanel,
      toggleZenMode,
      updateSettings,
      settings.wordWrap,
      settings.minimap,
      openMarkdownPreview,
      runActiveFile,
      openSettingsTab,
      openSettingsJsonTab,
      openKeybindingsTab,
      openWelcomeTab,
      setActiveView,
    ],
  );

  const options: PaletteOption[] = useMemo(() => {
    if (!paletteOpen) return [];

    if (paletteMode === 'themes') {
      const themes: { id: NullspaceThemeId; name: string; desc: string }[] = [
        { id: 'nullspace-cozy', name: 'Nullspace Cozy', desc: 'Warm Charcoal + Soft White + Rich Syntax' },
        { id: 'nullspace-obsidian', name: 'Nullspace Obsidian', desc: 'Deep Slate + Soft White + Rich Syntax' },
        { id: 'nullspace-void', name: 'Nullspace Void', desc: 'Ultra Dark + Rich Syntax' },
        { id: 'nullspace-hc', name: 'Nullspace High Contrast', desc: 'Maximum Monochrome Contrast' },
      ];
      return themes
        .filter((t) => !input || t.name.toLowerCase().includes(input.toLowerCase()))
        .map((t) => ({
          id: t.id,
          label: t.name,
          detail: settings.theme === t.id ? `${t.desc} (Active)` : t.desc,
          icon: <Palette className="w-3.5 h-3.5 text-white" />,
          run: () => updateSettings({ theme: t.id }),
        }));
    }

    if (paletteMode === 'branches') {
      const q = input.trim().toLowerCase();
      const list: PaletteOption[] = [
        {
          id: 'branch-create',
          label: 'Create new branch...',
          icon: <Plus className="w-3.5 h-3.5 text-white" />,
          run: () =>
            openInputModal({
              title: 'Create Git Branch',
              placeholder: 'e.g. feat/new-module',
              confirmLabel: 'Create & Checkout',
              onConfirm: (name) => {
                if (name.trim()) return checkoutGitBranch(name.trim(), true);
              },
            }),
        },
        ...gitBranches
          .filter((b) => !q || b.toLowerCase().includes(q))
          .map((b) => ({
            id: `branch-${b}`,
            label: b,
            detail: b === gitStatus.branch ? 'Current branch' : 'Local branch',
            icon: <GitBranch className="w-3.5 h-3.5 text-zinc-400" />,
            run: () => checkoutGitBranch(b, false),
          })),
      ];
      return list;
    }

    // Prefix-driven modes (just like VS Code!)
    if (input.startsWith('>')) {
      const q = input.slice(1).trim().toLowerCase();
      return commands.filter((c) => !q || c.label.toLowerCase().includes(q));
    }

    if (input.startsWith(':')) {
      const num = parseInt(input.slice(1).trim(), 10);
      if (!Number.isNaN(num) && num > 0) {
        return [
          {
            id: `goto-${num}`,
            label: `Go to Line ${num}`,
            icon: <Hash className="w-3.5 h-3.5 text-white" />,
            run: () => revealInActiveEditor(num, 1),
          },
        ];
      }
      return [
        {
          id: 'goto-hint',
          label: 'Type a line number to jump to (e.g. :42)',
          icon: <Hash className="w-3.5 h-3.5 text-zinc-500" />,
          run: () => {},
        },
      ];
    }

    if (input.startsWith('@')) {
      const q = input.slice(1).trim().toLowerCase();
      const active = getActiveTab();
      if (!active || active.tab.kind !== 'file') return [];
      const syms = extractOutlineSymbols(active.tab.content, active.tab.language);
      return syms
        .filter((s) => !q || s.name.toLowerCase().includes(q))
        .map((s, idx) => ({
          id: `sym-${idx}-${s.line}`,
          label: s.name,
          detail: `${s.kind} · Line ${s.line}`,
          icon: <Braces className="w-3.5 h-3.5 text-zinc-400" />,
          run: () => revealInActiveEditor(s.line, 1),
        }));
    }

    // Default: Quick Open Workspace Files
    const q = input.trim().toLowerCase();
    return allWorkspaceFiles
      .filter((f) => !q || f.toLowerCase().includes(q))
      .slice(0, 60)
      .map((fullPath) => {
        const rel = workspacePath
          ? fullPath.replace(workspacePath, '').replace(/^[\\/]+/, '')
          : fullPath;
        return {
          id: `file-${fullPath}`,
          label: basename(fullPath),
          detail: rel,
          icon: <FileCode2 className="w-3.5 h-3.5 text-zinc-400" />,
          run: () => openFile(fullPath),
        };
      });
  }, [
    paletteOpen,
    paletteMode,
    input,
    commands,
    allWorkspaceFiles,
    workspacePath,
    openFile,
    gitBranches,
    gitStatus.branch,
    checkoutGitBranch,
    openInputModal,
    settings.theme,
    updateSettings,
    getActiveTab,
  ]);

  if (!paletteOpen) return null;

  const executeSelected = async (opt?: PaletteOption) => {
    const target = opt || options[selectedIndex];
    closePalette();
    if (target) await target.run();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-start justify-center pt-12"
      onMouseDown={closePalette}
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#15151b] border border-[#2c2c38] rounded-lg shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-[#24242f]">
          <Search className="w-4 h-4 text-zinc-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                closePalette();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((i) => Math.min(options.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                executeSelected();
              }
            }}
            placeholder="Type file name, > for commands, @ for symbols, : for line..."
            className="flex-1 bg-transparent text-xs text-zinc-100 outline-none"
          />
        </div>

        <div className="max-h-80 overflow-y-auto py-1">
          {options.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-zinc-500">No matching results</div>
          ) : (
            options.map((opt, idx) => (
              <button
                key={opt.id}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => executeSelected(opt)}
                className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-left cursor-pointer ${
                  idx === selectedIndex
                    ? 'bg-[#262633] text-zinc-100'
                    : 'text-zinc-300 hover:bg-[#1c1c25]'
                }`}
              >
                <span>{opt.icon}</span>
                <span className="font-medium truncate">{opt.label}</span>
                {opt.detail && (
                  <span
                    className={`text-[11px] truncate ${
                      idx === selectedIndex ? 'text-zinc-400' : 'text-zinc-500'
                    }`}
                  >
                    {opt.detail}
                  </span>
                )}
                {opt.shortcut && (
                  <kbd
                    className={`ml-auto px-1.5 py-0.5 rounded text-[10px] shrink-0 ${
                      idx === selectedIndex
                        ? 'bg-[#1a1a23] border border-[#383848] text-zinc-200'
                        : 'bg-[#1a1a22] border border-[#272732] text-zinc-400'
                    }`}
                  >
                    {opt.shortcut}
                  </kbd>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
