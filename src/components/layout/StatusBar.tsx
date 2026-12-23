import React, { useState } from 'react';
import {
  GitBranch,
  AlertCircle,
  AlertTriangle,
  Bell,
  Check,
} from 'lucide-react';
import { useIdeStore } from '../../store/ideStore';

const LANGUAGES = [
  'typescript',
  'javascript',
  'rust',
  'python',
  'json',
  'html',
  'css',
  'markdown',
  'yaml',
  'sql',
  'shell',
  'powershell',
  'cpp',
  'go',
  'plaintext',
];

export const StatusBar: React.FC = () => {
  const gitStatus = useIdeStore((s) => s.gitStatus);
  const diagnostics = useIdeStore((s) => s.diagnostics);
  const cursorLine = useIdeStore((s) => s.cursorLine);
  const cursorColumn = useIdeStore((s) => s.cursorColumn);
  const selectionLength = useIdeStore((s) => s.selectionLength);
  const wordCount = useIdeStore((s) => s.wordCount);
  const settings = useIdeStore((s) => s.settings);
  const updateSettings = useIdeStore((s) => s.updateSettings);
  const togglePanel = useIdeStore((s) => s.togglePanel);
  const openPalette = useIdeStore((s) => s.openPalette);
  const notifications = useIdeStore((s) => s.notifications);
  const toggleNotificationsPanel = useIdeStore((s) => s.toggleNotificationsPanel);
  const editorGroups = useIdeStore((s) => s.editorGroups);
  const activeGroupId = useIdeStore((s) => s.activeGroupId);
  const updateTabLanguage = useIdeStore((s) => s.updateTabLanguage);
  const toggleTabLineEnding = useIdeStore((s) => s.toggleTabLineEnding);
  const extensions = useIdeStore((s) => s.extensions);

  const [langPickerOpen, setLangPickerOpen] = useState(false);

  const activeGroup = editorGroups.find((g) => g.id === activeGroupId) || editorGroups[0];
  const activeTab = activeGroup?.tabs.find((t) => t.id === activeGroup.activeTabId) || null;

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;
  const wordCountEnabled = extensions.find((e) => e.id === 'nullspace.word-count')?.enabled;

  return (
    <footer className="h-6 bg-[#0e0e12] border-t border-[#22222a] px-2 flex items-center justify-between text-[11px] text-zinc-400 shrink-0 select-none relative z-30">
      {/* Left items */}
      <div className="flex items-center gap-3 h-full">
        <button
          onClick={() => openPalette('branches')}
          className="flex items-center gap-1 px-1.5 h-full hover:bg-[#1c1c24] hover:text-zinc-100 transition-colors cursor-pointer"
          title="Git Branch — Click to Switch"
        >
          <GitBranch className="w-3 h-3 text-zinc-300" />
          <span>{gitStatus.isRepo ? gitStatus.branch || 'main' : 'no-git'}</span>
          {gitStatus.isRepo && (gitStatus.changes.length > 0 || gitStatus.staged.length > 0) && (
            <span className="text-[#fcd38d]">*</span>
          )}
        </button>

        <button
          onClick={() => togglePanel('problems')}
          className="flex items-center gap-2 px-1.5 h-full hover:bg-[#1c1c24] hover:text-zinc-100 transition-colors cursor-pointer"
          title="Toggle Problems Panel"
        >
          <span className={`flex items-center gap-1 ${errorCount > 0 ? 'text-[#f5a3b7]' : ''}`}>
            <AlertCircle className="w-3 h-3" /> {errorCount}
          </span>
          <span className={`flex items-center gap-1 ${warningCount > 0 ? 'text-[#fcd38d]' : ''}`}>
            <AlertTriangle className="w-3 h-3" /> {warningCount}
          </span>
        </button>
      </div>

      {/* Right items */}
      <div className="flex items-center gap-2 h-full">
        {activeTab?.kind === 'file' && (
          <>
            <button
              onClick={() => openPalette('goto-line')}
              className="px-1.5 h-full hover:bg-[#1c1c24] hover:text-zinc-100 cursor-pointer"
              title="Go to Line (Ctrl+G)"
            >
              Ln {cursorLine}, Col {cursorColumn}
              {selectionLength > 0 ? ` (${selectionLength} selected)` : ''}
            </button>

            {wordCountEnabled && (
              <span className="px-1.5 text-zinc-500">{wordCount} words</span>
            )}

            <button
              onClick={() => updateSettings({ tabSize: settings.tabSize === 2 ? 4 : 2 })}
              className="px-1.5 h-full hover:bg-[#1c1c24] hover:text-zinc-100 cursor-pointer"
              title="Toggle Tab Size (2 / 4)"
            >
              Spaces: {settings.tabSize}
            </button>

            <span className="px-1.5 text-zinc-400">{activeTab.encoding}</span>

            <button
              onClick={() => toggleTabLineEnding(activeGroup.id, activeTab.id)}
              className="px-1.5 h-full hover:bg-[#1c1c24] hover:text-zinc-100 cursor-pointer"
              title="Toggle End of Line Sequence (LF / CRLF)"
            >
              {activeTab.lineEnding}
            </button>

            <div className="relative h-full">
              <button
                onClick={() => setLangPickerOpen((v) => !v)}
                className="px-1.5 h-full hover:bg-[#1c1c24] hover:text-zinc-100 cursor-pointer uppercase"
                title="Select Language Mode"
              >
                {activeTab.language}
              </button>

              {langPickerOpen && (
                <div
                  className="absolute right-0 bottom-7 w-40 max-h-60 overflow-y-auto bg-[#16161c] border border-[#2a2a35] rounded-md shadow-xl py-1 z-50"
                  onMouseLeave={() => setLangPickerOpen(false)}
                >
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang}
                      onClick={() => {
                        updateTabLanguage(activeGroup.id, activeTab.id, lang);
                        setLangPickerOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-1 text-xs text-zinc-200 hover:bg-[#252532] hover:text-zinc-100 cursor-pointer"
                    >
                      <span>{lang}</span>
                      {activeTab.language === lang && <Check className="w-3 h-3" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        <button
          onClick={toggleNotificationsPanel}
          title="Notifications"
          className="px-1.5 h-full flex items-center gap-1 hover:bg-[#1c1c24] hover:text-zinc-100 cursor-pointer"
        >
          <Bell className="w-3 h-3" />
          {notifications.length > 0 && (
            <span className="text-[10px] text-zinc-200 font-semibold">{notifications.length}</span>
          )}
        </button>
      </div>
    </footer>
  );
};
