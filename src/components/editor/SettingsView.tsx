import React, { useState } from 'react';
import { FileJson, RotateCcw, Search } from 'lucide-react';
import { useIdeStore } from '../../store/ideStore';
import type { NullspaceThemeId } from '../../monaco/setup';

export const SettingsView: React.FC = () => {
  const settings = useIdeStore((s) => s.settings);
  const updateSettings = useIdeStore((s) => s.updateSettings);
  const resetSettings = useIdeStore((s) => s.resetSettings);
  const openSettingsJsonTab = useIdeStore((s) => s.openSettingsJsonTab);
  const [filter, setFilter] = useState('');

  const matches = (text: string) =>
    !filter.trim() || text.toLowerCase().includes(filter.trim().toLowerCase());

  return (
    <div className="w-full h-full bg-[#121215] text-zinc-200 overflow-y-auto p-6 select-text">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-zinc-900">
          <div>
            <h1 className="text-lg font-semibold text-white">Settings</h1>
            <p className="text-xs text-zinc-500 mt-0.5">
              Customize Nullspace workbench, Monaco editor, and integrated terminal.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={openSettingsJsonTab}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-950 border border-zinc-800 hover:border-white text-xs text-white rounded transition-colors cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5" /> Open settings.json
            </button>
            <button
              onClick={resetSettings}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-950 border border-zinc-800 hover:border-zinc-500 text-xs text-zinc-300 hover:text-white rounded transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>

        <div className="relative my-5">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search settings (e.g. font, theme, minimap, wrap, auto save)..."
            className="w-full pl-9 pr-3 py-2 bg-[#08080a] border border-zinc-800 focus:border-white rounded text-xs text-white outline-none"
          />
        </div>

        <div className="space-y-6 pb-12">
          {/* Appearance */}
          <section className="space-y-3">
            <h2 className="text-[11px] uppercase tracking-[0.16em] text-zinc-500 font-semibold">
              Appearance &amp; Theme
            </h2>

            {matches('color theme void obsidian high contrast') && (
              <SettingRow
                title="Workbench: Color Theme"
                description="Choose between Nullspace monochrome dark & white theme variants."
              >
                <select
                  value={settings.theme}
                  onChange={(e) => updateSettings({ theme: e.target.value as NullspaceThemeId })}
                  className="bg-[#18181f] border border-[#2b2b36] focus:border-zinc-400 rounded px-2.5 py-1 text-xs text-zinc-100 outline-none"
                >
                  <option value="nullspace-cozy">Nullspace Cozy (Warm Charcoal + Rich Syntax)</option>
                  <option value="nullspace-obsidian">Nullspace Obsidian (Deep Slate + Rich Syntax)</option>
                  <option value="nullspace-void">Nullspace Void (Ultra Dark + Rich Syntax)</option>
                  <option value="nullspace-hc">Nullspace High Contrast Monochrome</option>
                </select>
              </SettingRow>
            )}

            {matches('sidebar position left right') && (
              <SettingRow
                title="Workbench: Side Bar Location"
                description="Controls the location of the primary sidebar and activity bar."
              >
                <select
                  value={settings.sidebarPosition}
                  onChange={(e) => updateSettings({ sidebarPosition: e.target.value as 'left' | 'right' })}
                  className="bg-[#0a0a0d] border border-zinc-800 focus:border-white rounded px-2.5 py-1 text-xs text-white outline-none"
                >
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                </select>
              </SettingRow>
            )}

            {matches('breadcrumbs navigation path') && (
              <SettingRow title="Breadcrumbs: Enabled" description="Enable/disable breadcrumb navigation above editors.">
                <Toggle
                  checked={settings.breadcrumbs}
                  onChange={(v) => updateSettings({ breadcrumbs: v })}
                />
              </SettingRow>
            )}
          </section>

          {/* Editor */}
          <section className="space-y-3">
            <h2 className="text-[11px] uppercase tracking-[0.16em] text-zinc-500 font-semibold">
              Editor
            </h2>

            {matches('font size text editor') && (
              <SettingRow title="Editor: Font Size" description="Controls the font size in pixels.">
                <input
                  type="number"
                  min={10}
                  max={28}
                  value={settings.fontSize}
                  onChange={(e) => updateSettings({ fontSize: Number(e.target.value) || 14 })}
                  className="w-20 bg-[#0a0a0d] border border-zinc-800 focus:border-white rounded px-2.5 py-1 text-xs text-white outline-none"
                />
              </SettingRow>
            )}

            {matches('font family monospace') && (
              <SettingRow title="Editor: Font Family" description="Controls the editor font family.">
                <input
                  type="text"
                  value={settings.fontFamily}
                  onChange={(e) => updateSettings({ fontFamily: e.target.value })}
                  className="w-72 bg-[#0a0a0d] border border-zinc-800 focus:border-white rounded px-2.5 py-1 text-xs text-white outline-none font-mono"
                />
              </SettingRow>
            )}

            {matches('tab size indent spaces') && (
              <SettingRow title="Editor: Tab Size" description="Number of spaces a tab is equal to.">
                <select
                  value={settings.tabSize}
                  onChange={(e) => updateSettings({ tabSize: Number(e.target.value) })}
                  className="bg-[#0a0a0d] border border-zinc-800 focus:border-white rounded px-2.5 py-1 text-xs text-white outline-none"
                >
                  <option value={2}>2</option>
                  <option value={4}>4</option>
                  <option value={8}>8</option>
                </select>
              </SettingRow>
            )}

            {matches('word wrap lines') && (
              <SettingRow title="Editor: Word Wrap" description="Controls how lines should wrap.">
                <select
                  value={settings.wordWrap}
                  onChange={(e) =>
                    updateSettings({ wordWrap: e.target.value as 'off' | 'on' | 'wordWrapColumn' })
                  }
                  className="bg-[#0a0a0d] border border-zinc-800 focus:border-white rounded px-2.5 py-1 text-xs text-white outline-none"
                >
                  <option value="off">Off</option>
                  <option value="on">On</option>
                  <option value="wordWrapColumn">Word Wrap Column</option>
                </select>
              </SettingRow>
            )}

            {matches('line numbers relative') && (
              <SettingRow title="Editor: Line Numbers" description="Controls the display of line numbers.">
                <select
                  value={settings.lineNumbers}
                  onChange={(e) =>
                    updateSettings({ lineNumbers: e.target.value as 'on' | 'relative' | 'off' })
                  }
                  className="bg-[#0a0a0d] border border-zinc-800 focus:border-white rounded px-2.5 py-1 text-xs text-white outline-none"
                >
                  <option value="on">On</option>
                  <option value="relative">Relative</option>
                  <option value="off">Off</option>
                </select>
              </SettingRow>
            )}

            {matches('minimap overview') && (
              <SettingRow title="Editor: Minimap Enabled" description="Controls whether the minimap is shown.">
                <Toggle checked={settings.minimap} onChange={(v) => updateSettings({ minimap: v })} />
              </SettingRow>
            )}

            {matches('sticky scroll header') && (
              <SettingRow
                title="Editor: Sticky Scroll"
                description="Shows the nested current scopes during scrolling at the top of the editor."
              >
                <Toggle
                  checked={settings.stickyScroll}
                  onChange={(v) => updateSettings({ stickyScroll: v })}
                />
              </SettingRow>
            )}

            {matches('render whitespace') && (
              <SettingRow
                title="Editor: Render Whitespace"
                description="Controls how the editor should render whitespace characters."
              >
                <select
                  value={settings.renderWhitespace}
                  onChange={(e) =>
                    updateSettings({
                      renderWhitespace: e.target.value as 'none' | 'boundary' | 'selection' | 'all',
                    })
                  }
                  className="bg-[#0a0a0d] border border-zinc-800 focus:border-white rounded px-2.5 py-1 text-xs text-white outline-none"
                >
                  <option value="none">None</option>
                  <option value="boundary">Boundary</option>
                  <option value="selection">Selection</option>
                  <option value="all">All</option>
                </select>
              </SettingRow>
            )}

            {matches('cursor style blinking') && (
              <SettingRow title="Editor: Cursor Style" description="Controls the cursor style.">
                <select
                  value={settings.cursorStyle}
                  onChange={(e) =>
                    updateSettings({ cursorStyle: e.target.value as 'line' | 'block' | 'underline' })
                  }
                  className="bg-[#0a0a0d] border border-zinc-800 focus:border-white rounded px-2.5 py-1 text-xs text-white outline-none"
                >
                  <option value="line">Line</option>
                  <option value="block">Block</option>
                  <option value="underline">Underline</option>
                </select>
              </SettingRow>
            )}

            {matches('font ligatures') && (
              <SettingRow title="Editor: Font Ligatures" description="Enables/disables font ligatures.">
                <Toggle
                  checked={settings.fontLigatures}
                  onChange={(v) => updateSettings({ fontLigatures: v })}
                />
              </SettingRow>
            )}
          </section>

          {/* Files & Terminal */}
          <section className="space-y-3">
            <h2 className="text-[11px] uppercase tracking-[0.16em] text-zinc-500 font-semibold">
              Files &amp; Terminal
            </h2>

            {matches('auto save files') && (
              <SettingRow title="Files: Auto Save" description="Controls auto save of dirty editors.">
                <select
                  value={settings.autoSave}
                  onChange={(e) => updateSettings({ autoSave: e.target.value as 'off' | 'afterDelay' })}
                  className="bg-[#0a0a0d] border border-zinc-800 focus:border-white rounded px-2.5 py-1 text-xs text-white outline-none"
                >
                  <option value="off">Off</option>
                  <option value="afterDelay">After Delay (1.2s)</option>
                </select>
              </SettingRow>
            )}

            {matches('terminal font size') && (
              <SettingRow
                title="Terminal: Integrated Font Size"
                description="Controls the font size in pixels of the integrated PTY terminal."
              >
                <input
                  type="number"
                  min={10}
                  max={24}
                  value={settings.terminalFontSize}
                  onChange={(e) => updateSettings({ terminalFontSize: Number(e.target.value) || 13 })}
                  className="w-20 bg-[#0a0a0d] border border-zinc-800 focus:border-white rounded px-2.5 py-1 text-xs text-white outline-none"
                />
              </SettingRow>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

const SettingRow: React.FC<{
  title: string;
  description: string;
  children: React.ReactNode;
}> = ({ title, description, children }) => (
  <div className="flex items-center justify-between gap-4 p-3.5 bg-[#16161b] border border-[#24242e] rounded-md">
    <div>
      <div className="text-xs font-medium text-zinc-100">{title}</div>
      <div className="text-[11px] text-zinc-400 mt-0.5">{description}</div>
    </div>
    <div className="shrink-0">{children}</div>
  </div>
);

const Toggle: React.FC<{ checked: boolean; onChange: (val: boolean) => void }> = ({
  checked,
  onChange,
}) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer border ${
      checked ? 'bg-zinc-200 border-zinc-200' : 'bg-[#1c1c24] border-[#30303d]'
    }`}
  >
    <span
      className={`block w-3.5 h-3.5 rounded-full transition-transform absolute top-0.5 ${
        checked ? 'translate-x-4.5 bg-[#121215]' : 'translate-x-0.5 bg-zinc-400'
      }`}
    />
  </button>
);
