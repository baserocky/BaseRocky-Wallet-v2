import { useState, useEffect, useCallback } from 'react';
import {
  Language,
  APP_LANGUAGE_KEY,
  LANGUAGE_CHANGED_EVENT,
  LANGUAGE_BROADCAST_CHANNEL,
  getStoredAppLanguage,
  setStoredAppLanguage,
  getTranslation,
  TRANSLATIONS
} from '../services/i18n';

export function useAppLanguage() {
  const [language, setLanguageState] = useState<Language>(() => getStoredAppLanguage());

  useEffect(() => {
    const syncLang = (next: Language) => {
      if (next !== 'id' && next !== 'en') return;
      setLanguageState(prev => (prev === next ? prev : next));
    };

    const handleCustom = (e: Event) => {
      syncLang((e as CustomEvent).detail as Language);
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === APP_LANGUAGE_KEY || e.key === 'baserocky_landing_lang') {
        if (e.newValue === 'id' || e.newValue === 'en') {
          syncLang(e.newValue as Language);
        }
      } else if (e.key === 'baserocky_settings_v2' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed?.language === 'id' || parsed?.language === 'en') {
            syncLang(parsed.language);
          }
        } catch {}
      }
    };

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        channel = new BroadcastChannel(LANGUAGE_BROADCAST_CHANNEL);
        channel.onmessage = (msgEvent) => {
          if (
            msgEvent.data?.type === 'LANGUAGE_CHANGED' &&
            (msgEvent.data.language === 'id' || msgEvent.data.language === 'en')
          ) {
            syncLang(msgEvent.data.language);
          }
        };
      }
    } catch {}

    syncLang(getStoredAppLanguage());
    window.addEventListener(LANGUAGE_CHANGED_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener(LANGUAGE_CHANGED_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
      if (channel) {
        try {
          channel.close();
        } catch {}
      }
    };
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    setStoredAppLanguage(lang);
  }, []);

  const t = useCallback(
    (key: keyof typeof TRANSLATIONS['en']) => getTranslation(language, key),
    [language]
  );

  return {
    language,
    isId: language === 'id',
    setLanguage,
    t
  };
}
