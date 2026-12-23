import React from 'react';
import {
  FilePlus,
  FolderOpen,
  FileCode2,
  Command,
  Settings,
  Terminal,
  GitBranch,
  Keyboard,
  Clock,
} from 'lucide-react';
import { useIdeStore, basename } from '../../store/ideStore';
import { backend } from '../../services/backend';

export const WelcomeView: React.FC = () => {
  const openNewUntitledFile = useIdeStore((s) => s.openNewUntitledFile);
  const openWorkspaceFolder = useIdeStore((s) => s.openWorkspaceFolder);
  const openFile = useIdeStore((s) => s.openFile);
  const openSettingsTab = useIdeStore((s) => s.openSettingsTab);
  const openKeybindingsTab = useIdeStore((s) => s.openKeybindingsTab);
  const openPalette = useIdeStore((s) => s.openPalette);
  const togglePanel = useIdeStore((s) => s.togglePanel);
  const setActiveView = useIdeStore((s) => s.setActiveView);
  const recentWorkspaces = useIdeStore((s) => s.recentWorkspaces);

  const handleOpenSingleFile = async () => {
    const p = await backend.pickFile();
    if (p) await openFile(p);
  };

  const shortcuts = [
    ['Show All Commands', 'Ctrl+Shift+P'],
    ['Quick Open File', 'Ctrl+P'],
    ['Search in Workspace', 'Ctrl+Shift+F'],
    ['Toggle Primary Sidebar', 'Ctrl+B'],
    ['Toggle Integrated Terminal', 'Ctrl+`'],
    ['Split Editor Right', 'Ctrl+\\'],
    ['Go to Line', 'Ctrl+G'],
    ['Go to Symbol in File', 'Ctrl+Shift+O'],
    ['Zen Mode', 'Ctrl+K Z'],
    ['Settings', 'Ctrl+,'],
  ];

  return (
    <div className="w-full h-full overflow-y-auto bg-[#121215] text-zinc-200 flex items-center justify-center p-8 select-text">
      <div className="w-full max-w-4xl">
        {/* Header with Nullspace Logo */}
        <div className="flex items-center gap-4 mb-10 pb-7 border-b border-[#22222a]">
          <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#2a2a35] shrink-0 bg-[#0d0d10]">
            <img src="/logo.png" alt="Nullspace Logo" className="w-full h-full object-cover" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">nullspace</h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
          {/* Left column: Start & Recent */}
          <div className="space-y-8">
            <section>
              <h2 className="text-[11px] uppercase tracking-[0.14em] text-zinc-500 font-semibold mb-3">
                Start
              </h2>
              <div className="space-y-1">
                <button
                  onClick={openNewUntitledFile}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-[#1c1c23] text-left text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer"
                >
                  <FilePlus className="w-4 h-4 text-zinc-300" />
                  <span>New File...</span>
                  <span className="ml-auto text-[11px] text-zinc-500">Ctrl+N</span>
                </button>
                <button
                  onClick={handleOpenSingleFile}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-[#1c1c23] text-left text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer"
                >
                  <FileCode2 className="w-4 h-4 text-zinc-300" />
                  <span>Open File...</span>
                  <span className="ml-auto text-[11px] text-zinc-500">Ctrl+O</span>
                </button>
                <button
                  onClick={() => openWorkspaceFolder()}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-[#1c1c23] text-left text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 text-zinc-300" />
                  <span>Open Folder...</span>
                  <span className="ml-auto text-[11px] text-zinc-500">Ctrl+K Ctrl+O</span>
                </button>
                <button
                  onClick={() => openPalette('commands')}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-[#1c1c23] text-left text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer"
                >
                  <Command className="w-4 h-4 text-zinc-300" />
                  <span>Command Palette...</span>
                  <span className="ml-auto text-[11px] text-zinc-500">Ctrl+Shift+P</span>
                </button>
              </div>
            </section>

            <section>
              <h2 className="text-[11px] uppercase tracking-[0.14em] text-zinc-500 font-semibold mb-3">
                Recent Workspaces
              </h2>
              {recentWorkspaces.length === 0 ? (
                <p className="text-xs text-zinc-500 px-3">No recent workspaces yet.</p>
              ) : (
                <div className="space-y-1">
                  {recentWorkspaces.map((ws) => (
                    <button
                      key={ws}
                      onClick={() => openWorkspaceFolder(ws)}
                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-md hover:bg-[#1c1c23] text-left group cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-200 shrink-0" />
                      <span className="text-zinc-200 text-xs font-medium shrink-0">{basename(ws)}</span>
                      <span className="text-zinc-500 text-[11px] truncate">{ws}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="text-[11px] uppercase tracking-[0.14em] text-zinc-500 font-semibold mb-3">
                Quick Tools
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => togglePanel('terminal')}
                  className="flex items-center gap-2 px-3 py-2 bg-[#16161c] border border-[#24242e] hover:border-[#383847] rounded-md text-xs text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer"
                >
                  <Terminal className="w-3.5 h-3.5" /> Terminal
                </button>
                <button
                  onClick={() => setActiveView('git')}
                  className="flex items-center gap-2 px-3 py-2 bg-[#16161c] border border-[#24242e] hover:border-[#383847] rounded-md text-xs text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer"
                >
                  <GitBranch className="w-3.5 h-3.5" /> Source Control
                </button>
                <button
                  onClick={openSettingsTab}
                  className="flex items-center gap-2 px-3 py-2 bg-[#16161c] border border-[#24242e] hover:border-[#383847] rounded-md text-xs text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" /> Settings
                </button>
                <button
                  onClick={openKeybindingsTab}
                  className="flex items-center gap-2 px-3 py-2 bg-[#16161c] border border-[#24242e] hover:border-[#383847] rounded-md text-xs text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer"
                >
                  <Keyboard className="w-3.5 h-3.5" /> Shortcuts
                </button>
              </div>
            </section>
          </div>

          {/* Right column: Keyboard Shortcuts Cheat Sheet */}
          <div>
            <h2 className="text-[11px] uppercase tracking-[0.14em] text-zinc-500 font-semibold mb-3">
              Keyboard Reference
            </h2>
            <div className="bg-[#15151a] border border-[#23232c] rounded-lg divide-y divide-[#202028]">
              {shortcuts.map(([label, keys]) => (
                <div key={label} className="flex items-center justify-between px-4 py-2.5 text-xs">
                  <span className="text-zinc-300">{label}</span>
                  <kbd className="px-2 py-0.5 bg-[#1d1d25] border border-[#2d2d38] rounded text-[11px] text-zinc-200">
                    {keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
