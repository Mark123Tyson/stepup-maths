import React from 'react';
import { Link } from 'react-router-dom';
import Shell from '../layout/Shell';
import { useAuth } from '../auth';
import { useClass } from '../lecturer';

// Colour for a mastery value: red-ish (low) through blue to gold (mastered)
const cell = (p) => {
  if (p === null || p === undefined) return { background: 'rgba(255,255,255,.04)', color: 'var(--dim)' };
  if (p >= 0.95) return { background: 'rgba(212,175,55,.85)', color: '#050b18' };
  if (p >= 0.6) return { background: 'rgba(37,99,235,.75)', color: '#fff' };
  if (p >= 0.4) return { background: 'rgba(37,99,235,.35)', color: '#fff' };
  return { background: 'rgba(230,57,70,.55)', color: '#fff' };
};

export default function Heatmap() {
  const { user } = useAuth();
  const { loading, students, concepts } = useClass(user.id);
  if (loading) return <Shell><p className="muted">Loading…</p></Shell>;
  const active = students.filter((s) => s.consent_at && !s.opted_out);
  const classAvg = (c) => {
    const vals = active.map((s) => s.mastery[c.id]).filter((v) => v !== undefined);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };
  const weakest = [...concepts].map((c) => ({ ...c, avg: classAvg(c), low: active.filter((s) => (s.mastery[c.id] ?? 1) < 0.4).length }))
    .filter((c) => c.avg !== null).sort((a, b) => a.avg - b.avg)[0];

  return (
    <Shell>
      <p className="lead">Each square is one student's mastery of one topic. A column with a lot of red is a topic worth re-teaching to the whole class.</p>
      {weakest && <section className="card check-card c-warn"><p className="tag">WEAKEST TOPIC ACROSS THE CLASS</p><h3>{weakest.name}</h3><p className="muted">Class average {Math.round(weakest.avg * 100)}%, with {weakest.low} student{weakest.low === 1 ? '' : 's'} below 40%.</p></section>}
      <div className="heat-wrap card">
        <table className="heat">
          <thead><tr><th>Student</th>{concepts.map((c) => <th key={c.id}><span>{c.name}</span></th>)}</tr></thead>
          <tbody>
            {active.map((s) => (
              <tr key={s.id}>
                <th><Link to={`/student/${s.id}`}>{s.name}</Link></th>
                {concepts.map((c) => { const p = s.mastery[c.id]; return <td key={c.id} style={cell(p)} title={`${s.name} · ${c.name}`}>{p === undefined ? '–' : Math.round(p * 100)}</td>; })}
              </tr>
            ))}
            <tr className="avg-row"><th>Class average</th>{concepts.map((c) => { const a = classAvg(c); return <td key={c.id} style={cell(a)}>{a === null ? '–' : Math.round(a * 100)}</td>; })}</tr>
          </tbody>
        </table>
      </div>
      <div className="legend">
        <span><i style={cell(0.2)} />Below 40%</span><span><i style={cell(0.5)} />40–59%</span><span><i style={cell(0.7)} />60–94%</span><span><i style={cell(0.96)} />Mastered</span><span><i style={cell(null)} />Not started</span>
      </div>
    </Shell>
  );
}
