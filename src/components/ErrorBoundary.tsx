import React from 'react';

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
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d16] p-6 text-[#f8fafc]">
          <div className="w-full max-w-md rounded-lg border border-[#334155] bg-[#0f172a] p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#facc15]">
              Bahay ni Kuya Session Interrupted
            </h2>
            <p className="text-xs text-[#cbd5e1] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-md bg-[#38bdf8] text-[#08101c] text-xs font-semibold cursor-pointer"
            >
              Reload PBB House
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
