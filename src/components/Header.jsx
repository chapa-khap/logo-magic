import React from 'react';
import { Moon, Sun, KeyRound } from 'lucide-react';

export default function Header({ theme, toggleTheme, model, setModel, hasKey, onOpenKeyModal }) {
  return (
    <header className="shrink-0 z-40 h-13 px-5 lg:px-7 bg-bg/90 backdrop-blur-md border-b border-border flex items-center gap-3 py-2.5">
      <a href="#" className="flex items-center gap-2.5 shrink-0">
        <img
          src="/logo.png"
          alt="Logo"
          className="h-7 w-7 object-contain"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        <span className="font-display font-extrabold text-sm tracking-wider uppercase text-txt">
          Betadmins <span className="text-accent">Logo Enhancer</span>
        </span>
      </a>

      <div className="flex-1" />

      <div className="flex items-center gap-2 flex-wrap justify-end">
        <select
          value={model}
          onChange={(e) => setModel(e.target.value)}
          className="h-8 px-2.5 bg-surface-2 border border-border rounded text-xs font-sans font-medium text-txt-dim hover:border-border-hi focus:outline-none focus:border-accent cursor-pointer"
          title="Модель Gemini"
        >
          <option value="gemini-2.5-flash-image">gemini-2.5-flash-image</option>
          <option value="gemini-2.0-flash-preview-image-generation">gemini-2.0-flash-preview</option>
          <option value="gemini-2.0-flash-exp">gemini-2.0-flash-exp</option>
        </select>

        <button
          onClick={toggleTheme}
          className="h-8 w-8 flex items-center justify-center bg-surface-2 border border-border rounded text-txt-dim hover:border-accent hover:text-accent transition"
          title="Змінити тему"
        >
          {theme === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
        </button>

        <button
          onClick={onOpenKeyModal}
          className="h-8 px-3 flex items-center gap-2 bg-surface-2 border border-border rounded font-sans font-medium text-xs text-txt-dim hover:border-accent hover:text-accent transition"
        >
          <span className={`w-2 h-2 rounded-full ${hasKey ? 'bg-accent' : 'bg-error'}`} />
          <KeyRound size={13} />
          <span className="hidden sm:inline">
            {hasKey ? 'API підключено' : 'Встановити API ключ'}
          </span>
        </button>
      </div>
    </header>
  );
}
