import React, { useEffect, useState } from 'react';
import { Download, Edit3, Play, RotateCcw, Trash2, Pencil } from 'lucide-react';

export default function QueueCard({
  item,
  onProcess,
  onEdit,
  onRename,
  onDownload,
  onRemove,
}) {
  const [previewSrc, setPreviewSrc] = useState(item.result || '');

  const extMatch = item.name.match(/\.[^.]+$/)?.[0] || '.png';
  const baseFromProp = item.name.replace(/\.[^.]+$/, '');
  const [draftName, setDraftName] = useState(baseFromProp);

  useEffect(() => {
    setDraftName(item.name.replace(/\.[^.]+$/, ''));
  }, [item.name]);

  useEffect(() => {
    if (item.result) {
      setPreviewSrc(item.result);
      return;
    }
    if (item.file) {
      const url = URL.createObjectURL(item.file);
      setPreviewSrc(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [item.result, item.file]);

  const commitRename = () => {
    const trimmed = draftName.trim();
    if (!trimmed) {
      setDraftName(baseFromProp);
      return;
    }
    const nextFullName = `${trimmed}${extMatch}`;
    if (nextFullName !== item.name && onRename) {
      onRename(item.id, nextFullName);
    }
  };

  const statusMap = {
    pending: { label: 'Очікує', dot: 'bg-txt-faint' },
    processing: { label: 'Обробка…', dot: 'bg-warning animate-pulse' },
    done: { label: 'Готово', dot: 'bg-success' },
    error: { label: 'Помилка', dot: 'bg-error' },
  };
  const st = statusMap[item.status] || statusMap.pending;

  return (
    <div
      className={`bg-surface border rounded-lg overflow-hidden flex flex-col transition ${
        item.status === 'done'
          ? 'border-accent/30'
          : item.status === 'error'
          ? 'border-error/40'
          : 'border-border hover:border-border-hi'
      }`}
    >
      <div className="w-full aspect-square checker-bg flex items-center justify-center overflow-hidden p-1.5 relative">
        {previewSrc && (
          <img
            src={previewSrc}
            alt={item.name}
            className="max-w-full max-h-full object-contain"
          />
        )}
      </div>

      <div className="p-2 flex flex-col gap-1.5 flex-1">
        {/* Editable file name */}
        <div className="relative group/rename flex items-center">
          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                setDraftName(baseFromProp);
                e.currentTarget.blur();
              }
            }}
            title="Клікніть, щоб змінити назву файлу"
            aria-label="Назва файлу"
            className="w-full h-6 pl-1.5 pr-5 rounded bg-transparent hover:bg-surface-2 focus:bg-surface-2 border border-transparent hover:border-border focus:border-accent text-[11px] font-medium text-txt truncate focus:outline-none transition"
          />
          <Pencil
            size={10}
            className="pointer-events-none absolute right-1.5 text-txt-faint opacity-0 group-hover/rename:opacity-80 transition"
          />
        </div>

        {/* Status */}
        <div className="flex items-center gap-1.5 px-1 text-[10px] text-txt-faint">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${st.dot}`} />
          <span className="truncate" title={item.errorMsg || st.label}>
            {item.errorMsg || st.label}
          </span>
        </div>

        {/* Compact Actions */}
        <div className="mt-auto pt-0.5 flex flex-col gap-1">
          {item.status === 'done' && (
            <button
              onClick={() => onDownload(item)}
              className="w-full h-6 px-2 rounded bg-accent text-[#08090a] font-display font-bold text-[11px] flex items-center justify-center gap-1 hover:brightness-110 transition"
              title="Завантажити PNG"
            >
              <Download size={11} />
              <span>PNG</span>
            </button>
          )}

          <div className="grid grid-cols-3 gap-1">
            <button
              onClick={() => onProcess(item.id)}
              disabled={item.status === 'processing'}
              title={item.status === 'done' ? 'Обробити ще раз' : 'Обробити'}
              className="h-6 rounded bg-surface-2 border border-border text-txt-dim flex items-center justify-center hover:border-accent hover:text-accent disabled:opacity-40 transition"
            >
              {item.status === 'done' ? <RotateCcw size={11} /> : <Play size={11} />}
            </button>

            <button
              onClick={() => onEdit(item)}
              disabled={item.status === 'processing'}
              title="Відкрити в редакторі"
              className="h-6 rounded bg-surface-2 border border-border text-txt-dim flex items-center justify-center hover:border-accent hover:text-accent disabled:opacity-40 transition"
            >
              <Edit3 size={11} />
            </button>

            <button
              onClick={() => onRemove(item.id)}
              disabled={item.status === 'processing'}
              title="Видалити"
              className="h-6 rounded bg-surface-2 border border-error/35 text-error/80 flex items-center justify-center hover:bg-error/10 hover:text-error disabled:opacity-40 transition"
            >
              <Trash2 size={11} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
