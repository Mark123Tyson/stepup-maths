import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Shell from '../layout/Shell';
import Icon from '../Icon';
import { supabase } from '../supabase';
import { useAuth } from '../auth';
import { useConcepts } from '../data';

const ERRORS = {
  not_configured: 'The tutor is being set up and will be available soon.',
  daily_limit: 'You have reached today\'s limit of 40 tutor messages. It resets within 24 hours; keep practising in the meantime.',
  busy: 'The tutor took too long to answer. Please try again; shorter questions get faster replies.',
  too_long: 'That message is too long. Try asking about one step at a time.',
};
const STARTERS = ['I don\'t understand how to divide fractions', 'How do I start factorising x^2 + 5x + 6?', 'Why is 5^0 equal to 1?', 'Can you check my working for 3x + 7 = 22?'];

// Conversations live only in this page; nothing you type is saved.
export default function Tutor() {
  const { profile } = useAuth();
  const { concepts } = useConcepts(profile);
  const [params] = useSearchParams();
  const [topic, setTopic] = useState(params.get('concept') || '');
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [slow, setSlow] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, busy]);

  const send = async (t) => {
    const q = (t ?? text).trim();
    if (!q || busy) return;
    const next = [...msgs, { role: 'user', text: q }];
    setMsgs(next); setText(''); setBusy(true); setErr(null); setSlow(false);
    const timer = setTimeout(() => setSlow(true), 8000);
    const { data, error } = await supabase.functions.invoke('tutor', { body: { messages: next, concept_id: topic || null } });
    clearTimeout(timer); setBusy(false); setSlow(false);
    if (error) {
      let code = 'tutor_unavailable';
      try { code = (await error.context.json()).error || code; } catch { /* keep default */ }
      setErr(ERRORS[code] || 'The tutor could not answer just now. Please try again.');
      return;
    }
    setMsgs([...next, { role: 'tutor', text: data.reply }]);
  };

  return (
    <Shell>
      <div className="tutor-layout">
        <section className="card chat">
          <div className="chat-head">
            <span className="next-icon"><Icon name="spark" /></span>
            <div className="grow"><b>Maths tutor</b><p className="small">Hints and questions, not answers. Nothing you type here is saved.</p></div>
            <select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic">
              <option value="">Any topic</option>
              {concepts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="chat-body" aria-live="polite">
            {msgs.length === 0 && (
              <div className="chat-empty">
                <p className="muted">Ask about a step you are stuck on. The tutor will guide you to the answer yourself.</p>
                <div className="starters">{STARTERS.map((s) => <button key={s} className="pill" onClick={() => send(s)}>{s}</button>)}</div>
              </div>
            )}
            {msgs.map((m, i) => <div key={i} className={`bubble ${m.role}`}>{m.text}</div>)}
            {busy && <div className="bubble tutor typing"><span /><span /><span /></div>}
            {busy && slow && <p className="small">Still thinking about your question…</p>}
            {err && <p className="note err">{err}</p>}
            <div ref={end} />
          </div>
          <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <textarea rows={1} value={text} maxLength={1500} placeholder="Type your question…" onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
            <button className="btn btn-primary" disabled={busy || !text.trim()} aria-label="Send"><Icon name="arrow" size={18} /></button>
          </form>
        </section>
        <aside className="card tips">
          <h3>Getting the most from the tutor</h3>
          <ul className="reasons">
            <li>Say what you have tried so far, even if it is wrong.</li>
            <li>Ask about one step at a time.</li>
            <li>Write powers as x^2 and roots as sqrt(5).</li>
            <li>It will not give final answers to your questions, but it will check your own working.</li>
          </ul>
          <p className="small">Your lecturer only sees how often you use the tutor, never what you write.</p>
        </aside>
      </div>
    </Shell>
  );
}
