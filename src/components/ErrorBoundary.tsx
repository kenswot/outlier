import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Graceful crash recovery boundary preserving saved local progress.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('OUTLIER ErrorBoundary caught:', error, info.componentStack);
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-5">
        <div className="outlier-card w-full max-w-md rounded-3xl p-6 text-center">
          <span
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--state-incorrect-soft)',
              color: 'var(--state-incorrect)',
            }}
          >
            <AlertTriangle className="h-6 w-6" />
          </span>
          <h1 className="font-display mt-4 text-2xl font-semibold">Something went off-track</h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--ink-secondary)' }}>
            Your saved progress and puzzle history are safe on this device.
          </p>
          <p
            className="font-mono-num mt-2 rounded-xl px-3 py-2 text-xs"
            style={{ backgroundColor: 'var(--bg-stage)', color: 'var(--ink-muted)' }}
          >
            {this.state.errorMessage}
          </p>
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={this.handleRecover}
              className="btn-primary-tactile inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Return to Game</span>
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="outlier-tile outlier-tile-interactive inline-flex flex-1 cursor-pointer items-center justify-center rounded-2xl px-5 py-3 text-sm font-semibold"
            >
              Reload App
            </button>
          </div>
        </div>
      </div>
    );
  }
}
