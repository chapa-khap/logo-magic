import React from 'react';
import { Moon, Sun, KeyRound, Shapes, UserSquare2, SplitSquareHorizontal } from 'lucide-react';
import { GEMINI_MODELS } from '../utils/geminiApi';

export default function Header({
  t,
  lang,
  setLang,
  theme,
  toggleTheme,
  activeTab,
  setActiveTab,
  logoCount,
  portraitCount,
  currentModel,
  hasKey,
  onOpenSettings,
  onOpenShowcase,
}) {
  const modelMeta = GEMINI_MODELS.find((m) => m.id === currentModel) || GEMINI_MODELS[0];

  return (
    <header className="shrink-0 z-40 px-4 lg:px-6 py-2.5 bg-bg/95 backdrop-blur-md border-b border-border flex items-center justify-between gap-3 flex-wrap">
      {/* Brand + Navigation Tabs */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src="/logo.svg"
            alt="Cutout Studio"
            className="h-8 w-8 rounded-lg object-contain"
            onError={(e) => {
              e.currentTarget.src = '/logo.png';
            }}
          />
          <span className="text-[15px] font-bold tracking-tight text-txt-strong">
            {t.appName}
          </span>
        </div>

        <nav
          aria-label="Workspace tabs"
          className="flex items-center gap-1 p-1 rounded-pill bg-surface border border-border"
        >
          {[
            { id: 'logo', label: t.tabLogos, Icon: Shapes, count: logoCount },
            { id: 'portrait', label: t.tabPortraits, Icon: UserSquare2, count: portraitCount },
          ].map(({ id, label, Icon, count }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`h-8 px-3.5 rounded-pill text-[13px] font-semibold flex items-center gap-1.5 transition-ui ${
                  active
                    ? 'bg-txt-strong text-bg shadow-sm'
                    : 'text-txt-dim hover:text-txt-strong'
                }`}
              >
                <Icon size={14} />
                <span>{label}</span>
                {count > 0 && (
                  <span
                    className={`px-1.5 py-0.2 text-[11px] font-semibold tabular-nums rounded-pill ${
                      active ? 'bg-bg/15 text-bg' : 'bg-surface-2 text-txt-dim'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={onOpenShowcase}
          className="h-9 px-3 rounded-control bg-surface border border-border hover:border-border-hi text-[12px] font-medium text-txt hover:text-txt-strong flex items-center gap-1.5 transition-ui"
        >
          <SplitSquareHorizontal size={14} />
          <span className="hidden sm:inline">{t.showcaseBtn}</span>
        </button>

        {/* EN / UK Switcher */}
        <div className="h-9 p-0.5 rounded-control bg-surface border border-border flex items-center">
          {['uk', 'en'].map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              className={`h-7 px-2.5 rounded-[8px] text-[11px] font-bold uppercase transition-ui ${
                lang === code
                  ? 'bg-surface-3 text-txt-strong'
                  : 'text-txt-dim hover:text-txt-strong'
              }`}
            >
              {code}
            </button>
          ))}
        </div>

        {/* Theme Switcher */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={t.themeToggleAria}
          className="h-9 w-9 rounded-control bg-surface border border-border hover:border-border-hi text-txt-dim hover:text-txt-strong flex items-center justify-center transition-ui"
        >
          {theme === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
        </button>

        {/* Model & API Key Modal Trigger */}
        <button
          type="button"
          onClick={onOpenSettings}
          className="h-9 px-3 rounded-control bg-surface border border-border hover:border-accent text-[12px] font-medium text-txt-strong flex items-center gap-2 transition-ui"
        >
          <span
            className={`w-2 h-2 rounded-pill shrink-0 ${
              hasKey ? 'bg-success' : 'bg-accent'
            }`}
          />
          <KeyRound size={13} className="text-txt-dim" />
          <span className="font-semibold hidden md:inline">{modelMeta.name}</span>
          <span className="text-txt-dim hidden sm:inline">·</span>
          <span className="text-[12px] text-txt-dim hidden sm:inline">
            {hasKey ? t.keyConnected : t.keyMissing}
          </span>
        </button>
      </div>
    </header>
  );
}
