import { STRINGS } from '../../lib/strings';

export function FormatHelpSection() {
  return (
    <section
      id="format-help"
      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {STRINGS.settingsPage.formatHelpTitle}
        </h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          {STRINGS.settingsPage.formatHelpIntro}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {STRINGS.settingsPage.formatExamples.map((item) => (
          <article
            key={item.title}
            className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {item.title}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400">{item.description}</p>
            <pre className="overflow-x-auto whitespace-pre-wrap rounded-md border border-slate-200 bg-white p-2.5 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
              {item.example}
            </pre>
          </article>
        ))}
      </div>
    </section>
  );
}
