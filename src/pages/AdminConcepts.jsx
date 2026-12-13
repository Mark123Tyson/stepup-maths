import React, { useEffect, useState } from 'react';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';

export default function AdminConcepts() {
  const [mods, setMods] = useState(null);
  useEffect(() => {
    supabase.from('modules').select('id, code, name, concepts(id, name, sort, prerequisites, questions(count))')
      .order('sort', { referencedTable: 'concepts' })
      .then(({ data }) => setMods(data || []));
  }, []);
  return (
    <Shell>
      {mods === null ? <p className="muted">Loading…</p> : mods.map((m) => {
        const byId = Object.fromEntries(m.concepts.map((c) => [c.id, c.name]));
        return (
          <section key={m.id} className="list-card">
            <div className="list-row list-head"><span className="grow">{m.code} · {m.name}</span><span className="col">Builds on</span><span className="col">Questions</span></div>
            {m.concepts.map((c) => (
              <article key={c.id} className="list-row">
                <b className="grow">{c.name}</b>
                <span className="col small">{c.prerequisites.map((p) => byId[p]).join(', ') || '—'}</span>
                <span className="col">{c.questions?.[0]?.count ?? 0}</span>
              </article>
            ))}
          </section>
        );
      })}
    </Shell>
  );
}
