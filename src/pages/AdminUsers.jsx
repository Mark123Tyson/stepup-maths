import React, { useEffect, useState } from 'react';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';
import { useAuth } from '../auth';

export default function AdminUsers() {
  const { user } = useAuth();
  const [rows, setRows] = useState(null);
  const [modules, setModules] = useState([]);
  const [invites, setInvites] = useState([]);
  const [form, setForm] = useState({ email: '', module_id: '' });
  const [msg, setMsg] = useState(null);
  const [many, setMany] = useState(false);
  const [bulk, setBulk] = useState('');
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');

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
    else { setMsg({ text: `Added ${email}. Let them know they can now create their account on StepUp Maths with that email.` }); setForm({ ...form, email: '' }); load(); }
  };
  // Pull every email address out of pasted text or an uploaded CSV/text file
  const emailsIn = (text) => [...new Set((text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []).map((x) => x.toLowerCase()))];
  const found = emailsIn(bulk);
  const addMany = async () => {
    if (!found.length) return;
    setBusy(true); setMsg(null);
    const rows = found.map((email) => ({ email, module_id: form.module_id, invited_by: user.id }));
    const { data, error } = await supabase.from('staff_invites').upsert(rows, { onConflict: 'email', ignoreDuplicates: true }).select('id');
    setBusy(false);
    if (error) { setMsg({ err: true, text: error.message }); return; }
    const added = data?.length || 0;
    setMsg({ text: `Added ${added} lecturer${added === 1 ? '' : 's'}${found.length - added ? `; ${found.length - added} already on the list were skipped` : ''}. They can now create their accounts with those emails.` });
    setBulk(''); load();
  };
  const readFile = async (e) => { const f = e.target.files?.[0]; if (f) setBulk(await f.text()); e.target.value = ''; };
  const removeInvite = async (id) => { await supabase.from('staff_invites').delete().eq('id', id); load(); };
  const setRole = async (id, role) => { await supabase.from('profiles').update({ role }).eq('id', id); load(); };
  const toggleTeach = async (id, moduleId, on) => {
    if (on) await supabase.from('lecturer_modules').insert({ lecturer_id: id, module_id: moduleId });
    else await supabase.from('lecturer_modules').delete().match({ lecturer_id: id, module_id: moduleId });
    load();
  };

  const label = { student: 'Student', lecturer: 'Lecturer', admin: 'Main admin' };

  return (
    <Shell>
      <section className="card">
        <h3>Add a lecturer</h3>
        <p className="muted">When a lecturer sends you their details (name, staff ID or card, and email), check them, then add their email and module here. When they create an account or sign in with that email on the normal StepUp Maths page, it becomes a lecturer account for that module automatically. Everyone else who signs up is a student.</p>
        <div className="mode-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={!many} className={!many ? 'on' : ''} onClick={() => setMany(false)}>One lecturer</button>
          <button type="button" role="tab" aria-selected={many} className={many ? 'on' : ''} onClick={() => setMany(true)}>Many at once</button>
        </div>
        {!many ? (
          <form className="invite-form" onSubmit={invite}>
            <input type="email" placeholder="Lecturer's email, e.g. name@vu.ac.ug" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required aria-label="Lecturer's email" />
            <select value={form.module_id} onChange={(e) => setForm({ ...form, module_id: e.target.value })} aria-label="Module">
            {modules.map((m) => <option key={m.id} value={m.id}>{m.code} · {m.name}</option>)}
            </select>
            <button className="btn btn-primary">Add lecturer</button>
          </form>
        ) : (
          <div className="bulk">
            <p className="small">Paste a list of emails (from Excel, a staff list or an email; any layout works), or upload a CSV or text file. Every email found is added for the module you choose.</p>
            <textarea rows={6} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'name1@vu.ac.ug\nname2@vu.ac.ug, name3@vu.ac.ug'} aria-label="Lecturer emails" />
            <div className="bulk-bar">
              <label className="btn btn-ghost sm file-btn">Upload CSV or text file<input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={readFile} /></label>
              <select value={form.module_id} onChange={(e) => setForm({ ...form, module_id: e.target.value })} aria-label="Module">
                {modules.map((m) => <option key={m.id} value={m.id}>{m.code} · {m.name}</option>)}
              </select>
              <button type="button" className="btn btn-primary" disabled={!found.length || busy} onClick={addMany}>
                {busy ? 'Adding…' : `Add ${found.length || ''} lecturer${found.length === 1 ? '' : 's'}`}
              </button>
            </div>
          </div>
        )}
        {msg && <p className={`note${msg.err ? ' err' : ''}`} style={{ marginTop: 12 }}>{msg.text}</p>}
        {invites.length > 0 && (
          <div className="invite-list">
            <div className="list-tools">
              <p className="small">{invites.length} on the list · {invites.filter((i) => i.accepted_at).length} joined</p>
              {invites.length > 8 && <input type="search" placeholder="Search emails" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search lecturer emails" />}
            </div>
            {invites.filter((i) => !q || i.email.includes(q.trim().toLowerCase())).slice(0, 200).map((i) => (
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
