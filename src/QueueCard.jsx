import React, { useEffect, useState } from 'react';
import { Download, Edit3, Play, Trash2, Users } from 'lucide-react';

export default function QueueCard({
  item,
  type,
  onProcess,
  onEdit,
  onDownload,
  onRemove,
  onSendToMatchup,
}) {
  const [previewSrc, setPreviewSrc] = useState(item.result || '');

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
      <div className="w-full aspect-square checker-bg flex items-center justify-center overflow-hidden p-2 relative group">
        {previewSrc && (
          <img
            src={previewSrc}
            alt={item.name}
            className="max-w-full max-h-full object-contain"
          />
        )}
      </div>

      <div className="p-3 flex flex-col gap-2 flex-1">
        <div className="text-xs font-medium text-txt-dim truncate" title={item.name}>
          {item.name}
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-txt-faint">
          <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} />
          <span className="truncate">{item.errorMsg || st.label}</span>
        </div>

        <div className="mt-auto pt-1 flex flex-col gap-1.5">
          {item.status === 'done' && (
            <button
              onClick={() => onDownload(item)}
              className="w-full h-7 px-2.5 rounded bg-accent text-[#08090a] font-bold text-xs flex items-center justify-center gap-1.5 hover:brightness-110 transition"
            >
              <Download size={13} /> Завантажити PNG
            </button>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => onEdit(item)}
              disabled={item.status === 'processing'}
              className="h-7 px-2 rounded bg-surface-2 border border-border text-txt-dim text-xs font-medium flex items-center justify-center gap-1 hover:border-accent hover:text-accent disabled:opacity-40 transition"
              title="Відкрити редактор"
            >
              <Edit3 size={12} /> Редактор
            </button>

            <button
              onClick={() => onProcess(item.id)}
              disabled={item.status === 'processing'}
              className="h-7 px-2 rounded bg-surface-2 border border-border text-txt-dim text-xs font-medium flex items-center justify-center gap-1 hover:border-accent hover:text-accent disabled:opacity-40 transition"
              title="Обробити файл"
            >
              <Play size={12} /> {item.status === 'done' ? 'Ще раз' : 'Обробити'}
            </button>
          </div>

          <div className="flex gap-1.5">
            {type === 'player' && onSendToMatchup && (
              <button
                onClick={() => onSendToMatchup(item)}
                disabled={item.status === 'processing'}
                className="flex-1 h-7 px-2 rounded bg-surface-2 border border-border text-txt-dim text-[11px] font-medium flex items-center justify-center gap-1 hover:border-accent hover:text-accent transition"
                title="Передати у вкладку Пара гравців"
              >
                <Users size={12} /> У пару
              </button>
            )}
            <button
              onClick={() => onRemove(item.id)}
              disabled={item.status === 'processing'}
              className="h-7 px-2.5 rounded bg-surface-2 border border-error/40 text-error/80 text-xs flex items-center justify-center gap-1 hover:bg-error/10 hover:text-error disabled:opacity-40 transition ml-auto w-full"
              style={type === 'player' ? { width: 'auto' } : {}}
              title="Видалити з черги"
            >
              <Trash2 size={12} /> {type !== 'player' && 'Видалити'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
