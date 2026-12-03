import { isNative } from './platform';

export interface RegisterSwDeps {
  isProd: boolean;
  isNativePlatform: boolean;
  hasServiceWorker: boolean;
  register: () => void | Promise<unknown>;
}

/**
 * Register the offline PWA Service Worker only on desktop/web production builds.
 * Never activates in dev mode or inside the native Capacitor (Android) shell.
 */
export async function registerAppServiceWorker(
  overrides?: Partial<RegisterSwDeps>,
): Promise<boolean> {
  const isProd = overrides?.isProd ?? import.meta.env.PROD;
  const isNativePlatform = overrides?.isNativePlatform ?? isNative();
  const hasServiceWorker =
    overrides?.hasServiceWorker ??
    (typeof navigator !== 'undefined' && 'serviceWorker' in navigator);

  if (!isProd || isNativePlatform || !hasServiceWorker) {
    return false;
  }

  if (overrides?.register) {
    await overrides.register();
    return true;
  }

  const { registerSW } = await import('virtual:pwa-register');
  registerSW({ immediate: true });
  return true;
}
