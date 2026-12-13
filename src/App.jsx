import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, setupDone } from './auth';
import AuthPage from './pages/AuthPage';
import NeedsSetup from './components/NeedsSetup';

// Each screen is its own small file. After the app opens, all screens are fetched quietly in the
// background so links open instantly. If a file has gone (the app was updated while open), reload
// once to pick up the new version instead of getting stuck.
const loaders = [];
function screen(load) {
  const safe = () => load().catch((err) => {
    try {
      if (!sessionStorage.getItem('stepup-reloaded')) { sessionStorage.setItem('stepup-reloaded', '1'); window.location.reload(); return new Promise(() => {}); }
    } catch { /* ignore */ }
    throw err;
  });
  loaders.push(safe);
  return lazy(safe);
}
function preloadScreens() {
  const go = () => loaders.forEach((l) => l().catch(() => {}));
  if ('requestIdleCallback' in window) window.requestIdleCallback(go, { timeout: 3000 }); else setTimeout(go, 1500);
}
const Onboarding = screen(() => import('./pages/Onboarding'));
const StudentHome = screen(() => import('./pages/StudentHome'));
const Concepts = screen(() => import('./pages/Concepts'));
const LecturerHome = screen(() => import('./pages/LecturerHome'));
const AdminConcepts = screen(() => import('./pages/AdminConcepts'));
const AdminUsers = screen(() => import('./pages/AdminUsers'));
const Practice = screen(() => import('./pages/Practice'));
const ProgressPage = screen(() => import('./pages/Progress'));
const AdminQuestions = screen(() => import('./pages/AdminQuestions'));
const StudentDetail = screen(() => import('./pages/StudentDetail'));
const Heatmap = screen(() => import('./pages/Heatmap'));
const Appeals = screen(() => import('./pages/Appeals'));
const Tutor = screen(() => import('./pages/Tutor'));
const Alerts = screen(() => import('./pages/Alerts'));
const AdminExport = screen(() => import('./pages/AdminExport'));
const Feedback = screen(() => import('./pages/Feedback'));
const Privacy = screen(() => import('./pages/Privacy'));
const MyData = screen(() => import('./pages/MyData'));
const Profile = screen(() => import('./pages/Profile'));

const Splash = ({ children }) => <div className="splash"><img src="/icon.svg" alt="" width="56" height="56" />{children}</div>;

export default function App() {
  const { session, user, profile, loading, error, signOut } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const skipKey = user ? `stepup-skip-setup-${user.id}` : '';
  const [skipped, setSkipped] = useState(() => { try { return !!skipKey && localStorage.getItem(skipKey) === '1'; } catch { return false; } });
  const skip = () => { try { localStorage.setItem(skipKey, '1'); } catch { /* ignore */ } setSkipped(true); navigate('/'); };

  useEffect(() => {
    if (!profile) return;
    preloadScreens();
    try { sessionStorage.removeItem('stepup-reloaded'); } catch { /* ignore */ }
  }, [profile?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (session === undefined || loading) return <Splash><p>Loading StepUp Maths…</p></Splash>;
  if (!session) return <AuthPage />;
  if (!profile) return <Splash><p>Sorry, your account could not be loaded{error ? `: ${error}` : '.'}</p><button className="btn btn-ghost" onClick={signOut}>Sign out</button></Splash>;

  const page = (el) => <Suspense fallback={<Splash><p>Loading…</p></Splash>}>{el}</Suspense>;

  // New students can finish setting up now, or look around first and finish later
  if (profile.role === 'student' && !setupDone(profile) && !skipped && pathname !== '/setup') {
    return page(pathname === '/privacy' ? <Privacy standalone /> : <Onboarding onSkip={skip} />);
  }

  const common = [
    <Route key="pr" path="/profile" element={<Profile />} />,
    <Route key="s" path="/settings" element={<Navigate to="/profile#settings" replace />} />,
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
