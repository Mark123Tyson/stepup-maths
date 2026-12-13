import React, { useEffect, useState } from 'react';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';
import { useAuth } from '../auth';

const RISK_CLS = { 'Safe': 'good', 'Needs Practice': 'info', 'At Risk of Conceptual Struggle': 'warn', 'No recent data': 'neutral' };

// Students in the modules this lecturer teaches, with their latest risk label (risk scoring arrives in phase 3)
export default function LecturerHome() {
  const { user } = useAuth();
  const [rows, setRows] = useState(null);
  const [mods, setMods] = useState([]);

  useEffect(() => {
    (async () => {
      const { data: lm } = await supabase.from('lecturer_modules').select('module_id, modules(code, name)').eq('lecturer_id', user.id);
      setMods(lm || []);
      const ids = (lm || []).map((x) => x.module_id);
      if (!ids.length) { setRows([]); return; }
      const { data: students } = await supabase.from('profiles')
        .select('id, student_code, opted_out, identities(full_name), risk_scores(label, reasons, created_at)')
        .eq('role', 'student').in('module_id', ids)
        .order('created_at', { referencedTable: 'risk_scores', ascending: false });
      setRows(students || []);
    })();
  }, [user.id]);

  return (
    <Shell>
      <p className="lead">{mods.length ? `Teaching ${mods.map((m) => `${m.modules.code} · ${m.modules.name}`).join(', ')}.` : 'You are not linked to a module yet. Ask the administrator to add you.'} The app only suggests; you decide how to support each student.</p>
      <div className="list-card">
        <div className="list-row list-head"><span className="grow">Student</span><span className="col">Latest check</span><span className="col">Why</span></div>
        {rows === null ? <p className="muted pad">Loading…</p> : rows.length === 0 ? <p className="muted pad">No students yet.</p> : rows.map((s) => {
          const r = s.risk_scores?.[0];
          return (
            <article key={s.id} className="list-row">
              <div className="grow"><b>{s.identities?.full_name || 'Name not set'}</b><p className="small">{s.student_code}{s.opted_out && ' · tracking off'}</p></div>
              <span className="col">{r ? <span className={`status s-${RISK_CLS[r.label]}`}>{r.label}</span> : <span className="status s-neutral">Not checked yet</span>}</span>
              <span className="col small">{r ? r.reasons.slice(0, 2).join('; ') : '—'}</span>
            </article>
          );
        })}
      </div>
    </Shell>
  );
}
