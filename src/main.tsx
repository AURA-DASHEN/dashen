import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected application error.' };
  }

  componentDidCatch(error: Error) {
    console.error('Application boundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', background: '#04040E', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, fontFamily: 'sans-serif' }}>
          <div style={{ maxWidth: 460, background: '#0D0E1C', border: '1px solid #242642', borderRadius: 16, padding: 24 }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#FFB020', marginBottom: 8 }}>Blaze by Aura — Session Recovery</div>
            <div style={{ fontSize: 13, color: '#A6ACC4', lineHeight: 1.6, marginBottom: 16 }}>
              A workspace sync or rendering error occurred. Reload to restore your session safely.
            </div>
            <button
              onClick={() => window.location.reload()}
              style={{ padding: '10px 18px', borderRadius: 10, border: 'none', background: '#FFB020', color: '#000', fontWeight: 800, cursor: 'pointer' }}
            >
              Reload Blaze
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
