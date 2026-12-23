import React, { useState } from 'react';
import {
  GitBranch,
  Check,
  Plus,
  Minus,
  Undo2,
  RefreshCw,
  GitCommitHorizontal,
  FileDiff,
} from 'lucide-react';
import { useIdeStore } from '../../store/ideStore';

export const GitView: React.FC = () => {
  const workspacePath = useIdeStore((s) => s.workspacePath);
  const gitStatus = useIdeStore((s) => s.gitStatus);
  const gitLog = useIdeStore((s) => s.gitLog);
  const refreshGit = useIdeStore((s) => s.refreshGit);
  const stageGitPaths = useIdeStore((s) => s.stageGitPaths);
  const unstageGitPaths = useIdeStore((s) => s.unstageGitPaths);
  const discardGitPath = useIdeStore((s) => s.discardGitPath);
  const commitGit = useIdeStore((s) => s.commitGit);
  const openGitDiff = useIdeStore((s) => s.openGitDiff);
  const initGitRepo = useIdeStore((s) => s.initGitRepo);
  const openPalette = useIdeStore((s) => s.openPalette);

  const [commitMsg, setCommitMsg] = useState('');

  const handleCommit = async () => {
    if (!commitMsg.trim()) return;
    await commitGit(commitMsg);
    setCommitMsg('');
  };

  return (
    <div className="h-full flex flex-col bg-[#0f0f13] text-zinc-200 select-none">
      <div className="h-8 px-3 flex items-center justify-between border-b border-[#22222a] shrink-0">
        <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
          Source Control
        </span>
        <div className="flex items-center gap-1">
          {gitStatus.isRepo && (
            <button
              onClick={() => openPalette('branches')}
              title="Switch / Create Branch"
              className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono bg-zinc-900 border border-zinc-800 hover:border-white rounded text-white cursor-pointer"
            >
              <GitBranch className="w-3 h-3" /> {gitStatus.branch || 'HEAD'}
            </button>
          )}
          <button
            onClick={refreshGit}
            title="Refresh Git Status"
            className="p-1 text-zinc-400 hover:text-white hover:bg-zinc-900 rounded cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!workspacePath ? (
        <div className="p-4 text-xs text-zinc-500">Open a folder to use Git source control.</div>
      ) : !gitStatus.isRepo ? (
        <div className="p-4 text-xs text-zinc-500 space-y-3">
          <p>The current folder does not have a Git repository.</p>
          <button
            onClick={initGitRepo}
            className="w-full py-1.5 bg-white text-black font-medium rounded hover:bg-zinc-200 cursor-pointer"
          >
            Initialize Repository
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          {/* Commit box */}
          <div className="p-2.5 border-b border-zinc-900 space-y-2">
            <textarea
              value={commitMsg}
              onChange={(e) => setCommitMsg(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') handleCommit();
              }}
              placeholder="Message (Ctrl+Enter to commit)"
              rows={2}
              className="w-full bg-black border border-zinc-800 focus:border-white rounded p-2 text-xs text-white outline-none resize-none"
            />
            <button
              onClick={handleCommit}
              disabled={!commitMsg.trim() || gitStatus.staged.length === 0}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-white text-black disabled:bg-zinc-900 disabled:text-zinc-600 font-medium text-xs rounded hover:bg-zinc-200 transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" /> Commit ({gitStatus.staged.length} staged)
            </button>
          </div>

          {/* Staged Changes */}
          <div className="border-b border-zinc-900">
            <div className="px-3 py-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <span>Staged Changes ({gitStatus.staged.length})</span>
              {gitStatus.staged.length > 0 && (
                <button
                  onClick={() => unstageGitPaths([])}
                  title="Unstage All"
                  className="p-0.5 hover:text-white cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {gitStatus.staged.map((f) => (
              <div
                key={`staged-${f.path}`}
                className="group flex items-center justify-between px-3 py-1 text-xs hover:bg-zinc-900 cursor-pointer"
                onClick={() => openGitDiff(f.path, true)}
              >
                <span className="truncate text-zinc-200">{f.path}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openGitDiff(f.path, true);
                    }}
                    title="Open Diff"
                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-white"
                  >
                    <FileDiff className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      unstageGitPaths([f.path]);
                    }}
                    title="Unstage"
                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-white"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-[10px] font-bold text-white w-4 text-center">
                    {f.status}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Unstaged Changes */}
          <div className="border-b border-zinc-900">
            <div className="px-3 py-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <span>Changes ({gitStatus.changes.length})</span>
              {gitStatus.changes.length > 0 && (
                <button
                  onClick={() => stageGitPaths([])}
                  title="Stage All Changes"
                  className="p-0.5 hover:text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {gitStatus.changes.length === 0 ? (
              <div className="px-3 py-2 text-[11px] text-zinc-600">Working tree clean</div>
            ) : (
              gitStatus.changes.map((f) => (
                <div
                  key={`chg-${f.path}`}
                  className="group flex items-center justify-between px-3 py-1 text-xs hover:bg-zinc-900 cursor-pointer"
                  onClick={() => openGitDiff(f.path, false)}
                >
                  <span className="truncate text-zinc-300">{f.path}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        discardGitPath(f.path);
                      }}
                      title="Discard Changes"
                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-white"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        stageGitPaths([f.path]);
                      }}
                      title="Stage Changes"
                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-white"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono text-[10px] font-bold text-zinc-400 w-4 text-center">
                      {f.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Commit History */}
          <div>
            <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Recent Commits
            </div>
            {gitLog.map((c) => (
              <div
                key={c.hash}
                className="px-3 py-1.5 border-b border-zinc-900/50 hover:bg-zinc-950 text-xs"
              >
                <div className="flex items-center gap-1.5">
                  <GitCommitHorizontal className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  <span className="truncate text-zinc-200">{c.message}</span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-zinc-600 mt-0.5 pl-5 font-mono">
                  <span>
                    {c.shortHash} · {c.author}
                  </span>
                  <span>{c.relativeDate}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
