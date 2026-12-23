import React, { useEffect, useRef, useState } from 'react';
import { useIdeStore } from '../../store/ideStore';

export const InputModal: React.FC = () => {
  const modal = useIdeStore((s) => s.inputModal);
  const closeInputModal = useIdeStore((s) => s.closeInputModal);
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (modal) {
      setValue(modal.defaultValue || '');
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 10);
    }
  }, [modal]);

  if (!modal) return null;

  const submit = async () => {
    const val = value;
    closeInputModal();
    await modal.onConfirm(val);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center pt-24"
      onMouseDown={closeInputModal}
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#16161c] border border-[#2c2c38] rounded-lg shadow-2xl p-4 space-y-3"
      >
        <div className="text-xs font-semibold text-zinc-100">{modal.title}</div>
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') closeInputModal();
            if (e.key === 'Enter') submit();
          }}
          placeholder={modal.placeholder}
          className="w-full bg-[#111115] border border-[#2a2a36] focus:border-zinc-400 rounded px-3 py-1.5 text-xs text-zinc-100 outline-none"
        />
        <div className="flex justify-end gap-2">
          <button
            onClick={closeInputModal}
            className="px-3 py-1 text-xs text-zinc-400 hover:text-zinc-100 border border-[#2a2a36] rounded cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            className="px-3 py-1 text-xs bg-zinc-200 text-[#121215] font-medium rounded hover:bg-zinc-100 cursor-pointer"
          >
            {modal.confirmLabel || 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
};
