import React, { useState } from 'react';
import Shell from '../layout/Shell';
import Icon from '../Icon';
import { supabase } from '../supabase';
import { toCSV, download, fetchAll } from '../csv';

// Pseudonymised exports: students appear only by Student ID, never by name or email.
export default function AdminExport() {
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null);

  const lookups = async () => {
    const [profiles, concepts, questions] = await Promise.all([
      fetchAll(() => supabase.from('profiles').select('id, role, student_code, consent_at, opted_out, created_at, modules!profiles_module_id_fkey(code)')),
      fetchAll(() => supabase.from('concepts').select('id, name')),
      fetchAll(() => supabase.from('questions').select('id, difficulty')),
    ]);
    return {
      code: Object.fromEntries(profiles.map((p) => [p.id, p.student_code])),
      concept: Object.fromEntries(concepts.map((c) => [c.id, c.name])),
      diff: Object.fromEntries(questions.map((q) => [q.id, q.difficulty])),
      profiles,
    };
  };
  const day = (iso) => iso?.slice(0, 19).replace('T', ' ');

  const SETS = [
    ['students', 'Students', 'One row per student: module, consent date, tracking choice and study-habits survey.', async (L) => {
      const survey = await fetchAll(() => supabase.from('survey_responses').select('*'));
      const s = Object.fromEntries(survey.map((x) => [x.user_id, x]));
      return L.profiles.filter((p) => p.role === 'student').map((p) => ({
        student_id: p.student_code, module: p.modules?.code, joined: day(p.created_at), consent_given: day(p.consent_at), tracking_off: p.opted_out,
        study_time: s[p.id]?.study_time, prefers: s[p.id]?.prefers, device: s[p.id]?.device, internet: s[p.id]?.internet,
      }));
    }],
    ['answers', 'Answers', 'Every question answered: topic, difficulty, right or wrong, seconds taken, source and mastery after.', async (L) =>
      (await fetchAll(() => supabase.from('attempts').select('user_id, question_id, concept_id, correct, seconds, source, p_after, created_at').order('created_at'))).map((a) => ({
        student_id: L.code[a.user_id], topic: L.concept[a.concept_id], question_id: a.question_id, difficulty: L.diff[a.question_id],
        correct: a.correct ? 1 : 0, seconds: a.seconds, source: a.source, mastery_after: a.p_after?.toFixed(3), answered_at: day(a.created_at),
      }))],
    ['mastery', 'Mastery', 'Latest mastery (0 to 1) for each student and topic.', async (L) =>
      (await fetchAll(() => supabase.from('mastery').select('*'))).map((m) => ({ student_id: L.code[m.user_id], topic: L.concept[m.concept_id], mastery: m.p_known?.toFixed(3), updated_at: day(m.updated_at) }))],
    ['checks', 'Early-warning checks', 'Every weekly check: label, reasons and whether it was withdrawn on appeal.', async (L) =>
      (await fetchAll(() => supabase.from('risk_scores').select('*').order('created_at'))).map((r) => ({ student_id: L.code[r.user_id], label: r.label, reasons: (r.reasons || []).join(' | '), withdrawn: r.withdrawn ? 1 : 0, model: r.model_version, checked_at: day(r.created_at) }))],
    ['appeals', 'Appeals', 'Appeals and their outcome (the student\'s reason text is left out).', async (L) =>
      (await fetchAll(() => supabase.from('appeals').select('user_id, decision, created_at, decided_at'))).map((a) => ({ student_id: L.code[a.user_id], decision: a.decision || 'open', appealed_at: day(a.created_at), decided_at: day(a.decided_at) }))],
    ['support', 'Support given', 'Interventions lecturers recorded (type and date only).', async (L) =>
      (await fetchAll(() => supabase.from('interventions').select('student_id, action, created_at'))).map((i) => ({ student_id: L.code[i.student_id], action: i.action, recorded_at: day(i.created_at) }))],
    ['tutor', 'Tutor use', 'Counts only: one row per tutor message, and whether the student pushed for a direct answer.', async (L) =>
      (await fetchAll(() => supabase.from('tutor_log').select('*').order('created_at'))).map((t) => ({ student_id: L.code[t.user_id], topic: L.concept[t.concept_id] || '', messages: t.messages, asked_for_answer: t.refusals, at: day(t.created_at) }))],
    ['feedback', 'Pilot feedback', 'Students\' 1–5 ratings and comments.', async (L) =>
      (await fetchAll(() => supabase.from('feedback').select('*').order('created_at'))).map((f) => ({ student_id: L.code[f.user_id], helpful: f.helpful, easy_to_use: f.easy, tutor: f.tutor, comment: f.comment, given_at: day(f.created_at) }))],
  ];

  const run = async (key, fn) => {
    setBusy(key); setMsg(null);
    try {
      const rows = await fn(await lookups());
      if (!rows.length) setMsg({ text: 'Nothing to export yet for that set.' });
      else { download(`stepup-${key}-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(rows)); setMsg({ text: `Downloaded ${rows.length} row${rows.length === 1 ? '' : 's'}.` }); }
    } catch (e) { setMsg({ err: true, text: e.message }); }
    setBusy(null);
  };

  return (
    <Shell>
      <p className="lead">Download pilot data as CSV files for Excel or SPSS. Students appear only by Student ID (for example S-48FBFDE3), never by name or email, so the files can be analysed and shared for research without identifying anyone.</p>
      {msg && <p className={`note${msg.err ? ' err' : ''}`} style={{ marginBottom: 14 }}>{msg.text}</p>}
      <div className="export-grid">
        {SETS.map(([key, title, desc, fn]) => (
          <article key={key} className="card export-card">
            <h3>{title}</h3>
            <p className="muted">{desc}</p>
            <button className="btn btn-ghost sm" disabled={!!busy} onClick={() => run(key, fn)}><Icon name="download" size={16} />{busy === key ? 'Preparing…' : 'Download CSV'}</button>
          </article>
        ))}
      </div>
    </Shell>
  );
}
