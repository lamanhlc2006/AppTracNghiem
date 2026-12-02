// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../../db/db';
import { createDeckFromParsed } from '../../db/repositories/deckRepo';
import { getQuestion, getQuestionsByDeck } from '../../db/repositories/questionRepo';
import type { ParsedQuestion } from '../../import/types';
import { STRINGS } from '../../lib/strings';
import { QuestionEditPage } from './QuestionEditPage';

afterEach(async () => {
  cleanup();
  await db.transaction('rw', db.decks, db.questions, async () => {
    await db.questions.clear();
    await db.decks.clear();
  });
});

function renderEditPage(deckId: string, questionId: string) {
  return render(
    <MemoryRouter initialEntries={[`/deck/${deckId}/question/${questionId}`]}>
      <Routes>
        <Route path="/deck/:id" element={<div>Deck Detail Screen</div>} />
        <Route path="/deck/:id/question/:qid" element={<QuestionEditPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('QuestionEditPage', () => {
  it('edits question, clears needsReview when valid, updates updatedAt, and navigates back', async () => {
    const sample: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: 'Câu hỏi thiếu đáp án?',
        options: [
          { label: 'A', text: 'Lựa chọn 1', lockPosition: false },
          { label: 'B', text: 'Lựa chọn 2', lockPosition: false },
        ],
        correctLabels: [],
        type: 'single',
        warnings: ['NO_CORRECT_ANSWER'],
        lineRange: [0, 3],
      },
    ];

    const deckId = await createDeckFromParsed('Kiểm tra', 'docx', undefined, sample);
    const questions = await getQuestionsByDeck(deckId);
    const q = questions[0]!;
    expect(q.needsReview).toBe(1);
    const originalUpdatedAt = q.updatedAt;

    renderEditPage(deckId, q.id);

    await waitFor(() => {
      expect(screen.getByLabelText(STRINGS.importPreview.questionTextLabel)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(STRINGS.importPreview.questionTextLabel), {
      target: { value: 'Câu hỏi đã sửa xong?' },
    });
    fireEvent.click(screen.getByLabelText(`${STRINGS.importPreview.optionCorrectAria} A`));
    fireEvent.click(screen.getByLabelText(`${STRINGS.importPreview.optionCorrectAria} B`));

    fireEvent.click(screen.getByRole('button', { name: STRINGS.questionEdit.saveButton }));

    await waitFor(() => {
      expect(screen.getByText('Deck Detail Screen')).toBeInTheDocument();
    });

    const updated = await getQuestion(q.id);
    expect(updated?.text).toBe('Câu hỏi đã sửa xong?');
    expect(updated?.type).toBe('multi');
    expect(updated?.correctOptionIds).toEqual([q.options[0]!.id, q.options[1]!.id]);
    expect(updated?.needsReview).toBe(0);
    expect(updated?.warnings).toBeUndefined();
    expect(updated!.updatedAt).toBeGreaterThanOrEqual(originalUpdatedAt);
  });
});
