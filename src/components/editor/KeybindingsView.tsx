import React, { useState } from 'react';
import { Search } from 'lucide-react';

const KEYBINDINGS = [
  { command: 'Show Command Palette', key: 'Ctrl+Shift+P / F1', category: 'View' },
  { command: 'Quick Open, Go to File', key: 'Ctrl+P', category: 'Navigation' },
  { command: 'Go to Symbol in Editor', key: 'Ctrl+Shift+O', category: 'Navigation' },
  { command: 'Go to Line / Column', key: 'Ctrl+G', category: 'Navigation' },
  { command: 'New Untitled File', key: 'Ctrl+N', category: 'File' },
  { command: 'Open File', key: 'Ctrl+O', category: 'File' },
  { command: 'Save File', key: 'Ctrl+S', category: 'File' },
  { command: 'Save All Files', key: 'Ctrl+Shift+S', category: 'File' },
  { command: 'Close Active Editor Tab', key: 'Ctrl+W', category: 'File' },
  { command: 'Toggle Primary Sidebar', key: 'Ctrl+B', category: 'View' },
  { command: 'Toggle Bottom Panel', key: 'Ctrl+J', category: 'View' },
  { command: 'Toggle Integrated Terminal', key: 'Ctrl+`', category: 'Terminal' },
  { command: 'Toggle Secondary Sidebar (Outline)', key: 'Ctrl+Alt+B', category: 'View' },
  { command: 'Focus Explorer View', key: 'Ctrl+Shift+E', category: 'View' },
  { command: 'Focus Search View', key: 'Ctrl+Shift+F', category: 'Search' },
  { command: 'Focus Source Control View', key: 'Ctrl+Shift+G', category: 'Git' },
  { command: 'Focus Extensions View', key: 'Ctrl+Shift+X', category: 'Extensions' },
  { command: 'Split Editor Right', key: 'Ctrl+\\', category: 'Editor' },
  { command: 'Format Document', key: 'Shift+Alt+F', category: 'Editor' },
  { command: 'Find in File', key: 'Ctrl+F', category: 'Editor' },
  { command: 'Replace in File', key: 'Ctrl+H', category: 'Editor' },
  { command: 'Toggle Line Comment', key: 'Ctrl+/', category: 'Editor' },
  { command: 'Toggle Word Wrap', key: 'Alt+Z', category: 'Editor' },
  { command: 'Toggle Zen Mode', key: 'Ctrl+K Z', category: 'View' },
  { command: 'Open Settings', key: 'Ctrl+,', category: 'Preferences' },
  { command: 'Run Active File', key: 'F5', category: 'Run' },
];

export const KeybindingsView: React.FC = () => {
  const [query, setQuery] = useState('');
  const filtered = KEYBINDINGS.filter(
    (k) =>
      !query.trim() ||
      k.command.toLowerCase().includes(query.toLowerCase()) ||
      k.key.toLowerCase().includes(query.toLowerCase()) ||
      k.category.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="w-full h-full bg-[#121215] text-zinc-200 overflow-y-auto p-6 select-text">
      <div className="max-w-4xl mx-auto">
        <div className="pb-4 border-b border-zinc-900">
          <h1 className="text-lg font-semibold text-white">Keyboard Shortcuts</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            VS Code-compatible keybindings active throughout Nullspace.
          </p>
        </div>

        <div className="relative my-4">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search keybindings..."
            className="w-full pl-9 pr-3 py-2 bg-[#08080a] border border-zinc-800 focus:border-white rounded text-xs text-white outline-none"
          />
        </div>

        <div className="border border-zinc-900 rounded overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-[#0a0a0d] text-zinc-400 border-b border-zinc-900">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Command</th>
                <th className="text-left px-4 py-2 font-medium">Category</th>
                <th className="text-right px-4 py-2 font-medium">Keybinding</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900/70">
              {filtered.map((item) => (
                <tr key={item.command} className="hover:bg-zinc-950">
                  <td className="px-4 py-2 text-zinc-200">{item.command}</td>
                  <td className="px-4 py-2 text-zinc-500">{item.category}</td>
                  <td className="px-4 py-2 text-right">
                    <kbd className="px-2 py-0.5 bg-[#0a0a0d] border border-zinc-800 rounded font-mono text-[11px] text-white">
                      {item.key}
                    </kbd>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
