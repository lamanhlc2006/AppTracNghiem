// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useParams } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../../db/db';
import { getQuestionsByDeck } from '../../db/repositories/questionRepo';
import { importFile } from '../../import/importFile';
import { STRINGS } from '../../lib/strings';
import { ImportPreviewPage } from './ImportPreviewPage';
import { DEFAULT_IMPORT_OPTIONS, useImportStore } from './importStore';

const FIXTURES_DIR = path.resolve(process.cwd(), 'tests/fixtures');

function DeckRouteCapture() {
  const { id } = useParams();
  return <div data-testid="saved-deck-id">{id}</div>;
}

afterEach(async () => {
  cleanup();
  useImportStore.getState().reset();
  await db.transaction('rw', db.decks, db.questions, db.sourceFiles, async () => {
    await db.questions.clear();
    await db.sourceFiles.clear();
    await db.decks.clear();
  });
});

function renderPreview() {
  return render(
    <MemoryRouter initialEntries={['/import/preview']}>
      <Routes>
        <Route path="/import" element={<div>Import Screen</div>} />
        <Route path="/import/preview" element={<ImportPreviewPage />} />
        <Route path="/deck/:id" element={<DeckRouteCapture />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function loadFixtureIntoStore(fileName: string) {
  const buf = await readFile(path.join(FIXTURES_DIR, fileName));
  const file = new File([new Uint8Array(buf)], fileName, {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const res = await importFile(file, DEFAULT_IMPORT_OPTIONS);
  expect(res.ok).toBe(true);
  if (!res.ok) return;

  useImportStore.getState().setImported({
    file,
    sourceType: 'docx',
    lines: res.lines,
    flags: res.flags,
    result: res.result,
    options: DEFAULT_IMPORT_OPTIONS,
  });
}

describe('ImportPreviewPage', () => {
  it('redirects to /import when store is empty', () => {
    renderPreview();
    expect(screen.getByText('Import Screen')).toBeInTheDocument();
  });

  it('shows default deck name, stats, and reparses when toggles change', async () => {
    await loadFixtureIntoStore('d2-bold.docx');
    renderPreview();

    const nameInput = screen.getByLabelText(
      STRINGS.importPreview.deckNameLabel,
    ) as HTMLInputElement;
    expect(nameInput.value).toBe('d2-bold');

    expect(useImportStore.getState().result?.stats.withAnswer).toBe(4);
    expect(useImportStore.getState().result?.stats.needsReview).toBe(0);

    fireEvent.click(screen.getByLabelText(STRINGS.importPreview.useFormattingLabel));
    fireEvent.click(screen.getByRole('button', { name: STRINGS.importPreview.reparseButton }));

    expect(useImportStore.getState().result?.stats.withAnswer).toBe(0);
    expect(useImportStore.getState().result?.stats.needsReview).toBe(4);
  });

  it('filters to only questions needing review', async () => {
    await loadFixtureIntoStore('d1-basic.docx');
    renderPreview();

    expect(screen.getByText(/Thủ đô của nước Việt Nam/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(STRINGS.importPreview.filterNeedsReview));
    expect(screen.getByText(STRINGS.importPreview.noMatchingQuestions)).toBeInTheDocument();
  });

  it('edits a question (including multi-answer), excludes another, and saves deck to IndexedDB', async () => {
    await loadFixtureIntoStore('d1-basic.docx');
    renderPreview();

    // Edit question 1
    const editButtons = screen.getAllByRole('button', { name: STRINGS.importPreview.editButton });
    fireEvent.click(editButtons[0]!);

    const textArea = screen.getByLabelText(STRINGS.importPreview.questionTextLabel);
    fireEvent.change(textArea, { target: { value: 'Câu 1 đã chỉnh sửa?' } });

    // Mark option B as also correct -> multi-answer
    const checkboxB = screen.getByLabelText(`${STRINGS.importPreview.optionCorrectAria} B`);
    fireEvent.click(checkboxB);

    fireEvent.click(screen.getByRole('button', { name: STRINGS.importPreview.saveQuestionButton }));
    expect(screen.getByText('Câu 1 đã chỉnh sửa?')).toBeInTheDocument();

    // Exclude question 2
    const excludeButtons = screen.getAllByRole('button', {
      name: STRINGS.importPreview.excludeButton,
    });
    fireEvent.click(excludeButtons[1]!);

    // Save deck
    fireEvent.click(screen.getByRole('button', { name: STRINGS.importPreview.saveDeckButton }));

    await waitFor(() => {
      expect(screen.getByTestId('saved-deck-id')).toBeInTheDocument();
    });

    const deckId = screen.getByTestId('saved-deck-id').textContent!;
    const savedQuestions = await getQuestionsByDeck(deckId);
    expect(savedQuestions).toHaveLength(3);
    expect(savedQuestions[0]?.text).toBe('Câu 1 đã chỉnh sửa?');
    expect(savedQuestions[0]?.type).toBe('multi');
    expect(savedQuestions[0]?.correctOptionIds).toHaveLength(2);
    expect(savedQuestions[0]?.needsReview).toBe(0);
  });

  it('asks for confirmation before reparsing when edits exist', async () => {
    await loadFixtureIntoStore('d1-basic.docx');
    renderPreview();

    const excludeButtons = screen.getAllByRole('button', {
      name: STRINGS.importPreview.excludeButton,
    });
    fireEvent.click(excludeButtons[0]!);

    fireEvent.click(screen.getByRole('button', { name: STRINGS.importPreview.reparseButton }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // Cancel keeps exclusion
    fireEvent.click(screen.getByRole('button', { name: STRINGS.importPreview.cancelButton }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(STRINGS.importPreview.excludedBadge)).toBeInTheDocument();

    // Confirm resets edits
    fireEvent.click(screen.getByRole('button', { name: STRINGS.importPreview.reparseButton }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: STRINGS.importPreview.reparseConfirmAction }),
    );
    expect(screen.queryByText(STRINGS.importPreview.excludedBadge)).not.toBeInTheDocument();
  });

  it('R-3.1: keeps image/equation warnings after "Phân tích lại"', async () => {
    await loadFixtureIntoStore('d8-image.docx');
    renderPreview();
    const imageWarning = STRINGS.parseWarnings.HAS_IMAGE;
    expect(screen.getAllByText(`• ${imageWarning}`).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: STRINGS.importPreview.reparseButton }));
    expect(screen.getAllByText(`• ${imageWarning}`).length).toBeGreaterThan(0);
  });

  it('R-3.3: cannot save the deck while a question editor is open', async () => {
    await loadFixtureIntoStore('d1-basic.docx');
    renderPreview();
    fireEvent.click(screen.getAllByRole('button', { name: STRINGS.importPreview.editButton })[0]!);
    const saveDeck = screen.getByRole('button', { name: STRINGS.importPreview.saveDeckButton });
    expect(saveDeck).toBeDisabled();
    expect(screen.getByText(STRINGS.importPreview.finishEditingFirst)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: STRINGS.importPreview.cancelButton }));
    expect(saveDeck).toBeEnabled();
  });
});
