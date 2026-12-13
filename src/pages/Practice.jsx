import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Shell from '../layout/Shell';
import Icon from '../Icon';
import { supabase } from '../supabase';
import { useAuth } from '../auth';
import { useConcepts, useDiagnosticDone, nextConcept, shuffle, conceptStatus, targetDifficulty, dueForReview, MASTERED } from '../data';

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
      {dueForReview(concepts).length > 0 && (
        <div className="review-chips"><span className="small">Quick review due:</span>
          {dueForReview(concepts).map((c) => <button key={c.id} className="pill" onClick={() => setParams({ concept: c.id })}>{c.name}</button>)}
        </div>
      )}
      {chosen && <Session key={chosen.id} concept={chosen} concepts={concepts} />}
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
      <QuestionCard key={q.id} q={q} topic={c?.name} source="diagnostic" last={results.length + 1 === qs.length} onDone={(r) => setResults([...results, { ...r, concept_id: q.concept_id }])} />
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

// One practice round on a concept: a fixed number of questions, chosen to suit current mastery
// (easier while weak, harder as it improves), then a summary with where to go next.
// The round ends early if the topic becomes mastered.
const ROUND = 8;

function Session({ concept, concepts }) {
  const { profile } = useAuth();
  const [pool, setPool] = useState(null);
  const [recent, setRecent] = useState([]);
  const [asked, setAsked] = useState([]);
  const [q, setQ] = useState(null);
  const [p, setP] = useState(concept.p);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const [round, setRound] = useState(0);
  const [done, setDone] = useState(false);
  const startP = useRef(concept.p);

  const pick = (all, inRound, older, mastery) => {
    const want = targetDifficulty(mastery);
    const left = all.filter((x) => !inRound.includes(x.id));
    const fresh = left.filter((x) => !older.includes(x.id));
    const options = fresh.length ? fresh : left;
    if (!options.length) return null;
    const gap = (x) => Math.abs(x.difficulty - want);
    const best = Math.min(...options.map(gap));
    return shuffle(options.filter((x) => gap(x) === best))[0];
  };

  useEffect(() => {
    (async () => {
      const [{ data: qs }, { data: prev }] = await Promise.all([
        supabase.from('questions').select('id, concept_id, prompt, choices, difficulty').eq('concept_id', concept.id),
        supabase.from('attempts').select('question_id').eq('user_id', profile.id).eq('concept_id', concept.id)
          .gte('created_at', new Date(Date.now() - 3 * 86400000).toISOString()),
      ]);
      const older = (prev || []).map((d) => d.question_id);
      setPool(qs || []); setRecent(older); setQ(pick(qs || [], [], older, concept.p));
    })();
  }, [concept.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pool) return <p className="muted">Loading questions…</p>;
  if (!pool.length) return <section className="card"><p className="muted">No questions for this topic yet.</p></section>;
  const length = Math.min(ROUND, pool.length);

  if (done || !q) {
    const mastered = (p ?? 0) >= MASTERED;
    const others = concepts.filter((c) => c.id !== concept.id);
    const next = nextConcept(others);
    const change = Math.round(((p ?? 0) - (startP.current ?? concept.p_init ?? 0)) * 100);
    return (
      <section className="card intro-card round-end">
        <p className="eyebrow">{mastered ? 'Topic mastered' : 'Round complete'}</p>
        <h2>{concept.name}: {score.right} of {score.total} correct</h2>
        <p className="muted">
          Your mastery is now <b>{Math.round((p ?? 0) * 100)}%</b>
          {change !== 0 && <> ({change > 0 ? `up ${change}` : `down ${-change}`} points this round)</>}.
          {mastered ? ' Well done. The app will bring this topic back for a quick review in a couple of weeks.' : ' A short break and another round later will help it stick.'}
        </p>
        <div className="row">
          {next && <a href={`/practice?concept=${next.id}`} className="btn btn-primary">Next topic: {next.name}</a>}
          {!mastered && <button className="btn btn-ghost" onClick={() => {
            const older = [...recent, ...asked];
            setRecent(older); setAsked([]); setScore({ right: 0, total: 0 }); setDone(false);
            startP.current = p; setRound(round + 1); setQ(pick(pool, [], older, p));
          }}>Another round on this topic</button>}
          <Link to="/progress" className="btn btn-ghost">See my progress</Link>
          <Link to="/" className="btn btn-ghost">Back to Home</Link>
        </div>
      </section>
    );
  }
  const st = conceptStatus(p);
  const levels = ['', 'basic', 'standard', 'harder'];

  return (
    <>
      <Progress n={asked.length} total={length} />
      <div className="practice-grid">
        <QuestionCard key={`${q.id}-${round}-${asked.length}`} q={q} topic={concept.name} source="practice"
          last={asked.length + 1 === length}
          onDone={(r) => {
            const np = r.p_known ?? p; const inRound = [...asked, q.id];
            setP(np); setAsked(inRound);
            setScore((x) => ({ right: x.right + (r.correct ? 1 : 0), total: x.total + 1 }));
            const finished = inRound.length >= length || (np >= MASTERED && (startP.current ?? 0) < MASTERED);
            if (finished) setDone(true); else setQ(pick(pool, inRound, recent, np));
          }} />
        <aside className="card mastery-card">
          <p className="tag">YOUR MASTERY</p>
          <p className="big">{Math.round((p ?? 0) * 100)}%</p>
          <div className="bar"><span style={{ width: `${Math.round((p ?? 0) * 100)}%` }} /></div>
          <span className={`status s-${st.cls}`}>{st.label}</span>
          <p className="small" style={{ marginTop: 12 }}>{score.total > 0 && <>This round: {score.right} of {score.total} correct.<br /></>}Questions are set at a {levels[targetDifficulty(p)]} level for you now, and get harder as your mastery grows.</p>
          <Link to={`/tutor?concept=${concept.id}`} className="btn btn-ghost sm" style={{ marginTop: 10 }}>Stuck? Ask the tutor</Link>
          <button className="btn btn-ghost sm" style={{ marginTop: 8 }} onClick={() => setDone(true)} disabled={score.total === 0}>End this round</button>
        </aside>
      </div>
    </>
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
function QuestionCard({ q, topic, source, onDone, last = false }) {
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
          : <button className="btn btn-primary" onClick={() => onDone(result)}>{last ? 'Finish' : 'Next'} <Icon name="arrow" size={18} /></button>}
      </div>
    </section>
  );
}
