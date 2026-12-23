import React, { useState } from 'react';
import {
  Files,
  Search,
  GitBranch,
  Play,
  Blocks,
  Settings,
  Keyboard,
  Palette,
} from 'lucide-react';
import { useIdeStore } from '../../store/ideStore';
import type { ActivityView } from '../../types/ide';

export const ActivityBar: React.FC = () => {
  const activeView = useIdeStore((s) => s.activeView);
  const sidebarVisible = useIdeStore((s) => s.sidebarVisible);
  const setActiveView = useIdeStore((s) => s.setActiveView);
  const gitStatus = useIdeStore((s) => s.gitStatus);
  const openSettingsTab = useIdeStore((s) => s.openSettingsTab);
  const openKeybindingsTab = useIdeStore((s) => s.openKeybindingsTab);
  const openPalette = useIdeStore((s) => s.openPalette);

  const [gearOpen, setGearOpen] = useState(false);

  const gitChangeCount = gitStatus.changes.length + gitStatus.staged.length;

  const items: { id: ActivityView; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'explorer', label: 'Explorer (Ctrl+Shift+E)', icon: <Files className="w-5 h-5" /> },
    { id: 'search', label: 'Search (Ctrl+Shift+F)', icon: <Search className="w-5 h-5" /> },
    {
      id: 'git',
      label: 'Source Control (Ctrl+Shift+G)',
      icon: <GitBranch className="w-5 h-5" />,
      badge: gitChangeCount > 0 ? gitChangeCount : undefined,
    },
    { id: 'debug', label: 'Run and Debug (Ctrl+Shift+D)', icon: <Play className="w-5 h-5" /> },
    { id: 'extensions', label: 'Extensions (Ctrl+Shift+X)', icon: <Blocks className="w-5 h-5" /> },
  ];

  return (
    <aside className="w-12 bg-[#0d0d11] border-r border-[#22222a] flex flex-col items-center justify-between py-1 shrink-0 select-none relative z-30">
      <div className="flex flex-col items-center w-full">
        {items.map((item) => {
          const isActive = sidebarVisible && activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              title={item.label}
              className={`w-12 h-11 flex items-center justify-center relative transition-colors cursor-pointer ${
                isActive ? 'text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {isActive && <span className="absolute left-0 top-2 bottom-2 w-[2px] rounded-r bg-zinc-300" />}
              {item.icon}
              {item.badge !== undefined && (
                <span className="absolute right-1.5 bottom-1.5 min-w-4 h-4 px-1 rounded-full bg-[#2b2b36] border border-[#3c3c4c] text-zinc-100 text-[9px] font-semibold flex items-center justify-center">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col items-center w-full relative">
        <button
          onClick={() => setGearOpen((v) => !v)}
          title="Manage"
          className="w-12 h-11 flex items-center justify-center text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
        >
          <Settings className="w-5 h-5" />
        </button>

        {gearOpen && (
          <div
            className="absolute left-12 bottom-2 w-52 bg-[#16161c] border border-[#2a2a35] rounded-md shadow-xl py-1 text-xs z-50"
            onMouseLeave={() => setGearOpen(false)}
          >
            <button
              onClick={() => {
                setGearOpen(false);
                openSettingsTab();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-zinc-200 hover:bg-[#252532] hover:text-zinc-100 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" /> Settings
            </button>
            <button
              onClick={() => {
                setGearOpen(false);
                openKeybindingsTab();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-zinc-200 hover:bg-[#252532] hover:text-zinc-100 cursor-pointer"
            >
              <Keyboard className="w-3.5 h-3.5" /> Keyboard Shortcuts
            </button>
            <button
              onClick={() => {
                setGearOpen(false);
                openPalette('themes');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-zinc-200 hover:bg-[#252532] hover:text-zinc-100 cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5" /> Color Theme
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
