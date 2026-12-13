import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { download } from '../csv';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';
import { useAuth, displayName } from '../auth';

export default function Settings() {
  const { profile, identity, user, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [note, setNote] = useState(null);

  const exportMine = async () => {
    const q = (t, col = 'user_id') => supabase.from(t).select('*').eq(col, user.id);
    const [att, mas, risk, app, tut, sur, fb] = await Promise.all([q('attempts'), q('mastery'), q('risk_scores'), q('appeals'), q('tutor_log'), q('survey_responses'), q('feedback')]);
    const data = {
      exported_at: new Date().toISOString(), student_id: profile.student_code, name: identity?.full_name, email: user.email,
      consent_given: profile.consent_at, tracking_off: profile.opted_out,
      survey: sur.data, answers: att.data, mastery: mas.data, weekly_checks: risk.data, appeals: app.data, tutor_use_counts: tut.data, feedback: fb.data,
    };
    download(`my-stepup-data-${profile.student_code}.json`, JSON.stringify(data, null, 2), 'application/json');
  };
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
      <section className="card">
        <h3>My profile</h3>
        <dl className="facts">
          <div><dt>Name</dt><dd>{displayName(identity, user)}</dd></div>
          <div><dt>Email</dt><dd>{user?.email}</dd></div>
          <div><dt>Student ID</dt><dd>{profile?.student_code}</dd></div>
          <div><dt>Role</dt><dd style={{ textTransform: 'capitalize' }}>{profile?.role}</dd></div>
          <div><dt>Module</dt><dd>{profile?.modules ? `${profile.modules.code} · ${profile.modules.name}` : 'Not chosen'}</dd></div>
          <div><dt>Consent given</dt><dd>{profile?.consent_at ? new Date(profile.consent_at).toLocaleString('en-GB') : 'Not yet'}</dd></div>
        </dl>
      </section>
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
          <button type="button" className="btn btn-ghost" onClick={exportMine}>Download my data</button>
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
