import React, { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { useAuth } from '../auth';

// Step 1: plain-language consent. Step 2: module and the cold-start survey from the report.
export default function Onboarding({ onSkip }) {
  const { user, profile, refresh, signOut } = useAuth();
  const [step, setStep] = useState(profile?.consent_at ? 2 : 1);
  const [modules, setModules] = useState([]);
  const [s, setS] = useState({ module_id: '', study_time: 'Evening', prefers: 'Short videos', device: 'Phone', internet: 'Mobile data' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.from('modules').select('id, code, name').then(({ data }) => {
      setModules(data || []);
      if (data?.length) setS((v) => ({ ...v, module_id: v.module_id || data[0].id }));
    });
  }, []);

  const agree = async () => {
    setBusy(true);
    await supabase.from('profiles').update({ consent_at: new Date().toISOString() }).eq('id', user.id);
    await refresh(); setBusy(false); setStep(2);
  };

  const finish = async (e) => {
    e.preventDefault();
    setBusy(true);
    const { module_id, ...survey } = s;
    await supabase.from('profiles').update({ module_id }).eq('id', user.id);
    await supabase.from('survey_responses').upsert({ user_id: user.id, ...survey });
    await refresh(); setBusy(false);
  };

  const pick = (k, options) => (
    <fieldset className="choice">
      <legend>{options.label}</legend>
      <div>{options.values.map((v) => (
        <label key={v} className={`pill${s[k] === v ? ' on' : ''}`}>
          <input type="radio" name={k} value={v} checked={s[k] === v} onChange={() => setS({ ...s, [k]: v })} />{v}
        </label>
      ))}</div>
    </fieldset>
  );

  return (
    <div className="onboard">
      <div className="onboard-card">
        <p className="eyebrow">Step {step} of 2</p>
        {step === 1 && onSkip && <p className="small skip-hint">Not ready? You can look around the app first and finish this later. Nothing is recorded until you do.</p>}
        {step === 1 ? (
          <>
            <h1>Before you start</h1>
            <p>StepUp Maths helps you find the topics you find hard and gives you practice for them. To do that it keeps a record of:</p>
            <ul className="ticks">
              <li>your quiz and practice answers, and how long they take</li>
              <li>when you sign in and which lessons you open</li>
              <li>how often you use the AI tutor (not what you say to it)</li>
            </ul>
            <p>Your learning data is stored under a Student ID, not your name. Only you, your lecturer for this module and the system administrator can see it. Nothing is shared with other students.</p>
            <p>If the app suggests you need extra practice, that is a suggestion, not a mark. You can appeal it, and you can stop tracking at any time in Settings. This follows Uganda's Data Protection and Privacy Act, 2019. <a href="/privacy">Read the full privacy notice</a>.</p>
            <div className="row">
              <button type="button" className="btn btn-primary" disabled={busy} onClick={agree}>I agree, continue</button>
              {onSkip && <button type="button" className="btn btn-ghost" onClick={onSkip}>Look around first</button>}
            </div>
          </>
        ) : (
          <form onSubmit={finish} className="form">
            <h1>How do you like to study?</h1>
            <p>This helps the app choose what to show you first, before it has learned from your answers.</p>
            <label>Module
              <select value={s.module_id} onChange={(e) => setS({ ...s, module_id: e.target.value })} required>
                {modules.map((m) => <option key={m.id} value={m.id}>{m.code} · {m.name}</option>)}
              </select>
            </label>
            {pick('study_time', { label: 'When do you usually study?', values: ['Morning', 'Afternoon', 'Evening', 'Late night'] })}
            {pick('prefers', { label: 'What helps you learn best?', values: ['Short videos', 'Written steps', 'Practice questions'] })}
            {pick('device', { label: 'What do you mostly use?', values: ['Phone', 'Laptop', 'Campus computer'] })}
            {pick('internet', { label: 'Your internet', values: ['Wi-Fi', 'Mobile data', 'Often offline'] })}
            <div className="row">
              <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Start learning'}</button>
              {onSkip && <button type="button" className="btn btn-ghost" onClick={onSkip}>Finish later</button>}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
