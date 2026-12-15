import { Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

class ErrorBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div role="alert">
          <p>Panel Gloo gagal dimuat.</p>
          <button onClick={() => window.location.reload()}>Muat ulang</button>
        </div>
      );
    }
    return this.props.children;
  }
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing renderer root');

createRoot(root).render(
  <ErrorBoundary>
    <h1>Gloo</h1>
  </ErrorBoundary>,
);
