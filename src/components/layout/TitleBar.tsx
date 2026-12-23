import React, { useEffect, useRef, useState } from 'react';
import {
  Minus,
  Square,
  X,
  Search,
  PanelLeft,
  PanelBottom,
  PanelRight,
  Copy,
  Bot,
} from 'lucide-react';
import { useIdeStore } from '../../store/ideStore';
import { useAgentStore } from '../../store/agentStore';
import { backend, windowApi } from '../../services/backend';
import { formatActiveDocument, runEditorAction } from '../editor/editorRegistry';

interface MenuItem {
  label?: string;
  shortcut?: string;
  divider?: boolean;
  action?: () => void;
}

export const TitleBar: React.FC = () => {
  const workspaceName = useIdeStore((s) => s.workspaceName);
  const sidebarVisible = useIdeStore((s) => s.sidebarVisible);
  const panelVisible = useIdeStore((s) => s.panelVisible);
  const secondarySidebarVisible = useIdeStore((s) => s.secondarySidebarVisible);
  const toggleSidebar = useIdeStore((s) => s.toggleSidebar);
  const togglePanel = useIdeStore((s) => s.togglePanel);
  const toggleSecondarySidebar = useIdeStore((s) => s.toggleSecondarySidebar);
  const openPalette = useIdeStore((s) => s.openPalette);
  const openNewUntitledFile = useIdeStore((s) => s.openNewUntitledFile);
  const openWorkspaceFolder = useIdeStore((s) => s.openWorkspaceFolder);
  const openFile = useIdeStore((s) => s.openFile);
  const saveActiveFile = useIdeStore((s) => s.saveActiveFile);
  const saveAllFiles = useIdeStore((s) => s.saveAllFiles);
  const splitEditorRight = useIdeStore((s) => s.splitEditorRight);
  const toggleZenMode = useIdeStore((s) => s.toggleZenMode);
  const openSettingsTab = useIdeStore((s) => s.openSettingsTab);
  const openKeybindingsTab = useIdeStore((s) => s.openKeybindingsTab);
  const openWelcomeTab = useIdeStore((s) => s.openWelcomeTab);
  const runActiveFile = useIdeStore((s) => s.runActiveFile);
  const updateSettings = useIdeStore((s) => s.updateSettings);
  const settings = useIdeStore((s) => s.settings);
  const setActiveView = useIdeStore((s) => s.setActiveView);
  const agentOpen = useAgentStore((s) => s.isOpen);
  const toggleAgent = useAgentStore((s) => s.toggleOpen);

  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', onDocClick);
    return () => window.removeEventListener('mousedown', onDocClick);
  }, []);

  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: 'New Text File', shortcut: 'Ctrl+N', action: openNewUntitledFile },
      {
        label: 'Open File...',
        shortcut: 'Ctrl+O',
        action: async () => {
          const p = await backend.pickFile();
          if (p) await openFile(p);
        },
      },
      { label: 'Open Folder...', shortcut: 'Ctrl+K Ctrl+O', action: () => openWorkspaceFolder() },
      { divider: true },
      { label: 'Save', shortcut: 'Ctrl+S', action: saveActiveFile },
      { label: 'Save All', shortcut: 'Ctrl+Shift+S', action: saveAllFiles },
      {
        label: settings.autoSave === 'afterDelay' ? '✓ Auto Save' : 'Auto Save',
        action: () =>
          updateSettings({ autoSave: settings.autoSave === 'afterDelay' ? 'off' : 'afterDelay' }),
      },
      { divider: true },
      { label: 'Preferences: Settings', shortcut: 'Ctrl+,', action: openSettingsTab },
      { label: 'Preferences: Keyboard Shortcuts', action: openKeybindingsTab },
      { label: 'Preferences: Color Theme', action: () => openPalette('themes') },
      { divider: true },
      { label: 'Exit', shortcut: 'Alt+F4', action: () => windowApi.close() },
    ],
    Edit: [
      { label: 'Undo', shortcut: 'Ctrl+Z', action: () => runEditorAction('undo') },
      { label: 'Redo', shortcut: 'Ctrl+Y', action: () => runEditorAction('redo') },
      { divider: true },
      { label: 'Find', shortcut: 'Ctrl+F', action: () => runEditorAction('actions.find') },
      {
        label: 'Replace',
        shortcut: 'Ctrl+H',
        action: () => runEditorAction('editor.action.startFindReplaceAction'),
      },
      { label: 'Find in Files', shortcut: 'Ctrl+Shift+F', action: () => setActiveView('search') },
      { divider: true },
      {
        label: 'Toggle Line Comment',
        shortcut: 'Ctrl+/',
        action: () => runEditorAction('editor.action.commentLine'),
      },
      { label: 'Format Document', shortcut: 'Shift+Alt+F', action: formatActiveDocument },
    ],
    Selection: [
      { label: 'Select All', shortcut: 'Ctrl+A', action: () => runEditorAction('editor.action.selectAll') },
      {
        label: 'Add Cursor Above',
        shortcut: 'Ctrl+Alt+Up',
        action: () => runEditorAction('editor.action.insertCursorAbove'),
      },
      {
        label: 'Add Cursor Below',
        shortcut: 'Ctrl+Alt+Down',
        action: () => runEditorAction('editor.action.insertCursorBelow'),
      },
      {
        label: 'Duplicate Line Down',
        shortcut: 'Shift+Alt+Down',
        action: () => runEditorAction('editor.action.copyLinesDownAction'),
      },
      {
        label: 'Select All Occurrences',
        shortcut: 'Ctrl+Shift+L',
        action: () => runEditorAction('editor.action.selectHighlights'),
      },
    ],
    View: [
      { label: 'Command Palette...', shortcut: 'Ctrl+Shift+P', action: () => openPalette('commands') },
      { divider: true },
      { label: 'Explorer', shortcut: 'Ctrl+Shift+E', action: () => setActiveView('explorer') },
      { label: 'Search', shortcut: 'Ctrl+Shift+F', action: () => setActiveView('search') },
      { label: 'Source Control', shortcut: 'Ctrl+Shift+G', action: () => setActiveView('git') },
      { label: 'Run and Debug', shortcut: 'Ctrl+Shift+D', action: () => setActiveView('debug') },
      { label: 'Extensions', shortcut: 'Ctrl+Shift+X', action: () => setActiveView('extensions') },
      { divider: true },
      { label: 'Toggle Primary Side Bar', shortcut: 'Ctrl+B', action: toggleSidebar },
      { label: 'Toggle Secondary Side Bar', shortcut: 'Ctrl+Alt+B', action: toggleSecondarySidebar },
      { label: 'Toggle Panel', shortcut: 'Ctrl+J', action: () => togglePanel() },
      { label: 'Split Editor Right', shortcut: 'Ctrl+\\', action: splitEditorRight },
      {
        label: settings.wordWrap === 'on' ? '✓ Word Wrap' : 'Word Wrap',
        shortcut: 'Alt+Z',
        action: () => updateSettings({ wordWrap: settings.wordWrap === 'on' ? 'off' : 'on' }),
      },
      {
        label: settings.minimap ? '✓ Minimap' : 'Minimap',
        action: () => updateSettings({ minimap: !settings.minimap }),
      },
      { label: 'Zen Mode', shortcut: 'Ctrl+K Z', action: toggleZenMode },
    ],
    Go: [
      { label: 'Go to File...', shortcut: 'Ctrl+P', action: () => openPalette('files') },
      { label: 'Go to Symbol in Editor...', shortcut: 'Ctrl+Shift+O', action: () => openPalette('symbols') },
      { label: 'Go to Line/Column...', shortcut: 'Ctrl+G', action: () => openPalette('goto-line') },
      { divider: true },
      {
        label: 'Go to Definition',
        shortcut: 'F12',
        action: () => runEditorAction('editor.action.revealDefinition'),
      },
      {
        label: 'Go to Next Problem',
        shortcut: 'F8',
        action: () => runEditorAction('editor.action.marker.next'),
      },
    ],
    Run: [
      { label: 'Run Active File', shortcut: 'F5', action: runActiveFile },
      { label: 'Open Run & Debug View', shortcut: 'Ctrl+Shift+D', action: () => setActiveView('debug') },
    ],
    Terminal: [
      { label: 'New / Toggle Terminal', shortcut: 'Ctrl+`', action: () => togglePanel('terminal') },
      { label: 'Show Output', action: () => togglePanel('output') },
      { label: 'Show Problems', action: () => togglePanel('problems') },
      { label: 'Show Debug Console', action: () => togglePanel('debug-console') },
    ],
    Help: [
      { label: 'Welcome', action: openWelcomeTab },
      { label: 'Keyboard Shortcuts Reference', action: openKeybindingsTab },
      { label: 'Show All Commands', shortcut: 'F1', action: () => openPalette('commands') },
    ],
  };

  const handleToggleMaximize = async () => {
    await windowApi.toggleMaximize();
    const max = await windowApi.isMaximized();
    setIsMaximized(max);
  };

  return (
    <header
      data-tauri-drag-region
      onDoubleClick={handleToggleMaximize}
      className="h-9 bg-[#0e0e12] border-b border-[#22222a] flex items-center justify-between px-2 shrink-0 select-none z-40"
    >
      {/* Left: Logo + Menus */}
      <div ref={menuRef} className="flex items-center gap-1 no-drag">
        <button
          onClick={openWelcomeTab}
          title="Nullspace"
          className="w-6 h-6 rounded-md overflow-hidden mr-1.5 border border-[#2a2a35] hover:border-zinc-500 transition-colors shrink-0 cursor-pointer"
        >
          <img src="/logo.png" alt="Nullspace" className="w-full h-full object-cover" />
        </button>

        {Object.entries(menus).map(([menuName, items]) => (
          <div key={menuName} className="relative">
            <button
              onClick={() => setOpenMenu(openMenu === menuName ? null : menuName)}
              onMouseEnter={() => openMenu && setOpenMenu(menuName)}
              className={`px-2 py-1 text-xs rounded transition-colors cursor-pointer ${
                openMenu === menuName
                  ? 'bg-[#22222c] text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#191920]'
              }`}
            >
              {menuName}
            </button>

            {openMenu === menuName && (
              <div className="absolute left-0 top-full mt-1 w-64 bg-[#16161c] border border-[#2a2a35] rounded-md shadow-xl py-1 z-50">
                {items.map((item, idx) =>
                  item.divider ? (
                    <div key={`div-${idx}`} className="my-1 border-t border-[#24242e]" />
                  ) : (
                    <button
                      key={item.label}
                      onClick={() => {
                        setOpenMenu(null);
                        item.action?.();
                      }}
                      className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-zinc-200 hover:bg-[#252532] hover:text-zinc-100 transition-colors cursor-pointer"
                    >
                      <span>{item.label}</span>
                      {item.shortcut && (
                        <span className="text-[10px] opacity-55">{item.shortcut}</span>
                      )}
                    </button>
                  ),
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Center: Command Center / Quick Open Pill */}
      <button
        onClick={() => openPalette('files')}
        className="no-drag flex items-center justify-center gap-2 h-6 w-full max-w-md mx-4 px-3 bg-[#16161c] border border-[#252530] hover:border-[#3a3a4a] rounded-md text-xs text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
        title="Quick Open File (Ctrl+P) or Command Palette (Ctrl+Shift+P)"
      >
        <Search className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate text-[11px]">
          nullspace — {workspaceName.toLowerCase()}
        </span>
      </button>

      {/* Right: Agent Toggle, Layout Toggles & Native Window Controls */}
      <div className="flex items-center gap-0.5 no-drag">
        <button
          onClick={toggleAgent}
          title="Toggle Local AI Agent (Ctrl+I)"
          className={`flex items-center gap-1.5 px-2 py-1 mr-1 rounded text-[11px] border transition-colors cursor-pointer ${
            agentOpen
              ? 'bg-[#23232f] border-[#3a3a4d] text-zinc-100'
              : 'bg-[#15151b] border-[#252530] text-zinc-400 hover:text-zinc-100 hover:border-[#363646]'
          }`}
        >
          <Bot className="w-3.5 h-3.5" />
          <span>Agent</span>
        </button>

        <button
          onClick={toggleSidebar}
          title="Toggle Primary Side Bar (Ctrl+B)"
          className={`p-1.5 rounded transition-colors cursor-pointer ${
            sidebarVisible ? 'text-zinc-200 bg-[#1e1e26]' : 'text-zinc-500 hover:text-zinc-200 hover:bg-[#191920]'
          }`}
        >
          <PanelLeft className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => togglePanel()}
          title="Toggle Bottom Panel (Ctrl+J)"
          className={`p-1.5 rounded transition-colors cursor-pointer ${
            panelVisible ? 'text-zinc-200 bg-[#1e1e26]' : 'text-zinc-500 hover:text-zinc-200 hover:bg-[#191920]'
          }`}
        >
          <PanelBottom className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={toggleSecondarySidebar}
          title="Toggle Secondary Side Bar (Ctrl+Alt+B)"
          className={`p-1.5 rounded transition-colors cursor-pointer ${
            secondarySidebarVisible
              ? 'text-zinc-200 bg-[#1e1e26]'
              : 'text-zinc-500 hover:text-zinc-200 hover:bg-[#191920]'
          }`}
        >
          <PanelRight className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-[#252530] mx-1.5" />

        <button
          onClick={() => windowApi.minimize()}
          title="Minimize"
          className="w-9 h-7 flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#1d1d25] rounded cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={handleToggleMaximize}
          title={isMaximized ? 'Restore' : 'Maximize'}
          className="w-9 h-7 flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#1d1d25] rounded cursor-pointer"
        >
          {isMaximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
        </button>
        <button
          onClick={() => windowApi.close()}
          title="Close"
          className="w-9 h-7 flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#3a2026] rounded cursor-pointer transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
