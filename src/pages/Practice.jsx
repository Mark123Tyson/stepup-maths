import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Shell from '../layout/Shell';
import Icon from '../Icon';
import { supabase } from '../supabase';
import { useAuth } from '../auth';
import { useConcepts, useDiagnosticDone, nextConcept, shuffle, conceptStatus } from '../data';

const pct = (p) => `${Math.round((p ?? 0) * 100)}%`;

export default function Practice() {
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const { concepts, loading } = useConcepts(profile);
  const diagDone = useDiagnosticDone(profile?.id);
  const mode = params.get('mode') === 'diagnostic' || diagDone === false ? 'diagnostic' : 'practice';

  if (loading || diagDone === null) return <Shell><p className="muted">Loading…</p></Shell>;

  if (mode === 'diagnostic') return <Shell title="Diagnostic"><Diagnostic concepts={concepts} retake={diagDone} /></Shell>;

  const chosen = concepts.find((c) => c.id === params.get('concept')) || nextConcept(concepts) || concepts[0];
  return (
    <Shell>
      <div className="topic-bar">
        <label>Topic
          <select value={chosen?.id} onChange={(e) => setParams({ concept: e.target.value })}>
            {concepts.map((c) => <option key={c.id} value={c.id}>{c.name} · {conceptStatus(c.p).label}</option>)}
          </select>
        </label>
        <Link to="/practice?mode=diagnostic" className="small">Retake the diagnostic</Link>
      </div>
      {chosen && <Session key={chosen.id} concept={chosen} />}
    </Shell>
  );
}

// 12 questions: two per topic, an easier one then a harder one
function Diagnostic({ concepts, retake }) {
  const [qs, setQs] = useState(null);
  const [results, setResults] = useState([]);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    supabase.from('questions').select('id, concept_id, prompt, choices, difficulty').then(({ data }) => {
      const picked = concepts.flatMap((c) => {
        const mine = shuffle((data || []).filter((q) => q.concept_id === c.id));
        const easy = mine.find((q) => q.difficulty === 1) || mine[0];
        const hard = mine.find((q) => q.difficulty > 1 && q !== easy) || mine.find((q) => q !== easy);
        return [easy, hard].filter(Boolean);
      });
      setQs(picked);
    });
  }, [concepts]);

  if (!qs) return <p className="muted">Preparing your questions…</p>;
  if (!started) {
    return (
      <section className="card intro-card">
        <p className="eyebrow">{retake ? 'Retake' : 'Start here'}</p>
        <h2>The 10-minute diagnostic</h2>
        <p className="muted">{qs.length} questions, two from each topic. It is not a test and nobody marks it: it shows the app where you are, so it can suggest what to practise first. If you do not know an answer, pick the one that looks closest.</p>
        <button className="btn btn-primary" onClick={() => setStarted(true)}>Begin</button>
      </section>
    );
  }
  if (results.length === qs.length) return <DiagnosticSummary concepts={concepts} results={results} />;
  const q = qs[results.length];
  const c = concepts.find((x) => x.id === q.concept_id);
  return (
    <>
      <Progress n={results.length} total={qs.length} />
      <QuestionCard key={q.id} q={q} topic={c?.name} source="diagnostic" onDone={(r) => setResults([...results, { ...r, concept_id: q.concept_id }])} />
    </>
  );
}

function DiagnosticSummary({ concepts, results }) {
  const right = results.filter((r) => r.correct).length;
  const latest = {};
  results.forEach((r) => { if (r.p_known != null) latest[r.concept_id] = r.p_known; });
  const updated = concepts.map((c) => ({ ...c, p: latest[c.id] ?? c.p }));
  const next = nextConcept(updated);
  return (
    <section className="card intro-card">
      <p className="eyebrow">Diagnostic complete</p>
      <h2>{right} of {results.length} correct</h2>
      <div className="summary-list">
        {updated.map((c) => {
          const st = conceptStatus(c.p);
          return (
            <div key={c.id} className="summary-row">
              <span className="grow">{c.name}</span>
              <span className={`status s-${st.cls}`}>{st.label}</span>
              <div className="bar thin"><span style={{ width: pct(c.p) }} /></div>
            </div>
          );
        })}
      </div>
      <div className="row">
        {next && <a href={`/practice?concept=${next.id}`} className="btn btn-primary">Practise {next.name}</a>}
        <Link to="/" className="btn btn-ghost">Back to Home</Link>
      </div>
    </section>
  );
}

// Endless practice on one concept, avoiding repeats until all questions have been seen
function Session({ concept }) {
  const [pool, setPool] = useState(null);
  const [i, setI] = useState(0);
  const [p, setP] = useState(concept.p);
  const [score, setScore] = useState({ right: 0, total: 0 });
  useEffect(() => {
    supabase.from('questions').select('id, concept_id, prompt, choices, difficulty').eq('concept_id', concept.id)
      .then(({ data }) => setPool(shuffle(data || []).sort((a, b) => a.difficulty - b.difficulty)));
  }, [concept.id]);

  if (!pool) return <p className="muted">Loading questions…</p>;
  if (!pool.length) return <section className="card"><p className="muted">No questions for this topic yet.</p></section>;
  const q = pool[i % pool.length];
  const st = conceptStatus(p);
  return (
    <div className="practice-grid">
      <QuestionCard key={`${q.id}-${i}`} q={q} topic={concept.name} source="practice"
        onDone={(r) => { if (r.p_known != null) setP(r.p_known); setScore((s) => ({ right: s.right + (r.correct ? 1 : 0), total: s.total + 1 })); setI(i + 1); }} />
      <aside className="card mastery-card">
        <p className="tag">YOUR MASTERY</p>
        <p className="big">{pct(p)}</p>
        <div className="bar"><span style={{ width: pct(p) }} /></div>
        <span className={`status s-${st.cls}`}>{st.label}</span>
        <p className="small" style={{ marginTop: 12 }}>{score.total > 0 && <>This session: {score.right} of {score.total} correct.<br /></>}Mastery goes up with right answers, more for questions you are unlikely to guess, and down a little with wrong ones.</p>
      </aside>
    </div>
  );
}

function Progress({ n, total }) {
  return (
    <div className="q-progress">
      <span>Question {n + 1} of {total}</span>
      <div className="bar"><span style={{ width: `${(n / total) * 100}%` }} /></div>
    </div>
  );
}

// One question: pick an answer, the server marks it and returns the explanation
function QuestionCard({ q, topic, source, onDone }) {
  const choices = useMemo(() => shuffle(q.choices), [q]);
  const [picked, setPicked] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const t0 = useRef(Date.now());

  const submit = async () => {
    setBusy(true); setErr(null);
    const { data, error } = await supabase.rpc('answer_question', { q: q.id, chosen: picked, secs: Math.round((Date.now() - t0.current) / 1000), src: source });
    setBusy(false);
    if (error) setErr('Could not save your answer. Check your connection and try again.');
    else setResult(data);
  };

  return (
    <section className="card q-card">
      <p className="tag">{topic?.toUpperCase()} · {'●'.repeat(q.difficulty)}{'○'.repeat(3 - q.difficulty)}</p>
      <h3 className="q-prompt">{q.prompt}</h3>
      <div className="choices" role="radiogroup" aria-label="Answers">
        {choices.map((c) => {
          let cls = 'choice-btn';
          if (result) { if (c === result.answer) cls += ' right'; else if (c === picked) cls += ' wrong'; }
          else if (c === picked) cls += ' picked';
          return (
            <button key={c} type="button" role="radio" aria-checked={picked === c} className={cls} disabled={!!result} onClick={() => setPicked(c)}>{c}</button>
          );
        })}
      </div>
      {result && (
        <div className={`feedback ${result.correct ? 'ok' : 'no'}`}>
          <b>{result.correct ? 'Correct.' : `Not quite. The answer is ${result.answer}.`}</b>
          <p>{result.explanation}</p>
        </div>
      )}
      {err && <p className="note err">{err}</p>}
      <div className="row">
        {!result
          ? <button className="btn btn-primary" disabled={!picked || busy} onClick={submit}>{busy ? 'Checking…' : 'Check answer'}</button>
          : <button className="btn btn-primary" onClick={() => onDone(result)}>Next <Icon name="arrow" size={18} /></button>}
      </div>
    </section>
  );
}
