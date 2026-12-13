import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabase';

// A student erases their own learning record (the account itself stays)
export default function DeleteMyData() {
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const erase = async () => {
    setBusy(true);
    const { error } = await supabase.rpc('delete_my_learning_data');
    setBusy(false); setConfirm('');
    setNote(error ? { err: true, text: error.message } : { text: 'Your learning data has been deleted. You can start again with the diagnostic whenever you like.' });
  };
  return (
    <section className="card" id="delete">
      <h3>Delete my learning data</h3>
      <div className="danger-zone" style={{ marginTop: 6 }}>
        <p>This erases all your answers, mastery scores, weekly checks, appeals and tutor counts. Your account stays so you can sign in. It cannot be undone, so you may want to <Link to="/my-data">download your data as a PDF</Link> first.</p>
        <label className="form">Type DELETE to confirm<input value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
        <button type="button" className="btn btn-ghost danger" style={{ marginTop: 10 }} disabled={confirm !== 'DELETE' || busy} onClick={erase}>Delete my learning data</button>
      </div>
      {note && <p className={`note${note.err ? ' err' : ''}`} style={{ marginTop: 12 }}>{note.text}</p>}
    </section>
  );
}
