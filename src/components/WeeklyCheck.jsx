import React, { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { RISK } from '../data';

// The student's latest early-warning result, worded kindly, with a way to appeal it
export default function WeeklyCheck({ userId }) {
  const [risk, setRisk] = useState(undefined);
  const [appeal, setAppeal] = useState(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data } = await supabase.from('risk_scores').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle();
    setRisk(data || null);
    if (data) {
      const { data: a } = await supabase.from('appeals').select('*').eq('risk_id', data.id).maybeSingle();
      setAppeal(a || null);
    }
  };
  useEffect(() => { load(); }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!risk) return null;
  const info = RISK[risk.label] || RISK['No recent data'];
  const send = async (e) => {
    e.preventDefault(); setBusy(true);
    await supabase.from('appeals').insert({ user_id: userId, risk_id: risk.id, reason: reason.trim() });
    setBusy(false); setOpen(false); load();
  };
  const canAppeal = !risk.withdrawn && risk.label !== 'Safe' && !appeal;

  return (
    <section className={`card check-card c-${risk.withdrawn ? 'neutral' : info.cls}`}>
      <p className="tag">YOUR WEEKLY CHECK · {new Date(risk.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
      {risk.withdrawn ? (
        <><h3>Check withdrawn</h3><p className="muted">Your lecturer accepted your appeal{appeal?.decision_note ? `: "${appeal.decision_note}"` : '.'}</p></>
      ) : (
        <>
          <h3>{info.student}</h3>
          <p className="muted small-text">{info.tip}</p>
          {risk.reasons?.length > 0 && <ul className="reasons">{risk.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
        </>
      )}
      {appeal && !risk.withdrawn && (
        <p className="small">{appeal.decision === 'declined'
          ? `Your appeal was reviewed and the check stays${appeal.decision_note ? `: "${appeal.decision_note}"` : '.'}`
          : 'Your appeal has been sent. Your lecturer will review it.'}</p>
      )}
      {canAppeal && !open && <button className="btn btn-ghost sm" onClick={() => setOpen(true)}>I think this is wrong</button>}
      {open && (
        <form onSubmit={send} className="form appeal-form">
          <label>Tell your lecturer why<textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} required placeholder="For example: I was sick that week, or I already know this topic well." /></label>
          <div className="row"><button className="btn btn-primary sm" disabled={busy}>Send appeal</button><button type="button" className="btn btn-ghost sm" onClick={() => setOpen(false)}>Cancel</button></div>
        </form>
      )}
    </section>
  );
}
