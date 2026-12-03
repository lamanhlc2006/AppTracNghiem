import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { exitApp, listenBackButton, runRegisteredBackHandlers } from '../lib/platform';
import { STRINGS } from '../lib/strings';
import { ConfirmDialog } from './ConfirmDialog';

const NAV_ITEMS = [
  { to: '/', label: STRINGS.nav.library, end: true },
  { to: '/stats', label: STRINGS.nav.stats, end: false },
  { to: '/settings', label: STRINGS.nav.settings, end: false },
] as const;

export function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [exitAppConfirmOpen, setExitAppConfirmOpen] = useState(false);

  const pathRef = useRef(location.pathname);
  useEffect(() => {
    pathRef.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    return listenBackButton((canGoBack) => {
      if (runRegisteredBackHandlers()) {
        return;
      }
      if (pathRef.current !== '/') {
        if (canGoBack) {
          navigate(-1);
        } else {
          navigate('/', { replace: true });
        }
        return;
      }
      setExitAppConfirmOpen(true);
    });
  }, [navigate]);

  return (
    <div className="safe-area-root flex min-h-dvh flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header
        className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="flex h-14 items-center">
          <h1 className="text-lg font-bold tracking-tight">{STRINGS.appName}</h1>
        </div>
      </header>

      <div className="flex flex-1 flex-col md:flex-row">
        <nav
          aria-label={STRINGS.nav.mainAriaLabel}
          className="hidden w-56 shrink-0 flex-col gap-1 border-r border-slate-200 bg-white p-3 md:flex dark:border-slate-800 dark:bg-slate-900"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <main className="safe-area-main flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label={STRINGS.nav.mobileAriaLabel}
        className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white md:hidden dark:border-slate-800 dark:bg-slate-900"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex min-h-11 flex-1 items-center justify-center px-2 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <ConfirmDialog
        open={exitAppConfirmOpen}
        title={STRINGS.exitAppConfirm.title}
        message={STRINGS.exitAppConfirm.message}
        confirmLabel={STRINGS.exitAppConfirm.confirmAction}
        onCancel={() => setExitAppConfirmOpen(false)}
        onConfirm={() => {
          setExitAppConfirmOpen(false);
          void exitApp();
        }}
      />
    </div>
  );
}
