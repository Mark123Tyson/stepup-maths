import React, { useEffect, useState } from 'react';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';
import { useAuth } from '../auth';

const Q = [
  ['helpful', 'StepUp Maths helps me understand maths better.'],
  ['easy', 'StepUp Maths is easy to use.'],
  ['tutor', 'The AI tutor\'s hints help me (skip if you have not used it).'],
];
const SCALE = ['Strongly disagree', 'Disagree', 'Not sure', 'Agree', 'Strongly agree'];

function Scale({ name, value, onChange }) {
  return (
    <div className="scale" role="radiogroup">
      {SCALE.map((label, i) => (
        <label key={label} className={`scale-opt${value === i + 1 ? ' on' : ''}`}>
          <input type="radio" name={name} checked={value === i + 1} onChange={() => onChange(i + 1)} />
          <b>{i + 1}</b><span>{label}</span>
        </label>
      ))}
    </div>
  );
}

function StudentFeedback() {
  const { user } = useAuth();
  const [v, setV] = useState({ helpful: 0, easy: 0, tutor: 0, comment: '' });
  const [state, setState] = useState(null);
  const send = async (e) => {
    e.preventDefault();
    if (!v.helpful || !v.easy) { setState({ err: true, text: 'Please answer the first two questions.' }); return; }
    setState({ busy: true });
    const { error } = await supabase.from('feedback').insert({ user_id: user.id, helpful: v.helpful, easy: v.easy, tutor: v.tutor || null, comment: v.comment.trim() || null });
    setState(error ? { err: true, text: error.message } : { done: true });
  };
  if (state?.done) return <Shell><section className="card intro-card"><p className="eyebrow">Thank you</p><h2>Your feedback was sent</h2><p className="muted">It helps improve StepUp Maths for every first-year student. You can send more feedback at any time.</p><button className="btn btn-ghost" onClick={() => { setV({ helpful: 0, easy: 0, tutor: 0, comment: '' }); setState(null); }}>Give more feedback</button></section></Shell>;
  return (
    <Shell>
      <form className="card form feedback-form" onSubmit={send}>
        <p className="muted">Three quick questions about the pilot. Your answers are linked to your Student ID, not your name.</p>
        <p className="small scale-hint">1 = strongly disagree, 5 = strongly agree.</p>
        {Q.map(([k, q]) => (<fieldset key={k} className="choice"><legend>{q}</legend><Scale name={k} value={v[k]} onChange={(n) => setV({ ...v, [k]: n })} /></fieldset>))}
        <label>Anything else? What should we fix or add?<textarea rows={4} maxLength={1500} value={v.comment} onChange={(e) => setV({ ...v, comment: e.target.value })} /></label>
        {state?.err && <p className="note err">{state.text}</p>}
        <button className="btn btn-primary" disabled={state?.busy}>{state?.busy ? 'Sending…' : 'Send feedback'}</button>
      </form>
    </Shell>
  );
}

function FeedbackSummary() {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    supabase.from('feedback').select('*, profiles(student_code)').order('created_at', { ascending: false }).then(({ data }) => setRows(data || []));
  }, []);
  if (!rows) return <Shell><p className="muted">Loading…</p></Shell>;
  const avg = (k) => { const xs = rows.map((r) => r[k]).filter(Boolean); return xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '–'; };
  return (
    <Shell>
      <div className="stat-row">
        <div className="card stat"><p className="tag">HELPS UNDERSTANDING</p><p className="big">{avg('helpful')}<small> / 5</small></p></div>
        <div className="card stat"><p className="tag">EASY TO USE</p><p className="big">{avg('easy')}<small> / 5</small></p></div>
        <div className="card stat"><p className="tag">TUTOR HINTS HELP</p><p className="big">{avg('tutor')}<small> / 5</small></p></div>
      </div>
      <p className="small" style={{ margin: '0 0 16px' }}>{rows.length} response{rows.length === 1 ? '' : 's'}. 5 = strongly agree.</p>
      <div className="list-card">
        <div className="list-row list-head"><span className="col narrow">Student</span><span className="col narrow">Ratings</span><span className="grow">Comment</span></div>
        {rows.length === 0 ? <p className="muted pad">No feedback yet.</p> : rows.map((r) => (
          <article key={r.id} className="list-row">
            <span className="col narrow small">{r.profiles?.student_code}</span>
            <span className="col narrow small">{r.helpful} · {r.easy} · {r.tutor ?? '–'}</span>
            <span className="grow">{r.comment || <span className="small">No comment</span>}</span>
          </article>
        ))}
      </div>
    </Shell>
  );
}

export default function Feedback() {
  const { profile } = useAuth();
  return profile?.role === 'admin' ? <FeedbackSummary /> : <StudentFeedback />;
}
