import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Search, X } from 'lucide-react';
import { LANGUAGES } from '../i18n/translations';
import { useI18n } from '../i18n/I18nContext';
import { HorrorText } from './HorrorText';
import { sound } from '../game/audio';

interface LanguageSelectorProps {
  compact?: boolean;
  align?: 'left' | 'right';
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  compact = false,
  align = 'right',
}) => {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [switchFlashKey, setSwitchFlashKey] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const current = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LANGUAGES;
    return LANGUAGES.filter(
      (item) =>
        item.nativeName.toLowerCase().includes(q) ||
        item.englishName.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q),
    );
  }, [query]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const curIdx = filteredLanguages.findIndex((l) => l.code === lang);
    setHighlightIdx(curIdx >= 0 ? curIdx : 0);

    const focusTimer = setTimeout(() => searchInputRef.current?.focus(), 25);
    const onOutside = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        sound.tone(240, 0.04, 'square', 0.04);
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('pointerdown', onOutside, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open, lang, filteredLanguages.length]);

  const chooseLanguage = (code: string) => {
    setLang(code);
    setOpen(false);
    setSwitchFlashKey((k) => k + 1);
    sound.tone(560, 0.07, 'triangle', 0.08, 160);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredLanguages.length > 0) {
        setHighlightIdx((i) => (i + 1) % filteredLanguages.length);
        sound.tone(420, 0.02, 'square', 0.03);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredLanguages.length > 0) {
        setHighlightIdx((i) => (i - 1 + filteredLanguages.length) % filteredLanguages.length);
        sound.tone(420, 0.02, 'square', 0.03);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = filteredLanguages[highlightIdx];
      if (item) chooseLanguage(item.code);
    }
  };

  return (
    <div
      ref={wrapRef}
      className="relative inline-block pointer-events-auto"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => {
          sound.tone(open ? 280 : 440, 0.04, 'triangle', 0.05);
          setOpen((v) => !v);
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`relative overflow-hidden group flex items-center gap-2 border bg-[#0b0a0d]/92 text-[#f2eee4] transition-all duration-150 cursor-pointer ${
          open
            ? 'border-[#e6c670] text-white shadow-[0_0_18px_rgba(230,198,112,0.22)]'
            : 'border-white/30 hover:border-[#e6c670] hover:text-white'
        } ${compact ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-2 text-sm'}`}
      >
        {switchFlashKey > 0 && (
          <span
            key={switchFlashKey}
            aria-hidden="true"
            className="lang-switch-sweep absolute inset-0 bg-gradient-to-r from-transparent via-[#e6c670]/45 to-transparent"
          />
        )}
        <Globe
          className={`w-4 h-4 text-[#e6c670] shrink-0 transition-transform duration-300 ${
            open ? 'rotate-45 scale-110' : 'group-hover:rotate-12'
          }`}
        />
        <span className="font-mono tracking-wide truncate max-w-48 relative z-10">
          {compact ? (
            <HorrorText key={`c-${lang}`} text={current.nativeName} flicker={false} staggerMs={18} />
          ) : (
            <>
              {t.languageLabel}:{' '}
              <HorrorText key={`f-${lang}`} text={current.nativeName} flicker={false} staggerMs={18} />
            </>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-white/60 transition-transform duration-200 shrink-0 ${
            open ? 'rotate-180 text-[#e6c670]' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t.languageLabel}
          className={`lang-panel-enter absolute mt-1.5 w-72 sm:w-80 border border-[#e6c670]/45 bg-[#0b090d] shadow-[0_18px_48px_rgba(0,0,0,0.96)] z-[200] ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {/* Sticky Search Input with count */}
          <div className="p-2 border-b border-white/15 bg-[#121016] flex items-center gap-2 focus-within:border-[#e6c670]/60 transition-colors">
            <Search className="w-3.5 h-3.5 text-[#e6c670] shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={t.searchLanguage}
              className="w-full bg-transparent text-xs font-mono text-white placeholder:text-white/40 focus:outline-none"
            />
            <span className="text-[10px] font-mono text-white/40 tabular-nums shrink-0">
              {filteredLanguages.length}
            </span>
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-white/50 hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Scrollable World Languages List */}
          <div className="max-h-72 overflow-y-auto">
            {filteredLanguages.length === 0 ? (
              <div className="px-3.5 py-5 text-center font-mono text-xs text-white/50">
                {t.noLanguageFound}
              </div>
            ) : (
              filteredLanguages.map((item, idx) => {
                const active = item.code === lang;
                const focused = idx === highlightIdx;
                return (
                  <button
                    key={item.code}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onMouseEnter={() => {
                      if (highlightIdx !== idx) {
                        setHighlightIdx(idx);
                        sound.tone(420, 0.015, 'square', 0.02);
                      }
                    }}
                    onClick={() => chooseLanguage(item.code)}
                    className={`w-full flex items-center justify-between px-3.5 py-2 text-left text-xs transition-all duration-150 cursor-pointer border-b border-white/5 last:border-b-0 ${
                      active
                        ? 'bg-[#2a2117] text-[#e6c670]'
                        : focused
                          ? 'bg-[#1a1622] text-white translate-x-1'
                          : 'text-[#dfd8c8] hover:bg-[#191620] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`font-mono text-[11px] w-4 shrink-0 transition-opacity ${
                          focused || active ? 'opacity-100 text-[#e6c670]' : 'opacity-0'
                        }`}
                      >
                        &gt;
                      </span>
                      <div className="flex flex-col leading-tight truncate">
                        <span className="font-mono font-bold truncate">{item.nativeName}</span>
                        <span className="text-[11px] text-white/45 truncate">
                          {item.englishName} · {item.code}
                          {item.rtl ? ' · RTL' : ''}
                        </span>
                      </div>
                    </div>
                    {active && <Check className="w-4 h-4 text-[#7fe3a0] shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
