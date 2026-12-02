import Dexie, { type EntityTable } from 'dexie';
import type {
  Attempt,
  AttemptAnswer,
  Deck,
  ID,
  Question,
  ReviewState,
  Setting,
  SourceFile,
} from './types';

export class AppDatabase extends Dexie {
  decks!: EntityTable<Deck, 'id'>;
  questions!: EntityTable<Question, 'id'>;
  attempts!: EntityTable<Attempt, 'id'>;
  attemptAnswers!: EntityTable<AttemptAnswer, 'id'>;
  reviewStates!: EntityTable<ReviewState, 'questionId'>;
  sourceFiles!: EntityTable<SourceFile, 'id'>;
  settings!: EntityTable<Setting, 'key'>;

  constructor(name = 'AppTracNghiemDB') {
    super(name);
    this.version(1).stores({
      decks: 'id, name, updatedAt, lastStudiedAt',
      questions: 'id, deckId, [deckId+order], [deckId+bookmarked], [deckId+needsReview]',
      attempts: 'id, deckId, startedAt, [deckId+startedAt]',
      attemptAnswers: 'id, attemptId, questionId, deckId, answeredAt',
      reviewStates: 'questionId, deckId, dueAt, [deckId+dueAt]',
      sourceFiles: 'id, deckId',
      settings: 'key',
    });

    this.version(2)
      .stores({
        decks: 'id, name, updatedAt, lastStudiedAt',
        questions: 'id, deckId, [deckId+order], [deckId+bookmarked], [deckId+needsReview]',
        attempts: 'id, deckId, startedAt, [deckId+startedAt], [deckId+mode]',
        attemptAnswers: 'id, attemptId, questionId, deckId, answeredAt',
        reviewStates: 'questionId, deckId, dueAt, [deckId+dueAt]',
        sourceFiles: 'id, deckId',
        settings: 'key',
      })
      .upgrade((tx) =>
        tx
          .table('attempts')
          .toCollection()
          .modify((attempt: Partial<Attempt>) => {
            if (attempt.cursor === undefined) {
              attempt.cursor = 0;
            }
          }),
      );
  }
}

export const db = new AppDatabase();
export type { ID };
