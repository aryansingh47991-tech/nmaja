import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'Something unexpected went wrong.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error) {
        readable = `${parsed.operationType?.toUpperCase() || 'DATA'} check: ${parsed.error}`;
      }
    } catch {
      // keep original message
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl border border-[#EAE6F5] bg-[#FAFAFC] p-8 text-center shadow-[0_20px_50px_-20px_rgba(112,71,235,0.18)]">
            <div className="w-12 h-12 rounded-2xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center mx-auto mb-5">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-[#141122] mb-2">
              We paused to protect your session
            </h2>
            <p className="text-sm text-[#5B5675] mb-6 leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#7047EB] text-white text-sm font-semibold hover:bg-[#5E35D8] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload VYBEMATE
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
