import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Shell from '../layout/Shell';
import Icon from '../Icon';
import { supabase } from '../supabase';
import { useAuth, displayName } from '../auth';
import { MASTERED } from '../data';
import AccountSettings from '../components/AccountSettings';
import { useLocation } from 'react-router-dom';

const ROLE = { student: 'Student', lecturer: 'Lecturer', admin: 'Administrator' };

export default function Profile() {
  const { profile, identity, user, refresh, signOut } = useAuth();
  const name = displayName(identity, user);
  const [editing, setEditing] = useState(false);
  const [newName, setNewName] = useState({ first: identity?.first_name || '', last: identity?.last_name || '' });
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState(null);
  const [teaches, setTeaches] = useState([]);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === '#settings') setTimeout(() => document.getElementById('settings')?.scrollIntoView({ behavior: 'smooth' }), 150);
  }, [hash]);

  useEffect(() => {
    if (profile.role === 'student') {
      Promise.all([
        supabase.from('attempts').select('correct').eq('user_id', user.id),
        supabase.from('mastery').select('p_known').eq('user_id', user.id),
      ]).then(([a, m]) => setStats({
        answers: (a.data || []).length,
        correct: (a.data || []).filter((x) => x.correct).length,
        mastered: (m.data || []).filter((x) => x.p_known >= MASTERED).length,
      }));
    } else if (profile.role === 'lecturer') {
      supabase.from('lecturer_modules').select('modules(code, name)').eq('lecturer_id', user.id).then(({ data }) => setTeaches(data || []));
    }
  }, [profile.role, user.id]);

  const saveName = async (e) => {
    e.preventDefault(); setBusy(true);
    await supabase.from('identities').update({ first_name: newName.first.trim(), last_name: newName.last.trim() }).eq('user_id', user.id);
    await refresh(); setBusy(false); setEditing(false);
  };

  return (
    <Shell>
      <section className="card profile-hero">
        <span className="avatar big" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
        <div className="grow">
          {editing ? (
            <form className="name-edit" onSubmit={saveName}>
              <input value={newName.first} onChange={(e) => setNewName({ ...newName, first: e.target.value })} required maxLength={40} placeholder="First name" aria-label="First name" autoFocus />
              <input value={newName.last} onChange={(e) => setNewName({ ...newName, last: e.target.value })} required maxLength={40} placeholder="Last name" aria-label="Last name" />
              <button className="btn btn-primary sm" disabled={busy}>Save</button>
              <button type="button" className="btn btn-ghost sm" onClick={() => { setEditing(false); setNewName({ first: identity?.first_name || '', last: identity?.last_name || '' }); }}>Cancel</button>
            </form>
          ) : (
            <h2>{name} <button type="button" className="icon-btn" onClick={() => setEditing(true)}><Icon name="pencil" size={14} />Edit name</button></h2>
          )}
          <p className="muted">{ROLE[profile.role]}{profile.student_code && profile.role === 'student' ? ` · ${profile.student_code}` : ''}</p>
        </div>
      </section>

      <div className="profile-grid">
        <section className="card">
          <h3>Details</h3>
          <dl className="facts one-col">
            <div><dt>Email</dt><dd>{user.email}</dd></div>
            {profile.role === 'student' && <div><dt>Student ID</dt><dd>{profile.student_code}</dd></div>}
            {profile.role === 'student' && <div><dt>Module</dt><dd>{profile.modules ? `${profile.modules.code} · ${profile.modules.name}` : 'Not chosen'}</dd></div>}
            {profile.role === 'lecturer' && <div><dt>Teaching</dt><dd>{teaches.length ? teaches.map((t) => `${t.modules.code} · ${t.modules.name}`).join(', ') : 'No module linked yet'}</dd></div>}
            {(profile.created_at || user.created_at) && <div><dt>Joined</dt><dd>{new Date(profile.created_at || user.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div>}
            {profile.role === 'student' && <div><dt>Consent given</dt><dd>{profile.consent_at ? new Date(profile.consent_at).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Not yet'}</dd></div>}
            {profile.role === 'student' && <div><dt>Tracking</dt><dd>{profile.opted_out ? 'Off' : 'On'}</dd></div>}
          </dl>
        </section>

        {profile.role === 'student' && (
          <section className="card">
            <h3>My learning so far</h3>
            {!stats ? <p className="muted">Loading…</p> : (
              <div className="mini-stats">
                <div><b>{stats.answers}</b><span>questions answered</span></div>
                <div><b>{stats.answers ? Math.round((stats.correct / stats.answers) * 100) : 0}%</b><span>correct</span></div>
                <div><b>{stats.mastered}</b><span>topics mastered</span></div>
              </div>
            )}
            <div className="row" style={{ marginTop: 16 }}>
              <Link to="/my-data" className="btn btn-primary sm"><Icon name="download" size={16} />My data as PDF</Link>
              <Link to="/progress" className="btn btn-ghost sm">My progress</Link>
            </div>
          </section>
        )}
      </div>

      <div className="section-head" id="settings" style={{ marginTop: 26 }}><h3>Settings</h3></div>
      <AccountSettings />
      <div className="logout-row">
        <button type="button" className="btn btn-ghost danger" onClick={signOut}><Icon name="logout" size={18} />Log out</button>
      </div>
    </Shell>
  );
}
