import { HashRouter, Route, Routes } from 'react-router';
import { AppLayout } from './components/AppLayout';
import { NotFoundPage } from './components/NotFoundPage';
import { DeckDetailPage } from './features/deck/DeckDetailPage';
import { QuestionEditPage } from './features/deck/QuestionEditPage';
import { ResultPage } from './features/exam/ResultPage';
import { ImportPage } from './features/import/ImportPage';
import { ImportPreviewPage } from './features/import/ImportPreviewPage';
import { LibraryPage } from './features/library/LibraryPage';
import { StudyPage } from './features/practice/StudyPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { StatsPage } from './features/stats/StatsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<LibraryPage />} />
        <Route path="/import" element={<ImportPage />} />
        <Route path="/import/preview" element={<ImportPreviewPage />} />
        <Route path="/deck/:id" element={<DeckDetailPage />} />
        <Route path="/deck/:id/question/:qid" element={<QuestionEditPage />} />
        <Route path="/study/:attemptId" element={<StudyPage />} />
        <Route path="/result/:attemptId" element={<ResultPage />} />
        <Route path="/stats" element={<StatsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export function AppRouter() {
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  );
}
