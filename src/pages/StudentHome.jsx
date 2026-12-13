import React from 'react';
import { Link } from 'react-router-dom';
import Shell from '../layout/Shell';
import Icon from '../Icon';
import { useAuth, displayName } from '../auth';
import WeeklyCheck from '../components/WeeklyCheck';
import { useConcepts, conceptStatus, MASTERED, useDiagnosticDone, nextConcept, dueForReview } from '../data';

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

export default function StudentHome() {
  const { profile, identity, user } = useAuth();
  const { concepts, loading } = useConcepts(profile);
  const first = displayName(identity, user).split(' ')[0];
  const mastered = concepts.filter((c) => c.p !== null && c.p >= MASTERED).length;
  const pct = concepts.length ? Math.round((mastered / concepts.length) * 100) : 0;
  const diagDone = useDiagnosticDone(profile?.id);
  // Next best step: the diagnostic first, then the first unmastered topic whose prerequisites are secure
  const next = nextConcept(concepts);
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <Shell title="Home">
      <div className="home-grid">
        <div className="home-main">
          <section className="hero-card">
            <div className="hero-left">
              <p className="muted">{today}</p>
              <h2>{greeting()}, {first}</h2>
              <p className="muted">{profile?.modules ? `${profile.modules.code} · ${profile.modules.name}` : 'Previewing Introductory Mathematics'}</p>
              <div className="next-step">
                <span className="next-icon"><Icon name="target" /></span>
                <div>
                  <p className="tag">YOUR NEXT BEST STEP</p>
                  {!diagDone ? (
                    <><b>Take the 10-minute diagnostic</b><span>It shows which topics to practise first.</span></>
                  ) : next ? (
                    <><b>Practise {next.name}</b><span>{next.p !== null && next.p < 0.5 ? 'We noticed you might need extra practice on this topic.' : 'This is the next topic to secure in the learning order.'}</span></>
                  ) : (
                    <><b>Every topic mastered</b><span>Keep your skills fresh with mixed practice.</span></>
                  )}
                </div>
                <Link to={!diagDone ? '/practice?mode=diagnostic' : next ? `/practice?concept=${next.id}` : '/practice'} className="btn btn-primary">{!diagDone ? 'Start' : 'Practise'}</Link>
              </div>
            </div>
            <div className="hero-stat">
              <p className="muted">Concepts mastered <Link to="/progress">Progress</Link></p>
              <p className="big">{mastered} <small>of {concepts.length}</small></p>
              <div className="bar"><span style={{ width: `${pct}%` }} /></div>
              <p className="muted"><b>{pct}%</b> of the module</p>
              <p className="small">A concept counts as mastered once the app is 95% sure you know it.</p>
            </div>
          </section>

          <div className="section-head">
            <h3>My concepts</h3>
            <Link to="/concepts">All concepts</Link>
          </div>
          <p className="muted sub">{concepts.length} concepts in this module</p>
          <div className="concept-grid">
            {loading ? <p className="muted">Loading…</p> : concepts.map((c, i) => {
              const st = conceptStatus(c.p);
              return (
                <Link to={`/practice?concept=${c.id}`} key={c.id} className="concept-card">
                  <span className="code-chip">C{String(i + 1).padStart(2, '0')}</span>
                  <b>{c.name}</b>
                  <span className={`status s-${st.cls}`}>{st.label}{c.p !== null && ` · ${Math.round(c.p * 100)}%`}</span>
                  <Icon name="arrow" size={18} />
                </Link>
              );
            })}
          </div>
        </div>

        <aside className="home-side">
          {profile && !profile.opted_out && <WeeklyCheck userId={profile.id} />}
          <section className="card">
            <div className="section-head"><h3>Due soon</h3></div>
            <ul className="due">
              <li>
                <span><b>Diagnostic quiz</b><small>{profile?.modules?.code} · about 10 minutes</small></span>
                {diagDone ? <span className="pill-days done">Done</span> : <Link to="/practice?mode=diagnostic" className="pill-days">Not started</Link>}
              </li>
              {dueForReview(concepts).map((c) => (
                <li key={c.id}>
                  <span><b>Quick review: {c.name}</b><small>Mastered, but not practised for 2 weeks</small></span>
                  <Link to={`/practice?concept=${c.id}`} className="pill-days">Review</Link>
                </li>
              ))}
              <li>
                <span><b>Weekly check</b><small>Runs by itself every Monday morning</small></span>
                <span className="pill-days later">Mondays</span>
              </li>
            </ul>
          </section>
          <section className="card tutor-card">
            <Icon name="spark" size={26} />
            <h3>Stuck on a question?</h3>
            <p>The tutor gives step-by-step hints so you reach the answer yourself.</p>
            <Link to="/tutor" className="btn btn-light">Ask the tutor</Link>
          </section>
        </aside>
      </div>
    </Shell>
  );
}
