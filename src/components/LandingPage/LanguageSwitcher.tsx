import React, { useState, useRef, useEffect } from 'react';
import { Globe, ChevronDown, Check } from 'lucide-react';
import { useLandingLanguage, Language } from '../../context/LandingLanguageContext';
import { NativeBridge } from '../../services/nativeBridge';

interface LanguageSwitcherProps {
  compact?: boolean;
  className?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  compact = false,
  className = ''
}) => {
  const { language, setLanguage } = useLandingLanguage();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const options: { code: Language; label: string; flag: string; nativeName: string }[] = [
    { code: 'en', label: 'English', flag: '🇺🇸', nativeName: 'English (US)' },
    { code: 'id', label: 'Indonesia', flag: '🇮🇩', nativeName: 'Bahasa Indonesia' }
  ];

  const currentOption = options.find((opt) => opt.code === language) || options[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (code: Language) => {
    NativeBridge.hapticFeedback('light');
    setLanguage(code);
    setOpen(false);
  };

  if (compact) {
    return (
      <div className={`flex items-center p-0.5 rounded-full bg-[#041d1a] border border-emerald-800/80 shadow-sm ${className}`}>
        {options.map((opt) => {
          const isActive = opt.code === language;
          return (
            <button
              key={opt.code}
              onClick={() => handleSelect(opt.code)}
              className={`px-2.5 py-1 rounded-full text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                isActive
                  ? 'bg-[#10b981] text-black shadow'
                  : 'text-emerald-300/80 hover:text-white'
              }`}
              title={opt.nativeName}
            >
              <span className="text-xs">{opt.flag}</span>
              <span className="uppercase font-mono text-[11px]">{opt.code}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`relative inline-block text-left ${className}`} ref={dropdownRef}>
      <button
        onClick={() => {
          NativeBridge.hapticFeedback('light');
          setOpen(!open);
        }}
        className="flex items-center gap-2 py-1.5 px-3 rounded-full bg-[#041d1a] hover:bg-[#072e2a] border border-emerald-800/80 text-emerald-200 text-xs font-bold transition-all shadow-sm cursor-pointer"
        aria-label="Select Language"
      >
        <span className="text-sm leading-none">{currentOption.flag}</span>
        <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-100">{currentOption.code}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-emerald-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-[#08201d] border border-emerald-700/60 shadow-2xl py-1.5 z-50 animate-fade-in">
          <div className="px-3 py-1.5 text-[10px] font-mono uppercase text-emerald-400/80 border-b border-emerald-900/60 font-bold">
            {language === 'id' ? 'Pilih Bahasa' : 'Select Language'}
          </div>
          {options.map((opt) => {
            const isSelected = opt.code === language;
            return (
              <button
                key={opt.code}
                onClick={() => handleSelect(opt.code)}
                className={`w-full px-3 py-2 text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                  isSelected
                    ? 'bg-emerald-500/20 text-[#5eead4]'
                    : 'text-slate-200 hover:bg-emerald-950/60 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-base">{opt.flag}</span>
                  <div>
                    <div className="font-bold">{opt.label}</div>
                    <div className="text-[10px] text-emerald-300/60 font-mono">{opt.nativeName}</div>
                  </div>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 text-[#5eead4] stroke-[3]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
