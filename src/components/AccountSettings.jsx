import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabase';
import { useAuth } from '../auth';
import { THEMES, useTheme } from '../theme';

// Settings shown on My Profile: password for everyone; tracking and data controls for students
export default function AccountSettings() {
  const { profile, user, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ next: '', again: '' });
  const [pwMsg, setPwMsg] = useState(null);
  const [confirm, setConfirm] = useState('');
  const [note, setNote] = useState(null);
  const student = profile?.role === 'student';
  const [theme, setTheme] = useTheme();

  const changePassword = async (e) => {
    e.preventDefault(); setPwMsg(null);
    if (pw.next !== pw.again) { setPwMsg({ err: true, text: 'The two passwords do not match.' }); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw.next });
    setBusy(false);
    setPwMsg(error ? { err: true, text: error.message } : { text: 'Password changed. Use the new one next time you sign in.' });
    if (!error) setPw({ next: '', again: '' });
  };
  const toggle = async () => {
    setBusy(true);
    await supabase.from('profiles').update({ opted_out: !profile.opted_out }).eq('id', user.id);
    await refresh(); setBusy(false);
  };
  const erase = async () => {
    setBusy(true);
    const { error } = await supabase.rpc('delete_my_learning_data');
    setBusy(false); setConfirm('');
    setNote(error ? { err: true, text: error.message } : { text: 'Your learning data has been deleted. You can start again with the diagnostic whenever you like.' });
  };

  return (
    <div className="settings-grid">
      <section className="card wide">
        <h3>Appearance</h3>
        <p className="muted">Choose how StepUp Maths looks on this device.</p>
        <div className="theme-picker" role="radiogroup" aria-label="Appearance">
          {THEMES.map((t) => (
            <label key={t.id} className={`theme-opt${theme === t.id ? ' on' : ''}`}>
              <input type="radio" name="theme" checked={theme === t.id} onChange={() => setTheme(t.id)} />
              <span className="theme-swatch" aria-hidden="true"><i style={{ background: t.swatch[0] }} /><i style={{ background: t.swatch[1] }} /></span>
              <span>{t.label}<br /><small>{t.note}</small></span>
            </label>
          ))}
        </div>
      </section>
      <section className="card">
        <h3>Password</h3>
        <form className="form" onSubmit={changePassword}>
          <label>New password<input type="password" minLength={8} required autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></label>
          <label>Type it again<input type="password" minLength={8} required autoComplete="new-password" value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} /></label>
          <button className="btn btn-ghost" disabled={busy}>Change password</button>
          {pwMsg && <p className={`note${pwMsg.err ? ' err' : ''}`}>{pwMsg.text}</p>}
        </form>
      </section>

      {student && (
        <section className="card">
          <h3>Tracking</h3>
          <p className="muted">{profile.opted_out
            ? 'Tracking is off. You can still practise, but the app will not include you in weekly checks or adapt to you.'
            : 'Tracking is on. Your answers and activity help the app suggest what to practise and let your lecturer offer support early.'}</p>
          <button type="button" className={`btn ${profile.opted_out ? 'btn-primary' : 'btn-ghost'}`} disabled={busy} onClick={toggle}>
            {profile.opted_out ? 'Turn tracking back on' : 'Stop tracking me'}
          </button>
          <p className="small" style={{ marginTop: 12 }}>Read the <Link to="/privacy">privacy notice</Link> for what is recorded and why.</p>
        </section>
      )}

      {student && (
        <section className="card wide">
          <h3>Delete my learning data</h3>
          <div className="danger-zone" style={{ marginTop: 6 }}>
            <p>This erases all your answers, mastery scores, weekly checks, appeals and tutor counts. Your account stays so you can sign in. It cannot be undone, so you may want to <Link to="/my-data">download your data as a PDF</Link> first.</p>
            <label className="form">Type DELETE to confirm<input value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
            <button type="button" className="btn btn-ghost danger" style={{ marginTop: 10 }} disabled={confirm !== 'DELETE' || busy} onClick={erase}>Delete my learning data</button>
          </div>
          {note && <p className={`note${note.err ? ' err' : ''}`} style={{ marginTop: 12 }}>{note.text}</p>}
        </section>
      )}
    </div>
  );
}
