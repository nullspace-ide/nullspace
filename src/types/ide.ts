import type { NullspaceThemeId } from '../monaco/setup';

export interface FileEntry {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  modified: number;
  children?: FileEntry[] | null;
}

export interface FileContent {
  path: string;
  content: string;
  isBinary: boolean;
  lineEnding: 'LF' | 'CRLF';
  size: number;
  modified: number;
}

export interface SearchMatch {
  lineNumber: number;
  column: number;
  length: number;
  lineText: string;
}

export interface SearchFileResult {
  path: string;
  relativePath: string;
  matches: SearchMatch[];
}

export interface SearchOptions {
  root: string;
  query: string;
  caseSensitive: boolean;
  wholeWord: boolean;
  useRegex: boolean;
  includePattern?: string;
  excludePattern?: string;
}

export interface GitFileStatus {
  path: string;
  fullPath: string;
  status: string;
  staged: boolean;
}

export interface GitStatusSummary {
  isRepo: boolean;
  branch: string;
  ahead: number;
  behind: number;
  staged: GitFileStatus[];
  changes: GitFileStatus[];
}

export interface GitDiffPayload {
  original: string;
  modified: string;
  filePath: string;
}

export interface GitCommitEntry {
  hash: string;
  shortHash: string;
  message: string;
  author: string;
  relativeDate: string;
}

export type TabKind =
  | 'file'
  | 'welcome'
  | 'diff'
  | 'settings'
  | 'keybindings'
  | 'markdown-preview'
  | 'image';

export interface EditorTab {
  id: string;
  kind: TabKind;
  title: string;
  path?: string;
  content: string;
  savedContent: string;
  language: string;
  lineEnding: 'LF' | 'CRLF';
  encoding: string;
  isDirty: boolean;
  isPinned?: boolean;
  // For diff tabs
  originalContent?: string;
  diffTitle?: string;
  // For image tabs
  imageDataUrl?: string;
  // Cursor / reveal target
  revealLine?: number;
  revealColumn?: number;
  revealNonce?: number;
}

export interface EditorGroup {
  id: string;
  tabs: EditorTab[];
  activeTabId: string | null;
}

export type ActivityView = 'explorer' | 'search' | 'git' | 'debug' | 'extensions';
export type BottomPanelTab = 'problems' | 'output' | 'debug-console' | 'terminal' | 'ports';

export interface DiagnosticItem {
  id: string;
  filePath: string;
  fileName: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  line: number;
  column: number;
  source?: string;
}

export interface OutputLogEntry {
  id: string;
  channel: 'Nullspace' | 'Git' | 'Tasks' | 'Runner';
  timestamp: string;
  text: string;
  level: 'info' | 'warn' | 'error';
}

export interface BreakpointItem {
  id: string;
  filePath: string;
  fileName: string;
  line: number;
  enabled: boolean;
  condition?: string;
}

export interface ExtensionItem {
  id: string;
  name: string;
  publisher: string;
  version: string;
  description: string;
  category: string;
  installed: boolean;
  enabled: boolean;
  builtIn: boolean;
}

export interface NotificationItem {
  id: string;
  message: string;
  detail?: string;
  level: 'info' | 'warn' | 'error';
  timestamp: string;
}

export interface DocumentSymbolItem {
  name: string;
  kind: 'function' | 'class' | 'interface' | 'const' | 'struct' | 'enum' | 'heading';
  line: number;
}

export interface EditorSettings {
  theme: NullspaceThemeId;
  fontSize: number;
  fontFamily: string;
  lineHeight: number;
  tabSize: number;
  insertSpaces: boolean;
  wordWrap: 'off' | 'on' | 'wordWrapColumn';
  minimap: boolean;
  lineNumbers: 'on' | 'relative' | 'off';
  renderWhitespace: 'none' | 'boundary' | 'selection' | 'all';
  bracketPairColorization: boolean;
  stickyScroll: boolean;
  smoothScrolling: boolean;
  cursorBlinking: 'blink' | 'smooth' | 'phase' | 'expand' | 'solid';
  cursorStyle: 'line' | 'block' | 'underline';
  autoSave: 'off' | 'afterDelay';
  autoSaveDelay: number;
  formatOnSave: boolean;
  fontLigatures: boolean;
  terminalFontSize: number;
  breadcrumbs: boolean;
  sidebarPosition: 'left' | 'right';
}

export interface TerminalSessionInfo {
  id: string;
  name: string;
  shell: string;
  cwd: string;
}

export type PaletteMode = 'commands' | 'files' | 'symbols' | 'goto-line' | 'themes' | 'branches';

export interface CommandAction {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  run: () => void | Promise<void>;
}

export interface InputModalConfig {
  title: string;
  placeholder?: string;
  defaultValue?: string;
  confirmLabel?: string;
  onConfirm: (value: string) => void | Promise<void>;
}
