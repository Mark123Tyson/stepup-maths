import React, { useState } from 'react';
import { supabase } from '../supabase';

export default function AuthPage() {
  const [mode, setMode] = useState('signin');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const { email, password, name } = form;
    const { error, data } = mode === 'signin'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (error) setMsg({ err: true, text: error.message });
    else if (mode === 'signup' && !data.session) setMsg({ text: 'Check your email to confirm your account, then sign in.' });
  };

  return (
    <div className="auth">
      <section className="auth-art">
        <img src="/icon.svg" alt="" width="56" height="56" />
        <h1>StepUp Maths</h1>
        <p>Practice that finds the exact topic you are stuck on, and support before the exam, not after it.</p>
        <ul>
          <li>A short diagnostic to start</li>
          <li>Your next best step, every day</li>
          <li>A tutor that gives hints, not answers</li>
        </ul>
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
        </form>
      </section>
    </div>
  );
}
