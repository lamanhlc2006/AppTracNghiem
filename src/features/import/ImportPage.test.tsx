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
});
