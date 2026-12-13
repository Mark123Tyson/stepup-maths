import React from 'react';
import { Link } from 'react-router-dom';
import Shell from '../layout/Shell';
import { useAuth } from '../auth';
import { useConcepts, conceptStatus } from '../data';

export default function Concepts() {
  const { profile } = useAuth();
  const { concepts, loading } = useConcepts(profile);
  const byId = Object.fromEntries(concepts.map((c) => [c.id, c.name]));
  return (
    <Shell>
      <p className="lead">The topics in {profile?.modules?.name}, in learning order. Each one builds on the topics listed under "Builds on".</p>
      <div className="list-card">
        {loading ? <p className="muted pad">Loading…</p> : concepts.map((c, i) => {
          const st = conceptStatus(c.p);
          return (
            <article key={c.id} className="list-row">
              <span className="code-chip">C{String(i + 1).padStart(2, '0')}</span>
              <div className="grow">
                <b>{c.name}</b>
                <p className="muted">{c.description}</p>
                {c.prerequisites.length > 0 && <p className="small">Builds on: {c.prerequisites.map((p) => byId[p]).join(', ')}</p>}
              </div>
              <div className="row-end">
                <span className={`status s-${st.cls}`}>{st.label}</span>
                <div className="bar thin"><span style={{ width: `${Math.round((c.p ?? 0) * 100)}%` }} /></div>
                <Link to={`/practice?concept=${c.id}`} className="small">Practise →</Link>
              </div>
            </article>
          );
        })}
      </div>
    </Shell>
  );
}
