import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth, displayName, setupDone } from '../auth';
import Icon from '../Icon';
import { useTheme } from '../theme';

// Sidebar groups per role
const NAV = {
  student: [
    ['Study', [['/', 'Home', 'home'], ['/concepts', 'My Concepts', 'book'], ['/practice', 'Practice', 'target'], ['/progress', 'My Progress', 'progress']]],
    ['Help', [['/tutor', 'AI Tutor', 'chat'], ['/feedback', 'Give Feedback', 'star']]],
    ['You', [['/profile', 'Profile & Settings', 'user'], ['/privacy', 'Privacy', 'shield']]],
  ],
  lecturer: [
    ['Teach', [['/', 'Class Overview', 'users'], ['/heatmap', 'Concept Heatmap', 'layers'], ['/alerts', 'Support Alerts', 'alert'], ['/appeals', 'Appeals', 'flag']]],
    ['Content', [['/questions', 'Question Bank', 'book']]],
    ['You', [['/profile', 'Profile & Settings', 'user'], ['/privacy', 'Privacy', 'shield']]],
  ],
  admin: [
    ['Content', [['/', 'Concepts', 'layers'], ['/questions', 'Question Bank', 'book']]],
    ['People', [['/users', 'Users & Roles', 'users']]],
    ['Pilot', [['/export', 'Data Export', 'download'], ['/feedback', 'Student Feedback', 'star']]],
    ['You', [['/profile', 'Profile & Settings', 'user'], ['/privacy', 'Privacy', 'shield']]],
  ],
};
const ROLE_LABEL = { student: 'Student', lecturer: 'Lecturer', admin: 'Admin' };

export function pageTitle(pathname, role) {
  for (const [, items] of NAV[role] || []) for (const [to, label] of items) if (to === pathname) return label;
  return 'StepUp Maths';
}

export default function Shell({ children, title, crumbs = [] }) {
  const { profile, identity, user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();
  const role = profile?.role || 'student';
  const name = displayName(identity, user);
  const heading = title || pageTitle(pathname, role);
  const [theme, setTheme] = useTheme();
  const isDark = theme === 'dark';

  return (
    <div className="shell">
      <aside className={`side${open ? ' open' : ''}`}>
        <Link to="/" className="brand" onClick={() => setOpen(false)}>
          <img src="/icon.svg" alt="" width="40" height="40" />
          <span><small>MATHS SUPPORT</small><b>StepUp Maths</b></span>
        </Link>
        {NAV[role].map(([group, items]) => (
          <nav key={group} className="side-group" aria-label={group}>
            <p>{group}</p>
            {items.map(([to, label, icon]) => (
              <NavLink key={to} to={to} end onClick={() => setOpen(false)}><Icon name={icon} />{label}</NavLink>
            ))}
          </nav>
        ))}
        <button type="button" className="side-logout wide-only" onClick={signOut}><Icon name="logout" />Log out</button>
        <p className="side-version">StepUp Maths · pilot 0.1</p>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <div className="main">
        <header className="top">
          <button type="button" className="burger" aria-label="Menu" onClick={() => setOpen(true)}><span /><span /><span /></button>
          <h1 className="top-title">{heading}</h1>
          <span className="role-chip">{ROLE_LABEL[role]}</span>
          <button type="button" className="theme-btn" onClick={() => setTheme(isDark ? 'light' : 'dark')}
            aria-label={isDark ? 'Switch to light appearance' : 'Switch to dark appearance'} title={isDark ? 'Light mode' : 'Dark mode'}>
            <Icon name={isDark ? 'sun' : 'moon'} size={18} />
          </button>
          {/* Large screens: name and picture link to the profile */}
          <Link to="/profile" className="top-user wide-only" title="My profile">
            <span><b>{name}</b><small>{role === 'student' ? profile?.student_code : user?.email}</small></span>
            <span className="avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
          </Link>
          {/* Phones: the picture opens a small account menu */}
          <div className="user-menu phone-only">
            <button type="button" className="avatar avatar-btn" aria-haspopup="menu" aria-expanded={menu} aria-label="Account menu" onClick={() => setMenu(!menu)}>
              {name.slice(0, 1).toUpperCase()}
            </button>
            {menu && (
              <>
                <div className="menu-scrim" onClick={() => setMenu(false)} />
                <div className="menu-pop" role="menu">
                  <div className="menu-who"><b>{name}</b><small>{role === 'student' ? profile?.student_code : user?.email}</small></div>
                  {pathname !== '/profile' && <Link to="/profile" role="menuitem" onClick={() => setMenu(false)}><Icon name="user" size={18} />Profile &amp; Settings</Link>}
                  <button type="button" role="menuitem" className="menu-logout" onClick={signOut}><Icon name="logout" size={18} />Log out</button>
                </div>
              </>
            )}
          </div>
        </header>

        {role === 'student' && !setupDone(profile) && pathname !== '/setup' && (
          <div className="setup-banner" role="status">
            <span><b>You are looking around.</b> Finish setting up to start learning and save your progress.</span>
            <Link to="/setup" className="btn btn-light sm">Finish setting up</Link>
          </div>
        )}
        <div className="content">
          <p className="crumbs">
            <Link to="/" aria-label="Home"><Icon name="home" size={18} /></Link>
            {[...crumbs, heading].filter((c, i, a) => !(i === a.length - 1 && heading === 'Home')).map((c) => (
              <span key={c}> › {c}</span>
            ))}
          </p>
          {children}
        </div>
      </div>

      {role === 'student' && pathname !== '/tutor' && (
        <Link to="/tutor" className="tutor-fab"><Icon name="spark" size={22} /><span>Ask the tutor</span></Link>
      )}
    </div>
  );
}
