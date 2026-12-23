import React, { useState } from 'react';
import {
  X,
  Columns2,
  Pin,
  BookOpen,
  Play,
  FileCode2,
  ChevronRight,
  Image as ImageIcon,
  Settings,
  Keyboard,
  GitCompare,
  Sparkles,
} from 'lucide-react';
import { useIdeStore } from '../../store/ideStore';
import { isMarkdownFile } from '../../monaco/setup';
import type { EditorGroup, EditorTab } from '../../types/ide';
import { MonacoEditorPane } from './MonacoEditorPane';
import { MonacoDiffPane } from './MonacoDiffPane';
import { WelcomeView } from './WelcomeView';
import { SettingsView } from './SettingsView';
import { KeybindingsView } from './KeybindingsView';
import { MarkdownPreviewPane } from './MarkdownPreviewPane';
import { ImagePreviewPane } from './ImagePreviewPane';

const TabIcon: React.FC<{ tab: EditorTab }> = ({ tab }) => {
  if (tab.kind === 'welcome') return <Sparkles className="w-3.5 h-3.5 text-zinc-300 shrink-0" />;
  if (tab.kind === 'settings') return <Settings className="w-3.5 h-3.5 text-zinc-400 shrink-0" />;
  if (tab.kind === 'keybindings') return <Keyboard className="w-3.5 h-3.5 text-zinc-400 shrink-0" />;
  if (tab.kind === 'diff') return <GitCompare className="w-3.5 h-3.5 text-[#93c5fd] shrink-0" />;
  if (tab.kind === 'image') return <ImageIcon className="w-3.5 h-3.5 text-zinc-300 shrink-0" />;
  if (tab.kind === 'markdown-preview') return <BookOpen className="w-3.5 h-3.5 text-[#a7e3b8] shrink-0" />;
  return <FileCode2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />;
};

const EditorGroupView: React.FC<{ group: EditorGroup; isFocused: boolean; canCloseGroup: boolean }> = ({
  group,
  isFocused,
  canCloseGroup,
}) => {
  const setActiveTab = useIdeStore((s) => s.setActiveTab);
  const setActiveGroup = useIdeStore((s) => s.setActiveGroup);
  const closeTab = useIdeStore((s) => s.closeTab);
  const closeOtherTabs = useIdeStore((s) => s.closeOtherTabs);
  const closeAllTabs = useIdeStore((s) => s.closeAllTabs);
  const closeEditorGroup = useIdeStore((s) => s.closeEditorGroup);
  const togglePinTab = useIdeStore((s) => s.togglePinTab);
  const reorderTabs = useIdeStore((s) => s.reorderTabs);
  const splitEditorRight = useIdeStore((s) => s.splitEditorRight);
  const openMarkdownPreview = useIdeStore((s) => s.openMarkdownPreview);
  const runActiveFile = useIdeStore((s) => s.runActiveFile);
  const workspacePath = useIdeStore((s) => s.workspacePath);
  const breadcrumbsEnabled = useIdeStore((s) => s.settings.breadcrumbs);
  const notify = useIdeStore((s) => s.notify);

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; tab: EditorTab } | null>(null);

  const activeTab = group.tabs.find((t) => t.id === group.activeTabId) || null;
  const isMd =
    activeTab &&
    activeTab.kind === 'file' &&
    (activeTab.language === 'markdown' || (activeTab.path ? isMarkdownFile(activeTab.path) : false));

  const breadcrumbParts = React.useMemo(() => {
    if (!activeTab?.path) return [];
    let rel = activeTab.path;
    if (workspacePath && activeTab.path.startsWith(workspacePath)) {
      rel = activeTab.path.slice(workspacePath.length).replace(/^[\\/]+/, '');
    }
    return rel.split(/[\\/]/).filter(Boolean);
  }, [activeTab?.path, workspacePath]);

  return (
    <div
      onMouseDown={() => setActiveGroup(group.id)}
      onClick={() => contextMenu && setContextMenu(null)}
      className={`flex-1 min-w-0 h-full flex flex-col bg-[#121215] relative ${
        isFocused ? '' : 'opacity-95'
      }`}
    >
      {/* Tab Bar */}
      <div className="h-9 bg-[#0e0e12] border-b border-[#22222a] flex items-center justify-between shrink-0">
        <div className="flex items-center h-full overflow-x-auto no-scrollbar flex-1 min-w-0">
          {group.tabs.map((tab, idx) => {
            const isActive = tab.id === group.activeTabId;
            return (
              <div
                key={tab.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null && dragIdx !== idx) {
                    reorderTabs(group.id, dragIdx, idx);
                  }
                  setDragIdx(null);
                }}
                onMouseDown={(e) => {
                  if (e.button === 1) {
                    e.preventDefault();
                    closeTab(group.id, tab.id);
                  } else {
                    setActiveTab(group.id, tab.id);
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setContextMenu({ x: e.clientX, y: e.clientY, tab });
                }}
                className={`group h-full flex items-center gap-2 px-3 border-r border-[#1f1f27] text-xs cursor-pointer shrink-0 max-w-[210px] relative transition-colors ${
                  isActive
                    ? 'bg-[#121215] text-zinc-100'
                    : 'bg-[#0e0e12] text-zinc-500 hover:bg-[#16161c] hover:text-zinc-200'
                }`}
              >
                {isActive && (
                  <span
                    className={`absolute top-0 left-0 right-0 h-[1.5px] ${
                      isFocused ? 'bg-zinc-300' : 'bg-zinc-600'
                    }`}
                  />
                )}
                {tab.isPinned && <Pin className="w-3 h-3 text-zinc-300 shrink-0" />}
                <TabIcon tab={tab} />
                <span className="truncate">{tab.title}</span>
                {tab.isDirty ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(group.id, tab.id);
                    }}
                    className="w-4 h-4 flex items-center justify-center rounded hover:bg-[#252530] shrink-0"
                    title="Unsaved changes (click to close)"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-300 group-hover:hidden" />
                    <X className="w-3 h-3 hidden group-hover:block text-zinc-300" />
                  </button>
                ) : (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(group.id, tab.id);
                    }}
                    className={`w-4 h-4 flex items-center justify-center rounded hover:bg-[#252530] shrink-0 ${
                      isActive ? 'opacity-70 hover:opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}
                    title="Close (Ctrl+W)"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Editor Group Action Buttons */}
        <div className="flex items-center gap-0.5 px-2 shrink-0 border-l border-[#1f1f27] h-full">
          {activeTab?.kind === 'file' && activeTab.path && (
            <button
              onClick={runActiveFile}
              title="Run Active File (F5)"
              className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-[#1d1d25] rounded cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
            </button>
          )}
          {isMd && activeTab && (
            <button
              onClick={() => openMarkdownPreview(activeTab)}
              title="Open Markdown Preview to the Side"
              className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-[#1d1d25] rounded cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={() => {
              setActiveGroup(group.id);
              splitEditorRight();
            }}
            title="Split Editor Right (Ctrl+\)"
            className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-[#1d1d25] rounded cursor-pointer"
          >
            <Columns2 className="w-3.5 h-3.5" />
          </button>
          {canCloseGroup && (
            <button
              onClick={() => closeEditorGroup(group.id)}
              title="Close Editor Group"
              className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-[#1d1d25] rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Breadcrumbs */}
      {breadcrumbsEnabled && activeTab?.kind === 'file' && breadcrumbParts.length > 0 && (
        <div className="h-6 bg-[#121215] border-b border-[#1d1d24] px-3 flex items-center gap-1 text-[11px] text-zinc-500 shrink-0 overflow-hidden">
          {breadcrumbParts.map((part, i) => (
            <React.Fragment key={`${part}-${i}`}>
              {i > 0 && <ChevronRight className="w-3 h-3 text-zinc-600 shrink-0" />}
              <span
                className={
                  i === breadcrumbParts.length - 1
                    ? 'text-zinc-300 font-medium truncate'
                    : 'hover:text-zinc-300 truncate'
                }
              >
                {part}
              </span>
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Editor Body */}
      <div className="flex-1 min-h-0 relative bg-[#121215]">
        {!activeTab ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-zinc-500 select-none">
            <img
              src="/logo.png"
              alt="Nullspace"
              className="w-16 h-16 rounded-2xl opacity-25 mb-5"
            />
            <div className="text-xs space-y-2 text-center">
              <div className="flex items-center justify-center gap-3">
                <span>Command Palette</span>
                <kbd className="px-1.5 py-0.5 bg-[#18181f] border border-[#282834] rounded text-[10px] text-zinc-400">
                  Ctrl+Shift+P
                </kbd>
              </div>
              <div className="flex items-center justify-center gap-3">
                <span>Quick Open</span>
                <kbd className="px-1.5 py-0.5 bg-[#18181f] border border-[#282834] rounded text-[10px] text-zinc-400">
                  Ctrl+P
                </kbd>
              </div>
              <div className="flex items-center justify-center gap-3">
                <span>Toggle Terminal</span>
                <kbd className="px-1.5 py-0.5 bg-[#18181f] border border-[#282834] rounded text-[10px] text-zinc-400">
                  Ctrl+`
                </kbd>
              </div>
            </div>
          </div>
        ) : activeTab.kind === 'welcome' ? (
          <WelcomeView />
        ) : activeTab.kind === 'settings' ? (
          <SettingsView />
        ) : activeTab.kind === 'keybindings' ? (
          <KeybindingsView />
        ) : activeTab.kind === 'diff' ? (
          <MonacoDiffPane tab={activeTab} />
        ) : activeTab.kind === 'markdown-preview' ? (
          <MarkdownPreviewPane content={activeTab.content} />
        ) : activeTab.kind === 'image' ? (
          <ImagePreviewPane src={activeTab.imageDataUrl || '/logo.png'} title={activeTab.title} />
        ) : (
          <MonacoEditorPane groupId={group.id} tab={activeTab} />
        )}
      </div>

      {/* Tab Context Menu */}
      {contextMenu && (
        <div
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="fixed z-50 w-48 bg-[#17171d] border border-[#2a2a35] rounded-md shadow-xl py-1 text-xs text-zinc-200"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              closeTab(group.id, contextMenu.tab.id);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#262632] hover:text-zinc-100 cursor-pointer"
          >
            Close
          </button>
          <button
            onClick={() => {
              closeOtherTabs(group.id, contextMenu.tab.id);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#262632] hover:text-zinc-100 cursor-pointer"
          >
            Close Others
          </button>
          <button
            onClick={() => {
              closeAllTabs(group.id);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#262632] hover:text-zinc-100 cursor-pointer"
          >
            Close All
          </button>
          <div className="my-1 border-t border-[#252530]" />
          <button
            onClick={() => {
              togglePinTab(group.id, contextMenu.tab.id);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#262632] hover:text-zinc-100 cursor-pointer"
          >
            {contextMenu.tab.isPinned ? 'Unpin Tab' : 'Pin Tab'}
          </button>
          <button
            onClick={() => {
              setActiveTab(group.id, contextMenu.tab.id);
              splitEditorRight();
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#262632] hover:text-zinc-100 cursor-pointer"
          >
            Split Right
          </button>
          {contextMenu.tab.path && (
            <button
              onClick={() => {
                navigator.clipboard.writeText(contextMenu.tab.path || '');
                notify('Copied path to clipboard', 'info');
                setContextMenu(null);
              }}
              className="w-full text-left px-3 py-1.5 hover:bg-[#262632] hover:text-zinc-100 cursor-pointer"
            >
              Copy Path
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export const EditorArea: React.FC = () => {
  const editorGroups = useIdeStore((s) => s.editorGroups);
  const activeGroupId = useIdeStore((s) => s.activeGroupId);

  return (
    <div className="flex-1 min-h-0 min-w-0 flex bg-[#121215] divide-x divide-[#22222a]">
      {editorGroups.map((group) => (
        <EditorGroupView
          key={group.id}
          group={group}
          isFocused={group.id === activeGroupId}
          canCloseGroup={editorGroups.length > 1}
        />
      ))}
    </div>
  );
};
