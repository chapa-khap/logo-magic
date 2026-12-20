import React, { useRef, useState } from 'react';
import {
  UserPlus,
  Play,
  Download,
  RotateCcw,
  Trash2,
  ChevronDown,
  ChevronUp,
  FlaskConical,
} from 'lucide-react';
import QueueCard from './QueueCard';
import InfoTooltip from './InfoTooltip';
import BeforeAfterInline from './BeforeAfterInline';
import { LOCAL_PORTRAIT_MODES, PORTRAIT_PROMPTS } from '../utils/prompts';

export default function PortraitTab({
  t,
  lang,
  items,
  portraitMode,
  onPortraitModeChange,
  prompt,
  setPrompt,
  onResetPrompt,
  autoRemoveBg,
  setAutoRemoveBg,
  autoBustCrop,
  setAutoBustCrop,
  localBgTol,
  setLocalBgTol,
  onAddFiles,
  onLoadDemo,
  onOpenShowcase,
  onProcessOne,
  onProcessAll,
  onEdit,
  onRename,
  onDownloadOne,
  onDownloadAll,
  onRemove,
  onClearDone,
  onClearAll,
}) {
  const fileInputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);

  const isLocalMode = Boolean(LOCAL_PORTRAIT_MODES[portraitMode]);
  const pendingCount = items.filter((i) => i.status === 'pending').length;
  const doneCount = items.filter((i) => i.status === 'done').length;

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) {
      onAddFiles([...e.dataTransfer.files]);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex gap-5 overflow-hidden animate-panel-in">
      {/* LEFT COLUMN: UPLOAD & PORTRAIT SETTINGS */}
      <aside className="w-[364px] shrink-0 flex flex-col gap-4 overflow-y-auto pr-0.5">
        {/* Upload Card */}
        <section className="bg-surface border border-border rounded-card p-5 flex flex-col gap-4">
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`min-h-[144px] rounded-card border-2 border-dashed p-5 text-center cursor-pointer flex flex-col items-center justify-center gap-2 transition-ui ${
              dragging
                ? 'border-accent bg-accent-soft'
                : 'border-border-hi bg-surface-2 hover:border-accent hover:bg-accent-soft'
            }`}
          >
            <UserPlus size={28} className="text-accent-txt" aria-hidden="true" />
            <div className="text-[13px] font-semibold text-txt-strong">
              {t.uploadPortraitTitle}
            </div>
            <div className="text-[12px] text-txt-dim">{t.uploadHint}</div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) onAddFiles([...e.target.files]);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={onProcessAll}
            disabled={pendingCount === 0}
            className="w-full h-11 px-4 rounded-control bg-accent hover:bg-accent-hover disabled:opacity-40 text-white text-[13px] font-semibold flex items-center justify-center gap-2 transition-ui"
          >
            <Play size={15} />
            <span>
              {t.processPending} {pendingCount > 0 ? `(${pendingCount})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={onLoadDemo}
            className="w-full h-10 px-4 rounded-control bg-surface-2 border border-border-hi text-[13px] font-medium text-txt hover:text-txt-strong hover:border-accent flex items-center justify-center gap-2 transition-ui"
          >
            <FlaskConical size={14} className="text-txt-dim" />
            <span>{t.loadDemoSample}</span>
          </button>
        </section>

        {/* Portrait Preset & Framing Settings */}
        <section className="bg-surface border border-border rounded-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <label
              htmlFor="portrait-preset-select"
              className="text-[14px] font-semibold text-txt-strong"
            >
              {t.portraitPresetTitle}
            </label>
            <InfoTooltip text={t.portraitPresetTooltip} />
          </div>

          <select
            id="portrait-preset-select"
            value={portraitMode}
            onChange={(e) => onPortraitModeChange(e.target.value)}
            className="w-full h-10 px-3 rounded-control bg-surface-2 border border-border-hi text-[13px] font-medium text-txt-strong focus:border-accent focus:outline-none cursor-pointer"
          >
            <optgroup label={t.groupLocalNoAi}>
              {Object.entries(LOCAL_PORTRAIT_MODES).map(([key, cfg]) => (
                <option key={key} value={key}>
                  {cfg.label[lang] || cfg.label.en}
                </option>
              ))}
            </optgroup>
            <optgroup label={t.groupGeminiAi}>
              {Object.entries(PORTRAIT_PROMPTS).map(([key, cfg]) => (
                <option key={key} value={key}>
                  {cfg.label[lang] || cfg.label.en}
                </option>
              ))}
            </optgroup>
          </select>

          {isLocalMode ? (
            portraitMode === 'local_bg_bust' && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13px] text-txt-dim">{t.bgToleranceLabel}</span>
                    <InfoTooltip text={t.bgToleranceTooltip} />
                  </div>
                  <span className="text-[13px] font-semibold tabular-nums text-txt-strong">
                    {localBgTol}
                  </span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="95"
                  value={localBgTol}
                  aria-label={t.bgToleranceLabel}
                  onChange={(e) => setLocalBgTol(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            )
          ) : (
            <div className="space-y-3 pt-1">
              <div className="text-[12px] font-semibold text-txt-dim">
                {t.aiPostOptionsTitle}
              </div>

              <label className="flex items-center gap-2.5 text-[13px] text-txt cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoRemoveBg}
                  onChange={(e) => setAutoRemoveBg(e.target.checked)}
                  className="accent-accent w-4 h-4 rounded"
                />
                <span>{t.ensureTransparentLabel}</span>
              </label>

              <label className="flex items-center gap-2.5 text-[13px] text-txt cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoBustCrop}
                  onChange={(e) => setAutoBustCrop(e.target.checked)}
                  className="accent-accent w-4 h-4 rounded"
                />
                <span>{t.autoChestCropLabel}</span>
              </label>

              {/* Collapsible Prompt Editor */}
              <div className="pt-2 border-t border-border">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setPromptOpen((o) => !o)}
                    className="h-8 text-[13px] font-medium text-txt-dim hover:text-txt-strong flex items-center gap-1.5 transition-ui"
                  >
                    {promptOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    <span>{t.promptLabel}</span>
                  </button>
                  {promptOpen && (
                    <button
                      type="button"
                      onClick={onResetPrompt}
                      className="text-[12px] text-txt-dim hover:text-accent-txt flex items-center gap-1 transition-ui"
                    >
                      <RotateCcw size={12} />
                      <span>{t.resetPromptBtn}</span>
                    </button>
                  )}
                </div>

                {promptOpen && (
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    rows={6}
                    aria-label={t.promptLabel}
                    className="mt-2 w-full p-3 rounded-control bg-surface-2 border border-border-hi text-[12px] leading-relaxed text-txt focus:border-accent focus:outline-none resize-y"
                  />
                )}
              </div>
            </div>
          )}
        </section>
      </aside>

      {/* RIGHT COLUMN: QUEUE WORKSPACE */}
      <section className="flex-1 min-w-0 bg-surface border border-border rounded-card p-5 flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-center gap-2.5" aria-live="polite">
            <h2 className="text-[15px] font-semibold text-txt-strong">{t.queueTitle}</h2>
            <span className="px-2.5 py-0.5 rounded-pill bg-surface-2 border border-border text-[12px] font-medium tabular-nums text-txt-dim">
              {t.filesCount(items.length)}
            </span>
            {doneCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-pill bg-success/10 border border-success/30 text-[12px] font-semibold tabular-nums text-success">
                {t.doneCount(doneCount)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {doneCount > 0 && (
              <>
                <button
                  type="button"
                  onClick={onDownloadAll}
                  className="h-9 px-3.5 rounded-control bg-accent hover:bg-accent-hover text-white text-[12px] font-semibold flex items-center gap-1.5 transition-ui"
                >
                  <Download size={14} />
                  <span>{t.downloadZipBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={onClearDone}
                  className="h-9 px-3 rounded-control bg-surface-2 border border-border-hi text-[12px] font-medium text-txt-dim hover:text-txt-strong transition-ui"
                >
                  {t.clearDoneBtn}
                </button>
              </>
            )}
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="h-9 px-3 rounded-control bg-surface-2 border border-border-hi text-[12px] font-medium text-txt-dim hover:text-error hover:border-error flex items-center gap-1.5 transition-ui"
              >
                <Trash2 size={13} />
                <span>{t.clearAllBtn}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto pt-4 pr-1">
          {items.length === 0 ? (
            <div className="h-full min-h-[340px] rounded-card border border-dashed border-border-hi bg-surface-2/50 flex items-center justify-center p-6">
              <div className="w-full max-w-[820px] grid grid-cols-2 gap-6 items-center">
                <div className="space-y-3.5 text-left">
                  <h3 className="text-[16px] font-semibold text-txt-strong">
                    {t.emptyQueueTitle}
                  </h3>
                  <p className="text-[13px] text-txt-dim leading-relaxed">
                    {t.emptyQueueDesc}
                  </p>

                  <div className="space-y-1.5 p-3.5 rounded-control bg-surface border border-border text-[12px] text-txt-dim">
                    <div>{t.emptyStep1}</div>
                    <div>{t.emptyStep2}</div>
                    <div>{t.emptyStep3}</div>
                  </div>

                  <div className="flex items-center gap-2.5 pt-1 flex-wrap">
                    <button
                      type="button"
                      onClick={onLoadDemo}
                      className="h-10 px-4 rounded-control bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold flex items-center gap-2 transition-ui"
                    >
                      <FlaskConical size={14} />
                      <span>{t.tryDemoPortraitBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenShowcase}
                      className="h-10 px-3.5 rounded-control bg-surface border border-border-hi text-[13px] font-medium text-txt hover:text-txt-strong transition-ui"
                    >
                      {t.openShowcaseBtn}
                    </button>
                  </div>
                </div>

                <BeforeAfterInline t={t} kind="portrait" />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(186px,1fr))] gap-3.5 content-start">
              {items.map((item) => (
                <QueueCard
                  key={item.id}
                  t={t}
                  item={item}
                  onProcess={onProcessOne}
                  onEdit={onEdit}
                  onRename={onRename}
                  onDownload={onDownloadOne}
                  onRemove={onRemove}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
