import React from 'react';

// Shows a friendly screen instead of a blank page if something breaks
export default class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error, info) { console.error('StepUp Maths error', error, info?.componentStack); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="splash">
        <img src="/icon.svg" alt="" width="56" height="56" />
        <h2>Something went wrong</h2>
        <p>Your answers so far are saved. Reload the page to carry on.</p>
        <button className="btn btn-primary" onClick={() => window.location.assign('/')}>Reload StepUp Maths</button>
      </div>
    );
  }
}
