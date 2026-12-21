import React, { useRef, useState } from 'react';
import {
  UserPlus,
  Sparkles,
  Download,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Trash2,
} from 'lucide-react';
import QueueCard from './QueueCard';
import InfoTooltip from './InfoTooltip';
import BeforeAfterInline from './BeforeAfterInline';
import { PORTRAIT_PRESETS, LOCAL_PORTRAIT_MODES } from '../utils/prompts';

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
  onProcessOne,
  onProcessAll,
  onEdit,
  onRename,
  onDownloadOne,
  onDownloadAll,
  onRemove,
  onClearAll,
  onLoadDemo,
  onOpenShowcase,
}) {
  const inputRef = useRef(null);
  const [promptOpen, setPromptOpen] = useState(false);

  const isLocalMode = Boolean(LOCAL_PORTRAIT_MODES[portraitMode]);
  const activeAiPreset = PORTRAIT_PRESETS[portraitMode];
  const hasItems = items.length > 0;
  const hasDone = items.some((i) => i.status === 'done');
  const isBusy = items.some((i) => i.status === 'processing');

  const handleDrop = (e) => {
    e.preventDefault();
    e.currentTarget.classList.remove('border-accent', 'bg-accent-soft');
    if (e.dataTransfer.files?.length) {
      onAddFiles([...e.dataTransfer.files]);
    }
  };

  const byGroup = (grp) =>
    Object.entries(PORTRAIT_PRESETS).filter(([, cfg]) => cfg.group === grp);

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[364px_1fr] gap-4 lg:h-full">
      {/* LEFT COLUMN */}
      <div className="flex flex-col gap-4 lg:h-full min-h-0 lg:overflow-y-auto pr-0.5">
        <div className="bg-surface border border-border rounded-card p-4 flex-1 min-h-[210px] flex flex-col">
          <div className="shrink-0 flex items-center justify-between gap-2 mb-3">
            <span className="text-[13px] font-semibold text-txt-strong">
              {t.portraitUploadTitle}
            </span>
            <InfoTooltip text={t.portraitUploadTip} />
          </div>

          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              e.currentTarget.classList.add('border-accent', 'bg-accent-soft');
            }}
            onDragLeave={(e) => {
              e.currentTarget.classList.remove('border-accent', 'bg-accent-soft');
            }}
            onDrop={handleDrop}
            className="flex-1 min-h-[112px] border border-dashed border-border-hi rounded-control p-4 text-center cursor-pointer bg-surface-2 hover:border-accent transition-ui flex flex-col items-center justify-center"
          >
            <UserPlus className="mb-2 text-txt-dim" size={24} />
            <div className="text-[12px] text-txt-dim">
              <strong className="text-txt-strong font-semibold">{t.dropClick}</strong>{' '}
              {t.dropOrDrag}
            </div>
          </div>

          <input
            ref={inputRef}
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
            disabled={!hasItems || isBusy}
            className="shrink-0 w-full mt-3.5 h-11 rounded-control bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold flex items-center justify-center gap-2 disabled:opacity-40 transition-ui"
          >
            <Sparkles size={16} />
            <span>{t.processPortraitsBtn}</span>
          </button>
        </div>

        {/* SETTINGS CARD */}
        <div className="shrink-0 mt-auto bg-surface border border-border rounded-card p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-txt-strong">
              {t.portraitSettingsTitle}
            </span>
            <InfoTooltip text={t.portraitSettingsTip} />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-txt-dim mb-1.5">
              {t.presetLabel}
            </label>
            <select
              value={portraitMode}
              onChange={(e) => onPortraitModeChange(e.target.value)}
              className="w-full h-10 px-3 bg-surface-2 border border-border-hi rounded-control text-[12px] font-medium text-txt-strong focus:outline-none focus:border-accent cursor-pointer"
            >
              <optgroup label={t.groupLocal}>
                {Object.entries(LOCAL_PORTRAIT_MODES).map(([k, cfg]) => (
                  <option key={k} value={k}>
                    {cfg.label[lang] || cfg.label.en}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t.groupSports}>
                {byGroup('sports').map(([k, cfg]) => (
                  <option key={k} value={k}>
                    {cfg.label[lang] || cfg.label.en}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t.groupClarity}>
                {byGroup('clarity').map(([k, cfg]) => (
                  <option key={k} value={k}>
                    {cfg.label[lang] || cfg.label.en}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t.groupStudio}>
                {byGroup('studio').map(([k, cfg]) => (
                  <option key={k} value={k}>
                    {cfg.label[lang] || cfg.label.en}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {isLocalMode ? (
            portraitMode === 'local_bg_bust' && (
              <div className="space-y-1 pt-0.5">
                <div className="flex justify-between text-[12px] text-txt-dim">
                  <span>{t.bgToleranceLabel}</span>
                  <span className="font-semibold tabular-nums text-txt-strong">
                    {localBgTol}
                  </span>
                </div>
                <input
                  type="range"
                  min="8"
                  max="95"
                  value={localBgTol}
                  onChange={(e) => setLocalBgTol(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            )
          ) : (
            <div className="space-y-2.5 pt-0.5">
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 text-[12px] text-txt cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoRemoveBg}
                    onChange={(e) => setAutoRemoveBg(e.target.checked)}
                    className="accent-accent"
                  />
                  <span>{t.autoRemoveBgLabel}</span>
                </label>
                {!activeAiPreset?.keepOriginalFraming && (
                  <label className="flex items-center gap-2 text-[12px] text-txt cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoBustCrop}
                      onChange={(e) => setAutoBustCrop(e.target.checked)}
                      className="accent-accent"
                    />
                    <span>{t.autoBustCropLabel}</span>
                  </label>
                )}
              </div>

              <div className="pt-1.5 border-t border-border">
                <button
                  type="button"
                  onClick={() => setPromptOpen((o) => !o)}
                  className="py-1 flex items-center gap-1.5 text-[12px] font-medium text-txt-dim hover:text-txt-strong transition-ui"
                >
                  {promptOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  <span>{promptOpen ? t.hidePromptBtn : t.editPromptBtn}</span>
                </button>

                {promptOpen && (
                  <div className="mt-2 space-y-2">
                    <textarea
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      rows={6}
                      className="w-full max-h-[220px] p-2.5 bg-surface-2 border border-border-hi rounded-control text-[12px] leading-relaxed text-txt-strong focus:outline-none focus:border-accent resize-y"
                    />
                    <button
                      type="button"
                      onClick={onResetPrompt}
                      className="text-[11px] text-txt-dim hover:text-accent-txt flex items-center gap-1 transition-ui"
                    >
                      <RotateCcw size={11} />
                      <span>{t.resetPromptBtn}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: QUEUE */}
      <div className="bg-surface border border-border rounded-card p-4 lg:h-full min-h-[360px] lg:min-h-0 flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between gap-3 mb-3">
          <div className="text-[13px] font-semibold text-txt-strong tabular-nums">
            {t.queueTitle} — {items.length} {t.filesCount}
          </div>
          <div className="flex items-center gap-2">
            {hasDone && (
              <button
                type="button"
                onClick={onDownloadAll}
                className="h-9 px-3.5 rounded-control bg-surface-2 border border-border-hi text-[12px] font-semibold text-txt-strong hover:border-accent flex items-center gap-1.5 transition-ui"
              >
                <Download size={14} />
                <span>{t.downloadZipBtn}</span>
              </button>
            )}
            {hasItems && (
              <button
                type="button"
                onClick={onClearAll}
                className="h-9 px-3 rounded-control bg-surface-2 border border-border text-[12px] text-txt-dim hover:text-txt-strong flex items-center gap-1.5 transition-ui"
              >
                <Trash2 size={13} />
                <span>{t.clearQueueBtn}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto pr-1">
          {items.length === 0 ? (
            <div className="h-full min-h-[340px] rounded-card border border-dashed border-border-hi bg-surface-2/50 flex items-center justify-center p-6">
              <div className="w-full max-w-[820px] grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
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
            <div className="grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-3 content-start">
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
      </div>
    </div>
  );
}
