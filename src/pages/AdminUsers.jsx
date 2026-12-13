import React, { useEffect, useState } from 'react';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';
import { useAuth } from '../auth';

export default function AdminUsers() {
  const { user } = useAuth();
  const [rows, setRows] = useState(null);
  const [modules, setModules] = useState([]);
  const load = async () => {
    const [{ data: p }, { data: m }] = await Promise.all([
      supabase.from('profiles').select('id, role, student_code, identities(full_name), lecturer_modules(module_id)').order('created_at'),
      supabase.from('modules').select('id, code'),
    ]);
    setRows(p || []); setModules(m || []);
  };
  useEffect(() => { load(); }, []);

  const setRole = async (id, role) => { await supabase.from('profiles').update({ role }).eq('id', id); load(); };
  const toggleTeach = async (id, moduleId, on) => {
    if (on) await supabase.from('lecturer_modules').insert({ lecturer_id: id, module_id: moduleId });
    else await supabase.from('lecturer_modules').delete().match({ lecturer_id: id, module_id: moduleId });
    load();
  };

  return (
    <Shell>
      <p className="lead">Give lecturers their role and link them to the modules they teach. Lecturers only see students in their own modules.</p>
      <div className="list-card">
        <div className="list-row list-head"><span className="grow">Person</span><span className="col">Role</span><span className="col">Teaches</span></div>
        {rows === null ? <p className="muted pad">Loading…</p> : rows.map((r) => (
          <article key={r.id} className="list-row">
            <div className="grow"><b>{r.identities?.full_name || 'Name not set'}</b><p className="small">{r.student_code}</p></div>
            <span className="col">
              <select value={r.role} disabled={r.id === user.id} onChange={(e) => setRole(r.id, e.target.value)} aria-label="Role">
                <option value="student">Student</option><option value="lecturer">Lecturer</option><option value="admin">Admin</option>
              </select>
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
