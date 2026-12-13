import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';
import { useAuth } from '../auth';
import { useClass } from '../lecturer';

const WINDOW_DAYS = 7, THRESHOLD = 3;

// Students who keep pressing the tutor for direct answers: a sign they are stuck
export default function Alerts() {
  const { user } = useAuth();
  const { loading, students } = useClass(user.id);
  const [logs, setLogs] = useState(null);
  useEffect(() => {
    if (loading) return;
    const ids = students.map((s) => s.id);
    if (!ids.length) { setLogs([]); return; }
    const since = new Date(Date.now() - WINDOW_DAYS * 86400000).toISOString();
    supabase.from('tutor_log').select('user_id, messages, refusals, created_at, concepts(name)').in('user_id', ids).gte('created_at', since)
      .then(({ data }) => setLogs(data || []));
  }, [loading, students]);

  if (loading || !logs) return <Shell><p className="muted">Loading…</p></Shell>;
  const rows = students.map((s) => {
    const mine = logs.filter((l) => l.user_id === s.id);
    const topics = {};
    mine.filter((l) => l.refusals && l.concepts?.name).forEach((l) => { topics[l.concepts.name] = (topics[l.concepts.name] || 0) + 1; });
    return { ...s, msgs: mine.reduce((a, l) => a + l.messages, 0), pushes: mine.reduce((a, l) => a + l.refusals, 0), topics: Object.keys(topics) };
  }).filter((r) => r.msgs > 0).sort((a, b) => b.pushes - a.pushes);
  const alerts = rows.filter((r) => r.pushes >= THRESHOLD);

  return (
    <Shell>
      <p className="lead">An alert appears when a student asks the tutor for direct answers {THRESHOLD} or more times in {WINDOW_DAYS} days. It usually means they are stuck and would benefit from a person. Only counts are kept, never what students wrote.</p>
      {alerts.length === 0 ? <section className="card"><p className="muted">No support alerts this week.</p></section> : (
        <div className="appeal-grid">
          {alerts.map((r) => (
            <article key={r.id} className="card check-card c-warn appeal">
              <div className="section-head"><h3>{r.name}</h3><span className="status s-warn">{r.pushes} requests</span></div>
              <p className="muted">Asked the tutor for direct answers {r.pushes} times in the last {WINDOW_DAYS} days{r.topics.length ? `, mostly about ${r.topics.join(', ')}` : ''}.</p>
              <Link to={`/student/${r.id}`} className="btn btn-ghost sm">Open student</Link>
            </article>
          ))}
        </div>
      )}
      <div className="section-head" style={{ marginTop: 22 }}><h3>Tutor use this week</h3></div>
      <div className="list-card" style={{ marginTop: 12 }}>
        <div className="list-row list-head"><span className="grow">Student</span><span className="col narrow">Messages</span><span className="col narrow">Asked for answers</span></div>
        {rows.length === 0 ? <p className="muted pad">No one has used the tutor this week.</p> : rows.map((r) => (
          <Link key={r.id} to={`/student/${r.id}`} className="list-row row-link">
            <span className="grow"><b>{r.name}</b></span><span className="col narrow">{r.msgs}</span><span className="col narrow">{r.pushes}</span>
          </Link>
        ))}
      </div>
    </Shell>
  );
}
