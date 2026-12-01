import { Navigate, Route, Routes } from 'react-router-dom';
import RequireAuth from './auth/RequireAuth.jsx';
import Layout from './components/Layout.jsx';
import AuthPage from './pages/AuthPage.jsx';
import AvailabilityPage from './pages/AvailabilityPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import PlanLayout from './pages/PlanLayout.jsx';
import PlanOverviewPage from './pages/PlanOverviewPage.jsx';
import PlansPage from './pages/PlansPage.jsx';
import SubjectsPage from './pages/SubjectsPage.jsx';
import ProgressPage from './pages/ProgressPage.jsx';
import SchedulePage from './pages/SchedulePage.jsx';
import AIPlanPage from './pages/AIPlanPage.jsx';
import PracticePage from './pages/PracticePage.jsx';
import SuggestionsPage from './pages/SuggestionsPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/register" element={<AuthPage key="register" mode="register" />} />
        <Route element={<RequireAuth />}>
          <Route index element={<Navigate to="/plans" replace />} />
          <Route path="/plans" element={<PlansPage />} />
          <Route path="/plans/:planId" element={<PlanLayout />}>
            <Route index element={<PlanOverviewPage />} />
            <Route path="subjects" element={<SubjectsPage />} />
            <Route path="availability" element={<AvailabilityPage />} />
            <Route path="schedule" element={<SchedulePage />} />
            <Route path="progress" element={<ProgressPage />} />
            <Route path="ai-plan" element={<AIPlanPage />} />
            <Route path="practice" element={<PracticePage />} />
            <Route path="suggestions" element={<SuggestionsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}