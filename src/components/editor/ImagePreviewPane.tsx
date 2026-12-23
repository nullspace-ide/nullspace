import React, { useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

interface Props {
  src: string;
  title: string;
}

export const ImagePreviewPane: React.FC<Props> = ({ src, title }) => {
  const [zoom, setZoom] = useState(1);

  return (
    <div className="w-full h-full flex flex-col bg-[#121215]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#0f0f13] border-b border-[#22222a] text-xs text-zinc-400">
        <span className="font-mono text-zinc-200">{title}</span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setZoom((z) => Math.max(0.25, z - 0.25))}
            className="p-1 hover:bg-zinc-800 hover:text-white rounded cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] w-12 text-center text-white">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => Math.min(4, z + 0.25))}
            className="p-1 hover:bg-zinc-800 hover:text-white rounded cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoom(1)}
            className="p-1 hover:bg-zinc-800 hover:text-white rounded cursor-pointer"
            title="Reset Zoom"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-auto flex items-center justify-center p-8 bg-[radial-gradient(#1a1a1f_1px,transparent_1px)] [background-size:16px_16px]">
        <img
          src={src}
          alt={title}
          style={{ transform: `scale(${zoom})` }}
          className="max-w-full max-h-full object-contain transition-transform duration-150 border border-[#2a2a35] rounded"
        />
      </div>
    </div>
  );
};
