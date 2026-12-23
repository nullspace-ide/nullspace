import React from 'react';
import { useIdeStore } from '../../store/ideStore';
import { ExplorerView } from './ExplorerView';
import { SearchView } from './SearchView';
import { GitView } from './GitView';
import { DebugView } from './DebugView';
import { ExtensionsView } from './ExtensionsView';

export const Sidebar: React.FC = () => {
  const activeView = useIdeStore((s) => s.activeView);
  const sidebarVisible = useIdeStore((s) => s.sidebarVisible);
  const sidebarWidth = useIdeStore((s) => s.sidebarWidth);

  if (!sidebarVisible) return null;

  return (
    <div style={{ width: sidebarWidth }} className="h-full shrink-0 border-r border-[#22222a] overflow-hidden">
      {activeView === 'explorer' && <ExplorerView />}
      {activeView === 'search' && <SearchView />}
      {activeView === 'git' && <GitView />}
      {activeView === 'debug' && <DebugView />}
      {activeView === 'extensions' && <ExtensionsView />}
    </div>
  );
};
