import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ReplaceAll,
  CaseSensitive,
  WholeWord,
  Regex,
  FileCode2,
} from 'lucide-react';
import { useIdeStore } from '../../store/ideStore';
import { backend } from '../../services/backend';
import type { SearchFileResult } from '../../types/ide';

export const SearchView: React.FC = () => {
  const workspacePath = useIdeStore((s) => s.workspacePath);
  const openFile = useIdeStore((s) => s.openFile);
  const notify = useIdeStore((s) => s.notify);
  const refreshGit = useIdeStore((s) => s.refreshGit);

  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [showReplace, setShowReplace] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [useRegex, setUseRegex] = useState(false);
  const [includePattern, setIncludePattern] = useState('');
  const [excludePattern, setExcludePattern] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [results, setResults] = useState<SearchFileResult[]>([]);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [searching, setSearching] = useState(false);

  const runSearch = async () => {
    if (!workspacePath || !query.trim()) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await backend.searchWorkspace({
        root: workspacePath,
        query,
        caseSensitive,
        wholeWord,
        useRegex,
        includePattern: includePattern.trim() || undefined,
        excludePattern: excludePattern.trim() || undefined,
      });
      setResults(res);
    } catch (err) {
      notify(`Search error: ${String(err)}`, 'error');
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(runSearch, 220);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, caseSensitive, wholeWord, useRegex, includePattern, excludePattern, workspacePath]);

  const handleReplaceAll = async () => {
    if (!workspacePath || !query.trim() || results.length === 0) return;
    try {
      const res = await backend.replaceInFiles(
        {
          root: workspacePath,
          query,
          caseSensitive,
          wholeWord,
          useRegex,
          includePattern: includePattern.trim() || undefined,
          excludePattern: excludePattern.trim() || undefined,
        },
        replacement,
      );
      notify(`Replaced ${res.replacementsMade} occurrences across ${res.filesModified} files`, 'info');
      await runSearch();
      await refreshGit();
    } catch (err) {
      notify(`Replace failed: ${String(err)}`, 'error');
    }
  };

  const totalMatches = results.reduce((acc, r) => acc + r.matches.length, 0);

  return (
    <div className="h-full flex flex-col bg-[#0f0f13] text-zinc-200 select-none">
      <div className="h-8 px-3 flex items-center justify-between border-b border-[#22222a] shrink-0">
        <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
          Search
        </span>
        <button
          onClick={() => setShowFilters((v) => !v)}
          className="text-[10px] text-zinc-500 hover:text-white cursor-pointer"
        >
          {showFilters ? 'Hide Filters' : 'Filters'}
        </button>
      </div>

      <div className="p-2.5 space-y-2 border-b border-zinc-900 shrink-0">
        <div className="flex items-start gap-1">
          <button
            onClick={() => setShowReplace((v) => !v)}
            className="mt-1.5 p-0.5 text-zinc-500 hover:text-white cursor-pointer"
            title="Toggle Replace"
          >
            {showReplace ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>

          <div className="flex-1 space-y-1.5">
            <div className="relative flex items-center">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search across workspace..."
                className="w-full bg-black border border-zinc-800 focus:border-white rounded px-2 py-1 pr-20 text-xs text-white outline-none"
              />
              <div className="absolute right-1 flex items-center gap-0.5">
                <button
                  onClick={() => setCaseSensitive((v) => !v)}
                  title="Match Case"
                  className={`p-1 rounded cursor-pointer ${
                    caseSensitive ? 'bg-white text-black' : 'text-zinc-500 hover:text-white'
                  }`}
                >
                  <CaseSensitive className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setWholeWord((v) => !v)}
                  title="Match Whole Word"
                  className={`p-1 rounded cursor-pointer ${
                    wholeWord ? 'bg-white text-black' : 'text-zinc-500 hover:text-white'
                  }`}
                >
                  <WholeWord className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setUseRegex((v) => !v)}
                  title="Use Regular Expression"
                  className={`p-1 rounded cursor-pointer ${
                    useRegex ? 'bg-white text-black' : 'text-zinc-500 hover:text-white'
                  }`}
                >
                  <Regex className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {showReplace && (
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={replacement}
                  onChange={(e) => setReplacement(e.target.value)}
                  placeholder="Replace..."
                  className="flex-1 bg-black border border-zinc-800 focus:border-white rounded px-2 py-1 text-xs text-white outline-none"
                />
                <button
                  onClick={handleReplaceAll}
                  title="Replace All"
                  className="p-1.5 bg-zinc-900 border border-zinc-800 hover:bg-white hover:text-black rounded cursor-pointer transition-colors"
                >
                  <ReplaceAll className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {showFilters && (
              <div className="space-y-1.5 pt-1">
                <input
                  type="text"
                  value={includePattern}
                  onChange={(e) => setIncludePattern(e.target.value)}
                  placeholder="Files to include (e.g. *.ts, *.rs)"
                  className="w-full bg-black border border-zinc-800 focus:border-white rounded px-2 py-1 text-[11px] text-white outline-none"
                />
                <input
                  type="text"
                  value={excludePattern}
                  onChange={(e) => setExcludePattern(e.target.value)}
                  placeholder="Files to exclude (e.g. *.lock, dist)"
                  className="w-full bg-black border border-zinc-800 focus:border-white rounded px-2 py-1 text-[11px] text-white outline-none"
                />
              </div>
            )}
          </div>
        </div>

        {query.trim() && (
          <div className="text-[11px] text-zinc-500 pl-5">
            {searching
              ? 'Searching...'
              : `${totalMatches} result${totalMatches === 1 ? '' : 's'} in ${results.length} file${results.length === 1 ? '' : 's'}`}
          </div>
        )}
      </div>

      {/* Results list */}
      <div className="flex-1 overflow-y-auto py-1">
        {results.map((fileRes) => {
          const isCollapsed = !!collapsed[fileRes.path];
          return (
            <div key={fileRes.path}>
              <button
                onClick={() =>
                  setCollapsed((prev) => ({ ...prev, [fileRes.path]: !prev[fileRes.path] }))
                }
                className="w-full flex items-center gap-1.5 px-2 py-1 text-xs text-zinc-200 hover:bg-zinc-900 cursor-pointer text-left"
              >
                {isCollapsed ? (
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                )}
                <FileCode2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span className="truncate font-medium">{fileRes.relativePath}</span>
                <span className="ml-auto px-1.5 py-0.2 bg-zinc-900 border border-zinc-800 rounded text-[10px] text-zinc-400">
                  {fileRes.matches.length}
                </span>
              </button>

              {!isCollapsed && (
                <div className="pl-6">
                  {fileRes.matches.map((m, i) => (
                    <button
                      key={`${fileRes.path}-${m.lineNumber}-${m.column}-${i}`}
                      onClick={() =>
                        openFile(fileRes.path, { line: m.lineNumber, column: m.column })
                      }
                      className="w-full flex items-baseline gap-2 px-2 py-0.5 text-[11px] text-zinc-400 hover:bg-zinc-900 hover:text-white cursor-pointer text-left font-mono"
                    >
                      <span className="text-zinc-600 shrink-0 w-7 text-right">{m.lineNumber}</span>
                      <span className="truncate">{m.lineText.trim()}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
