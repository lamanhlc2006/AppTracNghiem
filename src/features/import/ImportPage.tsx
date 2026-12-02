import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { importFile } from '../../import/importFile';
import { STRINGS } from '../../lib/strings';
import { DEFAULT_IMPORT_OPTIONS, useImportStore } from './importStore';

const ACCEPT_ATTR =
  '.docx,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf';

export function ImportPage() {
  const navigate = useNavigate();
  const setImported = useImportStore((s) => s.setImported);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file || loading) {
      return;
    }

    setError(null);
    setLoading(true);

    // Yield once so the spinner renders before synchronous DOMParser/parse work
    await new Promise((r) => setTimeout(r, 0));

    try {
      const res = await importFile(file, DEFAULT_IMPORT_OPTIONS);
      if (!res.ok) {
        setError(STRINGS.importErrors[res.code]);
        return;
      }

      const sourceType = file.name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'docx';
      setImported({
        file,
        sourceType,
        lines: res.lines,
        result: res.result,
        options: DEFAULT_IMPORT_OPTIONS,
      });
      navigate('/import/preview');
    } finally {
      setLoading(false);
    }
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    void handleFile(file);
  };

  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!loading) {
      setDragging(true);
    }
  };

  const onDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{STRINGS.pages.import}</h2>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {STRINGS.importPage.backToLibrary}
        </Link>
      </div>

      <p className="text-sm text-slate-600 dark:text-slate-400">{STRINGS.importPage.subtitle}</p>

      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`flex flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
          dragging
            ? 'border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-950/40'
            : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_ATTR}
          aria-label={STRINGS.importPage.fileInputLabel}
          disabled={loading}
          onChange={onInputChange}
          className="sr-only"
        />

        {loading ? (
          <div role="status" className="flex flex-col items-center gap-3 py-2">
            <div
              aria-hidden="true"
              className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent dark:border-blue-400"
            />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              {STRINGS.importPage.processing}
            </p>
          </div>
        ) : (
          <>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {STRINGS.importPage.dropHint}
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400"
            >
              {STRINGS.importPage.pickButton}
            </button>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {STRINGS.importPage.supportedHint}
            </p>
          </>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200"
        >
          {error}
        </div>
      )}
    </div>
  );
}
