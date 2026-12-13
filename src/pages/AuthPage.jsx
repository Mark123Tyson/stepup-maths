import React, { useEffect, useState } from 'react';
import { supabase } from '../supabase';

export default function AuthPage({ staff = false }) {
  const [mode, setMode] = useState('signin');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // Supabase's free email service allows only a few emails an hour across the whole app.
  // When that limit is hit, remember when it should clear and count down to it.
  const WAIT_KEY = 'stepup-email-wait-until';
  const [waitUntil, setWaitUntil] = useState(() => {
    try { const t = Number(localStorage.getItem(WAIT_KEY)); return t > Date.now() ? t : null; } catch { return null; }
  });
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!waitUntil) return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= waitUntil) { setWaitUntil(null); try { localStorage.removeItem(WAIT_KEY); } catch { /* ignore */ } }
    }, 15000);
    return () => clearInterval(id);
  }, [waitUntil]);
  const startWait = () => {
    const t = waitUntil && waitUntil > Date.now() ? waitUntil : Date.now() + 60 * 60 * 1000;
    setWaitUntil(t); setNow(Date.now());
    try { localStorage.setItem(WAIT_KEY, String(t)); } catch { /* ignore */ }
  };
  const minsLeft = waitUntil ? Math.max(1, Math.ceil((waitUntil - now) / 60000)) : 0;
  const clock = waitUntil ? new Date(waitUntil).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const { email, password, name } = form;
    const { error, data } = mode === 'signin'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: window.location.origin } });
    setBusy(false);
    const limited = error && (error.code === 'over_email_send_rate_limit' || error.status === 429 || /rate limit/i.test(error.message));
    if (limited) { startWait(); setMsg(null); }
    else if (error) setMsg({ err: true, text: error.message });
    else if (mode === 'signup' && !data.session) setMsg({ text: 'Check your email to confirm your account, then sign in.' });
  };

  return (
    <div className="auth">
      <section className="auth-art">
        <img src="/icon.svg" alt="" width="56" height="56" />
        {staff ? (
          <>
            <p className="eyebrow">Staff access</p>
            <h1>StepUp Maths for lecturers</h1>
            <p>Sign in or create your account with the email address the administrator invited. It becomes a lecturer account for your module automatically.</p>
            <ul>
              <li>See which students need support, and why</li>
              <li>Find the topics the class is missing</li>
              <li>Manage the question bank for your module</li>
            </ul>
            <p className="small" style={{ marginTop: 18 }}>Not invited yet? Ask the StepUp Maths administrator. Students should use the <a href="/">student sign-in</a>.</p>
          </>
        ) : (
          <>
            <h1>StepUp Maths</h1>
            <p>Practice that finds the exact topic you are stuck on, and support before the exam, not after it.</p>
            <ul>
              <li>A short diagnostic to start</li>
              <li>Your next best step, every day</li>
              <li>A tutor that gives hints, not answers</li>
            </ul>
          </>
        )}
      </section>
      <section className="auth-card">
        <div className="auth-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'on' : ''} onClick={() => setMode('signin')}>Sign in</button>
          <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => setMode('signup')}>Create account</button>
        </div>
        <form onSubmit={submit} className="form">
          {mode === 'signup' && <label>Full name<input value={form.name} onChange={set('name')} required autoComplete="name" /></label>}
          <label>Email<input type="email" value={form.email} onChange={set('email')} required autoComplete="email" /></label>
          <label>Password<input type="password" value={form.password} onChange={set('password')} required minLength={8}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} /></label>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}</button>
          {msg && <p className={`note${msg.err ? ' err' : ''}`}>{msg.text}</p>}
          {waitUntil && (
            <div className="note wait" role="status">
              <b>Email limit reached</b>
              <span>The app can only send a few sign-up emails an hour. Please try again in about <b>{minsLeft} minute{minsLeft === 1 ? '' : 's'}</b> (after {clock}). If you already have an account, you can still sign in now.</span>
            </div>
          )}
        </form>
      </section>
    </div>
  );
}
