import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';
import { useAuth } from '../auth';
import { RISK, conceptStatus } from '../data';
import { useClass, SHORT, ago } from '../lecturer';

const ACTIONS = ['Talked in class', 'Office-hours meeting', 'Sent a message', 'Shared extra resources', 'Referred to peer tutor', 'Other'];

export default function StudentDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { loading, students, concepts } = useClass(user.id);
  const [history, setHistory] = useState([]);
  const [notes, setNotes] = useState([]);
  const [form, setForm] = useState({ action: ACTIONS[0], outcome: '' });
  const [busy, setBusy] = useState(false);

  const loadNotes = () => supabase.from('interventions').select('*').eq('student_id', id).order('created_at', { ascending: false }).then(({ data }) => setNotes(data || []));
  useEffect(() => {
    supabase.from('risk_scores').select('*').eq('user_id', id).order('created_at', { ascending: false }).limit(8).then(({ data }) => setHistory(data || []));
    loadNotes();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Shell><p className="muted">Loading…</p></Shell>;
  const s = students.find((x) => x.id === id);
  if (!s) return <Shell><section className="card"><p className="muted">This student is not in your modules.</p><Link to="/">Back to class overview</Link></section></Shell>;

  const add = async (e) => {
    e.preventDefault(); setBusy(true);
    await supabase.from('interventions').insert({ student_id: id, lecturer_id: user.id, action: form.action, outcome: form.outcome.trim() || null });
    setBusy(false); setForm({ action: ACTIONS[0], outcome: '' }); loadNotes();
  };
  const r = s.risk;

  return (
    <Shell title={s.name} crumbs={["Class Overview"]}>
      <div className="detail-grid">
        <div>
          <section className={`card check-card c-${r && !r.withdrawn ? RISK[r.label].cls : 'neutral'}`}>
            <p className="tag">LATEST CHECK{r && ` · ${new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`}</p>
            {!r ? <p className="muted">Not checked yet. Use "Run check now" on the class overview.</p> : r.withdrawn ? <h3>Withdrawn after appeal</h3> : (
              <><h3>{r.label}</h3><ul className="reasons">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul></>
            )}
            <p className="small">{s.student_code} · {s.answers} answer{s.answers === 1 ? '' : 's'} · last active {ago(s.lastActive).toLowerCase()}</p>
          </section>

          <section className="card">
            <h3>Mastery by topic</h3>
            <div className="summary-list">
              {concepts.filter((c) => c.module_id === s.module_id).map((c) => {
                const p = s.mastery[c.id] ?? null; const st = conceptStatus(p);
                return (
                  <div key={c.id} className="summary-row">
                    <span className="grow">{c.name}</span>
                    <span className={`status s-${st.cls}`}>{p === null ? st.label : `${Math.round(p * 100)}%`}</span>
                    <div className="bar thin"><span style={{ width: `${Math.round((p ?? 0) * 100)}%` }} /></div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card">
            <h3>Check history</h3>
            {history.length === 0 ? <p className="muted">None yet.</p> : (
              <ul className="history">{history.map((h) => (
                <li key={h.id}><span className="small">{new Date(h.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                  <span className={`status s-${RISK[h.label].cls}`}>{SHORT[h.label]}</span>{h.withdrawn && <span className="small">withdrawn</span>}</li>
              ))}</ul>
            )}
          </section>
        </div>

        <aside>
          <form className="card form" onSubmit={add}>
            <h3>Record support given</h3>
            <label>What you did
              <select value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value })}>{ACTIONS.map((a) => <option key={a}>{a}</option>)}</select>
            </label>
            <label>Notes (optional)<textarea rows={3} value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })} placeholder="What you agreed, or how it went" /></label>
            <button className="btn btn-primary" disabled={busy}>Save</button>
          </form>
          <section className="card">
            <h3>Support so far</h3>
            {notes.length === 0 ? <p className="muted">Nothing recorded yet.</p> : (
              <ul className="history">{notes.map((n) => (
                <li key={n.id} className="note-item"><b>{n.action}</b><span className="small">{new Date(n.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>{n.outcome && <p className="muted">{n.outcome}</p>}</li>
              ))}</ul>
            )}
          </section>
        </aside>
      </div>
    </Shell>
  );
}
