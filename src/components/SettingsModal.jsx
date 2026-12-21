import React, { useState } from 'react';
import { X, Eye, EyeOff, ShieldAlert, Trash2, Check } from 'lucide-react';
import { GEMINI_MODELS } from '../utils/geminiApi';

export default function SettingsModal({
  t,
  lang,
  currentModel,
  currentKey,
  currentStorageMode,
  onClose,
  onClearKey,
  onSave,
}) {
  const [selectedModel, setSelectedModel] = useState(currentModel || 'gemini-nano-banana-3');
  const [keyDraft, setKeyDraft] = useState(currentKey || '');
  const [storageMode, setStorageMode] = useState(currentStorageMode || 'local');
  const [revealKey, setRevealKey] = useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-[580px] max-h-[90vh] bg-surface border border-border-hi rounded-card flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-border flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold text-txt-strong">{t.settingsTitle}</h2>
            <p className="text-[12px] text-txt-dim mt-0.5">{t.settingsSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="w-9 h-9 rounded-control bg-surface-2 text-txt-dim hover:text-txt-strong flex items-center justify-center transition-ui"
          >
            <X size={17} />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Model selection */}
          <div className="space-y-2">
            <label className="block text-[12px] font-semibold text-txt-strong">
              {t.modelLabel}
            </label>
            <div className="space-y-2">
              {GEMINI_MODELS.map((m) => {
                const active = selectedModel === m.id;
                return (
                  <label
                    key={m.id}
                    onClick={() => setSelectedModel(m.id)}
                    className={`block p-3 rounded-control border cursor-pointer transition-ui ${
                      active
                        ? 'border-accent bg-accent-soft'
                        : 'border-border bg-surface-2 hover:border-border-hi'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="gemini-model"
                          checked={active}
                          onChange={() => setSelectedModel(m.id)}
                          className="accent-accent"
                        />
                        <span className="text-[13px] font-semibold text-txt-strong">
                          {m.name}
                        </span>
                        {m.recommended && (
                          <span className="px-2 py-0.5 rounded-pill bg-accent text-white text-[10px] font-semibold">
                            {t.recommendedBadge}
                          </span>
                        )}
                      </div>
                      <span className="text-[12px] font-semibold tabular-nums text-txt-strong">
                        {m.priceOut}
                      </span>
                    </div>
                    <div className="mt-1 pl-6 text-[11px] text-txt-dim flex items-center justify-between gap-2">
                      <span>{m.desc[lang] || m.desc.en}</span>
                      <span className="text-txt-faint shrink-0">{m.release}</span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* API Key */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[12px] font-semibold text-txt-strong">
                {t.apiKeyLabel}
              </label>
              {currentKey && (
                <button
                  type="button"
                  onClick={() => {
                    setKeyDraft('');
                    onClearKey();
                  }}
                  className="text-[11px] text-accent-txt hover:underline flex items-center gap-1"
                >
                  <Trash2 size={11} />
                  <span>{t.clearKeyBtn}</span>
                </button>
              )}
            </div>

            <div className="relative flex items-center">
              <input
                type={revealKey ? 'text' : 'password'}
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder={t.apiKeyPlaceholder}
                autoComplete="off"
                className="w-full h-10 pl-3 pr-10 rounded-control bg-surface-2 border border-border-hi text-[13px] text-txt-strong focus:border-accent focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setRevealKey((r) => !r)}
                aria-label={revealKey ? t.hideKey : t.showKey}
                className="absolute right-1.5 w-8 h-8 rounded-control text-txt-dim hover:text-txt-strong flex items-center justify-center"
              >
                {revealKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* Storage mode */}
          <div className="space-y-1.5">
            <span className="block text-[12px] font-semibold text-txt-strong">
              {t.storageModeLabel}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                ['local', t.storagePersistent],
                ['session', t.storageSession],
              ].map(([id, label]) => (
                <label
                  key={id}
                  onClick={() => setStorageMode(id)}
                  className={`p-2.5 rounded-control border text-[12px] flex items-center gap-2 cursor-pointer transition-ui ${
                    storageMode === id
                      ? 'border-accent bg-accent-soft text-txt-strong'
                      : 'border-border bg-surface-2 text-txt-dim hover:border-border-hi'
                  }`}
                >
                  <input
                    type="radio"
                    name="storage-mode"
                    checked={storageMode === id}
                    onChange={() => setStorageMode(id)}
                    className="accent-accent"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Security notice */}
          <div className="p-3 rounded-control bg-surface-2 border border-border flex items-start gap-2.5 text-[11px] text-txt-dim leading-relaxed">
            <ShieldAlert size={16} className="text-txt-strong shrink-0 mt-0.5" />
            <div>
              <strong className="text-txt-strong font-semibold">{t.securityNoticeTitle}:</strong>{' '}
              {t.securityNoticeBody}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-border flex items-center justify-end gap-2 bg-surface">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-control border border-border-hi text-[13px] font-medium text-txt hover:text-txt-strong transition-ui"
          >
            {t.cancelBtn}
          </button>
          <button
            type="button"
            onClick={() =>
              onSave({
                model: selectedModel,
                apiKey: keyDraft.trim(),
                storageMode,
              })
            }
            className="h-10 px-5 rounded-control bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold flex items-center gap-1.5 transition-ui"
          >
            <Check size={15} />
            <span>{t.saveSettingsBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
