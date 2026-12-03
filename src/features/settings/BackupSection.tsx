import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  BackupError,
  clearAllData,
  exportAll,
  importBackup,
  parseBackupData,
  type BackupFile,
  type BackupImportMode,
} from '../../db/backup';
import { getLastBackupAt, setLastBackupAt } from '../../db/repositories/settingsRepo';
import { formatDate } from '../../lib/date';
import { formatBackupFileName, saveFile, useBackHandler } from '../../lib/platform';
import { getStoragePersistenceStatus, type PersistenceStatus } from '../../lib/storagePersistence';
import { STRINGS } from '../../lib/strings';
import { useImportStore } from '../import/importStore';
import { useStudySessionStore } from '../practice/studySessionStore';

export interface BackupSectionProps {
  onDataReplaced: () => void;
}

function formatDateTime(epochMs: number): string {
  const d = new Date(epochMs);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${formatDate(epochMs)} ${hh}:${mm}`;
}

async function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Response(file).text();
}

export function BackupSection({ onDataReplaced }: BackupSectionProps) {
  const lastBackupAt = useLiveQuery(() => getLastBackupAt(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const actionLockRef = useRef(false);

  const [persistence, setPersistence] = useState<PersistenceStatus>('unsupported');
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [clearing, setClearing] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [pendingBackup, setPendingBackup] = useState<BackupFile | null>(null);
  const [importMode, setImportMode] = useState<BackupImportMode>('merge');
  const [replaceStep2, setReplaceStep2] = useState(false);

  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [clearConfirmInput, setClearConfirmInput] = useState('');

  useEffect(() => {
    let active = true;
    void getStoragePersistenceStatus().then((status) => {
      if (active) {
        setPersistence(status);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!pendingBackup && !clearModalOpen) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || importing || clearing) {
        return;
      }
      if (pendingBackup) {
        setPendingBackup(null);
        setReplaceStep2(false);
      } else if (clearModalOpen) {
        setClearModalOpen(false);
        setClearConfirmInput('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearModalOpen, clearing, importing, pendingBackup]);

  useBackHandler(Boolean(pendingBackup || clearModalOpen), () => {
    if (importing || clearing) {
      return true;
    }
    if (pendingBackup) {
      setPendingBackup(null);
      setReplaceStep2(false);
    } else if (clearModalOpen) {
      setClearModalOpen(false);
      setClearConfirmInput('');
    }
    return true;
  });

  const handleExportAll = async () => {
    if (actionLockRef.current || exporting) {
      return;
    }
    actionLockRef.current = true;
    setExporting(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const backup = await exportAll();
      const result = await saveFile(
        formatBackupFileName(backup.exportedAt),
        JSON.stringify(backup, null, 2),
        'application/json',
      );
      if (result === 'cancelled') {
        return;
      }
      await setLastBackupAt(backup.exportedAt);
      setStatusMessage(STRINGS.settingsPage.exportSuccess);
    } catch {
      setErrorMessage(STRINGS.settingsPage.exportFailed);
    } finally {
      actionLockRef.current = false;
      setExporting(false);
    }
  };

  const handleBackupFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const text = await readFileAsText(file);
      const parsed = parseBackupData(text);
      setPendingBackup(parsed);
      setImportMode('merge');
      setReplaceStep2(false);
    } catch (err) {
      if (err instanceof BackupError) {
        setErrorMessage(STRINGS.settingsPage.importErrors[err.code]);
      } else {
        setErrorMessage(STRINGS.settingsPage.importErrors.UNKNOWN);
      }
    }
  };

  const runImport = async (mode: BackupImportMode) => {
    if (!pendingBackup || actionLockRef.current || importing) {
      return;
    }
    actionLockRef.current = true;
    setImporting(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const summary = await importBackup(pendingBackup, mode);
      if (mode === 'replace') {
        useStudySessionStore.getState().resetAll();
        useImportStore.getState().reset();
      }
      setPendingBackup(null);
      setReplaceStep2(false);
      onDataReplaced();
      setStatusMessage(
        `${STRINGS.settingsPage.importSuccessPrefix} ${summary.decksImported} bộ đề, ${summary.questionsImported} câu hỏi.`,
      );
    } catch (err) {
      setPendingBackup(null);
      setReplaceStep2(false);
      if (err instanceof BackupError) {
        setErrorMessage(STRINGS.settingsPage.importErrors[err.code]);
      } else {
        setErrorMessage(STRINGS.settingsPage.importErrors.UNKNOWN);
      }
    } finally {
      actionLockRef.current = false;
      setImporting(false);
    }
  };

  const handleConfirmImport = () => {
    if (importMode === 'replace' && !replaceStep2) {
      setReplaceStep2(true);
      return;
    }
    void runImport(importMode);
  };

  const handleClearAll = async () => {
    if (clearConfirmInput.trim() !== 'XOA' || actionLockRef.current || clearing) {
      return;
    }
    actionLockRef.current = true;
    setClearing(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await clearAllData();
      useStudySessionStore.getState().resetAll();
      useImportStore.getState().reset();
      setClearModalOpen(false);
      setClearConfirmInput('');
      onDataReplaced();
      setStatusMessage(STRINGS.settingsPage.clearAllSuccess);
    } catch {
      setErrorMessage(STRINGS.settingsPage.clearAllFailed);
    } finally {
      actionLockRef.current = false;
      setClearing(false);
    }
  };

  const persistenceText =
    persistence === 'granted'
      ? STRINGS.settingsPage.persistenceGranted
      : persistence === 'denied'
        ? STRINGS.settingsPage.persistenceDenied
        : STRINGS.settingsPage.persistenceUnsupported;

  return (
    <>
      <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {STRINGS.settingsPage.backupTitle}
        </h3>

        <div className="flex flex-col gap-1.5 text-sm text-slate-700 dark:text-slate-300">
          <p>
            {STRINGS.settingsPage.lastBackupLabel}:{' '}
            <strong>
              {lastBackupAt !== undefined
                ? formatDateTime(lastBackupAt)
                : STRINGS.settingsPage.neverBackedUp}
            </strong>
          </p>
          <p>
            {STRINGS.settingsPage.persistenceLabel}: <strong>{persistenceText}</strong>
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          aria-label={STRINGS.settingsPage.importInputLabel}
          onChange={(e) => void handleBackupFileSelected(e)}
          className="sr-only"
        />

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={exporting || importing || clearing}
            onClick={() => void handleExportAll()}
            className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 dark:bg-blue-500 dark:hover:bg-blue-400"
          >
            {exporting
              ? STRINGS.settingsPage.exportingButton
              : STRINGS.settingsPage.exportAllButton}
          </button>

          <button
            type="button"
            disabled={exporting || importing || clearing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {STRINGS.settingsPage.importBackupButton}
          </button>
        </div>

        {statusMessage && (
          <p role="status" className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
            {statusMessage}
          </p>
        )}
        {errorMessage && (
          <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
            {errorMessage}
          </p>
        )}

        <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
          <p className="mb-2 text-xs font-semibold tracking-wide text-red-700 uppercase dark:text-red-400">
            {STRINGS.settingsPage.dangerZoneTitle}
          </p>
          <button
            type="button"
            disabled={exporting || importing || clearing}
            onClick={() => {
              setClearConfirmInput('');
              setClearModalOpen(true);
            }}
            className="inline-flex min-h-11 items-center rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100 disabled:opacity-60 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
          >
            {STRINGS.settingsPage.clearAllButton}
          </button>
        </div>
      </section>

      {pendingBackup && (
        <div
          className="safe-area-modal fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          onClick={() => {
            if (!importing) {
              setPendingBackup(null);
              setReplaceStep2(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="backup-import-dialog-title"
            className="max-h-full w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="backup-import-dialog-title" className="text-lg font-semibold">
              {STRINGS.settingsPage.importModalTitle}
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {STRINGS.settingsPage.importSummaryPrefix} {pendingBackup.decks.length} bộ đề,{' '}
              {pendingBackup.questions.length} câu hỏi.
            </p>

            {!replaceStep2 ? (
              <div className="mt-4 flex flex-col gap-2.5">
                <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700">
                  <input
                    type="radio"
                    name="backup-import-mode"
                    checked={importMode === 'merge'}
                    onChange={() => setImportMode('merge')}
                    className="mt-0.5 h-4 w-4 text-blue-600"
                  />
                  <div>
                    <p className="font-medium">{STRINGS.settingsPage.importModeMergeTitle}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {STRINGS.settingsPage.importModeMergeDesc}
                    </p>
                  </div>
                </label>

                <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700">
                  <input
                    type="radio"
                    name="backup-import-mode"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                    className="mt-0.5 h-4 w-4 text-red-600"
                  />
                  <div>
                    <p className="font-medium text-red-700 dark:text-red-300">
                      {STRINGS.settingsPage.importModeReplaceTitle}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {STRINGS.settingsPage.importModeReplaceDesc}
                    </p>
                  </div>
                </label>
              </div>
            ) : (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                {STRINGS.settingsPage.importReplaceStep2Warning}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={importing}
                onClick={() => {
                  setPendingBackup(null);
                  setReplaceStep2(false);
                }}
                className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {STRINGS.importPreview.cancelButton}
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={handleConfirmImport}
                className={`inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
                  replaceStep2
                    ? 'bg-red-600 hover:bg-red-700 dark:bg-red-500 dark:hover:bg-red-400'
                    : 'bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400'
                }`}
              >
                {replaceStep2
                  ? STRINGS.settingsPage.importReplaceStep2Action
                  : STRINGS.settingsPage.importConfirmButton}
              </button>
            </div>
          </div>
        </div>
      )}

      {clearModalOpen && (
        <div
          className="safe-area-modal fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          onClick={() => {
            if (!clearing) {
              setClearModalOpen(false);
              setClearConfirmInput('');
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="clear-all-dialog-title"
            className="max-h-full w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              id="clear-all-dialog-title"
              className="text-lg font-semibold text-red-700 dark:text-red-300"
            >
              {STRINGS.settingsPage.clearAllModalTitle}
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {STRINGS.settingsPage.clearAllModalWarning}
            </p>

            <div className="mt-4 flex flex-col gap-1.5">
              <label htmlFor="clear-all-confirm-input" className="text-sm font-medium">
                {STRINGS.settingsPage.clearAllTypeLabel}
              </label>
              <input
                id="clear-all-confirm-input"
                type="text"
                value={clearConfirmInput}
                placeholder={STRINGS.settingsPage.clearAllTypePlaceholder}
                onChange={(e) => setClearConfirmInput(e.target.value)}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-red-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={clearing}
                onClick={() => {
                  setClearModalOpen(false);
                  setClearConfirmInput('');
                }}
                className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {STRINGS.importPreview.cancelButton}
              </button>
              <button
                type="button"
                disabled={clearing || clearConfirmInput.trim() !== 'XOA'}
                onClick={() => void handleClearAll()}
                className="inline-flex min-h-11 items-center rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-red-500 dark:hover:bg-red-400"
              >
                {STRINGS.settingsPage.clearAllConfirmAction}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
