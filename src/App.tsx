import React, { useEffect, useRef } from 'react';
import { TitleBar } from './components/layout/TitleBar';
import { ActivityBar } from './components/layout/ActivityBar';
import { StatusBar } from './components/layout/StatusBar';
import { Sidebar } from './components/sidebar/Sidebar';
import { SecondarySidebar } from './components/sidebar/SecondarySidebar';
import { AgentPanel } from './components/agent/AgentPanel';
import { EditorArea } from './components/editor/EditorArea';
import { BottomPanel } from './components/panel/BottomPanel';
import { CommandPalette } from './components/overlays/CommandPalette';
import { InputModal } from './components/overlays/InputModal';
import { Notifications } from './components/overlays/Notifications';
import { formatActiveDocument } from './components/editor/editorRegistry';
import { useIdeStore } from './store/ideStore';
import { useAgentStore } from './store/agentStore';
import { backend } from './services/backend';

export const App: React.FC = () => {
  const initApp = useIdeStore((s) => s.initApp);
  const refreshFileTree = useIdeStore((s) => s.refreshFileTree);
  const refreshGit = useIdeStore((s) => s.refreshGit);
  const zenMode = useIdeStore((s) => s.zenMode);
  const sidebarVisible = useIdeStore((s) => s.sidebarVisible);
  const sidebarWidth = useIdeStore((s) => s.sidebarWidth);
  const setSidebarWidth = useIdeStore((s) => s.setSidebarWidth);
  const secondarySidebarVisible = useIdeStore((s) => s.secondarySidebarVisible);
  const secondarySidebarWidth = useIdeStore((s) => s.secondarySidebarWidth);
  const setSecondarySidebarWidth = useIdeStore((s) => s.setSecondarySidebarWidth);
  const panelVisible = useIdeStore((s) => s.panelVisible);
  const panelHeight = useIdeStore((s) => s.panelHeight);
  const setPanelHeight = useIdeStore((s) => s.setPanelHeight);
  const sidebarPosition = useIdeStore((s) => s.settings.sidebarPosition);
  const agentOpen = useAgentStore((s) => s.isOpen);
  const agentWidth = useAgentStore((s) => s.width);
  const setAgentWidth = useAgentStore((s) => s.setWidth);

  const chordRef = useRef<{ key: string; time: number } | null>(null);

  // Initialize workspace, settings, and Rust filesystem watcher
  useEffect(() => {
    initApp();

    let debounceTimer: number | null = null;
    let unlisten: (() => void) | null = null;
    backend
      .onFsChanged(() => {
        if (debounceTimer) window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(() => {
          refreshFileTree();
          refreshGit();
        }, 400);
      })
      .then((fn) => {
        unlisten = fn;
      });

    return () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      unlisten?.();
    };
  }, [initApp, refreshFileTree, refreshGit]);

  // Global VS Code keyboard shortcuts
  useEffect(() => {
    const onKeyDown = async (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const s = useIdeStore.getState();

      // Handle Ctrl+K chords (Ctrl+K Z => Zen Mode, Ctrl+K Ctrl+O => Open Folder)
      if (chordRef.current && Date.now() - chordRef.current.time < 1200) {
        if (chordRef.current.key === 'k') {
          chordRef.current = null;
          if (key === 'z') {
            e.preventDefault();
            s.toggleZenMode();
            return;
          }
          if (mod && key === 'o') {
            e.preventDefault();
            s.openWorkspaceFolder();
            return;
          }
        }
      }

      if (mod && !e.shiftKey && !e.altKey && key === 'k') {
        e.preventDefault();
        chordRef.current = { key: 'k', time: Date.now() };
        return;
      }

      if (e.key === 'F1' || (mod && e.shiftKey && key === 'p')) {
        e.preventDefault();
        s.openPalette('commands');
        return;
      }
      if (mod && !e.shiftKey && !e.altKey && key === 'p') {
        e.preventDefault();
        s.openPalette('files');
        return;
      }
      if (mod && e.shiftKey && key === 'o') {
        e.preventDefault();
        s.openPalette('symbols');
        return;
      }
      if (mod && !e.shiftKey && key === 'g') {
        e.preventDefault();
        s.openPalette('goto-line');
        return;
      }
      if (mod && !e.shiftKey && key === 's') {
        e.preventDefault();
        await s.saveActiveFile();
        return;
      }
      if (mod && e.shiftKey && key === 's') {
        e.preventDefault();
        await s.saveAllFiles();
        return;
      }
      if (mod && !e.shiftKey && key === 'n') {
        e.preventDefault();
        s.openNewUntitledFile();
        return;
      }
      if (mod && !e.shiftKey && key === 'o') {
        e.preventDefault();
        const picked = await backend.pickFile();
        if (picked) await s.openFile(picked);
        return;
      }
      if (mod && !e.shiftKey && key === 'w') {
        const active = s.getActiveTab();
        if (active) {
          e.preventDefault();
          s.closeTab(active.group.id, active.tab.id);
        }
        return;
      }
      if (mod && !e.shiftKey && !e.altKey && key === 'b') {
        e.preventDefault();
        s.toggleSidebar();
        return;
      }
      if (mod && e.altKey && key === 'b') {
        e.preventDefault();
        s.toggleSecondarySidebar();
        return;
      }
      if (mod && !e.shiftKey && !e.altKey && key === 'i') {
        e.preventDefault();
        useAgentStore.getState().toggleOpen();
        return;
      }
      if (mod && !e.shiftKey && key === 'j') {
        e.preventDefault();
        s.togglePanel();
        return;
      }
      if (mod && e.key === '`') {
        e.preventDefault();
        s.togglePanel('terminal');
        return;
      }
      if (mod && e.key === '\\') {
        e.preventDefault();
        s.splitEditorRight();
        return;
      }
      if (mod && e.key === ',') {
        e.preventDefault();
        s.openSettingsTab();
        return;
      }
      if (mod && e.shiftKey && key === 'e') {
        e.preventDefault();
        s.setActiveView('explorer');
        return;
      }
      if (mod && e.shiftKey && key === 'f') {
        e.preventDefault();
        s.setActiveView('search');
        return;
      }
      if (mod && e.shiftKey && key === 'g') {
        e.preventDefault();
        s.setActiveView('git');
        return;
      }
      if (mod && e.shiftKey && key === 'd') {
        e.preventDefault();
        s.setActiveView('debug');
        return;
      }
      if (mod && e.shiftKey && key === 'x') {
        e.preventDefault();
        s.setActiveView('extensions');
        return;
      }
      if (e.altKey && !mod && key === 'z') {
        e.preventDefault();
        s.updateSettings({ wordWrap: s.settings.wordWrap === 'on' ? 'off' : 'on' });
        return;
      }
      if (e.shiftKey && e.altKey && key === 'f') {
        e.preventDefault();
        formatActiveDocument();
        return;
      }
      if (e.key === 'F5') {
        e.preventDefault();
        await s.runActiveFile();
        return;
      }
      if (e.key === 'Escape' && s.zenMode) {
        s.toggleZenMode();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Drag-resize helpers
  const startSidebarResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidth;
    const sign = sidebarPosition === 'left' ? 1 : -1;
    const onMove = (ev: MouseEvent) => setSidebarWidth(startW + (ev.clientX - startX) * sign);
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startSecondaryResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = secondarySidebarWidth;
    const onMove = (ev: MouseEvent) => setSecondarySidebarWidth(startW - (ev.clientX - startX));
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startPanelResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = panelHeight;
    const onMove = (ev: MouseEvent) => setPanelHeight(startH - (ev.clientY - startY));
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startAgentResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = agentWidth;
    const onMove = (ev: MouseEvent) => setAgentWidth(startW - (ev.clientX - startX));
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const primaryBlock = !zenMode && (
    <>
      <ActivityBar />
      <Sidebar />
      {sidebarVisible && (
        <div
          onMouseDown={startSidebarResize}
          className="w-[3px] hover:bg-zinc-600/60 cursor-col-resize shrink-0 transition-colors z-20"
        />
      )}
    </>
  );

  return (
    <div className="w-screen h-screen flex flex-col bg-[#121215] text-zinc-200 overflow-hidden">
      {!zenMode && <TitleBar />}

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {sidebarPosition === 'left' && primaryBlock}

        {/* Center Workbench: Editor Area + Resizable Bottom Panel */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          <EditorArea />
          {panelVisible && (
            <div
              onMouseDown={startPanelResize}
              className="h-[3px] hover:bg-zinc-600/60 cursor-row-resize shrink-0 transition-colors z-20"
            />
          )}
          <BottomPanel />
        </div>

        {/* Secondary Sidebar (Outline & Notes) */}
        {!zenMode && secondarySidebarVisible && (
          <div
            onMouseDown={startSecondaryResize}
            className="w-[3px] hover:bg-zinc-600/60 cursor-col-resize shrink-0 transition-colors z-20"
          />
        )}
        {!zenMode && <SecondarySidebar />}

        {/* Toggleable Local AI Agent Harness (hidden until Agent button is clicked) */}
        {!zenMode && agentOpen && (
          <div
            onMouseDown={startAgentResize}
            className="w-[3px] hover:bg-zinc-600/60 cursor-col-resize shrink-0 transition-colors z-20"
          />
        )}
        {!zenMode && <AgentPanel />}

        {sidebarPosition === 'right' && primaryBlock}
      </div>

      {!zenMode && <StatusBar />}

      {/* Overlays */}
      <CommandPalette />
      <InputModal />
      <Notifications />
    </div>
  );
};

export default App;
