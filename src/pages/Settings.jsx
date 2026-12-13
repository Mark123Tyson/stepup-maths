import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';
import { useAuth } from '../auth';

export default function Settings() {
  const { profile, user, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [note, setNote] = useState(null);

  const erase = async () => {
    setBusy(true);
    const { error } = await supabase.rpc('delete_my_learning_data');
    setBusy(false); setConfirm('');
    setNote(error ? { err: true, text: error.message } : { text: 'Your learning data has been deleted. You can start again with the diagnostic whenever you like.' });
  };

  const toggle = async () => {
    setBusy(true);
    await supabase.from('profiles').update({ opted_out: !profile.opted_out }).eq('id', user.id);
    await refresh(); setBusy(false);
  };
  return (
    <Shell>
      <p className="lead">Your name, email and Student ID are on your <Link to="/profile">profile</Link>.</p>
      {profile?.role === 'student' && (
        <section className="card">
          <h3>Tracking and privacy</h3>
          <p>{profile.opted_out
            ? 'Tracking is off. You can still practise, but the app will not include you in early-warning checks or adapt to you.'
            : 'Tracking is on. Your answers and activity help the app suggest what to practise and let your lecturer offer support early.'}</p>
          <button type="button" className={`btn ${profile.opted_out ? 'btn-primary' : 'btn-ghost'}`} disabled={busy} onClick={toggle}>
            {profile.opted_out ? 'Turn tracking back on' : 'Stop tracking me'}
          </button>
        </section>
      )}
      {profile?.role === 'student' && (
        <section className="card">
          <h3>Your data</h3>
          <p className="muted">See exactly what StepUp Maths holds about you, or erase it. Read the <Link to="/privacy">privacy notice</Link> for details.</p>
          <Link to="/my-data" className="btn btn-ghost">View my data and download it as a PDF</Link>
          <div className="danger-zone">
            <p><b>Delete my learning data.</b> This erases all your answers, mastery scores, weekly checks, appeals and tutor counts. Your account stays so you can sign in. This cannot be undone.</p>
            <label className="form">Type DELETE to confirm<input value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
            <button type="button" className="btn btn-ghost danger" style={{ marginTop: 10 }} disabled={confirm !== 'DELETE' || busy} onClick={erase}>Delete my learning data</button>
          </div>
          {note && <p className={`note${note.err ? ' err' : ''}`} style={{ marginTop: 12 }}>{note.text}</p>}
        </section>
      )}
    </Shell>
  );
}
