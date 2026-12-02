// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../../db/db';
import { newId } from '../../lib/id';
import { STRINGS } from '../../lib/strings';
import { LibraryPage } from './LibraryPage';

afterEach(async () => {
  cleanup();
  await db.decks.clear();
});

describe('LibraryPage', () => {
  it('shows empty state with import CTA when there are no decks', async () => {
    render(
      <MemoryRouter>
        <LibraryPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(STRINGS.libraryPage.emptyTitle)).toBeInTheDocument();
    });

    const importLinks = screen.getAllByRole('link', { name: STRINGS.libraryPage.importButton });
    expect(importLinks.length).toBeGreaterThanOrEqual(1);
    expect(importLinks[0]).toHaveAttribute('href', '/import');
  });

  it('lists decks with question count, mastery, and formatted lastStudiedAt date', async () => {
    const studiedAt = new Date(2026, 11, 2, 10, 0, 0).getTime();
    await db.decks.bulkAdd([
      {
        id: newId(),
        name: 'Giải tích 1',
        sourceType: 'docx',
        questionCount: 45,
        createdAt: studiedAt - 10000,
        updatedAt: studiedAt,
        lastStudiedAt: studiedAt,
      },
      {
        id: newId(),
        name: 'Lịch sử Đảng',
        sourceType: 'docx',
        questionCount: 12,
        createdAt: studiedAt - 20000,
        updatedAt: studiedAt - 5000,
      },
    ]);

    render(
      <MemoryRouter>
        <LibraryPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Giải tích 1')).toBeInTheDocument();
    });

    expect(screen.getByText('45 câu')).toBeInTheDocument();
    expect(screen.getByText(/02\/12\/2026/)).toBeInTheDocument();
    expect(screen.getByText('Lịch sử Đảng')).toBeInTheDocument();
    expect(screen.getByText(/Chưa học/)).toBeInTheDocument();
    expect(screen.getAllByText(/0%/).length).toBe(2);
  });
});
