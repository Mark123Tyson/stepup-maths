import React, { useEffect, useState } from 'react';
import Shell from '../layout/Shell';
import { supabase } from '../supabase';
import { useAuth } from '../auth';

const blank = (concept_id) => ({ id: null, concept_id, prompt: '', choices: ['', '', '', ''], answer: '', difficulty: 1, explanation: '' });

export default function AdminQuestions() {
  const { profile } = useAuth();
  const [concepts, setConcepts] = useState([]);
  const [concept, setConcept] = useState('');
  const [list, setList] = useState(null);
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    // Lecturers see only the topics of the modules they teach; the admin sees all
    (async () => {
      let q = supabase.from('concepts').select('id, name, sort, module_id, modules(code)').order('sort');
      if (profile?.role === 'lecturer') {
        const { data: lm } = await supabase.from('lecturer_modules').select('module_id').eq('lecturer_id', profile.id);
        q = q.in('module_id', (lm || []).map((x) => x.module_id));
      }
      return q;
    })().then(({ data }) => {
      setConcepts(data || []); if (data?.length) setConcept(data[0].id);
    });
  }, []);
  const load = () => concept && supabase.rpc('staff_questions', { concept }).then(({ data }) => setList(data || []));
  useEffect(() => { setList(null); setEdit(null); load(); }, [concept]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (e) => {
    e.preventDefault();
    const choices = edit.choices.map((c) => c.trim()).filter(Boolean);
    if (choices.length < 2 || !choices.includes(edit.answer.trim())) { setMsg({ err: true, text: 'Add at least two answers and mark the correct one.' }); return; }
    const row = { concept_id: concept, prompt: edit.prompt.trim(), choices, answer: edit.answer.trim(), difficulty: Number(edit.difficulty), explanation: edit.explanation.trim() };
    const { error } = edit.id ? await supabase.from('questions').update(row).eq('id', edit.id) : await supabase.from('questions').insert(row);
    if (error) setMsg({ err: true, text: error.message });
    else { setMsg({ text: 'Saved.' }); setEdit(null); load(); }
  };
  const remove = async (q) => {
    if (!window.confirm('Delete this question? Answers students already gave are kept in their history.')) return;
    const { error } = await supabase.from('questions').delete().eq('id', q.id);
    if (error) setMsg({ err: true, text: error.message }); else load();
  };
  const setChoice = (i, v) => {
    const choices = [...edit.choices]; const wasAnswer = edit.answer === choices[i];
    choices[i] = v; setEdit({ ...edit, choices, answer: wasAnswer ? v : edit.answer });
  };

  return (
    <Shell>
      <div className="topic-bar">
        <label>Topic
          <select value={concept} onChange={(e) => setConcept(e.target.value)}>
            {concepts.map((c) => <option key={c.id} value={c.id}>{c.modules?.code} · {c.name}</option>)}
          </select>
        </label>
        <button className="btn btn-primary" onClick={() => { setMsg(null); setEdit(blank(concept)); }}>Add question</button>
      </div>
      {msg && <p className={`note${msg.err ? ' err' : ''}`} style={{ marginBottom: 14 }}>{msg.text}</p>}

      {edit && (
        <form className="card form" onSubmit={save}>
          <h3>{edit.id ? 'Edit question' : 'New question'}</h3>
          <label>Question<textarea rows={2} value={edit.prompt} onChange={(e) => setEdit({ ...edit, prompt: e.target.value })} required /></label>
          <fieldset className="choice">
            <legend>Answers (tick the correct one)</legend>
            <div className="answer-edit">
              {edit.choices.map((c, i) => (
                <label key={i} className="answer-line">
                  <input type="radio" name="correct" checked={!!c && edit.answer === c} onChange={() => setEdit({ ...edit, answer: c })} aria-label={`Answer ${i + 1} is correct`} />
                  <input value={c} onChange={(e) => setChoice(i, e.target.value)} placeholder={`Answer ${i + 1}`} />
                </label>
              ))}
            </div>
          </fieldset>
          <label>Difficulty
            <select value={edit.difficulty} onChange={(e) => setEdit({ ...edit, difficulty: e.target.value })}>
              <option value={1}>1 · Basic</option><option value={2}>2 · Standard</option><option value={3}>3 · Harder</option>
            </select>
          </label>
          <label>Explanation shown after answering<textarea rows={2} value={edit.explanation} onChange={(e) => setEdit({ ...edit, explanation: e.target.value })} /></label>
          <div className="row"><button className="btn btn-primary">Save</button><button type="button" className="btn btn-ghost" onClick={() => setEdit(null)}>Cancel</button></div>
        </form>
      )}

      <div className="list-card">
        <div className="list-row list-head"><span className="grow">Question</span><span className="col">Answer</span><span className="col">Actions</span></div>
        {list === null ? <p className="muted pad">Loading…</p> : list.length === 0 ? <p className="muted pad">No questions yet.</p> : list.map((q) => (
          <article key={q.id} className="list-row">
            <div className="grow"><b>{q.prompt}</b><p className="small">Difficulty {q.difficulty} · {q.choices.length} answers</p></div>
            <span className="col">{q.answer}</span>
            <span className="col row">
              <button className="btn btn-ghost sm" onClick={() => { setMsg(null); setEdit({ ...q, choices: [...q.choices, '', '', '', ''].slice(0, Math.max(4, q.choices.length)) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
              <button className="btn btn-ghost sm danger" onClick={() => remove(q)}>Delete</button>
            </span>
          </article>
        ))}
      </div>
    </Shell>
  );
}
