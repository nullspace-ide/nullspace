import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  X,
  Send,
  Square,
  RefreshCw,
  Settings2,
  Trash2,
  ChevronDown,
  ChevronRight,
  Terminal,
  FilePlus,
  FilePenLine,
  FileCode2,
  Globe,
  Search,
  FolderTree,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldAlert,
  Paperclip,
  Save,
} from 'lucide-react';
import { marked } from 'marked';
import { useAgentStore, type AgentToolTrace } from '../../store/agentStore';
import { useIdeStore, joinPath } from '../../store/ideStore';
import { backend } from '../../services/backend';

const ToolIcon: React.FC<{ name: string }> = ({ name }) => {
  switch (name) {
    case 'run_command':
      return <Terminal className="w-3.5 h-3.5 text-[#fcd38d]" />;
    case 'create_file':
      return <FilePlus className="w-3.5 h-3.5 text-[#a7e3b8]" />;
    case 'write_file':
    case 'edit_file':
      return <FilePenLine className="w-3.5 h-3.5 text-[#93c5fd]" />;
    case 'read_file':
      return <FileCode2 className="w-3.5 h-3.5 text-zinc-400" />;
    case 'web_search':
    case 'fetch_url':
      return <Globe className="w-3.5 h-3.5 text-[#99e2e8]" />;
    case 'search_files':
      return <Search className="w-3.5 h-3.5 text-[#c4b5fd]" />;
    case 'list_files':
      return <FolderTree className="w-3.5 h-3.5 text-zinc-400" />;
    default:
      return <Bot className="w-3.5 h-3.5 text-zinc-400" />;
  }
};

function summarizeToolArgs(tool: AgentToolTrace): string {
  const a = tool.arguments || {};
  if (typeof a.path === 'string') return a.path;
  if (typeof a.command === 'string') return a.command;
  if (typeof a.query === 'string') return `"${a.query}"`;
  if (typeof a.url === 'string') return a.url;
  return '';
}

const ToolCard: React.FC<{ tool: AgentToolTrace }> = ({ tool }) => {
  const [expanded, setExpanded] = useState(
    tool.name === 'run_command' || tool.status === 'error',
  );
  const openFile = useIdeStore((s) => s.openFile);
  const summary = summarizeToolArgs(tool);

  useEffect(() => {
    if (tool.status === 'error' || (tool.name === 'run_command' && tool.output)) {
      setExpanded(true);
    }
  }, [tool.status, tool.name, tool.output]);

  return (
    <div className="bg-[#15151b] border border-[#24242f] rounded-md overflow-hidden text-[11px]">
      <div
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center gap-2 px-2.5 py-1.5 hover:bg-[#1b1b23] cursor-pointer"
      >
        {expanded ? (
          <ChevronDown className="w-3 h-3 text-zinc-500 shrink-0" />
        ) : (
          <ChevronRight className="w-3 h-3 text-zinc-500 shrink-0" />
        )}
        <ToolIcon name={tool.name} />
        <span className="font-medium text-zinc-200 shrink-0">{tool.name}</span>
        {summary && <span className="text-zinc-500 truncate">{summary}</span>}

        <div className="ml-auto flex items-center gap-1.5 shrink-0">
          {tool.touchedFile && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                openFile(tool.touchedFile!);
              }}
              className="px-1.5 py-0.5 bg-[#20202a] hover:bg-[#2c2c3a] text-zinc-200 rounded text-[10px] cursor-pointer"
            >
              Open
            </button>
          )}
          {tool.status === 'running' && <Loader2 className="w-3.5 h-3.5 text-[#93c5fd] animate-spin" />}
          {tool.status === 'pending-approval' && (
            <ShieldAlert className="w-3.5 h-3.5 text-[#fcd38d]" />
          )}
          {tool.status === 'done' && <CheckCircle2 className="w-3.5 h-3.5 text-[#a7e3b8]" />}
          {(tool.status === 'error' || tool.status === 'denied') && (
            <AlertCircle className="w-3.5 h-3.5 text-[#f5a3b7]" />
          )}
        </div>
      </div>

      {expanded && (
        <div className="border-t border-[#22222c] p-2.5 space-y-2 bg-[#111116] select-text">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-500 mb-1">Arguments</div>
            <pre className="text-[11px] text-zinc-300 whitespace-pre-wrap break-all max-h-36 overflow-y-auto">
              {JSON.stringify(tool.arguments, null, 2)}
            </pre>
          </div>
          {tool.output && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-zinc-500 mb-1">Result</div>
              <pre className="text-[11px] text-zinc-400 whitespace-pre-wrap break-all max-h-48 overflow-y-auto">
                {tool.output}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const MarkdownText: React.FC<{ content: string }> = ({ content }) => {
  const html = useMemo(() => {
    try {
      return marked.parse(content, { async: false }) as string;
    } catch {
      return content;
    }
  }, [content]);

  return (
    <div
      className="ns-markdown text-xs leading-relaxed [&>p]:my-1.5 [&>pre]:p-2.5 [&>pre]:text-[11px] [&>h1]:text-sm [&>h2]:text-xs [&>h3]:text-xs"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

export const AgentPanel: React.FC = () => {
  const isOpen = useAgentStore((s) => s.isOpen);
  const width = useAgentStore((s) => s.width);
  const config = useAgentStore((s) => s.config);
  const models = useAgentStore((s) => s.models);
  const connectionState = useAgentStore((s) => s.connectionState);
  const connectionError = useAgentStore((s) => s.connectionError);
  const messages = useAgentStore((s) => s.messages);
  const isRunning = useAgentStore((s) => s.isRunning);
  const currentStepLabel = useAgentStore((s) => s.currentStepLabel);
  const pendingApproval = useAgentStore((s) => s.pendingApproval);

  const setOpen = useAgentStore((s) => s.setOpen);
  const updateConfig = useAgentStore((s) => s.updateConfig);
  const refreshModels = useAgentStore((s) => s.refreshModels);
  const sendPrompt = useAgentStore((s) => s.sendPrompt);
  const stopAgent = useAgentStore((s) => s.stopAgent);
  const clearChat = useAgentStore((s) => s.clearChat);
  const resolveApproval = useAgentStore((s) => s.resolveApproval);

  const activeTabTitle = useIdeStore((s) => {
    const g = s.editorGroups.find((gr) => gr.id === s.activeGroupId) || s.editorGroups[0];
    const t = g?.tabs.find((tb) => tb.id === g.activeTabId);
    return t?.kind === 'file' ? t.title : null;
  });

  const [input, setInput] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, currentStepLabel, pendingApproval]);

  if (!isOpen) return null;

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || isRunning) return;
    setInput('');
    sendPrompt(trimmed);
  };

  return (
    <aside
      style={{ width }}
      className="h-full shrink-0 bg-[#0f0f13] border-l border-[#22222a] flex flex-col select-none"
    >
      {/* Header */}
      <div className="h-9 px-3 bg-[#0e0e12] border-b border-[#22222a] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="w-4 h-4 text-zinc-200 shrink-0" />
          <span className="text-xs font-medium text-zinc-100 truncate">Agent</span>
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              connectionState === 'connected'
                ? 'bg-[#a7e3b8]'
                : connectionState === 'checking'
                  ? 'bg-[#fcd38d]'
                  : 'bg-[#f5a3b7]'
            }`}
            title={
              connectionState === 'connected'
                ? `Connected (${models.length} models)`
                : connectionError || 'Disconnected'
            }
          />
        </div>

        <div className="flex items-center gap-0.5">
          <button
            onClick={refreshModels}
            title="Refresh Local Models"
            className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-[#1c1c24] rounded cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${connectionState === 'checking' ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowSettings((v) => !v)}
            title="Agent & Local Model Settings"
            className={`p-1.5 rounded cursor-pointer ${
              showSettings
                ? 'bg-[#22222c] text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#1c1c24]'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={clearChat}
            title="New Session"
            className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-[#1c1c24] rounded cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setOpen(false)}
            title="Close Agent Panel"
            className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-[#1c1c24] rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Model Bar */}
      <div className="px-3 py-2 border-b border-[#22222a] bg-[#121217] flex items-center gap-2 shrink-0">
        {models.length > 0 ? (
          <select
            value={config.model}
            onChange={(e) => updateConfig({ model: e.target.value })}
            className="flex-1 min-w-0 bg-[#18181f] border border-[#2a2a36] focus:border-zinc-400 rounded px-2 py-1 text-[11px] text-zinc-100 outline-none truncate"
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            value={config.model}
            onChange={(e) => updateConfig({ model: e.target.value })}
            placeholder="Model name (e.g. qwen2.5-coder)"
            className="flex-1 min-w-0 bg-[#18181f] border border-[#2a2a36] focus:border-zinc-400 rounded px-2 py-1 text-[11px] text-zinc-100 outline-none"
          />
        )}
        <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#1b1b24] border border-[#2a2a36] text-zinc-400 shrink-0">
          {config.provider}
        </span>
      </div>

      {/* Collapsible Settings Drawer */}
      {showSettings && (
        <div className="p-3 border-b border-[#22222a] bg-[#131319] space-y-2.5 text-xs shrink-0">
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] uppercase tracking-wider text-zinc-500">Provider</span>
              <select
                value={config.provider}
                onChange={(e) => {
                  const prov = e.target.value as 'ollama' | 'openai';
                  updateConfig({
                    provider: prov,
                    baseUrl:
                      prov === 'ollama' ? 'http://127.0.0.1:11434' : 'http://127.0.0.1:1234/v1',
                  });
                }}
                className="w-full bg-[#181820] border border-[#2a2a36] rounded px-2 py-1 text-[11px] text-zinc-100 outline-none"
              >
                <option value="ollama">Ollama (Local)</option>
                <option value="openai">OpenAI-Compatible</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[10px] uppercase tracking-wider text-zinc-500">Max Steps</span>
              <input
                type="number"
                min={1}
                max={30}
                value={config.maxSteps}
                onChange={(e) => updateConfig({ maxSteps: Number(e.target.value) || 12 })}
                className="w-full bg-[#181820] border border-[#2a2a36] rounded px-2 py-1 text-[11px] text-zinc-100 outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[10px] uppercase tracking-wider text-zinc-500">Endpoint URL</span>
            <input
              type="text"
              value={config.baseUrl}
              onChange={(e) => updateConfig({ baseUrl: e.target.value })}
              placeholder="http://127.0.0.1:11434"
              className="w-full bg-[#181820] border border-[#2a2a36] rounded px-2 py-1 text-[11px] text-zinc-100 outline-none"
            />
          </label>

          {config.provider === 'openai' && (
            <label className="block space-y-1">
              <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                API Key (Optional)
              </span>
              <input
                type="password"
                value={config.apiKey}
                onChange={(e) => updateConfig({ apiKey: e.target.value })}
                placeholder="sk-..."
                className="w-full bg-[#181820] border border-[#2a2a36] rounded px-2 py-1 text-[11px] text-zinc-100 outline-none"
              />
            </label>
          )}

          <label className="flex items-center justify-between pt-1 cursor-pointer">
            <span className="text-[11px] text-zinc-300">Auto-approve shell commands &amp; deletes</span>
            <input
              type="checkbox"
              checked={config.autoApproveCommands}
              onChange={(e) => updateConfig({ autoApproveCommands: e.target.checked })}
              className="accent-zinc-300 cursor-pointer"
            />
          </label>

          {connectionError && (
            <div className="text-[11px] text-[#f5a3b7] bg-[#22171b] border border-[#3a232a] rounded p-2 break-words">
              {connectionError}
            </div>
          )}

          <button
            onClick={refreshModels}
            className="w-full py-1.5 bg-[#22222d] hover:bg-[#2c2c3a] text-zinc-100 rounded text-[11px] font-medium cursor-pointer transition-colors"
          >
            Test Connection &amp; Load Models
          </button>
        </div>
      )}

      {/* Messages & Agent Trace */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto p-3 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#16161d] border border-[#262632] flex items-center justify-center">
              <Bot className="w-5 h-5 text-zinc-300" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-medium text-zinc-200">Local Coding Agent</div>
              <div className="text-[11px] text-zinc-500 leading-relaxed">
                Runs on Ollama or any OpenAI-compatible local server. Can create, edit, and search files, run commands, and search the web.
              </div>
            </div>
            <div className="w-full space-y-1.5 pt-2">
              {[
                'Inspect this project and summarize its architecture',
                'Search the web for the latest Rust Tauri v2 docs',
                'Create a new utility file and run tests',
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => sendPrompt(suggestion)}
                  className="w-full text-left px-3 py-2 bg-[#14141a] border border-[#23232e] hover:border-[#363646] rounded-md text-[11px] text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="space-y-2">
              {msg.role === 'user' ? (
                <div className="bg-[#191922] border border-[#282836] rounded-lg px-3 py-2 text-xs text-zinc-100 whitespace-pre-wrap select-text">
                  {msg.content}
                </div>
              ) : msg.role === 'system-error' ? (
                <div className="bg-[#23171b] border border-[#3d242c] rounded-lg px-3 py-2 text-xs text-[#f5a3b7] select-text">
                  {msg.content}
                </div>
              ) : (
                <div className="space-y-2">
                  {msg.tools && msg.tools.length > 0 && (
                    <div className="space-y-1.5">
                      {msg.tools.map((tool) => (
                        <ToolCard key={tool.id} tool={tool} />
                      ))}
                    </div>
                  )}
                  {msg.content && (
                    <div className="px-1 group/msg relative">
                      <MarkdownText content={msg.content} />
                      <div className="mt-1.5 flex items-center gap-1.5 opacity-0 group-hover/msg:opacity-100 transition-opacity">
                        <button
                          onClick={() => {
                            const ide = useIdeStore.getState();
                            ide.openInputModal({
                              title: 'Save Agent Output to File',
                              placeholder: 'e.g. TAURI.md',
                              defaultValue: 'GUIDE.md',
                              confirmLabel: 'Save File',
                              onConfirm: async (fileName) => {
                                const trimmed = fileName.trim();
                                if (!trimmed) return;
                                const root = ide.workspacePath || '.';
                                const dest = joinPath(root, trimmed);
                                await backend.writeFile(dest, msg.content);
                                await ide.refreshFileTree();
                                await ide.refreshGit();
                                await ide.openFile(dest);
                                ide.notify(`Saved ${trimmed}`, 'info');
                              },
                            });
                          }}
                          className="flex items-center gap-1 px-2 py-0.5 bg-[#17171f] border border-[#282836] hover:border-[#3e3e52] rounded text-[10px] text-zinc-400 hover:text-zinc-100 cursor-pointer"
                          title="Save this response directly to a file"
                        >
                          <Save className="w-3 h-3" /> Save to File
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}

        {/* Approval Prompt Banner */}
        {pendingApproval && (
          <div className="bg-[#1b1915] border border-[#3d3424] rounded-lg p-3 space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-[#fcd38d]">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Approve {pendingApproval.toolCall.name}?</span>
            </div>
            <pre className="text-[11px] text-zinc-300 bg-[#121215] border border-[#262630] rounded p-2 whitespace-pre-wrap break-all select-text">
              {String(
                pendingApproval.toolCall.arguments.command ||
                  pendingApproval.toolCall.arguments.path ||
                  JSON.stringify(pendingApproval.toolCall.arguments),
              )}
            </pre>
            <div className="flex items-center gap-2">
              <button
                onClick={() => resolveApproval(true)}
                className="flex-1 py-1.5 bg-zinc-200 hover:bg-zinc-100 text-[#121215] rounded text-xs font-medium cursor-pointer"
              >
                Allow
              </button>
              <button
                onClick={() => resolveApproval(false)}
                className="flex-1 py-1.5 bg-[#1c1c24] hover:bg-[#262632] text-zinc-300 border border-[#2e2e3a] rounded text-xs cursor-pointer"
              >
                Deny
              </button>
            </div>
          </div>
        )}

        {isRunning && currentStepLabel && (
          <div className="flex items-center gap-2 text-[11px] text-zinc-400 px-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#93c5fd]" />
            <span className="truncate">{currentStepLabel}</span>
          </div>
        )}
      </div>

      {/* Input Composer */}
      <div className="p-2.5 border-t border-[#22222a] bg-[#0e0e12] space-y-2 shrink-0">
        {activeTabTitle && (
          <div className="flex items-center justify-between">
            <button
              onClick={() => updateConfig({ includeActiveFile: !config.includeActiveFile })}
              className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] border transition-colors cursor-pointer ${
                config.includeActiveFile
                  ? 'bg-[#1c1c26] border-[#333344] text-zinc-200'
                  : 'bg-transparent border-[#23232d] text-zinc-500'
              }`}
              title="Include active editor file as context"
            >
              <Paperclip className="w-3 h-3" />
              <span className="truncate max-w-[200px]">{activeTabTitle}</span>
            </button>
            <span className="text-[10px] text-zinc-600">Enter to send</span>
          </div>
        )}

        <div className="flex items-end gap-1.5 bg-[#15151c] border border-[#282834] focus-within:border-[#424256] rounded-lg p-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            rows={2}
            placeholder="Ask Agent to create files, run commands, or search the web..."
            className="flex-1 bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 outline-none resize-none select-text"
          />
          {isRunning ? (
            <button
              onClick={stopAgent}
              title="Stop Agent"
              className="p-2 bg-[#2b1e23] hover:bg-[#3a262d] text-[#f5a3b7] rounded-md cursor-pointer shrink-0 transition-colors"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              title="Send Prompt"
              className="p-2 bg-zinc-200 hover:bg-zinc-100 disabled:bg-[#22222c] disabled:text-zinc-600 text-[#121215] rounded-md cursor-pointer shrink-0 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
