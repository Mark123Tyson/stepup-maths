import React, { useState } from 'react';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';
import { useAuth, displayName } from '../auth';

export default function Settings() {
  const { profile, identity, user, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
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
    </Shell>
  );
}
