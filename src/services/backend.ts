import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { open as openDialog, save as saveDialog } from '@tauri-apps/plugin-dialog';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type {
  FileContent,
  FileEntry,
  GitCommitEntry,
  GitDiffPayload,
  GitStatusSummary,
  SearchFileResult,
  SearchOptions,
} from '../types/ide';

export function isTauriEnv(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

// ---------- In-memory Virtual Workspace (fallback when running in browser dev/preview) ----------
const VIRTUAL_ROOT = '/nullspace-workspace';
const virtualFiles = new Map<string, string>([
  [
    `${VIRTUAL_ROOT}/README.md`,
    `# Nullspace

A monochrome **dark & white** code editor engineered with **Monaco Editor**, **TypeScript**, **Rust**, and **Tailwind CSS**.

## Key Features
- **Full Monaco Workbench** — Multi-tab, split editor groups, diff viewer, sticky scroll, minimap, breadcrumbs, and TypeScript IntelliSense
- **Rust Native Backend** — Blazing-fast workspace search & replace, real-time filesystem watcher, Git integration, and native PTY terminal
- **Keyboard-First** — \`Ctrl+Shift+P\` Command Palette, \`Ctrl+P\` Quick Open, \`Ctrl+\\\` Split Editor, \`Ctrl+\`\` Integrated Terminal

## Quick Shortcuts
| Action | Shortcut |
| --- | --- |
| Command Palette | \`Ctrl+Shift+P\` |
| Quick Open File | \`Ctrl+P\` |
| Global Search | \`Ctrl+Shift+F\` |
| Toggle Sidebar | \`Ctrl+B\` |
| Toggle Terminal | \`Ctrl+\`\` |
| Split Editor | \`Ctrl+\\\` |
| Zen Mode | \`Ctrl+K Z\` |
`,
  ],
  [
    `${VIRTUAL_ROOT}/src/main.ts`,
    `interface SingularityConfig {
  name: string;
  theme: 'nullspace-void' | 'nullspace-obsidian' | 'nullspace-hc';
  acceleration: 'rust-native' | 'wasm';
  features: string[];
}

export class NullspaceEngine {
  private readonly config: SingularityConfig;

  constructor(config: SingularityConfig) {
    this.config = config;
  }

  public describe(): string {
    return \`[\${this.config.name}] running in \${this.config.theme} (\${this.config.acceleration})\`;
  }

  public listFeatures(): string[] {
    return this.config.features.map((f, i) => \`\${i + 1}. \${f}\`);
  }
}

const engine = new NullspaceEngine({
  name: 'Nullspace IDE',
  theme: 'nullspace-void',
  acceleration: 'rust-native',
  features: [
    'Monaco Editor + TypeScript Language Service',
    'Rust Ripgrep-style Search & Replace',
    'Integrated Native PTY Terminal',
    'Git Source Control & Inline Diffs',
  ],
});

console.log(engine.describe());
`,
  ],
  [
    `${VIRTUAL_ROOT}/src/lib.rs`,
    `//! Nullspace Core Workspace Engine (Rust)

use std::path::PathBuf;

#[derive(Debug, Clone)]
pub struct Workspace {
    pub root: PathBuf,
    pub active_branch: String,
}

impl Workspace {
    pub fn open(root: impl Into<PathBuf>) -> Self {
        Self {
            root: root.into(),
            active_branch: String::from("main"),
        }
    }

    pub fn summary(&self) -> String {
        format!("Workspace({}) on branch {}", self.root.display(), self.active_branch)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn opens_workspace() {
        let ws = Workspace::open("/nullspace-workspace");
        assert_eq!(ws.active_branch, "main");
    }
}
`,
  ],
  [
    `${VIRTUAL_ROOT}/package.json`,
    `{
  "name": "nullspace-demo",
  "version": "1.0.0",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build"
  }
}
`,
  ],
]);

const virtualOriginalFiles = new Map(virtualFiles);
const virtualStaged = new Set<string>();

function buildVirtualTree(): FileEntry[] {
  const rootChildren: FileEntry[] = [];
  const dirMap = new Map<string, FileEntry>();

  const ensureDir = (dirPath: string): FileEntry[] => {
    if (dirPath === VIRTUAL_ROOT) return rootChildren;
    const existing = dirMap.get(dirPath);
    if (existing) {
      if (!existing.children) existing.children = [];
      return existing.children;
    }
    const parent = dirPath.substring(0, dirPath.lastIndexOf('/')) || VIRTUAL_ROOT;
    const name = dirPath.substring(dirPath.lastIndexOf('/') + 1);
    const parentList = ensureDir(parent);
    const node: FileEntry = {
      name,
      path: dirPath,
      isDir: true,
      size: 0,
      modified: Math.floor(Date.now() / 1000),
      children: [],
    };
    dirMap.set(dirPath, node);
    parentList.push(node);
    return node.children!;
  };

  for (const [fullPath, content] of virtualFiles.entries()) {
    const parent = fullPath.substring(0, fullPath.lastIndexOf('/')) || VIRTUAL_ROOT;
    const name = fullPath.substring(fullPath.lastIndexOf('/') + 1);
    const list = ensureDir(parent);
    list.push({
      name,
      path: fullPath,
      isDir: false,
      size: content.length,
      modified: Math.floor(Date.now() / 1000),
    });
  }

  const sortTree = (entries: FileEntry[]) => {
    entries.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const e of entries) {
      if (e.children) sortTree(e.children);
    }
  };
  sortTree(rootChildren);
  return rootChildren;
}

// ---------- Window Controls ----------
export const windowApi = {
  async minimize() {
    if (isTauriEnv()) await getCurrentWindow().minimize();
  },
  async toggleMaximize() {
    if (isTauriEnv()) await getCurrentWindow().toggleMaximize();
  },
  async close() {
    if (isTauriEnv()) await getCurrentWindow().close();
  },
  async isMaximized(): Promise<boolean> {
    if (isTauriEnv()) return getCurrentWindow().isMaximized();
    return false;
  },
  async startDragging() {
    if (isTauriEnv()) await getCurrentWindow().startDragging();
  },
  async setFullscreen(fullscreen: boolean) {
    if (isTauriEnv()) await getCurrentWindow().setFullscreen(fullscreen);
  },
};

// ---------- Unified Backend API ----------
export const backend = {
  isNative: isTauriEnv,
  virtualRoot: VIRTUAL_ROOT,

  async pickFolder(): Promise<string | null> {
    if (isTauriEnv()) {
      const selected = await openDialog({ directory: true, multiple: false, title: 'Open Folder in Nullspace' });
      return typeof selected === 'string' ? selected : null;
    }
    return VIRTUAL_ROOT;
  },

  async pickFile(): Promise<string | null> {
    if (isTauriEnv()) {
      const selected = await openDialog({ directory: false, multiple: false, title: 'Open File in Nullspace' });
      return typeof selected === 'string' ? selected : null;
    }
    return `${VIRTUAL_ROOT}/src/main.ts`;
  },

  async pickSavePath(defaultName?: string): Promise<string | null> {
    if (isTauriEnv()) {
      const selected = await saveDialog({ title: 'Save File As', defaultPath: defaultName });
      return typeof selected === 'string' ? selected : null;
    }
    return `${VIRTUAL_ROOT}/${defaultName || 'untitled.txt'}`;
  },

  async readDirTree(path: string, maxDepth = 2): Promise<FileEntry[]> {
    if (isTauriEnv()) {
      return invoke<FileEntry[]>('read_dir_tree', { path, maxDepth });
    }
    return buildVirtualTree();
  },

  async readDirChildren(path: string): Promise<FileEntry[]> {
    if (isTauriEnv()) {
      return invoke<FileEntry[]>('read_dir_children', { path });
    }
    const findNode = (nodes: FileEntry[]): FileEntry[] => {
      for (const n of nodes) {
        if (n.path === path) return n.children || [];
        if (n.children) {
          const r = findNode(n.children);
          if (r.length > 0) return r;
        }
      }
      return [];
    };
    return findNode(buildVirtualTree());
  },

  async listWorkspaceFiles(root: string): Promise<string[]> {
    if (isTauriEnv()) {
      return invoke<string[]>('list_workspace_files', { root, maxFiles: 10000 });
    }
    return Array.from(virtualFiles.keys());
  },

  async readFile(path: string): Promise<FileContent> {
    if (isTauriEnv()) {
      return invoke<FileContent>('read_file_content', { path });
    }
    const content = virtualFiles.get(path) ?? '';
    return {
      path,
      content,
      isBinary: false,
      lineEnding: content.includes('\r\n') ? 'CRLF' : 'LF',
      size: content.length,
      modified: Math.floor(Date.now() / 1000),
    };
  },

  async readFileBase64(path: string): Promise<string> {
    if (isTauriEnv()) {
      return invoke<string>('read_file_base64', { path });
    }
    return '/logo.png';
  },

  async writeFile(path: string, content: string): Promise<void> {
    if (isTauriEnv()) {
      return invoke<void>('write_file_content', { path, content });
    }
    virtualFiles.set(path, content);
  },

  async createFile(path: string): Promise<void> {
    if (isTauriEnv()) {
      return invoke<void>('create_file', { path });
    }
    virtualFiles.set(path, '');
  },

  async createDir(path: string): Promise<void> {
    if (isTauriEnv()) {
      return invoke<void>('create_dir', { path });
    }
    virtualFiles.set(`${path}/.gitkeep`, '');
  },

  async renameEntry(oldPath: string, newPath: string): Promise<void> {
    if (isTauriEnv()) {
      return invoke<void>('rename_entry', { oldPath, newPath });
    }
    const content = virtualFiles.get(oldPath);
    if (content !== undefined) {
      virtualFiles.delete(oldPath);
      virtualFiles.set(newPath, content);
    }
  },

  async deleteEntry(path: string): Promise<void> {
    if (isTauriEnv()) {
      return invoke<void>('delete_entry', { path });
    }
    for (const key of Array.from(virtualFiles.keys())) {
      if (key === path || key.startsWith(`${path}/`)) {
        virtualFiles.delete(key);
      }
    }
  },

  async watchWorkspace(root: string): Promise<void> {
    if (isTauriEnv()) {
      return invoke<void>('watch_workspace', { root });
    }
  },

  async onFsChanged(cb: (paths: string[]) => void): Promise<UnlistenFn> {
    if (isTauriEnv()) {
      return listen<string[]>('fs-changed', (ev) => cb(ev.payload));
    }
    return () => {};
  },

  // ---------- Workspace Search & Replace ----------
  async searchWorkspace(options: SearchOptions): Promise<SearchFileResult[]> {
    if (isTauriEnv()) {
      return invoke<SearchFileResult[]>('search_workspace', { options });
    }
    if (!options.query) return [];
    const flags = options.caseSensitive ? 'g' : 'gi';
    const escaped = options.useRegex
      ? options.query
      : options.query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = options.wholeWord ? `\\b${escaped}\\b` : escaped;
    let re: RegExp;
    try {
      re = new RegExp(pattern, flags);
    } catch {
      return [];
    }
    const results: SearchFileResult[] = [];
    for (const [path, content] of virtualFiles.entries()) {
      const rel = path.replace(`${VIRTUAL_ROOT}/`, '');
      const matches = [];
      const lines = content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        re.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = re.exec(lines[i])) !== null) {
          matches.push({
            lineNumber: i + 1,
            column: m.index + 1,
            length: m[0].length,
            lineText: lines[i],
          });
          if (m[0].length === 0) break;
        }
      }
      if (matches.length > 0) {
        results.push({ path, relativePath: rel, matches });
      }
    }
    return results;
  },

  async replaceInFiles(
    options: SearchOptions,
    replacement: string,
    targetFiles?: string[],
  ): Promise<{ filesModified: number; replacementsMade: number }> {
    if (isTauriEnv()) {
      return invoke('replace_in_files', { options, replacement, targetFiles });
    }
    const flags = options.caseSensitive ? 'g' : 'gi';
    const escaped = options.useRegex
      ? options.query
      : options.query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(options.wholeWord ? `\\b${escaped}\\b` : escaped, flags);
    let filesModified = 0;
    let replacementsMade = 0;
    const keys = targetFiles && targetFiles.length > 0 ? targetFiles : Array.from(virtualFiles.keys());
    for (const k of keys) {
      const content = virtualFiles.get(k);
      if (!content) continue;
      const matches = content.match(re);
      if (matches && matches.length > 0) {
        virtualFiles.set(k, content.replace(re, replacement));
        filesModified++;
        replacementsMade += matches.length;
      }
    }
    return { filesModified, replacementsMade };
  },

  // ---------- Git ----------
  async gitStatus(root: string): Promise<GitStatusSummary> {
    if (isTauriEnv()) {
      return invoke<GitStatusSummary>('git_status', { root });
    }
    const changes: GitStatusSummary['changes'] = [];
    const staged: GitStatusSummary['staged'] = [];
    for (const [fullPath, content] of virtualFiles.entries()) {
      const rel = fullPath.replace(`${VIRTUAL_ROOT}/`, '');
      const orig = virtualOriginalFiles.get(fullPath);
      if (orig === undefined || orig !== content) {
        const entry = {
          path: rel,
          fullPath,
          status: orig === undefined ? 'U' : 'M',
          staged: virtualStaged.has(rel),
        };
        if (entry.staged) staged.push(entry);
        else changes.push(entry);
      }
    }
    return {
      isRepo: true,
      branch: 'main',
      ahead: 0,
      behind: 0,
      staged,
      changes,
    };
  },

  async gitDiff(root: string, relPath: string, staged: boolean): Promise<GitDiffPayload> {
    if (isTauriEnv()) {
      return invoke<GitDiffPayload>('git_diff', { root, relPath, staged });
    }
    const full = `${VIRTUAL_ROOT}/${relPath}`;
    return {
      original: virtualOriginalFiles.get(full) ?? '',
      modified: virtualFiles.get(full) ?? '',
      filePath: full,
    };
  },

  async gitStage(root: string, paths: string[]): Promise<void> {
    if (isTauriEnv()) {
      return invoke('git_stage', { root, paths });
    }
    if (paths.length === 0) {
      for (const [k, v] of virtualFiles.entries()) {
        if (virtualOriginalFiles.get(k) !== v) {
          virtualStaged.add(k.replace(`${VIRTUAL_ROOT}/`, ''));
        }
      }
    } else {
      paths.forEach((p) => virtualStaged.add(p));
    }
  },

  async gitUnstage(root: string, paths: string[]): Promise<void> {
    if (isTauriEnv()) {
      return invoke('git_unstage', { root, paths });
    }
    if (paths.length === 0) virtualStaged.clear();
    else paths.forEach((p) => virtualStaged.delete(p));
  },

  async gitDiscard(root: string, relPath: string): Promise<void> {
    if (isTauriEnv()) {
      return invoke('git_discard', { root, relPath });
    }
    const full = `${VIRTUAL_ROOT}/${relPath}`;
    const orig = virtualOriginalFiles.get(full);
    if (orig !== undefined) virtualFiles.set(full, orig);
    else virtualFiles.delete(full);
    virtualStaged.delete(relPath);
  },

  async gitCommit(root: string, message: string): Promise<string> {
    if (isTauriEnv()) {
      return invoke<string>('git_commit', { root, message });
    }
    for (const rel of virtualStaged) {
      const full = `${VIRTUAL_ROOT}/${rel}`;
      const cur = virtualFiles.get(full);
      if (cur !== undefined) virtualOriginalFiles.set(full, cur);
    }
    virtualStaged.clear();
    return `[main] ${message}`;
  },

  async gitBranches(root: string): Promise<string[]> {
    if (isTauriEnv()) {
      return invoke<string[]>('git_branches', { root });
    }
    return ['main', 'develop'];
  },

  async gitCheckout(root: string, branch: string, createNew: boolean): Promise<string> {
    if (isTauriEnv()) {
      return invoke<string>('git_checkout', { root, branch, createNew });
    }
    return `Switched to branch '${branch}'`;
  },

  async gitLog(root: string, limit = 25): Promise<GitCommitEntry[]> {
    if (isTauriEnv()) {
      return invoke<GitCommitEntry[]>('git_log', { root, limit });
    }
    return [
      {
        hash: 'a1b2c3d4e5f6',
        shortHash: 'a1b2c3d',
        message: 'feat: initialize Nullspace dark & white workbench',
        author: 'Nullspace',
        relativeDate: 'just now',
      },
    ];
  },

  async gitInit(root: string): Promise<string> {
    if (isTauriEnv()) {
      return invoke<string>('git_init', { root });
    }
    return 'Initialized empty Git repository';
  },

  // ---------- Terminal PTY ----------
  async createTerminal(cwd?: string, cols = 100, rows = 24, shell?: string): Promise<{ id: string; shell: string }> {
    if (isTauriEnv()) {
      return invoke<{ id: string; shell: string }>('create_terminal', { cwd, cols, rows, shell });
    }
    return { id: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, shell: 'nullsh' };
  },

  async writeTerminal(id: string, data: string): Promise<void> {
    if (isTauriEnv()) {
      return invoke('write_terminal', { id, data });
    }
  },

  async resizeTerminal(id: string, cols: number, rows: number): Promise<void> {
    if (isTauriEnv()) {
      return invoke('resize_terminal', { id, cols, rows });
    }
  },

  async closeTerminal(id: string): Promise<void> {
    if (isTauriEnv()) {
      return invoke('close_terminal', { id });
    }
  },

  async onTerminalOutput(cb: (ev: { id: string; data: string }) => void): Promise<UnlistenFn> {
    if (isTauriEnv()) {
      return listen<{ id: string; data: string }>('terminal-output', (ev) => cb(ev.payload));
    }
    return () => {};
  },

  async onTerminalExit(cb: (ev: { id: string }) => void): Promise<UnlistenFn> {
    if (isTauriEnv()) {
      return listen<{ id: string }>('terminal-exit', (ev) => cb(ev.payload));
    }
    return () => {};
  },

  // ---------- Runner & Config ----------
  async runCommandTask(cwd: string, command: string): Promise<{
    command: string;
    stdout: string;
    stderr: string;
    exitCode: number;
  }> {
    if (isTauriEnv()) {
      return invoke('run_command_task', { cwd, command });
    }
    return {
      command,
      stdout: `[browser preview mode] Executed: ${command}\nRun Nullspace via "pnpm.cmd tauri:dev" for full native Rust process execution.\n`,
      stderr: '',
      exitCode: 0,
    };
  },

  async loadAppConfig(): Promise<string | null> {
    if (isTauriEnv()) {
      return invoke<string | null>('load_app_config');
    }
    return localStorage.getItem('nullspace_config');
  },

  async saveAppConfig(content: string): Promise<void> {
    if (isTauriEnv()) {
      return invoke<void>('save_app_config', { content });
    }
    localStorage.setItem('nullspace_config', content);
  },

  async getSystemInfo(): Promise<{ os: string; arch: string; homeDir: string; currentDir: string }> {
    if (isTauriEnv()) {
      return invoke('get_system_info');
    }
    return { os: 'web', arch: 'wasm', homeDir: '/', currentDir: VIRTUAL_ROOT };
  },

  // ---------- Local AI Agent Harness (Ollama / OpenAI-compatible + Web Search) ----------
  async agentListModels(
    provider: 'ollama' | 'openai',
    baseUrl: string,
    apiKey?: string,
  ): Promise<{ id: string; name: string; size?: number }[]> {
    if (isTauriEnv()) {
      return invoke('agent_list_models', { provider, baseUrl, apiKey: apiKey || null });
    }
    const trimmed = baseUrl.replace(/\/+$/, '');
    if (provider === 'ollama') {
      const resp = await fetch(`${trimmed}/api/tags`);
      if (!resp.ok) throw new Error(`Ollama HTTP ${resp.status}`);
      const data = await resp.json();
      return (data.models || []).map((m: { name: string; size?: number }) => ({
        id: m.name,
        name: m.name,
        size: m.size,
      }));
    }
    const resp = await fetch(`${trimmed}/models`, {
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
    });
    if (!resp.ok) throw new Error(`Server HTTP ${resp.status}`);
    const data = await resp.json();
    return (data.data || []).map((m: { id: string }) => ({ id: m.id, name: m.id }));
  },

  async agentChat(request: {
    provider: 'ollama' | 'openai';
    baseUrl: string;
    model: string;
    apiKey?: string;
    temperature?: number;
    messages: Record<string, unknown>[];
    tools: Record<string, unknown>[];
  }): Promise<{
    content: string;
    toolCalls: { id: string; name: string; arguments: Record<string, unknown> }[];
  }> {
    if (isTauriEnv()) {
      return invoke('agent_chat', { request });
    }
    const trimmed = request.baseUrl.replace(/\/+$/, '');
    if (request.provider === 'ollama') {
      const resp = await fetch(`${trimmed}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: request.model,
          messages: request.messages,
          tools: request.tools,
          stream: false,
          options: { temperature: request.temperature ?? 0.2 },
        }),
      });
      if (!resp.ok) throw new Error(await resp.text());
      const body = await resp.json();
      return {
        content: body.message?.content || '',
        toolCalls: (body.message?.tool_calls || []).map(
          (tc: { id?: string; function?: { name: string; arguments: Record<string, unknown> | string } }, i: number) => ({
            id: tc.id || `call_${i}_${Date.now()}`,
            name: tc.function?.name || '',
            arguments:
              typeof tc.function?.arguments === 'string'
                ? JSON.parse(tc.function.arguments || '{}')
                : tc.function?.arguments || {},
          }),
        ),
      };
    }
    const resp = await fetch(`${trimmed}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(request.apiKey ? { Authorization: `Bearer ${request.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: request.model,
        messages: request.messages,
        tools: request.tools,
        temperature: request.temperature ?? 0.2,
        stream: false,
      }),
    });
    if (!resp.ok) throw new Error(await resp.text());
    const body = await resp.json();
    const msg = body.choices?.[0]?.message || {};
    return {
      content: msg.content || '',
      toolCalls: (msg.tool_calls || []).map(
        (tc: { id?: string; function?: { name: string; arguments: string } }, i: number) => ({
          id: tc.id || `call_${i}_${Date.now()}`,
          name: tc.function?.name || '',
          arguments: JSON.parse(tc.function?.arguments || '{}'),
        }),
      ),
    };
  },

  async agentWebSearch(
    query: string,
    maxResults = 6,
  ): Promise<{ title: string; url: string; snippet: string }[]> {
    if (isTauriEnv()) {
      return invoke('agent_web_search', { query, maxResults });
    }
    return [
      {
        title: `Web search requires native Nullspace desktop runtime`,
        url: 'https://duckduckgo.com',
        snippet: `Query: "${query}". Run via pnpm.cmd tauri:dev to enable Rust native internet search.`,
      },
    ];
  },

  async agentFetchUrl(url: string, maxChars = 12000): Promise<string> {
    if (isTauriEnv()) {
      return invoke('agent_fetch_url', { url, maxChars });
    }
    return `[Browser preview] Cannot bypass CORS to fetch ${url}. Run via pnpm.cmd tauri:dev.`;
  },
};
