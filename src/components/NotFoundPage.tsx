import { Link } from 'react-router';
import { STRINGS } from '../lib/strings';

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-start gap-3">
      <h2 className="text-xl font-semibold">{STRINGS.pages.notFoundTitle}</h2>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        {STRINGS.pages.notFoundDescription}
      </p>
      <Link
        to="/"
        className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
      >
        {STRINGS.pages.backHome}
      </Link>
    </div>
  );
}
