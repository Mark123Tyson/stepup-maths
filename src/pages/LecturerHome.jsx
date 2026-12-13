import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';
import { useAuth } from '../auth';
import { RISK } from '../data';
import { useClass, LABEL_ORDER, SHORT, ago } from '../lecturer';

export default function LecturerHome() {
  const { user } = useAuth();
  const [tick, setTick] = useState(0);
  const { loading, modules, students } = useClass(user.id, tick);
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const run = async () => {
    setBusy(true); setMsg(null);
    const { data, error } = await supabase.rpc('run_risk_checks');
    setBusy(false);
    setMsg(error ? { err: true, text: error.message } : { text: `Checked ${data} student${data === 1 ? '' : 's'}.` });
    setTick((t) => t + 1);
  };

  if (loading) return <Shell><p className="muted">Loading…</p></Shell>;
  if (!modules.length) return <Shell><section className="card"><p className="muted">You are not linked to a module yet. Ask the administrator to add you on the People page.</p></section></Shell>;

  const label = (s) => (s.risk && !s.risk.withdrawn ? s.risk.label : s.risk?.withdrawn ? 'Safe' : null);
  const counts = Object.fromEntries(LABEL_ORDER.map((l) => [l, students.filter((s) => label(s) === l).length]));
  const sorted = [...students].sort((a, b) => (LABEL_ORDER.indexOf(label(a)) + 1 || 9) - (LABEL_ORDER.indexOf(label(b)) + 1 || 9));
  const shown = filter === 'all' ? sorted : sorted.filter((s) => label(s) === filter);
  const lastRun = students.map((s) => s.risk?.created_at).filter(Boolean).sort().at(-1);

  return (
    <Shell>
      <div className="topic-bar">
        <p className="lead" style={{ margin: 0 }}>Teaching {modules.map((m) => `${m.modules.code} · ${m.modules.name}`).join(', ')}. Checks run every Monday morning{lastRun ? `; last run ${ago(lastRun).toLowerCase()}` : ''}. The app only suggests; you decide how to support each student.</p>
        <button className="btn btn-primary" onClick={run} disabled={busy}>{busy ? 'Checking…' : 'Run check now'}</button>
      </div>
      {msg && <p className={`note${msg.err ? ' err' : ''}`} style={{ marginBottom: 14 }}>{msg.text}</p>}

      <div className="count-row">
        <button className={`count-card ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}><span className="big">{students.length}</span><span>All students</span></button>
        {LABEL_ORDER.map((l) => (
          <button key={l} className={`count-card c-${RISK[l].cls} ${filter === l ? 'on' : ''}`} onClick={() => setFilter(l)}>
            <span className="big">{counts[l]}</span><span>{SHORT[l]}</span>
          </button>
        ))}
      </div>

      <div className="list-card">
        <div className="list-row list-head"><span className="grow">Student</span><span className="col">Latest check</span><span className="col wide">Main reason</span><span className="col narrow">Last active</span></div>
        {shown.length === 0 ? <p className="muted pad">No students here.</p> : shown.map((s) => {
          const l = label(s);
          return (
            <Link key={s.id} to={`/student/${s.id}`} className="list-row row-link">
              <div className="grow"><b>{s.name}</b><p className="small">{s.student_code}{s.opted_out && ' · tracking off'}{!s.consent_at && ' · not started'}</p></div>
              <span className="col">{l ? <span className={`status s-${RISK[l].cls}`}>{SHORT[l]}{s.risk?.withdrawn && ' (appeal)'}</span> : <span className="status s-neutral">Not checked yet</span>}</span>
              <span className="col wide small">{s.risk && !s.risk.withdrawn ? s.risk.reasons?.[0] : '—'}</span>
              <span className="col narrow small">{ago(s.lastActive)}</span>
            </Link>
          );
        })}
      </div>
    </Shell>
  );
}
