import React from 'react';
import { Link } from 'react-router-dom';
import Shell from '../layout/Shell';
import Icon from '../Icon';
import { useAuth, setupDone } from '../auth';

// Shown instead of a learning screen until the student has finished setting up
export default function NeedsSetup({ children, what }) {
  const { profile } = useAuth();
  if (profile?.role !== 'student' || setupDone(profile)) return children;
  return (
    <Shell>
      <section className="card soon">
        <span className="soon-icon"><Icon name="user" size={28} /></span>
        <div className="grow">
          <h2>Finish setting up to {what}</h2>
          <p>It takes about a minute: agree to how your data is used, choose your module and answer four quick questions about how you study. Until then nothing is recorded.</p>
          <Link to="/setup" className="btn btn-primary" style={{ marginTop: 14 }}>Finish setting up</Link>
        </div>
      </section>
    </Shell>
  );
}
