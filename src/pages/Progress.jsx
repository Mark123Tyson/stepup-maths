import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';
import { useAuth } from '../auth';
import { useConcepts, conceptStatus } from '../data';

// Small line chart of mastery after each answer
function Trend({ points }) {
  const W = 260, H = 70, pad = 4;
  if (points.length < 2) return <p className="small">Answer a few more questions to see a trend.</p>;
  const x = (i) => pad + (i / (points.length - 1)) * (W - pad * 2);
  const y = (v) => H - pad - v * (H - pad * 2);
  const d = points.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="trend" role="img" aria-label={`Mastery from ${Math.round(points[0] * 100)}% to ${Math.round(points.at(-1) * 100)}%`}>
      <line x1={pad} x2={W - pad} y1={y(0.95)} y2={y(0.95)} className="trend-goal" />
      <path d={d} className="trend-line" />
      <circle cx={x(points.length - 1)} cy={y(points.at(-1))} r="4" className="trend-dot" />
    </svg>
  );
}

export default function ProgressPage() {
  const { profile } = useAuth();
  const { concepts, loading } = useConcepts(profile);
  const [attempts, setAttempts] = useState(null);
  useEffect(() => {
    supabase.from('attempts').select('concept_id, correct, p_after, created_at').eq('user_id', profile.id).order('created_at')
      .then(({ data }) => setAttempts(data || []));
  }, [profile.id]);

  if (loading || !attempts) return <Shell><p className="muted">Loading…</p></Shell>;
  const total = attempts.length, right = attempts.filter((a) => a.correct).length;
  const days = new Set(attempts.map((a) => a.created_at.slice(0, 10))).size;

  return (
    <Shell>
      <div className="stat-row">
        <div className="card stat"><p className="tag">QUESTIONS ANSWERED</p><p className="big">{total}</p></div>
        <div className="card stat"><p className="tag">CORRECT</p><p className="big">{total ? Math.round((right / total) * 100) : 0}<small>%</small></p></div>
        <div className="card stat"><p className="tag">DAYS PRACTISED</p><p className="big">{days}</p></div>
      </div>
      {total === 0 && <section className="card"><p className="muted">No answers yet. <Link to="/practice">Take the diagnostic</Link> to see your progress here.</p></section>}
      <div className="trend-grid">
        {concepts.map((c) => {
          const mine = attempts.filter((a) => a.concept_id === c.id);
          const pts = [c.p_init, ...mine.map((a) => a.p_after)];
          const st = conceptStatus(c.p);
          const last = mine.at(-1);
          return (
            <section key={c.id} className="card trend-card">
              <div className="section-head"><h3>{c.name}</h3><span className={`status s-${st.cls}`}>{st.label}</span></div>
              <p className="small">{mine.length} answered · {mine.filter((a) => a.correct).length} correct{last && ` · last ${new Date(last.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`}</p>
              {mine.length ? <Trend points={pts} /> : <p className="small">Not started yet.</p>}
              <Link to={`/practice?concept=${c.id}`} className="small">Practise this topic →</Link>
            </section>
          );
        })}
      </div>
      <p className="small">The dotted line is 95%, the point at which a topic counts as mastered.</p>
    </Shell>
  );
}
