import React, { useEffect, useState } from 'react';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';
import { RISK } from '../data';
import { SHORT } from '../lecturer';

export default function Appeals() {
  const [list, setList] = useState(null);
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState(null);
  const load = () => supabase.from('appeals')
    .select('*, profiles!appeals_user_id_fkey(student_code, identities(full_name)), risk_scores(label, reasons, created_at)')
    .order('created_at', { ascending: false }).then(({ data }) => setList(data || []));
  useEffect(() => { load(); }, []);

  const decide = async (a, accept) => {
    setBusy(a.id);
    await supabase.rpc('decide_appeal', { appeal: a.id, accept, note: notes[a.id] || '' });
    setBusy(null); load();
  };
  if (!list) return <Shell><p className="muted">Loading…</p></Shell>;
  const open = list.filter((a) => !a.decision), done = list.filter((a) => a.decision);

  const card = (a) => (
    <article key={a.id} className="card appeal">
      <div className="section-head">
        <h3>{a.profiles?.identities?.full_name || a.profiles?.student_code}</h3>
        {a.risk_scores && <span className={`status s-${RISK[a.risk_scores.label].cls}`}>{SHORT[a.risk_scores.label]}</span>}
      </div>
      <p className="small">Check of {a.risk_scores && new Date(a.risk_scores.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · appealed {new Date(a.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
      {a.risk_scores?.reasons?.length > 0 && <ul className="reasons">{a.risk_scores.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
      <blockquote>{a.reason}</blockquote>
      {a.decision ? (
        <p className="small">You {a.decision} this appeal{a.decision_note ? `: "${a.decision_note}"` : '.'}</p>
      ) : (
        <>
          <label className="form"><span className="small">Note to the student (optional)</span><textarea rows={2} value={notes[a.id] || ''} onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })} /></label>
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn btn-primary sm" disabled={busy === a.id} onClick={() => decide(a, true)}>Accept and withdraw the check</button>
            <button className="btn btn-ghost sm" disabled={busy === a.id} onClick={() => decide(a, false)}>Keep the check</button>
          </div>
        </>
      )}
    </article>
  );

  return (
    <Shell>
      <p className="lead">Students can appeal a check they think is wrong. Accepting withdraws it, so it no longer shows for them or in your overview.</p>
      <div className="section-head"><h3>Waiting for you ({open.length})</h3></div>
      {open.length === 0 ? <p className="muted sub">No open appeals.</p> : <div className="appeal-grid">{open.map(card)}</div>}
      {done.length > 0 && <><div className="section-head" style={{ marginTop: 20 }}><h3>Decided</h3></div><div className="appeal-grid">{done.map(card)}</div></>}
    </Shell>
  );
}
