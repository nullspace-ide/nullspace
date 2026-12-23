import { create } from 'zustand';
import { backend, windowApi } from '../services/backend';
import { detectLanguageFromPath, isImageFile, isMarkdownFile } from '../monaco/setup';
import type {
  ActivityView,
  BottomPanelTab,
  BreakpointItem,
  DiagnosticItem,
  DocumentSymbolItem,
  EditorGroup,
  EditorSettings,
  EditorTab,
  ExtensionItem,
  FileEntry,
  GitCommitEntry,
  GitStatusSummary,
  InputModalConfig,
  NotificationItem,
  OutputLogEntry,
  PaletteMode,
  TerminalSessionInfo,
} from '../types/ide';

export const DEFAULT_SETTINGS: EditorSettings = {
  theme: 'nullspace-cozy',
  fontSize: 14,
  fontFamily: '"JetBrains Mono", ui-monospace, Consolas, monospace',
  lineHeight: 23,
  tabSize: 2,
  insertSpaces: true,
  wordWrap: 'off',
  minimap: true,
  lineNumbers: 'on',
  renderWhitespace: 'selection',
  bracketPairColorization: true,
  stickyScroll: true,
  smoothScrolling: true,
  cursorBlinking: 'smooth',
  cursorStyle: 'line',
  autoSave: 'off',
  autoSaveDelay: 1200,
  formatOnSave: false,
  fontLigatures: true,
  terminalFontSize: 13,
  breadcrumbs: true,
  sidebarPosition: 'left',
};

const BUILTIN_EXTENSIONS: ExtensionItem[] = [
  {
    id: 'nullspace.monochrome-void',
    name: 'Nullspace Void Theme Pack',
    publisher: 'Nullspace',
    version: '1.0.0',
    description: 'Signature pure-black and white monochrome themes (Void, Obsidian, High Contrast).',
    category: 'Themes',
    installed: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'nullspace.typescript-language',
    name: 'TypeScript & JavaScript Language Features',
    publisher: 'Nullspace',
    version: '5.7.3',
    description: 'Rich IntelliSense, live semantic diagnostics, refactoring, and hover docs powered by Monaco TS worker.',
    category: 'Programming Languages',
    installed: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'nullspace.rust-analyzer-lite',
    name: 'Rust Syntax & Cargo Runner',
    publisher: 'Nullspace',
    version: '1.0.0',
    description: 'Rust syntax highlighting, Cargo build/test quick actions, and outline symbols.',
    category: 'Programming Languages',
    installed: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'nullspace.git-lens',
    name: 'Git Source Control & Diff',
    publisher: 'Nullspace',
    version: '1.0.0',
    description: 'Native Rust-backed Git staging, commits, branches, history log, and Monaco Diff Editor.',
    category: 'SCM Providers',
    installed: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'nullspace.markdown-preview',
    name: 'Markdown Live Preview',
    publisher: 'Nullspace',
    version: '1.0.0',
    description: 'Side-by-side monochrome Markdown preview synchronized with your active editor.',
    category: 'Previewers',
    installed: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'nullspace.code-formatter',
    name: 'Built-in JSON / Code Formatter',
    publisher: 'Nullspace',
    version: '1.0.0',
    description: 'Format JSON, TypeScript, JavaScript, HTML, and CSS documents via Shift+Alt+F.',
    category: 'Formatters',
    installed: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'nullspace.todo-highlighter',
    name: 'TODO & FIXME Scanner',
    publisher: 'Nullspace',
    version: '0.9.0',
    description: 'Surfaces TODO, FIXME, and NOTE annotations across your workspace.',
    category: 'Productivity',
    installed: false,
    enabled: false,
    builtIn: false,
  },
  {
    id: 'nullspace.word-count',
    name: 'Status Bar Word & Selection Count',
    publisher: 'Nullspace',
    version: '0.8.2',
    description: 'Displays live line, word, and character statistics in the status bar.',
    category: 'Productivity',
    installed: true,
    enabled: true,
    builtIn: false,
  },
];

function makeWelcomeTab(): EditorTab {
  return {
    id: 'tab-welcome',
    kind: 'welcome',
    title: 'Welcome',
    content: '',
    savedContent: '',
    language: 'plaintext',
    lineEnding: 'LF',
    encoding: 'UTF-8',
    isDirty: false,
  };
}

function nowTime(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

export function basename(p: string): string {
  const parts = p.replace(/\\/g, '/').split('/').filter(Boolean);
  return parts[parts.length - 1] || p;
}

export function dirname(p: string): string {
  const norm = p.replace(/\\/g, '/');
  const idx = norm.lastIndexOf('/');
  if (idx <= 0) return p;
  return p.slice(0, idx);
}

export function joinPath(base: string, child: string): string {
  const sep = base.includes('\\') ? '\\' : '/';
  return base.endsWith(sep) ? `${base}${child}` : `${base}${sep}${child}`;
}

export function extractOutlineSymbols(content: string, language: string): DocumentSymbolItem[] {
  const symbols: DocumentSymbolItem[] = [];
  const lines = content.split(/\r?\n/);

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    const trimmed = line.trim();
    if (!trimmed) return;

    if (language === 'markdown') {
      const m = trimmed.match(/^(#{1,6})\s+(.+)/);
      if (m) symbols.push({ name: m[2].trim(), kind: 'heading', line: lineNum });
      return;
    }

    if (language === 'rust') {
      const fnM = trimmed.match(/^(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+([a-zA-Z0-9_]+)/);
      if (fnM) {
        symbols.push({ name: fnM[1], kind: 'function', line: lineNum });
        return;
      }
      const stM = trimmed.match(/^(?:pub\s+)?struct\s+([a-zA-Z0-9_]+)/);
      if (stM) {
        symbols.push({ name: stM[1], kind: 'struct', line: lineNum });
        return;
      }
      const enM = trimmed.match(/^(?:pub\s+)?enum\s+([a-zA-Z0-9_]+)/);
      if (enM) {
        symbols.push({ name: enM[1], kind: 'enum', line: lineNum });
        return;
      }
      const trM = trimmed.match(/^(?:pub\s+)?trait\s+([a-zA-Z0-9_]+)/);
      if (trM) {
        symbols.push({ name: trM[1], kind: 'interface', line: lineNum });
        return;
      }
      return;
    }

    // TS / JS / Python / Go / general
    const classM = trimmed.match(/^(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([a-zA-Z0-9_$]+)/);
    if (classM) {
      symbols.push({ name: classM[1], kind: 'class', line: lineNum });
      return;
    }
    const ifaceM = trimmed.match(/^(?:export\s+)?(?:interface|type)\s+([a-zA-Z0-9_$]+)/);
    if (ifaceM) {
      symbols.push({ name: ifaceM[1], kind: 'interface', line: lineNum });
      return;
    }
    const fnM = trimmed.match(
      /^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function|def|func)\s+([a-zA-Z0-9_$]+)/,
    );
    if (fnM) {
      symbols.push({ name: fnM[1], kind: 'function', line: lineNum });
      return;
    }
    const arrowM = trimmed.match(
      /^(?:export\s+)?const\s+([a-zA-Z0-9_$]+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[a-zA-Z0-9_$]+)\s*=>/,
    );
    if (arrowM) {
      symbols.push({ name: arrowM[1], kind: 'function', line: lineNum });
      return;
    }
  });

  return symbols;
}

interface IdeStore {
  // Workspace
  workspacePath: string | null;
  workspaceName: string;
  recentWorkspaces: string[];
  fileTree: FileEntry[];
  expandedDirs: Record<string, boolean>;
  allWorkspaceFiles: string[];
  selectedExplorerPath: string | null;

  // Layout
  activeView: ActivityView;
  sidebarVisible: boolean;
  sidebarWidth: number;
  secondarySidebarVisible: boolean;
  secondarySidebarWidth: number;
  panelVisible: boolean;
  panelHeight: number;
  activePanelTab: BottomPanelTab;
  zenMode: boolean;

  // Editors
  editorGroups: EditorGroup[];
  activeGroupId: string;
  cursorLine: number;
  cursorColumn: number;
  selectionLength: number;
  wordCount: number;

  // Diagnostics / Output / Debug / Git / Terminals
  diagnostics: DiagnosticItem[];
  outputLogs: OutputLogEntry[];
  selectedOutputChannel: 'All' | 'Nullspace' | 'Git' | 'Tasks' | 'Runner';
  breakpoints: BreakpointItem[];
  gitStatus: GitStatusSummary;
  gitLog: GitCommitEntry[];
  gitBranches: string[];
  terminals: TerminalSessionInfo[];
  activeTerminalId: string | null;

  // Settings & Extensions
  settings: EditorSettings;
  extensions: ExtensionItem[];

  // Overlays
  paletteOpen: boolean;
  paletteMode: PaletteMode;
  notifications: NotificationItem[];
  notificationsPanelOpen: boolean;
  inputModal: InputModalConfig | null;
  untitledCounter: number;

  // Actions
  initApp: () => Promise<void>;
  openWorkspaceFolder: (path?: string) => Promise<void>;
  refreshFileTree: () => Promise<void>;
  toggleDirExpanded: (dirPath: string) => Promise<void>;
  setSelectedExplorerPath: (path: string | null) => void;

  // File & Tab actions
  openFile: (path: string, opts?: { groupId?: string; line?: number; column?: number }) => Promise<void>;
  openNewUntitledFile: () => void;
  openWelcomeTab: () => void;
  openSettingsTab: () => void;
  openSettingsJsonTab: () => void;
  openKeybindingsTab: () => void;
  openDiffTab: (title: string, original: string, modified: string, filePath: string) => void;
  openMarkdownPreview: (sourceTab?: EditorTab) => void;
  closeTab: (groupId: string, tabId: string) => void;
  closeOtherTabs: (groupId: string, keepTabId: string) => void;
  closeAllTabs: (groupId?: string) => void;
  setActiveTab: (groupId: string, tabId: string) => void;
  setActiveGroup: (groupId: string) => void;
  splitEditorRight: () => void;
  closeEditorGroup: (groupId: string) => void;
  togglePinTab: (groupId: string, tabId: string) => void;
  reorderTabs: (groupId: string, fromIdx: number, toIdx: number) => void;
  updateTabContent: (groupId: string, tabId: string, content: string) => void;
  updateTabLanguage: (groupId: string, tabId: string, language: string) => void;
  toggleTabLineEnding: (groupId: string, tabId: string) => void;
  saveActiveFile: () => Promise<void>;
  saveFile: (groupId: string, tabId: string) => Promise<void>;
  saveFileAs: (groupId: string, tabId: string) => Promise<void>;
  saveAllFiles: () => Promise<void>;
  getActiveTab: () => { group: EditorGroup; tab: EditorTab } | null;

  // File system CRUD
  createFileInWorkspace: (parentDir: string, name: string) => Promise<void>;
  createFolderInWorkspace: (parentDir: string, name: string) => Promise<void>;
  renameEntryInWorkspace: (oldPath: string, newName: string) => Promise<void>;
  deleteEntryInWorkspace: (targetPath: string) => Promise<void>;

  // Layout actions
  setActiveView: (view: ActivityView) => void;
  toggleSidebar: () => void;
  setSidebarWidth: (w: number) => void;
  toggleSecondarySidebar: () => void;
  setSecondarySidebarWidth: (w: number) => void;
  togglePanel: (tab?: BottomPanelTab) => void;
  setActivePanelTab: (tab: BottomPanelTab) => void;
  setPanelHeight: (h: number) => void;
  toggleZenMode: () => void;

  // Editor status & diagnostics
  setCursorInfo: (line: number, column: number, selectionLength: number, wordCount: number) => void;
  setDiagnosticsForFile: (filePath: string, items: DiagnosticItem[]) => void;
  toggleBreakpoint: (filePath: string, line: number) => void;
  clearBreakpoints: () => void;

  // Output / Notifications
  appendOutput: (channel: OutputLogEntry['channel'], text: string, level?: OutputLogEntry['level']) => void;
  clearOutput: () => void;
  setSelectedOutputChannel: (ch: 'All' | 'Nullspace' | 'Git' | 'Tasks' | 'Runner') => void;
  notify: (message: string, level?: NotificationItem['level'], detail?: string) => void;
  dismissNotification: (id: string) => void;
  toggleNotificationsPanel: () => void;

  // Git
  refreshGit: () => Promise<void>;
  stageGitPaths: (paths: string[]) => Promise<void>;
  unstageGitPaths: (paths: string[]) => Promise<void>;
  discardGitPath: (relPath: string) => Promise<void>;
  commitGit: (message: string) => Promise<void>;
  checkoutGitBranch: (branch: string, createNew?: boolean) => Promise<void>;
  openGitDiff: (relPath: string, staged: boolean) => Promise<void>;
  initGitRepo: () => Promise<void>;

  // Terminals
  addTerminalSession: (info: TerminalSessionInfo) => void;
  removeTerminalSession: (id: string) => void;
  setActiveTerminalId: (id: string | null) => void;

  // Runner
  runActiveFile: () => Promise<void>;
  runCustomTask: (command: string) => Promise<void>;

  // Settings & Extensions
  updateSettings: (partial: Partial<EditorSettings>) => void;
  resetSettings: () => void;
  toggleExtensionInstall: (id: string) => void;
  toggleExtensionEnable: (id: string) => void;

  // Overlays
  openPalette: (mode?: PaletteMode) => void;
  closePalette: () => void;
  openInputModal: (config: InputModalConfig) => void;
  closeInputModal: () => void;
}

const initialGroupId = 'group-1';

export const useIdeStore = create<IdeStore>((set, get) => {
  const persistConfig = () => {
    const s = get();
    const payload = JSON.stringify(
      {
        settings: { ...s.settings, cozyMigrated: true },
        recentWorkspaces: s.recentWorkspaces,
        extensions: s.extensions.map((e) => ({
          id: e.id,
          installed: e.installed,
          enabled: e.enabled,
        })),
      },
      null,
      2,
    );
    backend.saveAppConfig(payload).catch(() => {});
  };

  return {
    workspacePath: null,
    workspaceName: 'NO FOLDER OPENED',
    recentWorkspaces: [],
    fileTree: [],
    expandedDirs: {},
    allWorkspaceFiles: [],
    selectedExplorerPath: null,

    activeView: 'explorer',
    sidebarVisible: true,
    sidebarWidth: 260,
    secondarySidebarVisible: false,
    secondarySidebarWidth: 270,
    panelVisible: false,
    panelHeight: 240,
    activePanelTab: 'terminal',
    zenMode: false,

    editorGroups: [
      {
        id: initialGroupId,
        tabs: [makeWelcomeTab()],
        activeTabId: 'tab-welcome',
      },
    ],
    activeGroupId: initialGroupId,
    cursorLine: 1,
    cursorColumn: 1,
    selectionLength: 0,
    wordCount: 0,

    diagnostics: [],
    outputLogs: [
      {
        id: 'boot-1',
        channel: 'Nullspace',
        timestamp: nowTime(),
        text: 'Nullspace IDE initialized — Monaco Editor + Rust Backend ready.',
        level: 'info',
      },
    ],
    selectedOutputChannel: 'All',
    breakpoints: [],
    gitStatus: {
      isRepo: false,
      branch: '',
      ahead: 0,
      behind: 0,
      staged: [],
      changes: [],
    },
    gitLog: [],
    gitBranches: [],
    terminals: [],
    activeTerminalId: null,

    settings: DEFAULT_SETTINGS,
    extensions: BUILTIN_EXTENSIONS,

    paletteOpen: false,
    paletteMode: 'commands',
    notifications: [],
    notificationsPanelOpen: false,
    inputModal: null,
    untitledCounter: 1,

    initApp: async () => {
      try {
        const raw = await backend.loadAppConfig();
        if (raw) {
          const parsed = JSON.parse(raw);
          const mergedSettings = { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) };
          // Migrate legacy default void theme to cozy if user hadn't customized it
          if (!parsed.settings?.cozyMigrated) {
            mergedSettings.theme = 'nullspace-cozy';
            mergedSettings.fontFamily = DEFAULT_SETTINGS.fontFamily;
          }
          set((state) => ({
            settings: mergedSettings,
            recentWorkspaces: Array.isArray(parsed.recentWorkspaces) ? parsed.recentWorkspaces : [],
            extensions: state.extensions.map((ext) => {
              const saved = parsed.extensions?.find((x: { id: string }) => x.id === ext.id);
              return saved ? { ...ext, installed: saved.installed, enabled: saved.enabled } : ext;
            }),
          }));
        }
      } catch {
        // Ignore corrupt config
      }

      // Auto-open current directory in native mode (if launched from src-tauri, open parent project root)
      const sys = await backend.getSystemInfo().catch(() => null);
      if (sys?.currentDir) {
        const normalized = sys.currentDir.replace(/[\\/]+$/, '');
        const initialDir = normalized.toLowerCase().endsWith('src-tauri')
          ? dirname(normalized)
          : normalized;
        await get().openWorkspaceFolder(initialDir);
      } else if (!backend.isNative()) {
        await get().openWorkspaceFolder(backend.virtualRoot);
      }
    },

    openWorkspaceFolder: async (explicitPath?: string) => {
      const target = explicitPath ?? (await backend.pickFolder());
      if (!target) return;

      try {
        const tree = await backend.readDirTree(target, 2);
        const allFiles = await backend.listWorkspaceFiles(target).catch(() => []);
        const name = basename(target);
        const recent = [target, ...get().recentWorkspaces.filter((r) => r !== target)].slice(0, 8);

        set({
          workspacePath: target,
          workspaceName: name.toUpperCase(),
          fileTree: tree,
          allWorkspaceFiles: allFiles,
          recentWorkspaces: recent,
          expandedDirs: {},
          selectedExplorerPath: target,
        });

        persistConfig();
        backend.watchWorkspace(target).catch(() => {});
        get().appendOutput('Nullspace', `Opened workspace: ${target}`);
        await get().refreshGit();
      } catch (err) {
        get().notify(`Failed to open folder: ${String(err)}`, 'error');
      }
    },

    refreshFileTree: async () => {
      const root = get().workspacePath;
      if (!root) return;
      try {
        const tree = await backend.readDirTree(root, 2);
        const allFiles = await backend.listWorkspaceFiles(root).catch(() => []);
        set({ fileTree: tree, allWorkspaceFiles: allFiles });
      } catch {
        // Ignore transient fs errors
      }
    },

    toggleDirExpanded: async (dirPath: string) => {
      const expanded = !!get().expandedDirs[dirPath];
      if (expanded) {
        set((s) => ({ expandedDirs: { ...s.expandedDirs, [dirPath]: false } }));
        return;
      }

      set((s) => ({ expandedDirs: { ...s.expandedDirs, [dirPath]: true } }));

      // Lazy-load children if not yet loaded
      const findNode = (entries: FileEntry[]): FileEntry | null => {
        for (const e of entries) {
          if (e.path === dirPath) return e;
          if (e.children) {
            const found = findNode(e.children);
            if (found) return found;
          }
        }
        return null;
      };

      const targetNode = findNode(get().fileTree);
      if (targetNode && !targetNode.children) {
        try {
          const children = await backend.readDirChildren(dirPath);
          const injectChildren = (entries: FileEntry[]): FileEntry[] =>
            entries.map((e) => {
              if (e.path === dirPath) return { ...e, children };
              if (e.children) return { ...e, children: injectChildren(e.children) };
              return e;
            });
          set((s) => ({ fileTree: injectChildren(s.fileTree) }));
        } catch {
          // ignore
        }
      }
    },

    setSelectedExplorerPath: (path) => set({ selectedExplorerPath: path }),

    openFile: async (path, opts) => {
      const targetGroupId = opts?.groupId || get().activeGroupId;
      const groups = get().editorGroups;
      const group = groups.find((g) => g.id === targetGroupId) || groups[0];

      // Check if already open in target group
      const existing = group.tabs.find((t) => t.path === path && (t.kind === 'file' || t.kind === 'image'));
      if (existing) {
        set((s) => ({
          activeGroupId: group.id,
          editorGroups: s.editorGroups.map((g) =>
            g.id === group.id
              ? {
                  ...g,
                  activeTabId: existing.id,
                  tabs: g.tabs.map((t) =>
                    t.id === existing.id && opts?.line
                      ? { ...t, revealLine: opts.line, revealColumn: opts.column || 1, revealNonce: Date.now() }
                      : t,
                  ),
                }
              : g,
          ),
        }));
        return;
      }

      try {
        if (isImageFile(path)) {
          const dataUrl = await backend.readFileBase64(path);
          const newTab: EditorTab = {
            id: `img-${path}-${Date.now()}`,
            kind: 'image',
            title: basename(path),
            path,
            content: '',
            savedContent: '',
            language: 'plaintext',
            lineEnding: 'LF',
            encoding: 'BINARY',
            isDirty: false,
            imageDataUrl: dataUrl,
          };
          set((s) => ({
            activeGroupId: group.id,
            editorGroups: s.editorGroups.map((g) =>
              g.id === group.id
                ? {
                    ...g,
                    tabs: [...g.tabs.filter((t) => t.kind !== 'welcome'), newTab],
                    activeTabId: newTab.id,
                  }
                : g,
            ),
          }));
          return;
        }

        const file = await backend.readFile(path);
        if (file.isBinary) {
          get().notify(`Cannot open binary file: ${basename(path)}`, 'warn');
          return;
        }

        const newTab: EditorTab = {
          id: `file-${path}-${Date.now()}`,
          kind: 'file',
          title: basename(path),
          path,
          content: file.content,
          savedContent: file.content,
          language: detectLanguageFromPath(path),
          lineEnding: file.lineEnding,
          encoding: 'UTF-8',
          isDirty: false,
          revealLine: opts?.line,
          revealColumn: opts?.column || 1,
          revealNonce: opts?.line ? Date.now() : undefined,
        };

        set((s) => ({
          activeGroupId: group.id,
          editorGroups: s.editorGroups.map((g) =>
            g.id === group.id
              ? {
                  ...g,
                  tabs: [...g.tabs.filter((t) => t.kind !== 'welcome'), newTab],
                  activeTabId: newTab.id,
                }
              : g,
          ),
        }));
      } catch (err) {
        get().notify(`Failed to open ${basename(path)}: ${String(err)}`, 'error');
      }
    },

    openNewUntitledFile: () => {
      const n = get().untitledCounter;
      const newTab: EditorTab = {
        id: `untitled-${n}-${Date.now()}`,
        kind: 'file',
        title: `Untitled-${n}`,
        content: '',
        savedContent: '',
        language: 'plaintext',
        lineEnding: 'LF',
        encoding: 'UTF-8',
        isDirty: true,
      };
      set((s) => ({
        untitledCounter: n + 1,
        editorGroups: s.editorGroups.map((g) =>
          g.id === s.activeGroupId
            ? {
                ...g,
                tabs: [...g.tabs.filter((t) => t.kind !== 'welcome'), newTab],
                activeTabId: newTab.id,
              }
            : g,
        ),
      }));
    },

    openWelcomeTab: () => {
      const gId = get().activeGroupId;
      set((s) => ({
        editorGroups: s.editorGroups.map((g) => {
          if (g.id !== gId) return g;
          const existing = g.tabs.find((t) => t.kind === 'welcome');
          if (existing) return { ...g, activeTabId: existing.id };
          const w = makeWelcomeTab();
          return { ...g, tabs: [...g.tabs, w], activeTabId: w.id };
        }),
      }));
    },

    openSettingsTab: () => {
      const gId = get().activeGroupId;
      set((s) => ({
        editorGroups: s.editorGroups.map((g) => {
          if (g.id !== gId) return g;
          const existing = g.tabs.find((t) => t.kind === 'settings');
          if (existing) return { ...g, activeTabId: existing.id };
          const tab: EditorTab = {
            id: 'tab-settings',
            kind: 'settings',
            title: 'Settings',
            content: '',
            savedContent: '',
            language: 'json',
            lineEnding: 'LF',
            encoding: 'UTF-8',
            isDirty: false,
          };
          return { ...g, tabs: [...g.tabs, tab], activeTabId: tab.id };
        }),
      }));
    },

    openSettingsJsonTab: () => {
      const gId = get().activeGroupId;
      const jsonStr = JSON.stringify(get().settings, null, 2);
      set((s) => ({
        editorGroups: s.editorGroups.map((g) => {
          if (g.id !== gId) return g;
          const existing = g.tabs.find((t) => t.id === 'tab-settings-json');
          if (existing) return { ...g, activeTabId: existing.id };
          const tab: EditorTab = {
            id: 'tab-settings-json',
            kind: 'file',
            title: 'settings.json',
            path: '__nullspace_settings__.json',
            content: jsonStr,
            savedContent: jsonStr,
            language: 'json',
            lineEnding: 'LF',
            encoding: 'UTF-8',
            isDirty: false,
          };
          return { ...g, tabs: [...g.tabs, tab], activeTabId: tab.id };
        }),
      }));
    },

    openKeybindingsTab: () => {
      const gId = get().activeGroupId;
      set((s) => ({
        editorGroups: s.editorGroups.map((g) => {
          if (g.id !== gId) return g;
          const existing = g.tabs.find((t) => t.kind === 'keybindings');
          if (existing) return { ...g, activeTabId: existing.id };
          const tab: EditorTab = {
            id: 'tab-keybindings',
            kind: 'keybindings',
            title: 'Keyboard Shortcuts',
            content: '',
            savedContent: '',
            language: 'plaintext',
            lineEnding: 'LF',
            encoding: 'UTF-8',
            isDirty: false,
          };
          return { ...g, tabs: [...g.tabs, tab], activeTabId: tab.id };
        }),
      }));
    },

    openDiffTab: (title, original, modified, filePath) => {
      const gId = get().activeGroupId;
      const tabId = `diff-${filePath}`;
      const tab: EditorTab = {
        id: tabId,
        kind: 'diff',
        title,
        diffTitle: title,
        path: filePath,
        content: modified,
        savedContent: modified,
        originalContent: original,
        language: detectLanguageFromPath(filePath),
        lineEnding: 'LF',
        encoding: 'UTF-8',
        isDirty: false,
      };
      set((s) => ({
        editorGroups: s.editorGroups.map((g) => {
          if (g.id !== gId) return g;
          const withoutOld = g.tabs.filter((t) => t.id !== tabId && t.kind !== 'welcome');
          return { ...g, tabs: [...withoutOld, tab], activeTabId: tab.id };
        }),
      }));
    },

    openMarkdownPreview: (sourceTab) => {
      const active = sourceTab ? { tab: sourceTab } : get().getActiveTab();
      if (!active || (!active.tab.path && active.tab.language !== 'markdown')) return;
      const tab = active.tab;
      if (tab.language !== 'markdown' && !(tab.path && isMarkdownFile(tab.path))) {
        get().notify('Markdown Preview is available for Markdown files.', 'info');
        return;
      }

      // Open preview in second split group (or create one)
      const groups = get().editorGroups;
      let targetGroupId = groups.length > 1 ? groups[1].id : `group-${Date.now()}`;
      const previewTab: EditorTab = {
        id: `md-preview-${tab.path || tab.id}`,
        kind: 'markdown-preview',
        title: `Preview ${tab.title}`,
        path: tab.path,
        content: tab.content,
        savedContent: tab.content,
        language: 'markdown',
        lineEnding: 'LF',
        encoding: 'UTF-8',
        isDirty: false,
      };

      if (groups.length === 1) {
        set({
          editorGroups: [
            ...groups,
            { id: targetGroupId, tabs: [previewTab], activeTabId: previewTab.id },
          ],
        });
      } else {
        set({
          editorGroups: groups.map((g) =>
            g.id === targetGroupId
              ? {
                  ...g,
                  tabs: [...g.tabs.filter((t) => t.id !== previewTab.id), previewTab],
                  activeTabId: previewTab.id,
                }
              : g,
          ),
        });
      }
    },

    closeTab: (groupId, tabId) => {
      set((s) => {
        const updated = s.editorGroups
          .map((g) => {
            if (g.id !== groupId) return g;
            const idx = g.tabs.findIndex((t) => t.id === tabId);
            const remaining = g.tabs.filter((t) => t.id !== tabId);
            let nextActive = g.activeTabId;
            if (g.activeTabId === tabId) {
              nextActive = remaining[Math.min(idx, remaining.length - 1)]?.id ?? null;
            }
            return { ...g, tabs: remaining, activeTabId: nextActive };
          })
          .filter((g, _, arr) => arr.length === 1 || g.tabs.length > 0);

        const activeGroupId = updated.some((g) => g.id === s.activeGroupId)
          ? s.activeGroupId
          : updated[0].id;

        return { editorGroups: updated, activeGroupId };
      });
    },

    closeOtherTabs: (groupId, keepTabId) => {
      set((s) => ({
        editorGroups: s.editorGroups.map((g) =>
          g.id === groupId
            ? {
                ...g,
                tabs: g.tabs.filter((t) => t.id === keepTabId || t.isPinned),
                activeTabId: keepTabId,
              }
            : g,
        ),
      }));
    },

    closeAllTabs: (groupId) => {
      set((s) => {
        if (!groupId) {
          return {
            editorGroups: [{ id: initialGroupId, tabs: [], activeTabId: null }],
            activeGroupId: initialGroupId,
          };
        }
        const updated = s.editorGroups
          .map((g) => (g.id === groupId ? { ...g, tabs: [], activeTabId: null } : g))
          .filter((g, _, arr) => arr.length === 1 || g.tabs.length > 0);
        return {
          editorGroups: updated,
          activeGroupId: updated[0].id,
        };
      });
    },

    setActiveTab: (groupId, tabId) =>
      set((s) => ({
        activeGroupId: groupId,
        editorGroups: s.editorGroups.map((g) => (g.id === groupId ? { ...g, activeTabId: tabId } : g)),
      })),

    setActiveGroup: (groupId) => set({ activeGroupId: groupId }),

    splitEditorRight: () => {
      const active = get().getActiveTab();
      if (get().editorGroups.length >= 3) {
        get().notify('Maximum 3 side-by-side editor groups reached.', 'info');
        return;
      }
      const newGroupId = `group-${Date.now()}`;
      const clonedTab: EditorTab | null = active
        ? { ...active.tab, id: `${active.tab.id}-split-${Date.now()}` }
        : makeWelcomeTab();

      set((s) => ({
        activeGroupId: newGroupId,
        editorGroups: [
          ...s.editorGroups,
          {
            id: newGroupId,
            tabs: clonedTab ? [clonedTab] : [],
            activeTabId: clonedTab ? clonedTab.id : null,
          },
        ],
      }));
    },

    closeEditorGroup: (groupId) => {
      set((s) => {
        if (s.editorGroups.length <= 1) {
          return {
            editorGroups: [{ id: initialGroupId, tabs: [], activeTabId: null }],
            activeGroupId: initialGroupId,
          };
        }
        const remaining = s.editorGroups.filter((g) => g.id !== groupId);
        return {
          editorGroups: remaining,
          activeGroupId: remaining[0].id,
        };
      });
    },

    togglePinTab: (groupId, tabId) => {
      set((s) => ({
        editorGroups: s.editorGroups.map((g) => {
          if (g.id !== groupId) return g;
          const tabs = g.tabs.map((t) => (t.id === tabId ? { ...t, isPinned: !t.isPinned } : t));
          tabs.sort((a, b) => Number(!!b.isPinned) - Number(!!a.isPinned));
          return { ...g, tabs };
        }),
      }));
    },

    reorderTabs: (groupId, fromIdx, toIdx) => {
      set((s) => ({
        editorGroups: s.editorGroups.map((g) => {
          if (g.id !== groupId) return g;
          const next = [...g.tabs];
          const [moved] = next.splice(fromIdx, 1);
          if (!moved) return g;
          next.splice(toIdx, 0, moved);
          return { ...g, tabs: next };
        }),
      }));
    },

    updateTabContent: (groupId, tabId, content) => {
      const targetTab = get()
        .editorGroups.find((g) => g.id === groupId)
        ?.tabs.find((t) => t.id === tabId);
      const targetPath = targetTab?.path;

      set((s) => ({
        editorGroups: s.editorGroups.map((g) => ({
          ...g,
          tabs: g.tabs.map((t) => {
            if (g.id === groupId && t.id === tabId) {
              return { ...t, content, isDirty: content !== t.savedContent };
            }
            // Live-sync markdown preview or split clones of same file
            if (targetPath && t.path === targetPath && (t.kind === 'markdown-preview' || t.kind === 'file')) {
              return {
                ...t,
                content,
                isDirty: t.kind === 'file' ? content !== t.savedContent : false,
              };
            }
            return t;
          }),
        })),
      }));
    },

    updateTabLanguage: (groupId, tabId, language) => {
      set((s) => ({
        editorGroups: s.editorGroups.map((g) =>
          g.id === groupId
            ? { ...g, tabs: g.tabs.map((t) => (t.id === tabId ? { ...t, language } : t)) }
            : g,
        ),
      }));
    },

    toggleTabLineEnding: (groupId, tabId) => {
      set((s) => ({
        editorGroups: s.editorGroups.map((g) =>
          g.id === groupId
            ? {
                ...g,
                tabs: g.tabs.map((t) => {
                  if (t.id !== tabId) return t;
                  const nextEnding = t.lineEnding === 'LF' ? 'CRLF' : 'LF';
                  const normalized = t.content.replace(/\r\n/g, '\n');
                  const content = nextEnding === 'CRLF' ? normalized.replace(/\n/g, '\r\n') : normalized;
                  return { ...t, lineEnding: nextEnding, content, isDirty: true };
                }),
              }
            : g,
        ),
      }));
    },

    saveActiveFile: async () => {
      const active = get().getActiveTab();
      if (!active) return;
      await get().saveFile(active.group.id, active.tab.id);
    },

    saveFile: async (groupId, tabId) => {
      const group = get().editorGroups.find((g) => g.id === groupId);
      const tab = group?.tabs.find((t) => t.id === tabId);
      if (!tab || tab.kind !== 'file') return;

      // Special live settings.json tab
      if (tab.path === '__nullspace_settings__.json') {
        try {
          const parsed = JSON.parse(tab.content);
          get().updateSettings(parsed);
          set((s) => ({
            editorGroups: s.editorGroups.map((g) =>
              g.id === groupId
                ? {
                    ...g,
                    tabs: g.tabs.map((t) =>
                      t.id === tabId ? { ...t, savedContent: t.content, isDirty: false } : t,
                    ),
                  }
                : g,
            ),
          }));
          get().notify('Saved settings.json', 'info');
        } catch (err) {
          get().notify(`Invalid JSON in settings.json: ${String(err)}`, 'error');
        }
        return;
      }

      if (!tab.path) {
        await get().saveFileAs(groupId, tabId);
        return;
      }

      try {
        await backend.writeFile(tab.path, tab.content);
        set((s) => ({
          editorGroups: s.editorGroups.map((g) => ({
            ...g,
            tabs: g.tabs.map((t) =>
              t.path === tab.path && t.kind === 'file'
                ? { ...t, savedContent: tab.content, isDirty: false }
                : t,
            ),
          })),
        }));
        get().appendOutput('Nullspace', `Saved ${tab.path}`);
        get().refreshGit();
      } catch (err) {
        get().notify(`Failed to save ${tab.title}: ${String(err)}`, 'error');
      }
    },

    saveFileAs: async (groupId, tabId) => {
      const group = get().editorGroups.find((g) => g.id === groupId);
      const tab = group?.tabs.find((t) => t.id === tabId);
      if (!tab || tab.kind !== 'file') return;

      const dest = await backend.pickSavePath(tab.title);
      if (!dest) return;

      try {
        await backend.writeFile(dest, tab.content);
        set((s) => ({
          editorGroups: s.editorGroups.map((g) =>
            g.id === groupId
              ? {
                  ...g,
                  tabs: g.tabs.map((t) =>
                    t.id === tabId
                      ? {
                          ...t,
                          path: dest,
                          title: basename(dest),
                          language: detectLanguageFromPath(dest),
                          savedContent: t.content,
                          isDirty: false,
                        }
                      : t,
                  ),
                }
              : g,
          ),
        }));
        await get().refreshFileTree();
        await get().refreshGit();
      } catch (err) {
        get().notify(`Save As failed: ${String(err)}`, 'error');
      }
    },

    saveAllFiles: async () => {
      const groups = get().editorGroups;
      for (const g of groups) {
        for (const t of g.tabs) {
          if (t.kind === 'file' && t.isDirty) {
            await get().saveFile(g.id, t.id);
          }
        }
      }
    },

    getActiveTab: () => {
      const s = get();
      const group = s.editorGroups.find((g) => g.id === s.activeGroupId) || s.editorGroups[0];
      if (!group || !group.activeTabId) return null;
      const tab = group.tabs.find((t) => t.id === group.activeTabId);
      if (!tab) return null;
      return { group, tab };
    },

    createFileInWorkspace: async (parentDir, name) => {
      const target = joinPath(parentDir, name.trim());
      try {
        await backend.createFile(target);
        await get().refreshFileTree();
        await get().openFile(target);
        await get().refreshGit();
      } catch (err) {
        get().notify(`Could not create file: ${String(err)}`, 'error');
      }
    },

    createFolderInWorkspace: async (parentDir, name) => {
      const target = joinPath(parentDir, name.trim());
      try {
        await backend.createDir(target);
        set((s) => ({ expandedDirs: { ...s.expandedDirs, [parentDir]: true, [target]: true } }));
        await get().refreshFileTree();
      } catch (err) {
        get().notify(`Could not create folder: ${String(err)}`, 'error');
      }
    },

    renameEntryInWorkspace: async (oldPath, newName) => {
      const newPath = joinPath(dirname(oldPath), newName.trim());
      try {
        await backend.renameEntry(oldPath, newPath);
        set((s) => ({
          editorGroups: s.editorGroups.map((g) => ({
            ...g,
            tabs: g.tabs.map((t) =>
              t.path === oldPath
                ? {
                    ...t,
                    path: newPath,
                    title: basename(newPath),
                    language: detectLanguageFromPath(newPath),
                  }
                : t,
            ),
          })),
        }));
        await get().refreshFileTree();
        await get().refreshGit();
      } catch (err) {
        get().notify(`Rename failed: ${String(err)}`, 'error');
      }
    },

    deleteEntryInWorkspace: async (targetPath) => {
      try {
        await backend.deleteEntry(targetPath);
        set((s) => ({
          editorGroups: s.editorGroups.map((g) => {
            const remaining = g.tabs.filter((t) => t.path !== targetPath);
            const activeTabId = remaining.some((t) => t.id === g.activeTabId)
              ? g.activeTabId
              : remaining[0]?.id ?? null;
            return { ...g, tabs: remaining, activeTabId };
          }),
        }));
        await get().refreshFileTree();
        await get().refreshGit();
      } catch (err) {
        get().notify(`Delete failed: ${String(err)}`, 'error');
      }
    },

    setActiveView: (view) =>
      set((s) => {
        if (s.activeView === view && s.sidebarVisible) {
          return { sidebarVisible: false };
        }
        return { activeView: view, sidebarVisible: true };
      }),

    toggleSidebar: () => set((s) => ({ sidebarVisible: !s.sidebarVisible })),
    setSidebarWidth: (w) => set({ sidebarWidth: Math.max(180, Math.min(540, w)) }),
    toggleSecondarySidebar: () => set((s) => ({ secondarySidebarVisible: !s.secondarySidebarVisible })),
    setSecondarySidebarWidth: (w) => set({ secondarySidebarWidth: Math.max(200, Math.min(520, w)) }),

    togglePanel: (tab) =>
      set((s) => {
        if (tab && (!s.panelVisible || s.activePanelTab !== tab)) {
          return { panelVisible: true, activePanelTab: tab };
        }
        return { panelVisible: !s.panelVisible };
      }),

    setActivePanelTab: (tab) => set({ activePanelTab: tab, panelVisible: true }),
    setPanelHeight: (h) => set({ panelHeight: Math.max(120, Math.min(600, h)) }),

    toggleZenMode: () => {
      const next = !get().zenMode;
      windowApi.setFullscreen(next).catch(() => {});
      set({
        zenMode: next,
        sidebarVisible: !next,
        panelVisible: false,
        secondarySidebarVisible: false,
      });
    },

    setCursorInfo: (line, column, selectionLength, wordCount) =>
      set({ cursorLine: line, cursorColumn: column, selectionLength, wordCount }),

    setDiagnosticsForFile: (filePath, items) =>
      set((s) => ({
        diagnostics: [...s.diagnostics.filter((d) => d.filePath !== filePath), ...items],
      })),

    toggleBreakpoint: (filePath, line) =>
      set((s) => {
        const exists = s.breakpoints.find((b) => b.filePath === filePath && b.line === line);
        if (exists) {
          return { breakpoints: s.breakpoints.filter((b) => b.id !== exists.id) };
        }
        return {
          breakpoints: [
            ...s.breakpoints,
            {
              id: `bp-${filePath}-${line}`,
              filePath,
              fileName: basename(filePath),
              line,
              enabled: true,
            },
          ],
        };
      }),

    clearBreakpoints: () => set({ breakpoints: [] }),

    appendOutput: (channel, text, level = 'info') =>
      set((s) => ({
        outputLogs: [
          ...s.outputLogs.slice(-400),
          {
            id: `out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            channel,
            timestamp: nowTime(),
            text,
            level,
          },
        ],
      })),

    clearOutput: () => set({ outputLogs: [] }),
    setSelectedOutputChannel: (ch) => set({ selectedOutputChannel: ch }),

    notify: (message, level = 'info', detail) => {
      const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const item: NotificationItem = { id, message, detail, level, timestamp: nowTime() };
      set((s) => ({ notifications: [item, ...s.notifications].slice(0, 30) }));
      setTimeout(() => {
        set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) }));
      }, 4800);
    },

    dismissNotification: (id) =>
      set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) })),

    toggleNotificationsPanel: () =>
      set((s) => ({ notificationsPanelOpen: !s.notificationsPanelOpen })),

    refreshGit: async () => {
      const root = get().workspacePath;
      if (!root) return;
      try {
        const status = await backend.gitStatus(root);
        let log: GitCommitEntry[] = [];
        let branches: string[] = [];
        if (status.isRepo) {
          [log, branches] = await Promise.all([
            backend.gitLog(root, 20).catch(() => []),
            backend.gitBranches(root).catch(() => []),
          ]);
        }
        set({ gitStatus: status, gitLog: log, gitBranches: branches });
      } catch {
        // Ignore git errors
      }
    },

    stageGitPaths: async (paths) => {
      const root = get().workspacePath;
      if (!root) return;
      try {
        await backend.gitStage(root, paths);
        await get().refreshGit();
      } catch (err) {
        get().notify(`Git stage failed: ${String(err)}`, 'error');
      }
    },

    unstageGitPaths: async (paths) => {
      const root = get().workspacePath;
      if (!root) return;
      try {
        await backend.gitUnstage(root, paths);
        await get().refreshGit();
      } catch (err) {
        get().notify(`Git unstage failed: ${String(err)}`, 'error');
      }
    },

    discardGitPath: async (relPath) => {
      const root = get().workspacePath;
      if (!root) return;
      try {
        await backend.gitDiscard(root, relPath);
        await get().refreshFileTree();
        await get().refreshGit();
        get().notify(`Discarded changes in ${relPath}`, 'info');
      } catch (err) {
        get().notify(`Discard failed: ${String(err)}`, 'error');
      }
    },

    commitGit: async (message) => {
      const root = get().workspacePath;
      if (!root) return;
      try {
        const out = await backend.gitCommit(root, message);
        get().appendOutput('Git', out);
        get().notify('Committed changes to Git', 'info');
        await get().refreshGit();
      } catch (err) {
        get().notify(`Git commit failed: ${String(err)}`, 'error');
      }
    },

    checkoutGitBranch: async (branch, createNew = false) => {
      const root = get().workspacePath;
      if (!root) return;
      try {
        const out = await backend.gitCheckout(root, branch, createNew);
        get().appendOutput('Git', out || `Switched to branch ${branch}`);
        get().notify(`Switched to branch '${branch}'`, 'info');
        await get().refreshGit();
        await get().refreshFileTree();
      } catch (err) {
        get().notify(`Branch switch failed: ${String(err)}`, 'error');
      }
    },

    openGitDiff: async (relPath, staged) => {
      const root = get().workspacePath;
      if (!root) return;
      try {
        const diff = await backend.gitDiff(root, relPath, staged);
        const label = staged
          ? `${basename(relPath)} (Index ↔ HEAD)`
          : `${basename(relPath)} (Working Tree ↔ HEAD)`;
        get().openDiffTab(label, diff.original, diff.modified, diff.filePath);
      } catch (err) {
        get().notify(`Could not load diff: ${String(err)}`, 'error');
      }
    },

    initGitRepo: async () => {
      const root = get().workspacePath;
      if (!root) return;
      try {
        const out = await backend.gitInit(root);
        get().appendOutput('Git', out);
        get().notify('Initialized Git repository', 'info');
        await get().refreshGit();
      } catch (err) {
        get().notify(`Git init failed: ${String(err)}`, 'error');
      }
    },

    addTerminalSession: (info) =>
      set((s) => ({
        terminals: [...s.terminals, info],
        activeTerminalId: info.id,
      })),

    removeTerminalSession: (id) =>
      set((s) => {
        const remaining = s.terminals.filter((t) => t.id !== id);
        return {
          terminals: remaining,
          activeTerminalId:
            s.activeTerminalId === id ? remaining[remaining.length - 1]?.id ?? null : s.activeTerminalId,
        };
      }),

    setActiveTerminalId: (id) => set({ activeTerminalId: id }),

    runActiveFile: async () => {
      const active = get().getActiveTab();
      const cwd = get().workspacePath || '.';
      if (!active || !active.tab.path) {
        get().notify('Open a saved file to run it.', 'warn');
        return;
      }

      const filePath = active.tab.path;
      const ext = (filePath.split('.').pop() || '').toLowerCase();
      let cmd = '';
      if (ext === 'js' || ext === 'mjs' || ext === 'cjs') cmd = `node "${filePath}"`;
      else if (ext === 'ts' || ext === 'tsx') cmd = `npx tsx "${filePath}"`;
      else if (ext === 'py') cmd = `python "${filePath}"`;
      else if (ext === 'rs') cmd = `cargo run`;
      else if (ext === 'ps1') cmd = `powershell -File "${filePath}"`;
      else if (ext === 'sh') cmd = `bash "${filePath}"`;
      else {
        get().notify(`No default runner configured for .${ext} files.`, 'warn');
        return;
      }

      await get().runCustomTask(cmd);
    },

    runCustomTask: async (command) => {
      const cwd = get().workspacePath || '.';
      set({ panelVisible: true, activePanelTab: 'output', selectedOutputChannel: 'Runner' });
      get().appendOutput('Runner', `$ ${command}`);
      try {
        const res = await backend.runCommandTask(cwd, command);
        if (res.stdout) get().appendOutput('Runner', res.stdout.trimEnd());
        if (res.stderr) get().appendOutput('Runner', res.stderr.trimEnd(), 'error');
        get().appendOutput(
          'Runner',
          `Process exited with code ${res.exitCode}`,
          res.exitCode === 0 ? 'info' : 'error',
        );
      } catch (err) {
        get().appendOutput('Runner', String(err), 'error');
      }
    },

    updateSettings: (partial) => {
      set((s) => ({ settings: { ...s.settings, ...partial } }));
      persistConfig();
    },

    resetSettings: () => {
      set({ settings: DEFAULT_SETTINGS });
      persistConfig();
      get().notify('Reset all settings to Nullspace defaults', 'info');
    },

    toggleExtensionInstall: (id) => {
      set((s) => ({
        extensions: s.extensions.map((e) =>
          e.id === id ? { ...e, installed: !e.installed, enabled: !e.installed } : e,
        ),
      }));
      persistConfig();
    },

    toggleExtensionEnable: (id) => {
      set((s) => ({
        extensions: s.extensions.map((e) => (e.id === id ? { ...e, enabled: !e.enabled } : e)),
      }));
      persistConfig();
    },

    openPalette: (mode = 'commands') => set({ paletteOpen: true, paletteMode: mode }),
    closePalette: () => set({ paletteOpen: false }),
    openInputModal: (config) => set({ inputModal: config }),
    closeInputModal: () => set({ inputModal: null }),
  };
});
