import React, { useEffect, useState } from 'react';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';
import { useAuth } from '../auth';

const STAFF_LINK = `${window.location.origin}/staff`;

export default function AdminUsers() {
  const { user } = useAuth();
  const [rows, setRows] = useState(null);
  const [modules, setModules] = useState([]);
  const [invites, setInvites] = useState([]);
  const [form, setForm] = useState({ email: '', module_id: '' });
  const [msg, setMsg] = useState(null);
  const [copied, setCopied] = useState(false);

  const load = async () => {
    const [{ data: p }, { data: m }, { data: inv }] = await Promise.all([
      supabase.from('profiles').select('id, role, student_code, identities(full_name), lecturer_modules(module_id)').order('created_at'),
      supabase.from('modules').select('id, code, name').order('code'),
      supabase.from('staff_invites').select('id, email, module_id, accepted_at, created_at, modules(code)').order('created_at', { ascending: false }),
    ]);
    setRows(p || []); setModules(m || []); setInvites(inv || []);
    setForm((f) => ({ ...f, module_id: f.module_id || m?.[0]?.id || '' }));
  };
  useEffect(() => { load(); }, []);

  const invite = async (e) => {
    e.preventDefault(); setMsg(null);
    const email = form.email.trim().toLowerCase();
    const { error } = await supabase.from('staff_invites').insert({ email, module_id: form.module_id, invited_by: user.id });
    if (error) setMsg({ err: true, text: error.code === '23505' ? 'That email is already on the invite list.' : error.message });
    else { setMsg({ text: `Invited ${email}. Send them the staff link below.` }); setForm({ ...form, email: '' }); load(); }
  };
  const removeInvite = async (id) => { await supabase.from('staff_invites').delete().eq('id', id); load(); };
  const setRole = async (id, role) => { await supabase.from('profiles').update({ role }).eq('id', id); load(); };
  const toggleTeach = async (id, moduleId, on) => {
    if (on) await supabase.from('lecturer_modules').insert({ lecturer_id: id, module_id: moduleId });
    else await supabase.from('lecturer_modules').delete().match({ lecturer_id: id, module_id: moduleId });
    load();
  };
  const copy = async () => { try { await navigator.clipboard.writeText(STAFF_LINK); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ } };

  const label = { student: 'Student', lecturer: 'Lecturer', admin: 'Main admin' };

  return (
    <Shell>
      <section className="card">
        <h3>Invite a lecturer</h3>
        <p className="muted">Add the lecturer's email and their module, then send them the staff link. When they sign up or sign in there with that email, their account becomes a lecturer account for that module. Everyone else who signs up is a student.</p>
        <form className="invite-form" onSubmit={invite}>
          <input type="email" placeholder="lecturer@vu.ac.ug" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required aria-label="Lecturer's email" />
          <select value={form.module_id} onChange={(e) => setForm({ ...form, module_id: e.target.value })} aria-label="Module">
            {modules.map((m) => <option key={m.id} value={m.id}>{m.code} · {m.name}</option>)}
          </select>
          <button className="btn btn-primary">Invite</button>
        </form>
        {msg && <p className={`note${msg.err ? ' err' : ''}`} style={{ marginTop: 12 }}>{msg.text}</p>}
        <div className="staff-link">
          <span className="small">Staff link</span>
          <code>{STAFF_LINK}</code>
          <button type="button" className="btn btn-ghost sm" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        </div>
        {invites.length > 0 && (
          <div className="invite-list">
            {invites.map((i) => (
              <div key={i.id} className="invite-row">
                <span className="grow"><b>{i.email}</b><span className="small"> · {i.modules?.code}</span></span>
                {i.accepted_at
                  ? <span className="status s-good">Joined {new Date(i.accepted_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                  : <span className="status s-neutral">Waiting to sign up</span>}
                {!i.accepted_at && <button type="button" className="btn btn-ghost sm danger" onClick={() => removeInvite(i.id)}>Remove</button>}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="section-head"><h3>Everyone</h3></div>
      <p className="muted sub">Change a lecturer back to a student here to remove their access, or tick the modules a lecturer teaches.</p>
      <div className="list-card">
        <div className="list-row list-head"><span className="grow">Person</span><span className="col">Role</span><span className="col">Teaches</span></div>
        {rows === null ? <p className="muted pad">Loading…</p> : rows.map((r) => (
          <article key={r.id} className="list-row">
            <div className="grow"><b>{r.identities?.full_name || 'Name not set'}</b><p className="small">{r.role === 'student' ? r.student_code : label[r.role]}</p></div>
            <span className="col">
              {r.role === 'admin' ? <span className="status s-warn">Main admin</span> : (
                <select value={r.role} onChange={(e) => setRole(r.id, e.target.value)} aria-label="Role">
                  <option value="student">Student</option><option value="lecturer">Lecturer</option>
                </select>
              )}
            </span>
            <span className="col">
              {r.role === 'lecturer' ? modules.map((m) => {
                const on = r.lecturer_modules.some((x) => x.module_id === m.id);
                return <label key={m.id} className="small check"><input type="checkbox" checked={on} onChange={() => toggleTeach(r.id, m.id, !on)} /> {m.code}</label>;
              }) : '—'}
            </span>
          </article>
        ))}
      </div>
    </Shell>
  );
}
