// @vitest-environment jsdom
import { Capacitor } from '@capacitor/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerAppServiceWorker } from './pwa';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('registerAppServiceWorker (T12.1)', () => {
  it('does not register service worker outside production builds', async () => {
    const register = vi.fn();
    const registered = await registerAppServiceWorker({
      isProd: false,
      isNativePlatform: false,
      hasServiceWorker: true,
      register,
    });
    expect(registered).toBe(false);
    expect(register).not.toHaveBeenCalled();
  });

  it('does not register service worker inside Capacitor native Android shell', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    const register = vi.fn();
    const registered = await registerAppServiceWorker({
      isProd: true,
      hasServiceWorker: true,
      register,
    });
    expect(registered).toBe(false);
    expect(register).not.toHaveBeenCalled();
  });

  it('does not register when navigator.serviceWorker is unsupported', async () => {
    const register = vi.fn();
    const registered = await registerAppServiceWorker({
      isProd: true,
      isNativePlatform: false,
      hasServiceWorker: false,
      register,
    });
    expect(registered).toBe(false);
    expect(register).not.toHaveBeenCalled();
  });

  it('registers service worker on web/desktop production builds', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);
    const register = vi.fn();
    const registered = await registerAppServiceWorker({
      isProd: true,
      hasServiceWorker: true,
      register,
    });
    expect(registered).toBe(true);
    expect(register).toHaveBeenCalledTimes(1);
  });
});
