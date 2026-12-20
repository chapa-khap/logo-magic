import React, { useState, useEffect } from 'react';
import { X, Eye, EyeOff, ShieldCheck, Trash2, Check } from 'lucide-react';
import { GEMINI_MODELS } from '../utils/geminiApi';

export default function SettingsModal({
  t,
  lang,
  currentModel,
  currentKey,
  currentStorageMode,
  onClose,
  onSave,
  onClearKey,
}) {
  const [selectedModel, setSelectedModel] = useState(currentModel);
  const [keyDraft, setKeyDraft] = useState(currentKey);
  const [storageMode, setStorageMode] = useState(currentStorageMode);
  const [revealKey, setRevealKey] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      model: selectedModel,
      apiKey: keyDraft.trim(),
      storageMode,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[640px] bg-surface border border-border-hi rounded-card overflow-hidden animate-panel-in"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-start justify-between gap-4">
          <div>
            <h2 id="settings-modal-title" className="text-[16px] font-semibold text-txt-strong">
              {t.settingsTitle}
            </h2>
            <p className="text-[13px] text-txt-dim mt-0.5">{t.settingsSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="w-10 h-10 -mr-2 -mt-1 rounded-control text-txt-dim hover:text-txt-strong hover:bg-surface-2 flex items-center justify-center transition-ui"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Model Lineup Selector */}
          <div className="space-y-2.5">
            <label className="block text-[13px] font-semibold text-txt-strong">
              {t.modelLabel}
            </label>
            <div className="space-y-2">
              {GEMINI_MODELS.map((m) => {
                const active = selectedModel === m.id;
                return (
                  <label
                    key={m.id}
                    className={`flex items-start gap-3 p-3.5 rounded-control border cursor-pointer transition-ui ${
                      active
                        ? 'border-accent bg-accent-soft'
                        : 'border-border bg-surface-2 hover:border-border-hi'
                    }`}
                  >
                    <input
                      type="radio"
                      name="gemini-model"
                      value={m.id}
                      checked={active}
                      onChange={() => setSelectedModel(m.id)}
                      className="mt-1 accent-accent"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[13px] font-semibold text-txt-strong">
                            {m.name}
                          </span>
                          <code className="text-[11px] px-1.5 py-0.5 rounded bg-bg/60 text-txt-dim">
                            {m.id}
                          </code>
                          {m.recommended && (
                            <span className="px-2 py-0.5 rounded-pill bg-accent text-white text-[10px] font-semibold uppercase tracking-wide">
                              {t.recommendedBadge}
                            </span>
                          )}
                          {m.nativeAlpha && (
                            <span className="px-2 py-0.5 rounded-pill bg-success/15 border border-success/35 text-success text-[10px] font-semibold">
                              Native Alpha
                            </span>
                          )}
                        </div>
                        <span className="text-[12px] font-semibold tabular-nums text-txt-strong shrink-0">
                          {m.priceOut}
                        </span>
                      </div>
                      <p className="text-[12px] text-txt-dim mt-1 leading-relaxed">
                        {m.desc[lang] || m.desc.en}
                      </p>
                      <div className="text-[11px] text-txt-faint mt-1 tabular-nums">
                        {m.textPricing} · {m.release}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* API Key Input */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="gemini-api-key-input"
                className="text-[13px] font-semibold text-txt-strong"
              >
                {t.apiKeyLabel}
              </label>
              {currentKey && (
                <button
                  type="button"
                  onClick={() => {
                    setKeyDraft('');
                    onClearKey();
                  }}
                  className="text-[12px] font-medium text-accent-txt hover:underline inline-flex items-center gap-1"
                >
                  <Trash2 size={12} />
                  <span>{t.clearKeyBtn}</span>
                </button>
              )}
            </div>

            <div className="relative flex items-center">
              <input
                id="gemini-api-key-input"
                type={revealKey ? 'text' : 'password'}
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder={t.apiKeyPlaceholder}
                autoComplete="off"
                spellCheck="false"
                className="w-full h-11 pl-3.5 pr-11 rounded-control bg-surface-2 border border-border-hi text-[13px] text-txt-strong placeholder:text-txt-faint focus:border-accent focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setRevealKey((r) => !r)}
                aria-label={revealKey ? t.hideKey : t.showKey}
                className="absolute right-1 w-9 h-9 rounded-control text-txt-dim hover:text-txt-strong flex items-center justify-center"
              >
                {revealKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Storage Preference */}
          <div className="space-y-2">
            <span className="block text-[13px] font-semibold text-txt-strong">
              {t.storageModeLabel}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {[
                ['local', t.storagePersistent],
                ['session', t.storageSession],
              ].map(([modeId, label]) => (
                <button
                  key={modeId}
                  type="button"
                  onClick={() => setStorageMode(modeId)}
                  className={`h-10 px-3 rounded-control border text-[12px] font-medium text-left flex items-center gap-2 transition-ui ${
                    storageMode === modeId
                      ? 'border-accent bg-accent-soft text-txt-strong'
                      : 'border-border bg-surface-2 text-txt-dim hover:border-border-hi'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-pill shrink-0 ${
                      storageMode === modeId ? 'bg-accent' : 'bg-txt-faint'
                    }`}
                  />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Security Callout */}
          <div className="p-3.5 rounded-control bg-surface-2 border border-border flex items-start gap-3">
            <ShieldCheck size={18} className="text-success shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-[12px] leading-relaxed text-txt-dim">
              <strong className="text-txt-strong font-semibold block mb-0.5">
                {t.securityNoticeTitle}
              </strong>
              {t.securityNoticeBody}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-2.5 bg-surface">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-4 rounded-control border border-border-hi text-[13px] font-medium text-txt hover:text-txt-strong transition-ui"
          >
            {t.cancelBtn}
          </button>
          <button
            type="submit"
            className="h-11 px-5 rounded-control bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold flex items-center gap-2 transition-ui"
          >
            <Check size={16} />
            <span>{t.saveSettingsBtn}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
