import { create } from 'zustand';
import type { ID } from '../../db/types';

export interface ActiveStudySession {
  attemptId: ID;
  queue: ID[];
  seed: number;
  cursor: number;
}

interface StudySessionStoreState {
  sessions: Record<ID, ActiveStudySession>;
  setSession: (session: ActiveStudySession) => void;
  updateCursor: (attemptId: ID, cursor: number) => void;
  clearSession: (attemptId: ID) => void;
  resetAll: () => void;
}

/**
 * In-memory registry of active study queues indexed by attempt ID so
 * newly started practice sessions keep their randomized queue and cursor.
 */
export const useStudySessionStore = create<StudySessionStoreState>((set) => ({
  sessions: {},
  setSession: (session) =>
    set((state) => ({
      sessions: {
        ...state.sessions,
        [session.attemptId]: session,
      },
    })),
  updateCursor: (attemptId, cursor) =>
    set((state) => {
      const existing = state.sessions[attemptId];
      if (!existing) {
        return state;
      }
      return {
        sessions: {
          ...state.sessions,
          [attemptId]: { ...existing, cursor },
        },
      };
    }),
  clearSession: (attemptId) =>
    set((state) => {
      if (!(attemptId in state.sessions)) {
        return state;
      }
      const next = { ...state.sessions };
      delete next[attemptId];
      return { sessions: next };
    }),
  resetAll: () => set({ sessions: {} }),
}));
