import React from 'react';
import {
  Layers,
  UserSquare2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Moon,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';
import BrandMark from './BrandMark';
import { GEMINI_MODELS } from '../utils/geminiApi';

export default function Header({
  t,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  activeTab,
  onSelectTab,
  logoCount,
  portraitCount,
  model,
  hasKey,
  onOpenSettings,
  onOpenShowcase,
}) {
  const activeModelObj = GEMINI_MODELS.find((m) => m.id === model) || GEMINI_MODELS[0];

  const tabs = [
    { id: 'logo', label: t.tabLogo, Icon: Layers, count: logoCount },
    { id: 'portrait', label: t.tabPortrait, Icon: UserSquare2, count: portraitCount },
  ];

  return (
    <header className="shrink-0 z-30 h-16 px-6 bg-bg border-b border-border flex items-center justify-between gap-4">
      {/* Left: Brand Identity */}
      <div className="flex items-center gap-3 shrink-0">
        <a
          href="#top"
          onClick={(e) => e.preventDefault()}
          className="flex items-center gap-2.5 rounded-control pr-1"
        >
          <BrandMark className="w-8 h-8 shrink-0" />
          <span className="text-[15px] font-semibold tracking-tight text-txt-strong">
            {t.brandName}
          </span>
        </a>
        <span className="px-2.5 py-0.5 rounded-pill bg-surface border border-border text-[11px] font-medium text-txt-dim">
          {t.brandTag}
        </span>
      </div>

      {/* Center: Pill Switcher Tabs (Active pill white with black text in dark mode) */}
      <nav
        aria-label="Workspace sections"
        className="flex items-center p-1 rounded-pill bg-surface border border-border"
      >
        {tabs.map(({ id, label, Icon, count }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectTab(id)}
              className={`h-9 px-4 rounded-pill text-[13px] font-semibold flex items-center gap-2 whitespace-nowrap transition-ui ${
                isActive
                  ? 'bg-pill-bg text-pill-txt'
                  : 'text-txt-dim hover:text-txt-strong'
              }`}
            >
              <Icon size={15} />
              <span>{label}</span>
              {count > 0 && (
                <span
                  className={`px-1.5 py-0.2 text-[11px] font-semibold tabular-nums rounded-pill ${
                    isActive
                      ? 'bg-black/15 text-current'
                      : 'bg-surface-2 text-txt-dim'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Right: Demo Showcase, Settings (Model + API Key), Language, Theme */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenShowcase}
          className="h-10 px-3.5 rounded-control bg-surface border border-border-hi text-[13px] font-medium text-txt hover:border-accent hover:text-txt-strong flex items-center gap-2 transition-ui"
        >
          <Sparkles size={14} className="text-accent-txt" />
          <span>{t.beforeAfterBtn}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label={`${t.settingsBtn}: ${activeModelObj.name}, ${
            hasKey ? t.keyActive : t.keyMissing
          }`}
          className="h-10 px-3.5 rounded-control bg-surface border border-border-hi hover:border-accent text-[13px] font-medium text-txt flex items-center gap-2.5 transition-ui"
        >
          <SlidersHorizontal size={14} className="text-txt-dim" />
          <span className="text-txt-strong font-semibold">{activeModelObj.name}</span>
          <span className="h-3.5 w-px bg-border-hi" aria-hidden="true" />
          {hasKey ? (
            <span className="inline-flex items-center gap-1 text-[12px] text-success font-medium">
              <CheckCircle2 size={13} aria-hidden="true" />
              <span>{t.keyActive}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[12px] text-txt-dim">
              <KeyRound size={13} aria-hidden="true" />
              <span>{t.keyMissing}</span>
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleLang}
          aria-label={t.switchLangLabel}
          className="h-10 px-3 rounded-control bg-surface border border-border-hi text-[12px] font-semibold text-txt hover:text-txt-strong flex items-center gap-1 transition-ui"
        >
          <span className={lang === 'en' ? 'text-txt-strong' : 'text-txt-faint'}>EN</span>
          <span className="text-txt-faint">/</span>
          <span className={lang === 'uk' ? 'text-txt-strong' : 'text-txt-faint'}>UK</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? t.switchThemeDark : t.switchThemeLight}
          title={theme === 'dark' ? t.switchThemeDark : t.switchThemeLight}
          className="h-10 w-10 rounded-control bg-surface border border-border-hi text-txt-dim hover:text-txt-strong flex items-center justify-center transition-ui"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>
    </header>
  );
}
