import React from 'react';
import Shell from '../layout/Shell';
import Icon from '../Icon';

// Placeholder for screens that arrive in later build phases
export default function Soon({ phase, what, icon = 'spark' }) {
  return (
    <Shell>
      <div className="card soon">
        <span className="soon-icon"><Icon name={icon} size={28} /></span>
        <div>
          <h2>Coming in phase {phase}</h2>
          <p>{what}</p>
        </div>
      </div>
    </Shell>
  );
}
