import React, { useState } from 'react';
import { Search, Blocks, Check } from 'lucide-react';
import { useIdeStore } from '../../store/ideStore';

export const ExtensionsView: React.FC = () => {
  const extensions = useIdeStore((s) => s.extensions);
  const toggleExtensionInstall = useIdeStore((s) => s.toggleExtensionInstall);
  const toggleExtensionEnable = useIdeStore((s) => s.toggleExtensionEnable);
  const [query, setQuery] = useState('');

  const filtered = extensions.filter(
    (e) =>
      !query.trim() ||
      e.name.toLowerCase().includes(query.toLowerCase()) ||
      e.description.toLowerCase().includes(query.toLowerCase()) ||
      e.category.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="h-full flex flex-col bg-[#0f0f13] text-zinc-200 select-none">
      <div className="h-8 px-3 flex items-center justify-between border-b border-[#22222a] shrink-0">
        <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
          Extensions
        </span>
        <span className="text-[10px] text-zinc-600 font-mono">
          {extensions.filter((e) => e.installed).length} installed
        </span>
      </div>

      <div className="p-2.5 border-b border-zinc-900 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search extensions..."
            className="w-full pl-8 pr-2 py-1 bg-black border border-zinc-800 focus:border-white rounded text-xs text-white outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-zinc-900/70">
        {filtered.map((ext) => (
          <div key={ext.id} className="p-3 hover:bg-zinc-950 transition-colors">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 mt-0.5">
                <Blocks className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white truncate">{ext.name}</span>
                  <span className="text-[10px] font-mono text-zinc-600 shrink-0">v{ext.version}</span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5 line-clamp-2">{ext.description}</p>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-[10px] text-zinc-600">{ext.publisher}</span>
                  <div className="flex items-center gap-1.5">
                    {ext.installed ? (
                      <>
                        <button
                          onClick={() => toggleExtensionEnable(ext.id)}
                          className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer ${
                            ext.enabled
                              ? 'border-zinc-700 text-zinc-300 hover:border-white hover:text-white'
                              : 'border-white bg-white text-black font-medium'
                          }`}
                        >
                          {ext.enabled ? 'Disable' : 'Enable'}
                        </button>
                        {!ext.builtIn && (
                          <button
                            onClick={() => toggleExtensionInstall(ext.id)}
                            className="px-2 py-0.5 rounded text-[10px] border border-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
                          >
                            Uninstall
                          </button>
                        )}
                        {ext.builtIn && ext.enabled && (
                          <span className="flex items-center gap-0.5 text-[10px] text-zinc-500">
                            <Check className="w-3 h-3 text-white" /> Built-in
                          </span>
                        )}
                      </>
                    ) : (
                      <button
                        onClick={() => toggleExtensionInstall(ext.id)}
                        className="px-2.5 py-0.5 bg-white text-black font-medium rounded text-[10px] hover:bg-zinc-200 cursor-pointer"
                      >
                        Install
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
