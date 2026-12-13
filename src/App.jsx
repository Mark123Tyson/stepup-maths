import React, { Suspense, lazy, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, setupDone } from './auth';
import AuthPage from './pages/AuthPage';
import NeedsSetup from './components/NeedsSetup';

// Each screen is downloaded only when it is first opened, so the app starts quickly
const Onboarding = lazy(() => import('./pages/Onboarding'));
const StudentHome = lazy(() => import('./pages/StudentHome'));
const Concepts = lazy(() => import('./pages/Concepts'));
const Settings = lazy(() => import('./pages/Settings'));
const LecturerHome = lazy(() => import('./pages/LecturerHome'));
const AdminConcepts = lazy(() => import('./pages/AdminConcepts'));
const AdminUsers = lazy(() => import('./pages/AdminUsers'));
const Practice = lazy(() => import('./pages/Practice'));
const ProgressPage = lazy(() => import('./pages/Progress'));
const AdminQuestions = lazy(() => import('./pages/AdminQuestions'));
const StudentDetail = lazy(() => import('./pages/StudentDetail'));
const Heatmap = lazy(() => import('./pages/Heatmap'));
const Appeals = lazy(() => import('./pages/Appeals'));
const Tutor = lazy(() => import('./pages/Tutor'));
const Alerts = lazy(() => import('./pages/Alerts'));
const AdminExport = lazy(() => import('./pages/AdminExport'));
const Feedback = lazy(() => import('./pages/Feedback'));
const Privacy = lazy(() => import('./pages/Privacy'));
const MyData = lazy(() => import('./pages/MyData'));
const Profile = lazy(() => import('./pages/Profile'));

const Splash = ({ children }) => <div className="splash"><img src="/icon.svg" alt="" width="56" height="56" />{children}</div>;

export default function App() {
  const { session, user, profile, loading, error, signOut } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const skipKey = user ? `stepup-skip-setup-${user.id}` : '';
  const [skipped, setSkipped] = useState(() => { try { return !!skipKey && localStorage.getItem(skipKey) === '1'; } catch { return false; } });
  const skip = () => { try { localStorage.setItem(skipKey, '1'); } catch { /* ignore */ } setSkipped(true); navigate('/'); };

  if (session === undefined || loading) return <Splash><p>Loading StepUp Maths…</p></Splash>;
  if (!session) return <AuthPage staff={pathname === '/staff'} />;
  if (!profile) return <Splash><p>Sorry, your account could not be loaded{error ? `: ${error}` : '.'}</p><button className="btn btn-ghost" onClick={signOut}>Sign out</button></Splash>;

  const page = (el) => <Suspense fallback={<Splash><p>Loading…</p></Splash>}>{el}</Suspense>;

  // New students can finish setting up now, or look around first and finish later
  if (profile.role === 'student' && !setupDone(profile) && !skipped && pathname !== '/setup') {
    return page(pathname === '/privacy' ? <Privacy standalone /> : <Onboarding onSkip={skip} />);
  }

  const common = [
    <Route key="pr" path="/profile" element={<Profile />} />,
    <Route key="s" path="/settings" element={<Settings />} />,
    <Route key="p" path="/privacy" element={<Privacy />} />,
  ];
  let routes;
  if (profile.role === 'lecturer') {
    routes = (
      <Routes>
        <Route path="/" element={<LecturerHome />} />
        <Route path="/student/:id" element={<StudentDetail />} />
        <Route path="/heatmap" element={<Heatmap />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/appeals" element={<Appeals />} />
        <Route path="/questions" element={<AdminQuestions />} />
        {common}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    );
  } else if (profile.role === 'admin') {
    routes = (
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
  } else {
    const gated = (el, what) => <NeedsSetup what={what}>{el}</NeedsSetup>;
    routes = (
      <Routes>
        <Route path="/" element={<StudentHome />} />
        <Route path="/concepts" element={<Concepts />} />
        <Route path="/setup" element={setupDone(profile) ? <Navigate to="/" /> : <Onboarding onSkip={skip} />} />
        <Route path="/practice" element={gated(<Practice />, 'practise and take the diagnostic')} />
        <Route path="/progress" element={gated(<ProgressPage />, 'see your progress')} />
        <Route path="/tutor" element={gated(<Tutor />, 'use the AI tutor')} />
        <Route path="/feedback" element={gated(<Feedback />, 'give feedback')} />
        <Route path="/my-data" element={<MyData />} />
        {common}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    );
  }
  return page(routes);
}
