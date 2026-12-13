import React from 'react';
import { Link } from 'react-router-dom';
import Shell from '../layout/Shell';
import DeleteMyData from '../components/DeleteMyData';
import { useAuth, setupDone } from '../auth';

const BODY = (
  <>
    <p className="lead">StepUp Maths is a pilot learning tool for first-year mathematics. This page explains, in plain language, what it records and why, in line with Uganda's Data Protection and Privacy Act, 2019.</p>
    <section className="card prose">
      <h3>What we record</h3>
      <ul className="reasons">
        <li>Your name and email, so you can sign in. Only you, your lecturer for this module and the administrator can see your name.</li>
        <li>Your answers to practice and diagnostic questions, whether they were right, and how long they took.</li>
        <li>Your mastery score for each topic, worked out from those answers.</li>
        <li>How often you use the AI tutor, and how often you asked it for a direct answer. <b>What you type to the tutor is never saved.</b></li>
        <li>Your answers to the short study-habits survey and any feedback you give.</li>
      </ul>
      <h3>Why</h3>
      <p>To suggest what to practise next, and to let your lecturer notice early if you might need support, before an exam rather than after it.</p>
      <h3>Weekly checks are suggestions, not marks</h3>
      <p>Each Monday the app looks at your recent work and may suggest you need extra practice. It always shows the reasons. It never affects your grades, and you can appeal any check you think is wrong. Your lecturer decides what support, if any, to offer.</p>
      <h3>Who can see your data</h3>
      <p>You, your lecturer for your module, and the system administrator. Other students cannot. For research, data is exported only under your Student ID, never your name or email.</p>
      <h3>The AI tutor</h3>
      <p>Your tutor messages are sent to Google's Gemini service to produce a reply. They are not stored by StepUp Maths. Do not type personal information into the tutor.</p>
      <h3>Your choices</h3>
      <ul className="reasons">
        <li><b>Stop tracking:</b> in Profile &amp; Settings. You can still practise, but you are left out of weekly checks.</li>
        <li><b>See or save your data:</b> on your profile, as a readable report you can download as a PDF.</li>
        <li><b>Delete your learning data:</b> at the bottom of this page. This erases your answers, scores, checks and tutor counts. It cannot be undone.</li>
      </ul>
      <h3>Questions</h3>
      <p>Ask your lecturer, or the pilot coordinator through your lecturer.</p>
    </section>
  </>
);

export default function Privacy({ standalone = false }) {
  if (standalone) return <div className="onboard"><div className="onboard-card privacy-standalone"><h1>Privacy</h1>{BODY}<Link to="/" className="btn btn-primary">Back</Link></div></div>;
  return <PrivacyPage />;
}

function PrivacyPage() {
  const { profile } = useAuth();
  return (
    <Shell>
      {BODY}
      {profile?.role === 'student' && setupDone(profile) && <DeleteMyData />}
    </Shell>
  );
}
