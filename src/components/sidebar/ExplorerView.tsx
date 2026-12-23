import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  FilePlus,
  FolderPlus,
  RefreshCw,
  FolderOpen,
  FileText,
  FileCode2,
  FileJson,
  Folder,
  FolderOpen as FolderOpenIcon,
  Image as ImageIcon,
  X,
  GitCommitHorizontal,
  Braces,
} from 'lucide-react';
import { useIdeStore, extractOutlineSymbols, dirname } from '../../store/ideStore';
import type { FileEntry } from '../../types/ide';
import { revealInActiveEditor } from '../editor/editorRegistry';

const FileTypeIcon: React.FC<{ name: string; isDir: boolean; expanded?: boolean }> = ({
  name,
  isDir,
  expanded,
}) => {
  if (isDir) {
    return expanded ? (
      <FolderOpenIcon className="w-3.5 h-3.5 text-white shrink-0" />
    ) : (
      <Folder className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
    );
  }
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico'].includes(ext)) {
    return <ImageIcon className="w-3.5 h-3.5 text-zinc-300 shrink-0" />;
  }
  if (['json', 'jsonc', 'toml', 'yaml', 'yml'].includes(ext)) {
    return <FileJson className="w-3.5 h-3.5 text-zinc-400 shrink-0" />;
  }
  if (['ts', 'tsx', 'js', 'jsx', 'rs', 'py', 'go', 'c', 'cpp', 'html', 'css'].includes(ext)) {
    return <FileCode2 className="w-3.5 h-3.5 text-zinc-200 shrink-0" />;
  }
  return <FileText className="w-3.5 h-3.5 text-zinc-500 shrink-0" />;
};

export const ExplorerView: React.FC = () => {
  const workspacePath = useIdeStore((s) => s.workspacePath);
  const workspaceName = useIdeStore((s) => s.workspaceName);
  const fileTree = useIdeStore((s) => s.fileTree);
  const expandedDirs = useIdeStore((s) => s.expandedDirs);
  const selectedExplorerPath = useIdeStore((s) => s.selectedExplorerPath);
  const editorGroups = useIdeStore((s) => s.editorGroups);
  const activeGroupId = useIdeStore((s) => s.activeGroupId);
  const gitLog = useIdeStore((s) => s.gitLog);

  const openWorkspaceFolder = useIdeStore((s) => s.openWorkspaceFolder);
  const refreshFileTree = useIdeStore((s) => s.refreshFileTree);
  const toggleDirExpanded = useIdeStore((s) => s.toggleDirExpanded);
  const setSelectedExplorerPath = useIdeStore((s) => s.setSelectedExplorerPath);
  const openFile = useIdeStore((s) => s.openFile);
  const setActiveTab = useIdeStore((s) => s.setActiveTab);
  const closeTab = useIdeStore((s) => s.closeTab);
  const openInputModal = useIdeStore((s) => s.openInputModal);
  const createFileInWorkspace = useIdeStore((s) => s.createFileInWorkspace);
  const createFolderInWorkspace = useIdeStore((s) => s.createFolderInWorkspace);
  const renameEntryInWorkspace = useIdeStore((s) => s.renameEntryInWorkspace);
  const deleteEntryInWorkspace = useIdeStore((s) => s.deleteEntryInWorkspace);
  const notify = useIdeStore((s) => s.notify);

  const [openEditorsSection, setOpenEditorsSection] = useState(false);
  const [outlineSection, setOutlineSection] = useState(false);
  const [timelineSection, setTimelineSection] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; entry: FileEntry } | null>(null);

  const activeGroup = editorGroups.find((g) => g.id === activeGroupId) || editorGroups[0];
  const activeTab = activeGroup?.tabs.find((t) => t.id === activeGroup.activeTabId) || null;
  const activeFilePath = activeTab?.path;

  const symbols = useMemo(() => {
    if (!activeTab || activeTab.kind !== 'file') return [];
    return extractOutlineSymbols(activeTab.content, activeTab.language);
  }, [activeTab]);

  const targetDirForCreate = () => {
    if (!workspacePath) return null;
    if (!selectedExplorerPath) return workspacePath;
    // Check if selected path is a dir in tree
    const isDirNode = (nodes: FileEntry[]): boolean => {
      for (const n of nodes) {
        if (n.path === selectedExplorerPath) return n.isDir;
        if (n.children && isDirNode(n.children)) return true;
      }
      return false;
    };
    return isDirNode(fileTree) ? selectedExplorerPath : dirname(selectedExplorerPath);
  };

  const promptNewFile = (dir?: string) => {
    const parent = dir || targetDirForCreate();
    if (!parent) return;
    openInputModal({
      title: 'New File',
      placeholder: 'e.g. src/utils.ts',
      confirmLabel: 'Create File',
      onConfirm: (val) => {
        if (val.trim()) return createFileInWorkspace(parent, val.trim());
      },
    });
  };

  const promptNewFolder = (dir?: string) => {
    const parent = dir || targetDirForCreate();
    if (!parent) return;
    openInputModal({
      title: 'New Folder',
      placeholder: 'e.g. components',
      confirmLabel: 'Create Folder',
      onConfirm: (val) => {
        if (val.trim()) return createFolderInWorkspace(parent, val.trim());
      },
    });
  };

  const renderTree = (entries: FileEntry[], depth: number) =>
    entries.map((entry) => {
      const isExpanded = !!expandedDirs[entry.path];
      const isSelected = selectedExplorerPath === entry.path || activeFilePath === entry.path;

      return (
        <div key={entry.path}>
          <div
            style={{ paddingLeft: `${depth * 14 + 8}px` }}
            onClick={() => {
              setSelectedExplorerPath(entry.path);
              if (entry.isDir) {
                toggleDirExpanded(entry.path);
              } else {
                openFile(entry.path);
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              setSelectedExplorerPath(entry.path);
              setCtxMenu({ x: e.clientX, y: e.clientY, entry });
            }}
            className={`flex items-center gap-1.5 pr-2 py-[3px] text-xs cursor-pointer transition-colors ${
              isSelected
                ? 'bg-[#202029] text-zinc-100'
                : 'text-zinc-400 hover:bg-[#17171e] hover:text-zinc-200'
            }`}
          >
            {entry.isDir ? (
              isExpanded ? (
                <ChevronDown className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              )
            ) : (
              <span className="w-3.5 shrink-0" />
            )}
            <FileTypeIcon name={entry.name} isDir={entry.isDir} expanded={isExpanded} />
            <span className="truncate">{entry.name}</span>
          </div>
          {entry.isDir && isExpanded && entry.children && renderTree(entry.children, depth + 1)}
        </div>
      );
    });

  return (
    <div
      className="h-full flex flex-col bg-[#0f0f13] text-zinc-200 select-none"
      onClick={() => ctxMenu && setCtxMenu(null)}
    >
      <div className="h-8 px-3 flex items-center justify-between border-b border-[#22222a] shrink-0">
        <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
          Explorer
        </span>
      </div>

      {/* Open Editors Collapsible */}
      <div className="border-b border-zinc-900 shrink-0">
        <button
          onClick={() => setOpenEditorsSection((v) => !v)}
          className="w-full h-6 px-2 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 hover:text-white cursor-pointer"
        >
          {openEditorsSection ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          <span>Open Editors</span>
          <span className="ml-auto text-[10px] text-zinc-600">
            {editorGroups.reduce((acc, g) => acc + g.tabs.length, 0)}
          </span>
        </button>
        {openEditorsSection && (
          <div className="max-h-36 overflow-y-auto pb-1">
            {editorGroups.map((g) =>
              g.tabs.map((t) => (
                <div
                  key={`${g.id}-${t.id}`}
                  onClick={() => setActiveTab(g.id, t.id)}
                  className="group flex items-center justify-between px-4 py-1 text-xs text-zinc-300 hover:bg-zinc-900 cursor-pointer"
                >
                  <span className="truncate">
                    {t.title}
                    {t.isDirty && <span className="ml-1.5 text-white">●</span>}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(g.id, t.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )),
            )}
          </div>
        )}
      </div>

      {/* Workspace Files Tree */}
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="h-7 px-2 flex items-center justify-between border-b border-zinc-900/70 shrink-0">
          <span className="text-[11px] font-semibold tracking-wider text-white truncate">
            {workspaceName}
          </span>
          {workspacePath && (
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                onClick={() => promptNewFile()}
                title="New File"
                className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-900 rounded cursor-pointer"
              >
                <FilePlus className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => promptNewFolder()}
                title="New Folder"
                className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-900 rounded cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={refreshFileTree}
                title="Refresh Explorer"
                className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-900 rounded cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto py-1">
          {!workspacePath ? (
            <div className="p-4 text-xs text-zinc-500 space-y-3">
              <p>You have not yet opened a folder.</p>
              <button
                onClick={() => openWorkspaceFolder()}
                className="w-full flex items-center justify-center gap-2 py-1.5 bg-white text-black font-medium rounded hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" /> Open Folder
              </button>
            </div>
          ) : fileTree.length === 0 ? (
            <div className="p-4 text-xs text-zinc-600">Empty directory</div>
          ) : (
            renderTree(fileTree, 0)
          )}
        </div>
      </div>

      {/* Outline Collapsible */}
      <div className="border-t border-zinc-900 shrink-0">
        <button
          onClick={() => setOutlineSection((v) => !v)}
          className="w-full h-6 px-2 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 hover:text-white cursor-pointer"
        >
          {outlineSection ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          <span>Outline</span>
          <span className="ml-auto text-[10px] text-zinc-600">{symbols.length}</span>
        </button>
        {outlineSection && (
          <div className="max-h-40 overflow-y-auto pb-1">
            {symbols.length === 0 ? (
              <div className="px-4 py-1.5 text-[11px] text-zinc-600">No symbols in active editor</div>
            ) : (
              symbols.map((sym, i) => (
                <button
                  key={`${sym.name}-${sym.line}-${i}`}
                  onClick={() => revealInActiveEditor(sym.line, 1)}
                  className="w-full flex items-center gap-2 px-4 py-1 text-xs text-zinc-300 hover:bg-zinc-900 hover:text-white cursor-pointer text-left"
                >
                  <Braces className="w-3 h-3 text-zinc-500 shrink-0" />
                  <span className="truncate">{sym.name}</span>
                  <span className="ml-auto text-[10px] font-mono text-zinc-600">:{sym.line}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Timeline Collapsible */}
      <div className="border-t border-zinc-900 shrink-0">
        <button
          onClick={() => setTimelineSection((v) => !v)}
          className="w-full h-6 px-2 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 hover:text-white cursor-pointer"
        >
          {timelineSection ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          <span>Timeline</span>
        </button>
        {timelineSection && (
          <div className="max-h-36 overflow-y-auto pb-1">
            {gitLog.length === 0 ? (
              <div className="px-4 py-1.5 text-[11px] text-zinc-600">No git history available</div>
            ) : (
              gitLog.slice(0, 8).map((c) => (
                <div
                  key={c.hash}
                  className="px-4 py-1 text-[11px] text-zinc-400 flex items-center gap-2"
                >
                  <GitCommitHorizontal className="w-3 h-3 text-zinc-500 shrink-0" />
                  <span className="truncate text-zinc-300">{c.message}</span>
                  <span className="ml-auto text-[10px] text-zinc-600 shrink-0">{c.relativeDate}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* File Context Menu */}
      {ctxMenu && (
        <div
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          className="fixed z-50 w-44 bg-[#0b0b0e] border border-zinc-800 rounded shadow-2xl py-1 text-xs text-zinc-200"
          onClick={(e) => e.stopPropagation()}
        >
          {ctxMenu.entry.isDir && (
            <>
              <button
                onClick={() => {
                  const dir = ctxMenu.entry.path;
                  setCtxMenu(null);
                  promptNewFile(dir);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-white hover:text-black cursor-pointer"
              >
                New File...
              </button>
              <button
                onClick={() => {
                  const dir = ctxMenu.entry.path;
                  setCtxMenu(null);
                  promptNewFolder(dir);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-white hover:text-black cursor-pointer"
              >
                New Folder...
              </button>
              <div className="my-1 border-t border-zinc-800" />
            </>
          )}
          <button
            onClick={() => {
              const target = ctxMenu.entry;
              setCtxMenu(null);
              openInputModal({
                title: `Rename ${target.name}`,
                defaultValue: target.name,
                confirmLabel: 'Rename',
                onConfirm: (val) => {
                  if (val.trim()) return renameEntryInWorkspace(target.path, val.trim());
                },
              });
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-white hover:text-black cursor-pointer"
          >
            Rename
          </button>
          <button
            onClick={() => {
              navigator.clipboard.writeText(ctxMenu.entry.path);
              notify('Copied path to clipboard', 'info');
              setCtxMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-white hover:text-black cursor-pointer"
          >
            Copy Path
          </button>
          <div className="my-1 border-t border-zinc-800" />
          <button
            onClick={() => {
              const target = ctxMenu.entry;
              setCtxMenu(null);
              deleteEntryInWorkspace(target.path);
            }}
            className="w-full text-left px-3 py-1.5 text-zinc-300 hover:bg-white hover:text-black cursor-pointer"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
};
