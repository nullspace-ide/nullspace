import { backend } from './backend';
import { useIdeStore, joinPath } from '../store/ideStore';

export interface AgentToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface AgentToolExecutionResult {
  output: string;
  isError?: boolean;
  touchedFile?: string;
}

export const AGENT_TOOL_SCHEMAS: Record<string, unknown>[] = [
  {
    type: 'function',
    function: {
      name: 'list_files',
      description: 'List files in the workspace or a subdirectory.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Optional relative directory path (defaults to workspace root).',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'open_file',
      description: 'Open a file in the Nullspace editor tab.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative or absolute file path to open.' },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Read the contents of a file in the workspace.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative or absolute file path.' },
          start_line: { type: 'number', description: 'Optional 1-indexed start line.' },
          end_line: { type: 'number', description: 'Optional 1-indexed end line.' },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_file',
      description: 'Create a new file with the given contents (automatically creates parent folders).',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative file path to create.' },
          content: { type: 'string', description: 'Full text content to write to the new file.' },
        },
        required: ['path', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description: 'Write or overwrite a file in the workspace with full content.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative or absolute file path.' },
          content: { type: 'string', description: 'Complete file contents.' },
        },
        required: ['path', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'edit_file',
      description: 'Replace an exact target snippet inside an existing file with replacement text.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative or absolute file path.' },
          target: { type: 'string', description: 'Exact existing text to replace.' },
          replacement: { type: 'string', description: 'Replacement text.' },
        },
        required: ['path', 'target', 'replacement'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_file',
      description: 'Delete a file or directory from the workspace.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative path to delete.' },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_files',
      description: 'Search text or regex patterns across all workspace files.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search text or regular expression.' },
          use_regex: { type: 'boolean', description: 'Treat query as regex.' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_command',
      description: 'Run a shell command in the workspace root and return stdout, stderr, and exit code.',
      parameters: {
        type: 'object',
        properties: {
          command: { type: 'string', description: 'Command string to execute.' },
        },
        required: ['command'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'web_search',
      description: 'Search the internet and return top web results with titles, URLs, and snippets.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query string.' },
          max_results: { type: 'number', description: 'Number of results (default 6).' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'fetch_url',
      description: 'Fetch a web page URL and extract its readable text content.',
      parameters: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'Full http/https URL to fetch.' },
        },
        required: ['url'],
      },
    },
  },
];

export function buildAgentSystemPrompt(workspacePath: string | null, activeFileContext?: string): string {
  return `You are Nullspace Agent, an autonomous coding agent running directly inside the Nullspace IDE.
Workspace root: ${workspacePath || '(no folder opened)'}

You have direct access to real tools in the user's workspace and on the internet:
- list_files(path?) — list workspace files
- read_file(path, start_line?, end_line?) — inspect file contents
- create_file(path, content) — create a new file
- write_file(path, content) — write/overwrite a file
- edit_file(path, target, replacement) — targeted exact edit inside an existing file
- delete_file(path) — delete a file or folder
- search_files(query, use_regex?) — ripgrep search across workspace
- run_command(command) — execute shell commands in the workspace
- web_search(query, max_results?) — search the live internet
- fetch_url(url) — read a web page's text content

Guidelines:
- Use paths relative to the workspace root.
- CRITICAL: Plain text NEVER saves files or runs commands. NEVER say "saved as ..." or "created ..." unless you actually call the create_file / write_file / edit_file / run_command tool!
- If the user asks to save, create, write, edit, run, or search, you MUST call the corresponding tool immediately.
- NEVER repeat a tool call that already succeeded, and NEVER delete a file you just created unless explicitly asked.
- Only AFTER the required tool call(s) finish and return success, reply with a brief plain-text summary (no JSON).
- If your model runtime supports native tool calls, use them. Otherwise, emit a tool call in this exact format:
<tool_call>{"name": "create_file", "arguments": {"path": "example.md", "content": "..."}}</tool_call>${activeFileContext ? `\n\n${activeFileContext}` : ''}`;
}

const KNOWN_TOOL_NAMES = new Set([
  'list_files',
  'open_file',
  'read_file',
  'create_file',
  'write_file',
  'edit_file',
  'delete_file',
  'search_files',
  'run_command',
  'web_search',
  'fetch_url',
]);

function extractToolCallFromObject(obj: unknown, index: number): AgentToolCall | null {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const rec = obj as Record<string, unknown>;
  const fnObj =
    rec.function && typeof rec.function === 'object'
      ? (rec.function as Record<string, unknown>)
      : null;

  const rawName = rec.name ?? rec.tool ?? fnObj?.name;
  if (typeof rawName !== 'string' || !KNOWN_TOOL_NAMES.has(rawName)) return null;

  const rawArgs =
    rec.arguments ?? rec.parameters ?? rec.args ?? fnObj?.arguments ?? fnObj?.parameters ?? {};
  let parsedArgs: Record<string, unknown> = {};
  if (typeof rawArgs === 'string') {
    try {
      const p = JSON.parse(rawArgs);
      if (p && typeof p === 'object') parsedArgs = p as Record<string, unknown>;
    } catch {
      return null;
    }
  } else if (rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)) {
    parsedArgs = rawArgs as Record<string, unknown>;
  }

  return {
    id: `fallback_${Date.now()}_${index}`,
    name: rawName,
    arguments: parsedArgs,
  };
}

/**
 * Finds top-level balanced JSON objects `{ ... }` in arbitrary text, handling strings & escapes.
 */
function findBalancedJsonSpans(text: string): { start: number; end: number; raw: string }[] {
  const spans: { start: number; end: number; raw: string }[] = [];
  let i = 0;
  while (i < text.length) {
    if (text[i] === '{') {
      let depth = 0;
      let inStr = false;
      let escaped = false;
      let j = i;
      for (; j < text.length; j++) {
        const ch = text[j];
        if (inStr) {
          if (escaped) {
            escaped = false;
          } else if (ch === '\\') {
            escaped = true;
          } else if (ch === '"') {
            inStr = false;
          }
        } else {
          if (ch === '"') {
            inStr = true;
          } else if (ch === '{') {
            depth++;
          } else if (ch === '}') {
            depth--;
            if (depth === 0) {
              spans.push({ start: i, end: j + 1, raw: text.slice(i, j + 1) });
              i = j;
              break;
            }
          }
        }
      }
    }
    i++;
  }
  return spans;
}

/**
 * Fallback parser for local models (Ollama / llama.cpp / LM Studio) that emit tool calls as:
 *  - <tool_call>{...}</tool_call> or <function_call>{...}</function_call>
 *  - ```json {...} ``` or ```tool_call {...} ```
 *  - Bare raw JSON objects `{ "name": "create_file", "arguments": { ... } }` or `"parameters": { ... }`
 */
export function parseFallbackToolCalls(content: string): {
  cleanedContent: string;
  toolCalls: AgentToolCall[];
} {
  const toolCalls: AgentToolCall[] = [];
  let cleaned = content;

  // 1. Tagged or fenced blocks
  const blockPatterns = [
    /<(?:tool_call|function_call)>\s*([\s\S]*?)\s*<\/(?:tool_call|function_call)>/gi,
    /```(?:tool_call|tool|json)?\s*([\s\S]*?)```/gi,
  ];

  for (const regex of blockPatterns) {
    cleaned = cleaned.replace(regex, (fullMatch, inner: string) => {
      const trimmed = inner.trim();
      try {
        const parsed = JSON.parse(trimmed);
        const list = Array.isArray(parsed) ? parsed : [parsed];
        const extracted = list
          .map((item, idx) => extractToolCallFromObject(item, toolCalls.length + idx))
          .filter((x): x is AgentToolCall => x !== null);
        if (extracted.length > 0) {
          toolCalls.push(...extracted);
          return '';
        }
      } catch {
        // Not a valid single JSON tool call block; leave for balanced scanner below
      }
      return fullMatch;
    });
  }

  // 2. Bare raw JSON objects anywhere in the response
  const spans = findBalancedJsonSpans(cleaned);
  if (spans.length > 0) {
    const spansToRemove: { start: number; end: number }[] = [];
    for (const span of spans) {
      try {
        const parsed = JSON.parse(span.raw);
        const extracted = extractToolCallFromObject(parsed, toolCalls.length);
        if (extracted) {
          toolCalls.push(extracted);
          spansToRemove.push({ start: span.start, end: span.end });
        }
      } catch {
        // Ignore non-JSON or malformed braces
      }
    }

    if (spansToRemove.length > 0) {
      let rebuilt = '';
      let cursor = 0;
      for (const rm of spansToRemove) {
        rebuilt += cleaned.slice(cursor, rm.start);
        cursor = rm.end;
      }
      rebuilt += cleaned.slice(cursor);
      cleaned = rebuilt;
    }
  }

  // Clean up any leftover empty code fences
  cleaned = cleaned.replace(/```(?:json|tool_call|tool)?\s*```/gi, '').trim();

  return { cleanedContent: cleaned, toolCalls };
}

function resolveWorkspacePath(rawPath: string): string {
  const root = useIdeStore.getState().workspacePath || '';
  const cleaned = rawPath.trim();
  if (!cleaned || cleaned === '.' || cleaned === './') return root;
  const isAbs = /^[a-zA-Z]:[\\/]/.test(cleaned) || cleaned.startsWith('/');
  if (isAbs || !root) return cleaned;
  return joinPath(root, cleaned.replace(/^\.[\\/]/, ''));
}

async function syncOpenTabsForFile(fullPath: string, newContent: string) {
  const st = useIdeStore.getState();
  const hasOpen = st.editorGroups.some((g) => g.tabs.some((t) => t.path === fullPath));
  if (hasOpen) {
    useIdeStore.setState((s) => ({
      editorGroups: s.editorGroups.map((g) => ({
        ...g,
        tabs: g.tabs.map((t) =>
          t.path === fullPath
            ? { ...t, content: newContent, savedContent: newContent, isDirty: false }
            : t,
        ),
      })),
    }));
  }
}

export async function executeAgentTool(call: AgentToolCall): Promise<AgentToolExecutionResult> {
  const args = call.arguments || {};
  const root = useIdeStore.getState().workspacePath || '.';

  try {
    switch (call.name) {
      case 'list_files': {
        const sub = typeof args.path === 'string' && args.path.trim() ? resolveWorkspacePath(args.path) : root;
        const files = await backend.listWorkspaceFiles(sub);
        const rels = files.slice(0, 150).map((f) =>
          root && f.startsWith(root) ? f.slice(root.length).replace(/^[\\/]+/, '') : f,
        );
        const suffix = files.length > 150 ? `\n... (${files.length - 150} more files)` : '';
        return { output: rels.join('\n') + suffix || '(empty directory)' };
      }

      case 'open_file': {
        const p = resolveWorkspacePath(String(args.path || ''));
        await useIdeStore.getState().openFile(p);
        return {
          output: `Opened ${args.path} in Nullspace editor.`,
          touchedFile: p,
        };
      }

      case 'read_file': {
        const p = resolveWorkspacePath(String(args.path || ''));
        const file = await backend.readFile(p);
        if (file.isBinary) return { output: '[Binary file cannot be read as text]', isError: true };
        const lines = file.content.split(/\r?\n/);
        const start = Math.max(1, Number(args.start_line) || 1);
        const end = Math.min(lines.length, Number(args.end_line) || Math.min(lines.length, start + 299));
        const slice = lines
          .slice(start - 1, end)
          .map((l, i) => `${start + i}: ${l}`)
          .join('\n');
        const truncNote = end < lines.length ? `\n... (${lines.length - end} more lines)` : '';
        return { output: slice + truncNote };
      }

      case 'create_file':
      case 'write_file': {
        const p = resolveWorkspacePath(String(args.path || ''));
        const content = String(args.content ?? '');
        await backend.writeFile(p, content);
        await syncOpenTabsForFile(p, content);
        await useIdeStore.getState().refreshFileTree();
        await useIdeStore.getState().refreshGit();
        await useIdeStore.getState().openFile(p);
        return {
          output: `Successfully wrote ${content.length} bytes to ${args.path}`,
          touchedFile: p,
        };
      }

      case 'edit_file': {
        const p = resolveWorkspacePath(String(args.path || ''));
        const target = String(args.target ?? '');
        const replacement = String(args.replacement ?? '');
        const existing = await backend.readFile(p);
        if (!existing.content.includes(target)) {
          return {
            output: `Target text not found in ${args.path}. Read the file first and match exact text.`,
            isError: true,
          };
        }
        const updated = existing.content.replace(target, replacement);
        await backend.writeFile(p, updated);
        await syncOpenTabsForFile(p, updated);
        await useIdeStore.getState().refreshGit();
        return {
          output: `Edited ${args.path} successfully.`,
          touchedFile: p,
        };
      }

      case 'delete_file': {
        const p = resolveWorkspacePath(String(args.path || ''));
        await backend.deleteEntry(p);
        await useIdeStore.getState().refreshFileTree();
        await useIdeStore.getState().refreshGit();
        return { output: `Deleted ${args.path}` };
      }

      case 'search_files': {
        const query = String(args.query || '');
        const results = await backend.searchWorkspace({
          root,
          query,
          caseSensitive: false,
          wholeWord: false,
          useRegex: Boolean(args.use_regex),
        });
        if (results.length === 0) return { output: `No matches found for "${query}".` };
        const formatted = results
          .slice(0, 25)
          .map(
            (r) =>
              `${r.relativePath}:\n` +
              r.matches
                .slice(0, 8)
                .map((m) => `  L${m.lineNumber}: ${m.lineText.trim()}`)
                .join('\n'),
          )
          .join('\n');
        return { output: formatted };
      }

      case 'run_command': {
        const command = String(args.command || '');
        useIdeStore.getState().appendOutput('Runner', `[Agent] $ ${command}`);
        const res = await backend.runCommandTask(root, command);
        const parts: string[] = [];
        if (res.stdout.trim()) parts.push(`STDOUT:\n${res.stdout.trimEnd()}`);
        if (res.stderr.trim()) parts.push(`STDERR:\n${res.stderr.trimEnd()}`);
        parts.push(`EXIT CODE: ${res.exitCode}`);
        const text = parts.join('\n\n');
        useIdeStore
          .getState()
          .appendOutput('Runner', text, res.exitCode === 0 ? 'info' : 'error');
        await useIdeStore.getState().refreshFileTree();
        await useIdeStore.getState().refreshGit();
        return {
          output: text.slice(0, 12000),
          isError: res.exitCode !== 0,
        };
      }

      case 'web_search': {
        const query = String(args.query || '');
        const max = Number(args.max_results) || 6;
        const items = await backend.agentWebSearch(query, max);
        if (items.length === 0) {
          return { output: `No web results returned for "${query}".` };
        }
        const formatted = items
          .map((item, idx) => `${idx + 1}. ${item.title}\n   URL: ${item.url}\n   ${item.snippet}`)
          .join('\n\n');
        return { output: formatted };
      }

      case 'fetch_url': {
        const url = String(args.url || '');
        const content = await backend.agentFetchUrl(url, 10000);
        return { output: content || '(empty page)' };
      }

      default:
        return { output: `Unknown tool: ${call.name}`, isError: true };
    }
  } catch (err) {
    return { output: `Tool error (${call.name}): ${String(err)}`, isError: true };
  }
}
