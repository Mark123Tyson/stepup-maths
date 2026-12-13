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

export default function App() {
  const { session, profile, loading, error, signOut } = useAuth();
  if (session === undefined || loading) return <div className="splash"><img src="/icon.svg" alt="" width="56" height="56" /><p>Loading StepUp Maths…</p></div>;
  if (!session) return <AuthPage />;
  if (!profile) return <div className="splash"><img src="/icon.svg" alt="" width="56" height="56" /><p>Sorry, your account could not be loaded{error ? `: ${error}` : '.'}</p><button className="btn btn-ghost" onClick={signOut}>Sign out</button></div>;
  if (profile.role === 'student' && (!profile.consent_at || !profile.module_id)) return <Onboarding />;

  const common = <Route path="/settings" element={<Settings />} />;
  if (profile.role === 'lecturer') {
    return (
      <Routes>
        <Route path="/" element={<LecturerHome />} />
        <Route path="/heatmap" element={<Soon phase={3} icon="layers" what="A grid of concepts against students, coloured by mastery, so you can reteach what most of the class missed." />} />
        <Route path="/alerts" element={<Soon phase={4} icon="alert" what="Support Alerts appear when a student keeps asking the tutor for direct answers, a sign they are stuck and may need you." />} />
        <Route path="/appeals" element={<Soon phase={3} icon="flag" what="Students can appeal an early-warning flag; you review and decide here." />} />
        {common}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    );
  }
  if (profile.role === 'admin') {
    return (
      <Routes>
        <Route path="/" element={<AdminConcepts />} />
        <Route path="/questions" element={<Soon phase={2} icon="book" what="Add questions and resources (videos, text guides, quizzes) for each concept." />} />
        <Route path="/users" element={<AdminUsers />} />
        {common}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route path="/" element={<StudentHome />} />
      <Route path="/concepts" element={<Concepts />} />
      <Route path="/practice" element={<Soon phase={2} icon="target" what="The diagnostic quiz and practice questions for each concept, with your mastery updating as you answer." />} />
      <Route path="/progress" element={<Soon phase={2} icon="progress" what="How your mastery of each concept has changed week by week." />} />
      <Route path="/tutor" element={<Soon phase={4} icon="chat" what="A Socratic AI tutor that answers with hints and questions, never final answers to graded work." />} />
      {common}
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
