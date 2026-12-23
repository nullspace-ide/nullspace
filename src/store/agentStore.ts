import { create } from 'zustand';
import { backend } from '../services/backend';
import {
  AGENT_TOOL_SCHEMAS,
  buildAgentSystemPrompt,
  executeAgentTool,
  parseFallbackToolCalls,
  type AgentToolCall,
} from '../services/agentHarness';
import { useIdeStore } from './ideStore';

export interface LocalModel {
  id: string;
  name: string;
  size?: number;
}

export interface AgentToolTrace {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  status: 'pending-approval' | 'running' | 'done' | 'error' | 'denied';
  output?: string;
  touchedFile?: string;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant' | 'system-error';
  content: string;
  tools?: AgentToolTrace[];
  timestamp: string;
}

export interface AgentConfig {
  provider: 'ollama' | 'openai';
  baseUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
  maxSteps: number;
  autoApproveCommands: boolean;
  includeActiveFile: boolean;
}

const STORAGE_KEY = 'nullspace_agent_config_v1';

const DEFAULT_AGENT_CONFIG: AgentConfig = {
  provider: 'ollama',
  baseUrl: 'http://127.0.0.1:11434',
  model: '',
  apiKey: '',
  temperature: 0.2,
  maxSteps: 6,
  autoApproveCommands: false,
  includeActiveFile: true,
};

function loadConfig(): AgentConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULT_AGENT_CONFIG, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_AGENT_CONFIG;
}

function saveConfig(cfg: AgentConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

interface PendingApproval {
  toolCall: AgentToolCall;
  resolve: (approved: boolean) => void;
}

interface AgentStore {
  isOpen: boolean;
  width: number;
  config: AgentConfig;
  models: LocalModel[];
  connectionState: 'idle' | 'checking' | 'connected' | 'offline';
  connectionError: string | null;
  messages: AgentMessage[];
  isRunning: boolean;
  currentStepLabel: string | null;
  pendingApproval: PendingApproval | null;

  // Actions
  toggleOpen: () => void;
  setOpen: (open: boolean) => void;
  setWidth: (w: number) => void;
  updateConfig: (partial: Partial<AgentConfig>) => void;
  refreshModels: () => Promise<void>;
  sendPrompt: (prompt: string) => Promise<void>;
  stopAgent: () => void;
  clearChat: () => void;
  resolveApproval: (approved: boolean) => void;
}

let abortController: { aborted: boolean } = { aborted: false };
let conversationHistory: Record<string, unknown>[] = [];

function nowTime() {
  return new Date().toTimeString().slice(0, 5);
}

export const useAgentStore = create<AgentStore>((set, get) => ({
  isOpen: false, // Hidden by default — only opens when user clicks the Agent button!
  width: 400,
  config: loadConfig(),
  models: [],
  connectionState: 'idle',
  connectionError: null,
  messages: [],
  isRunning: false,
  currentStepLabel: null,
  pendingApproval: null,

  toggleOpen: () => {
    const next = !get().isOpen;
    set({ isOpen: next });
    if (next && get().connectionState === 'idle') {
      get().refreshModels();
    }
  },

  setOpen: (open) => {
    set({ isOpen: open });
    if (open && get().connectionState === 'idle') {
      get().refreshModels();
    }
  },

  setWidth: (w) => set({ width: Math.max(300, Math.min(680, w)) }),

  updateConfig: (partial) => {
    const next = { ...get().config, ...partial };
    saveConfig(next);
    set({ config: next });
  },

  refreshModels: async () => {
    const { provider, baseUrl, apiKey, model } = get().config;
    set({ connectionState: 'checking', connectionError: null });
    try {
      const list = await backend.agentListModels(provider, baseUrl, apiKey);
      const selectedModel =
        model && list.some((m) => m.id === model)
          ? model
          : list[0]?.id || model;
      if (selectedModel !== model) {
        const nextCfg = { ...get().config, model: selectedModel };
        saveConfig(nextCfg);
        set({ config: nextCfg });
      }
      set({
        models: list,
        connectionState: 'connected',
        connectionError: null,
      });
    } catch (err) {
      set({
        models: [],
        connectionState: 'offline',
        connectionError: String(err),
      });
    }
  },

  clearChat: () => {
    abortController.aborted = true;
    conversationHistory = [];
    set({
      messages: [],
      isRunning: false,
      currentStepLabel: null,
      pendingApproval: null,
    });
  },

  stopAgent: () => {
    abortController.aborted = true;
    const pending = get().pendingApproval;
    if (pending) pending.resolve(false);
    set({ isRunning: false, currentStepLabel: null, pendingApproval: null });
  },

  resolveApproval: (approved) => {
    const pending = get().pendingApproval;
    if (pending) {
      set({ pendingApproval: null });
      pending.resolve(approved);
    }
  },

  sendPrompt: async (rawPrompt: string) => {
    const prompt = rawPrompt.trim();
    if (!prompt || get().isRunning) return;

    const { config } = get();
    if (!config.model.trim()) {
      set((s) => ({
        messages: [
          ...s.messages,
          {
            id: `err-${Date.now()}`,
            role: 'system-error',
            content:
              'No local model selected. Start Ollama (e.g. `ollama run qwen2.5-coder`) and click Refresh, or type a model name in Agent Settings.',
            timestamp: nowTime(),
          },
        ],
      }));
      return;
    }

    abortController = { aborted: false };
    const runToken = abortController;

    const userMsg: AgentMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: prompt,
      timestamp: nowTime(),
    };

    const assistantMsgId = `asst-${Date.now() + 1}`;
    const assistantMsg: AgentMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      tools: [],
      timestamp: nowTime(),
    };

    set((s) => ({
      messages: [...s.messages, userMsg, assistantMsg],
      isRunning: true,
      currentStepLabel: `Thinking (${config.model})...`,
    }));

    // Build active file context if enabled
    const ide = useIdeStore.getState();
    let activeContext = '';
    if (config.includeActiveFile) {
      const active = ide.getActiveTab();
      if (active && active.tab.kind === 'file') {
        const preview = active.tab.content.slice(0, 6000);
        activeContext = `Currently open editor file: ${active.tab.path || active.tab.title} (${active.tab.language})\n\`\`\`${active.tab.language}\n${preview}\n\`\`\``;
      }
    }

    // Initialize or refresh system prompt at index 0
    const sysPrompt = buildAgentSystemPrompt(ide.workspacePath, activeContext);
    if (conversationHistory.length === 0) {
      conversationHistory.push({ role: 'system', content: sysPrompt });
    } else {
      conversationHistory[0] = { role: 'system', content: sysPrompt };
    }
    conversationHistory.push({ role: 'user', content: prompt });

    const updateAssistant = (updater: (m: AgentMessage) => AgentMessage) => {
      set((s) => ({
        messages: s.messages.map((m) => (m.id === assistantMsgId ? updater(m) : m)),
      }));
    };

    try {
      const seenToolSignatures = new Set<string>();
      const createdInThisTurn = new Set<string>();
      const userAskedToDelete = /\b(delete|remove|rm|clean ?up)\b/i.test(prompt);
      const userRequestedFileAction =
        /\b(save|create|write|make|generate|edit|modify|update|put it in|put this in)\b/i.test(
          prompt,
        );
      let nudgedMissingTool = false;

      for (let step = 0; step < config.maxSteps; step++) {
        if (runToken.aborted) break;

        set({ currentStepLabel: `Step ${step + 1} · Calling ${config.model}...` });

        const resp = await backend.agentChat({
          provider: config.provider,
          baseUrl: config.baseUrl,
          model: config.model,
          apiKey: config.apiKey || undefined,
          temperature: config.temperature,
          messages: conversationHistory,
          tools: AGENT_TOOL_SCHEMAS,
        });

        if (runToken.aborted) break;

        let toolCalls: AgentToolCall[] = resp.toolCalls || [];
        let usedFallbackTextTools = false;
        let displayContent = resp.content || '';

        // Parse text-based fallback tool calls (raw JSON, fenced JSON, or <tool_call>)
        if (toolCalls.length === 0 && displayContent) {
          const fallback = parseFallbackToolCalls(displayContent);
          if (fallback.toolCalls.length > 0) {
            toolCalls = fallback.toolCalls;
            usedFallbackTextTools = true;
            displayContent = fallback.cleanedContent;
          }
        }

        // If user explicitly asked to save/create/write a file and the model replied in plain text
        // without calling any tool (e.g. hallucinating "Saved as TAURI.md!"), nudge it ONCE to emit a real tool call.
        if (
          toolCalls.length === 0 &&
          seenToolSignatures.size === 0 &&
          !nudgedMissingTool &&
          userRequestedFileAction
        ) {
          nudgedMissingTool = true;
          conversationHistory.push({ role: 'assistant', content: resp.content || '' });
          conversationHistory.push({
            role: 'user',
            content:
              'Nothing was saved to disk because you did not invoke a tool. You MUST actually call create_file or write_file now. Output ONLY a tool call like:\n<tool_call>{"name": "create_file", "arguments": {"path": "filename.md", "content": "full file content here"}}</tool_call>',
          });
          set({ currentStepLabel: 'Prompting model to execute file tool...' });
          continue;
        }

        // Loop / oscillation circuit breaker:
        // Filter out exact repeated tool calls or unsolicited delete of a file just created this turn
        let loopDetected = false;
        const freshToolCalls: AgentToolCall[] = [];
        for (const tc of toolCalls) {
          const sig = `${tc.name}:${JSON.stringify(tc.arguments || {})}`;
          const targetPath = String(tc.arguments?.path || '').trim().toLowerCase();
          if (seenToolSignatures.has(sig)) {
            loopDetected = true;
            continue;
          }
          if (
            tc.name === 'delete_file' &&
            !userAskedToDelete &&
            targetPath &&
            createdInThisTurn.has(targetPath)
          ) {
            loopDetected = true;
            continue;
          }
          if (
            (tc.name === 'create_file' || tc.name === 'write_file') &&
            targetPath &&
            createdInThisTurn.has(targetPath)
          ) {
            loopDetected = true;
            continue;
          }
          freshToolCalls.push(tc);
        }

        if (displayContent) {
          updateAssistant((m) => ({
            ...m,
            content: m.content ? `${m.content}\n\n${displayContent}` : displayContent,
          }));
        }

        if (freshToolCalls.length === 0) {
          if (loopDetected) {
            const summaryNote =
              createdInThisTurn.size > 0
                ? `Done. Updated: ${Array.from(createdInThisTurn).join(', ')}.`
                : 'Stopped repeated tool loop.';
            updateAssistant((m) => ({
              ...m,
              content: m.content || summaryNote,
            }));
            conversationHistory.push({ role: 'assistant', content: summaryNote });
          } else {
            conversationHistory.push({ role: 'assistant', content: resp.content || '' });
          }
          break;
        }

        toolCalls = freshToolCalls;

        // Append assistant turn to LLM conversation history
        if (!usedFallbackTextTools) {
          conversationHistory.push({
            role: 'assistant',
            content: resp.content || '',
            tool_calls: toolCalls.map((tc) => ({
              id: tc.id,
              type: 'function',
              function: {
                name: tc.name,
                arguments:
                  config.provider === 'ollama' ? tc.arguments : JSON.stringify(tc.arguments),
              },
            })),
          });
        } else {
          conversationHistory.push({ role: 'assistant', content: resp.content || '' });
        }

        // Execute each requested tool sequentially
        for (const tc of toolCalls) {
          if (runToken.aborted) break;

          const sig = `${tc.name}:${JSON.stringify(tc.arguments || {})}`;
          seenToolSignatures.add(sig);

          const needsApproval =
            !get().config.autoApproveCommands &&
            (tc.name === 'run_command' || tc.name === 'delete_file');

          const trace: AgentToolTrace = {
            id: tc.id,
            name: tc.name,
            arguments: tc.arguments,
            status: needsApproval ? 'pending-approval' : 'running',
          };

          updateAssistant((m) => ({
            ...m,
            tools: [...(m.tools || []), trace],
          }));

          if (needsApproval) {
            set({ currentStepLabel: `Waiting for approval: ${tc.name}` });
            const approved = await new Promise<boolean>((resolve) => {
              set({ pendingApproval: { toolCall: tc, resolve } });
            });
            if (!approved || runToken.aborted) {
              const deniedOutput = 'User denied permission to execute this tool.';
              updateAssistant((m) => ({
                ...m,
                tools: (m.tools || []).map((t) =>
                  t.id === tc.id ? { ...t, status: 'denied', output: deniedOutput } : t,
                ),
              }));
              conversationHistory.push(
                usedFallbackTextTools
                  ? {
                      role: 'user',
                      content: `Tool "${tc.name}" was denied by the user. Reply briefly in plain text without calling more tools.`,
                    }
                  : {
                      role: 'tool',
                      tool_call_id: tc.id,
                      name: tc.name,
                      content: deniedOutput,
                    },
              );
              continue;
            }
            updateAssistant((m) => ({
              ...m,
              tools: (m.tools || []).map((t) =>
                t.id === tc.id ? { ...t, status: 'running' } : t,
              ),
            }));
          }

          set({ currentStepLabel: `Running ${tc.name}...` });
          const execRes = await executeAgentTool(tc);

          if (!execRes.isError && (tc.name === 'create_file' || tc.name === 'write_file')) {
            const targetPath = String(tc.arguments?.path || '').trim().toLowerCase();
            if (targetPath) createdInThisTurn.add(targetPath);
          }

          updateAssistant((m) => ({
            ...m,
            tools: (m.tools || []).map((t) =>
              t.id === tc.id
                ? {
                    ...t,
                    status: execRes.isError ? 'error' : 'done',
                    output: execRes.output,
                    touchedFile: execRes.touchedFile,
                  }
                : t,
            ),
          }));

          conversationHistory.push(
            usedFallbackTextTools
              ? {
                  role: 'user',
                  content: `Tool "${tc.name}" finished: ${execRes.output}\nIf the user's request is now complete, reply directly to the user in plain text ONLY (do NOT output any JSON or tool calls).`,
                }
              : {
                  role: 'tool',
                  tool_call_id: tc.id,
                  name: tc.name,
                  content: execRes.output,
                },
          );
        }
      }
    } catch (err) {
      updateAssistant((m) => ({
        ...m,
        content: m.content
          ? `${m.content}\n\nError: ${String(err)}`
          : `Error communicating with local model: ${String(err)}`,
      }));
    } finally {
      set({ isRunning: false, currentStepLabel: null, pendingApproval: null });
    }
  },
}));
