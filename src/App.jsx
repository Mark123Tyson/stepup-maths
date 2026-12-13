import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import AuthPage from './pages/AuthPage';
import Onboarding from './pages/Onboarding';
import StudentHome from './pages/StudentHome';
import Concepts from './pages/Concepts';
import Settings from './pages/Settings';
import LecturerHome from './pages/LecturerHome';
import AdminConcepts from './pages/AdminConcepts';
import AdminUsers from './pages/AdminUsers';
import Soon from './pages/Soon';
import Practice from './pages/Practice';
import ProgressPage from './pages/Progress';
import AdminQuestions from './pages/AdminQuestions';
import StudentDetail from './pages/StudentDetail';
import Heatmap from './pages/Heatmap';
import Appeals from './pages/Appeals';
import Tutor from './pages/Tutor';
import Alerts from './pages/Alerts';
import AdminExport from './pages/AdminExport';
import Feedback from './pages/Feedback';
import Privacy from './pages/Privacy';
import MyData from './pages/MyData';
import Profile from './pages/Profile';
import { useLocation } from 'react-router-dom';

export default function App() {
  const { session, profile, loading, error, signOut } = useAuth();
  const { pathname } = useLocation();
  if (session === undefined || loading) return <div className="splash"><img src="/icon.svg" alt="" width="56" height="56" /><p>Loading StepUp Maths…</p></div>;
  if (!session) return <AuthPage />;
  if (!profile) return <div className="splash"><img src="/icon.svg" alt="" width="56" height="56" /><p>Sorry, your account could not be loaded{error ? `: ${error}` : '.'}</p><button className="btn btn-ghost" onClick={signOut}>Sign out</button></div>;
  if (profile.role === 'student' && (!profile.consent_at || !profile.module_id)) {
    return pathname === '/privacy' ? <Privacy standalone /> : <Onboarding />;
  }

  const common = [<Route key="pr" path="/profile" element={<Profile />} />, <Route key="s" path="/settings" element={<Settings />} />, <Route key="p" path="/privacy" element={<Privacy />} />];
  if (profile.role === 'lecturer') {
    return (
      <Routes>
        <Route path="/" element={<LecturerHome />} />
        <Route path="/student/:id" element={<StudentDetail />} />
        <Route path="/heatmap" element={<Heatmap />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/appeals" element={<Appeals />} />
        {common}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    );
  }
  if (profile.role === 'admin') {
    return (
      <Routes>
        <Route path="/" element={<AdminConcepts />} />
        <Route path="/questions" element={<AdminQuestions />} />
        <Route path="/users" element={<AdminUsers />} />
        <Route path="/export" element={<AdminExport />} />
        <Route path="/feedback" element={<Feedback />} />
        {common}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route path="/" element={<StudentHome />} />
      <Route path="/concepts" element={<Concepts />} />
      <Route path="/practice" element={<Practice />} />
      <Route path="/progress" element={<ProgressPage />} />
      <Route path="/tutor" element={<Tutor />} />
      <Route path="/feedback" element={<Feedback />} />
      <Route path="/my-data" element={<MyData />} />
      {common}
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
