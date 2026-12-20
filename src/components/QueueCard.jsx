import React, { useEffect, useState } from 'react';
import {
  Download,
  Edit3,
  Play,
  RotateCcw,
  Trash2,
  Pencil,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
} from 'lucide-react';

export default function QueueCard({
  t,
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
      return undefined;
    }
    if (item.file) {
      const url = URL.createObjectURL(item.file);
      setPreviewSrc(url);
      return () => URL.revokeObjectURL(url);
    }
    return undefined;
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

  const statusConfig = {
    pending: {
      label: t.statusPending,
      Icon: Clock,
      cls: 'text-txt-dim bg-surface-2 border-border',
      spin: false,
    },
    processing: {
      label: t.statusProcessing,
      Icon: Loader2,
      cls: 'text-warning bg-warning/10 border-warning/30',
      spin: true,
    },
    done: {
      label: t.statusDone,
      Icon: CheckCircle2,
      cls: 'text-success bg-success/10 border-success/30',
      spin: false,
    },
    error: {
      label: t.statusError,
      Icon: AlertCircle,
      cls: 'text-error bg-error/10 border-error/35',
      spin: false,
    },
  };

  const st = statusConfig[item.status] || statusConfig.pending;
  const StatusIcon = st.Icon;

  return (
    <article
      className={`bg-surface-2 border rounded-card overflow-hidden flex flex-col animate-panel-in transition-ui ${
        item.status === 'error'
          ? 'border-error/50'
          : 'border-border hover:border-border-hi'
      }`}
    >
      {/* Checkerboard Preview */}
      <div className="w-full aspect-square checker-bg flex items-center justify-center overflow-hidden p-3 relative border-b border-border">
        {previewSrc && (
          <img
            src={previewSrc}
            alt={item.name}
            className="max-w-full max-h-full object-contain"
          />
        )}

        {/* Top-left Status Pill (Icon + Text, never color alone) */}
        <div
          aria-live="polite"
          className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-pill border text-[11px] font-semibold inline-flex items-center gap-1.5 backdrop-blur-md ${st.cls}`}
        >
          <StatusIcon size={12} className={st.spin ? 'animate-spin' : ''} aria-hidden="true" />
          <span>{st.label}</span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-3 flex flex-col gap-2.5 flex-1">
        {/* Editable File Name */}
        <div className="relative group/rename flex items-center">
          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              else if (e.key === 'Escape') {
                setDraftName(baseFromProp);
                e.currentTarget.blur();
              }
            }}
            title={t.renameTitle}
            aria-label={t.renameAria}
            className="w-full h-8 pl-2.5 pr-7 rounded-control bg-surface border border-border hover:border-border-hi focus:border-accent text-[12px] font-medium text-txt-strong truncate focus:outline-none transition-ui"
          />
          <Pencil
            size={12}
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 text-txt-faint group-hover/rename:text-txt-dim transition-ui"
          />
        </div>

        {/* Actionable Error Message if failed */}
        {item.status === 'error' && item.errorMsg && (
          <p
            role="alert"
            title={item.errorMsg}
            className="text-[11px] leading-snug text-error line-clamp-3 px-0.5"
          >
            {item.errorMsg}
          </p>
        )}

        {/* Actions */}
        <div className="mt-auto flex flex-col gap-1.5">
          {item.status === 'done' && (
            <button
              type="button"
              onClick={() => onDownload(item)}
              className="w-full h-9 px-3 rounded-control bg-accent hover:bg-accent-hover text-white font-semibold text-[12px] flex items-center justify-center gap-1.5 transition-ui"
            >
              <Download size={13} />
              <span>{t.downloadPngBtn}</span>
            </button>
          )}

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onProcess(item.id)}
              disabled={item.status === 'processing'}
              aria-label={item.status === 'done' ? t.reprocessItemAria : t.processItemAria}
              title={item.status === 'done' ? t.reprocessItemAria : t.processItemAria}
              className="h-9 rounded-control bg-surface border border-border-hi text-txt-dim hover:text-txt-strong hover:border-accent disabled:opacity-40 flex items-center justify-center transition-ui"
            >
              {item.status === 'done' ? <RotateCcw size={14} /> : <Play size={14} />}
            </button>

            <button
              type="button"
              onClick={() => onEdit(item)}
              disabled={item.status === 'processing'}
              aria-label={t.editItemAria}
              title={t.editItemAria}
              className="h-9 rounded-control bg-surface border border-border-hi text-txt-dim hover:text-txt-strong hover:border-accent disabled:opacity-40 flex items-center justify-center transition-ui"
            >
              <Edit3 size={14} />
            </button>

            <button
              type="button"
              onClick={() => onRemove(item.id)}
              disabled={item.status === 'processing'}
              aria-label={t.removeItemAria}
              title={t.removeItemAria}
              className="h-9 rounded-control bg-surface border border-border-hi text-txt-dim hover:text-error hover:border-error disabled:opacity-40 flex items-center justify-center transition-ui"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
