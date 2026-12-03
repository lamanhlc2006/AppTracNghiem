import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { DEFAULT_SETTINGS, getAllSettings } from './db/repositories/settingsRepo';
import { requestPersistentStorage } from './lib/storagePersistence';
import { applyFontScale, applyTheme } from './lib/theme';
import { AppRouter } from './router';

function App() {
  const settings = useLiveQuery(
    () => getAllSettings().catch(() => DEFAULT_SETTINGS),
    [],
    DEFAULT_SETTINGS,
  );

  useEffect(() => {
    void requestPersistentStorage();
  }, []);

  useEffect(() => {
    applyTheme(settings.theme);
    applyFontScale(settings.fontScale);

    if (settings.theme !== 'system' || typeof window.matchMedia !== 'function') {
      return;
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [settings.fontScale, settings.theme]);

  return <AppRouter />;
}

export default App;
