// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { importFile } from '../../import/importFile';
import { STRINGS } from '../../lib/strings';
import { ImportPreviewPage } from './ImportPreviewPage';
import { DEFAULT_IMPORT_OPTIONS, useImportStore } from './importStore';

const FIXTURES_DIR = path.resolve(process.cwd(), 'tests/fixtures');

afterEach(() => {
  cleanup();
  useImportStore.getState().reset();
});

function renderPreview() {
  return render(
    <MemoryRouter initialEntries={['/import/preview']}>
      <Routes>
        <Route path="/import" element={<div>Import Screen</div>} />
        <Route path="/import/preview" element={<ImportPreviewPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ImportPreviewPage', () => {
  it('redirects to /import when store is empty', () => {
    renderPreview();
    expect(screen.getByText('Import Screen')).toBeInTheDocument();
  });

  it('shows default deck name, stats, and reparses when toggles change', async () => {
    const buf = await readFile(path.join(FIXTURES_DIR, 'd2-bold.docx'));
    const file = new File([new Uint8Array(buf)], 'd2-bold.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const res = await importFile(file, DEFAULT_IMPORT_OPTIONS);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    useImportStore.getState().setImported({
      file,
      sourceType: 'docx',
      lines: res.lines,
      result: res.result,
      options: DEFAULT_IMPORT_OPTIONS,
    });

    renderPreview();

    const nameInput = screen.getByLabelText(
      STRINGS.importPreview.deckNameLabel,
    ) as HTMLInputElement;
    expect(nameInput.value).toBe('d2-bold');

    // Initially useFormatting=true => 4 withAnswer, 0 needsReview
    expect(useImportStore.getState().result?.stats.withAnswer).toBe(4);
    expect(useImportStore.getState().result?.stats.needsReview).toBe(0);

    // Disable useFormatting and click "Phân tích lại"
    const fmtCheckbox = screen.getByLabelText(STRINGS.importPreview.useFormattingLabel);
    fireEvent.click(fmtCheckbox);
    fireEvent.click(screen.getByRole('button', { name: STRINGS.importPreview.reparseButton }));

    expect(useImportStore.getState().result?.stats.withAnswer).toBe(0);
    expect(useImportStore.getState().result?.stats.needsReview).toBe(4);
    expect(
      screen.getAllByText(STRINGS.importPreview.needsReviewBadge).length,
    ).toBeGreaterThanOrEqual(4);
  });

  it('filters to only questions needing review', async () => {
    const buf = await readFile(path.join(FIXTURES_DIR, 'd1-basic.docx'));
    const file = new File([new Uint8Array(buf)], 'd1-basic.docx');
    const res = await importFile(file, DEFAULT_IMPORT_OPTIONS);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    useImportStore.getState().setImported({
      file,
      sourceType: 'docx',
      lines: res.lines,
      result: res.result,
      options: DEFAULT_IMPORT_OPTIONS,
    });

    renderPreview();
    expect(screen.getByText(/Thủ đô của nước Việt Nam/)).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(STRINGS.importPreview.filterNeedsReview));
    expect(screen.getByText(STRINGS.importPreview.noMatchingQuestions)).toBeInTheDocument();
  });
});
