import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabase';
import { useAuth } from '../auth';

const date = (iso, time = false) => iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) }) : '—';
const pct = (p) => (p == null ? '—' : `${Math.round(p * 100)}%`);

// A readable, printable report of everything StepUp Maths holds about the student.
// "Save as PDF" uses the browser's print dialog (choose "Save as PDF" as the printer).
export default function MyData() {
  const { user, profile, identity } = useAuth();
  const [d, setD] = useState(null);
  const [saving, setSaving] = useState(false);
  const paper = useRef(null);

  useEffect(() => {
    (async () => {
      const q = (t, sel = '*') => supabase.from(t).select(sel).eq('user_id', user.id);
      const [concepts, mastery, attempts, risks, appeals, tutor, survey, feedback] = await Promise.all([
        supabase.from('concepts').select('id, name, sort').eq('module_id', profile.module_id).order('sort'),
        q('mastery'), q('attempts').order('created_at', { ascending: false }),
        q('risk_scores').order('created_at', { ascending: false }), q('appeals'), q('tutor_log'),
        q('survey_responses').maybeSingle(), q('feedback').order('created_at', { ascending: false }),
      ]);
      setD({
        concepts: concepts.data || [], mastery: mastery.data || [], attempts: attempts.data || [], risks: risks.data || [],
        appeals: appeals.data || [], tutor: tutor.data || [], survey: survey.data, feedback: feedback.data || [],
      });
    })();
  }, [user.id, profile.module_id]);

  if (!d) return <div className="report-wrap"><p>Preparing your report…</p></div>;

  const name = Object.fromEntries(d.concepts.map((c) => [c.id, c.name]));
  const m = Object.fromEntries(d.mastery.map((x) => [x.concept_id, x.p_known]));
  const right = d.attempts.filter((a) => a.correct).length;
  const tutorMsgs = d.tutor.reduce((a, t) => a + t.messages, 0);
  const tutorPush = d.tutor.reduce((a, t) => a + t.refusals, 0);
  const appealFor = Object.fromEntries(d.appeals.map((a) => [a.risk_id, a]));
  // Build a real PDF file from the report and download it (the PDF library loads only when needed)
  const savePdf = async () => {
    setSaving(true);
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      await html2pdf().set({
        margin: [10, 10, 12, 10],
        filename: `My-StepUp-Maths-data-${profile.student_code}.pdf`,
        image: { type: 'jpeg', quality: 0.95 },
        html2canvas: { scale: 2, backgroundColor: '#ffffff', useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', '.report-bar-row', '.report-stats', '.report-facts', 'h2'] },
      }).from(paper.current).save();
    } finally { setSaving(false); }
  };

  return (
    <div className="report-wrap">
      <div className="report-bar no-print">
        <Link to="/profile" className="btn btn-ghost sm">← Back to my profile</Link>
        <div className="row">
          <button className="btn btn-primary sm" onClick={savePdf} disabled={saving}>{saving ? 'Making your PDF…' : 'Download PDF'}</button>
        </div>
      </div>
      <p className="report-tip no-print">Press <b>Download PDF</b> to save this report as a PDF file you can open, print or share.</p>

      <article className="report" ref={paper}>
        <header className="report-head">
          <img src="/icon-128.png" alt="" width="44" height="44" />
          <div>
            <h1>My StepUp Maths data</h1>
            <p>Prepared {date(new Date().toISOString(), true)}</p>
          </div>
        </header>

        <section>
          <h2>About me</h2>
          <dl className="report-facts">
            <div><dt>Name</dt><dd>{identity?.full_name || '—'}</dd></div>
            <div><dt>Email</dt><dd>{user.email}</dd></div>
            <div><dt>Student ID</dt><dd>{profile.student_code}</dd></div>
            <div><dt>Module</dt><dd>{profile.modules ? `${profile.modules.code} · ${profile.modules.name}` : '—'}</dd></div>
            <div><dt>Consent given</dt><dd>{date(profile.consent_at, true)}</dd></div>
            <div><dt>Tracking</dt><dd>{profile.opted_out ? 'Off' : 'On'}</dd></div>
          </dl>
          {d.survey && <p className="report-note">Study habits I shared: study in the <b>{d.survey.study_time?.toLowerCase()}</b>, learn best from <b>{d.survey.prefers?.toLowerCase()}</b>, mostly use a <b>{d.survey.device?.toLowerCase()}</b>, internet: <b>{d.survey.internet?.toLowerCase()}</b>.</p>}
        </section>

        <section>
          <h2>At a glance</h2>
          <div className="report-stats">
            <div><b>{d.attempts.length}</b><span>questions answered</span></div>
            <div><b>{d.attempts.length ? Math.round((right / d.attempts.length) * 100) : 0}%</b><span>answered correctly</span></div>
            <div><b>{d.concepts.filter((c) => (m[c.id] ?? 0) >= 0.95).length} of {d.concepts.length}</b><span>topics mastered</span></div>
            <div><b>{tutorMsgs}</b><span>tutor messages</span></div>
          </div>
        </section>

        <section>
          <h2>Mastery by topic</h2>
          <p className="report-note">How sure the app is that I know each topic. 95% counts as mastered.</p>
          {d.concepts.map((c) => (
            <div key={c.id} className="report-bar-row">
              <span>{c.name}</span>
              <div className="report-track"><i style={{ width: `${Math.round((m[c.id] ?? 0) * 100)}%` }} /><em style={{ left: '95%' }} /></div>
              <b>{m[c.id] == null ? 'Not started' : pct(m[c.id])}</b>
            </div>
          ))}
        </section>

        <section>
          <h2>Weekly checks</h2>
          {d.risks.length === 0 ? <p className="report-note">No checks yet.</p> : (
            <table className="report-table">
              <thead><tr><th>Date</th><th>Result</th><th>Reasons</th><th>Appeal</th></tr></thead>
              <tbody>{d.risks.map((r) => (
                <tr key={r.id}>
                  <td>{date(r.created_at)}</td><td>{r.label}{r.withdrawn ? ' (withdrawn)' : ''}</td>
                  <td>{(r.reasons || []).join('; ')}</td>
                  <td>{appealFor[r.id] ? (appealFor[r.id].decision || 'Waiting') : '—'}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </section>

        <section>
          <h2>AI tutor use</h2>
          <p className="report-note">{tutorMsgs} message{tutorMsgs === 1 ? '' : 's'} sent; asked for a direct answer {tutorPush} time{tutorPush === 1 ? '' : 's'}. The words I typed are never stored, so they cannot appear here.</p>
        </section>

        <section>
          <h2>My answers</h2>
          {d.attempts.length === 0 ? <p className="report-note">No answers yet.</p> : (
            <>
              <p className="report-note">{d.attempts.length > 200 ? `The latest 200 of ${d.attempts.length} answers.` : 'Every answer, newest first.'}</p>
              <table className="report-table">
                <thead><tr><th>When</th><th>Topic</th><th>Result</th><th>Time</th><th>From</th><th>Mastery after</th></tr></thead>
                <tbody>{d.attempts.slice(0, 200).map((a) => (
                  <tr key={a.id}>
                    <td>{date(a.created_at, true)}</td><td>{name[a.concept_id] || '—'}</td>
                    <td className={a.correct ? 'ok' : 'no'}>{a.correct ? 'Correct' : 'Wrong'}</td>
                    <td>{a.seconds}s</td><td>{a.source}</td><td>{pct(a.p_after)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </>
          )}
        </section>

        {d.feedback.length > 0 && (
          <section>
            <h2>Feedback I gave</h2>
            <table className="report-table">
              <thead><tr><th>Date</th><th>Helpful</th><th>Easy</th><th>Tutor</th><th>Comment</th></tr></thead>
              <tbody>{d.feedback.map((f) => <tr key={f.id}><td>{date(f.created_at)}</td><td>{f.helpful}/5</td><td>{f.easy}/5</td><td>{f.tutor ? `${f.tutor}/5` : '—'}</td><td>{f.comment || '—'}</td></tr>)}</tbody>
            </table>
          </section>
        )}

        <footer className="report-foot">
          This report lists the data StepUp Maths holds about me, under Uganda's Data Protection and Privacy Act, 2019. Only I, my lecturer for this module and the administrator can see it.
        </footer>
      </article>
    </div>
  );
}
