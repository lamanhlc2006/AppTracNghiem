// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { STRINGS } from '../../lib/strings';
import { ImportPage } from './ImportPage';
import { useImportStore } from './importStore';

const FIXTURES_DIR = path.resolve(process.cwd(), 'tests/fixtures');

afterEach(() => {
  cleanup();
  useImportStore.getState().reset();
});

function renderImportPage() {
  return render(
    <MemoryRouter initialEntries={['/import']}>
      <Routes>
        <Route path="/import" element={<ImportPage />} />
        <Route path="/import/preview" element={<div>Preview Screen</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ImportPage', () => {
  it('renders file input with Spec 9.1 accept attribute', () => {
    renderImportPage();
    const input = screen.getByLabelText(STRINGS.importPage.fileInputLabel) as HTMLInputElement;
    expect(input.accept).toBe(
      '.docx,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf',
    );
  });

  it('imports d1-basic.docx, populates store, and navigates to preview', async () => {
    const buf = await readFile(path.join(FIXTURES_DIR, 'd1-basic.docx'));
    const file = new File([new Uint8Array(buf)], 'd1-basic.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    renderImportPage();
    const input = screen.getByLabelText(STRINGS.importPage.fileInputLabel);
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByText('Preview Screen')).toBeInTheDocument();
    });

    const state = useImportStore.getState();
    expect(state.file?.name).toBe('d1-basic.docx');
    expect(state.result?.questions).toHaveLength(4);
    expect(state.lines.length).toBeGreaterThan(0);
  });

  it('shows Vietnamese DOC_LEGACY error when selecting a .doc file', async () => {
    const docFile = new File(['legacy'], 'de-cu.doc', { type: 'application/msword' });
    renderImportPage();

    const input = screen.getByLabelText(STRINGS.importPage.fileInputLabel);
    fireEvent.change(input, { target: { files: [docFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(STRINGS.importErrors.DOC_LEGACY);
    });
  });

  it('shows Vietnamese CORRUPTED error when dropping d9-fake.docx', async () => {
    const buf = await readFile(path.join(FIXTURES_DIR, 'd9-fake.docx'));
    const fakeFile = new File([new Uint8Array(buf)], 'd9-fake.docx');
    renderImportPage();

    const dropText = screen.getByText(STRINGS.importPage.dropHint);
    const dropZone = dropText.parentElement!;
    fireEvent.drop(dropZone, { dataTransfer: { files: [fakeFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(STRINGS.importErrors.CORRUPTED);
    });
  });

  it('imports p1-basic.pdf, sets sourceType pdf in store, and navigates to preview', async () => {
    const buf = await readFile(path.join(FIXTURES_DIR, 'p1-basic.pdf'));
    const file = new File([new Uint8Array(buf)], 'p1-basic.pdf', {
      type: 'application/pdf',
    });

    renderImportPage();
    const input = screen.getByLabelText(STRINGS.importPage.fileInputLabel);
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(
      () => {
        expect(screen.getByText('Preview Screen')).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    const state = useImportStore.getState();
    expect(state.file?.name).toBe('p1-basic.pdf');
    expect(state.sourceType).toBe('pdf');
    expect(state.result?.questions).toHaveLength(4);
  });

  it('shows Vietnamese PDF_NO_TEXT error when selecting scanned p5-no-text.pdf', async () => {
    const buf = await readFile(path.join(FIXTURES_DIR, 'p5-no-text.pdf'));
    const scannedPdf = new File([new Uint8Array(buf)], 'p5-no-text.pdf', {
      type: 'application/pdf',
    });

    renderImportPage();
    const input = screen.getByLabelText(STRINGS.importPage.fileInputLabel);
    fireEvent.change(input, { target: { files: [scannedPdf] } });

    await waitFor(
      () => {
        expect(screen.getByRole('alert')).toHaveTextContent(STRINGS.importErrors.PDF_NO_TEXT);
      },
      { timeout: 5000 },
    );
  });
});
