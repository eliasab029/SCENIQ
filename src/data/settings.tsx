import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { DEFAULT_CLAUDE_MODEL, getClaudeModel, type ClaudeModelId } from '@/features/analysis/claude';

/**
 * Simple app settings, persisted with AsyncStorage (localStorage on web) – only on this device.
 * (Structured data like analyses and the music profile lives in the document store, see data/store.)
 */
export interface AppSettings {
  /** The user's own Anthropic API key. Stored only on this device, never in code or repo. */
  claudeApiKey: string;
  claudeModel: ClaudeModelId;
  /** What the user topped up at Anthropic (in $), to show an estimate of what's left. Optional. */
  creditBudgetUsd: number | null;
}

export const DEFAULT_SETTINGS: AppSettings = {
  claudeApiKey: '',
  claudeModel: DEFAULT_CLAUDE_MODEL,
  creditBudgetUsd: null,
};

const STORAGE_KEY = 'sceniq.settings.v2';

type SettingsContextValue = {
  settings: AppSettings;
  loaded: boolean;
  update: (patch: Partial<AppSettings>) => void;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw) as Partial<AppSettings>;
        setSettings({
          claudeApiKey: typeof saved.claudeApiKey === 'string' ? saved.claudeApiKey : '',
          claudeModel: getClaudeModel(saved.claudeModel).id,
          creditBudgetUsd:
            typeof saved.creditBudgetUsd === 'number' && saved.creditBudgetUsd > 0 ? saved.creditBudgetUsd : null,
        });
      })
      .catch(() => {
        /* corrupt or unavailable storage → keep defaults */
      })
      .finally(() => setLoaded(true));
  }, []);

  const update = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo(() => ({ settings, loaded, update }), [settings, loaded, update]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}
