import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && parsed.error) {
          friendlyMessage = `${parsed.error} (Operation: ${parsed.operationType}, Path: ${parsed.path ?? 'unknown'})`;
        }
      } catch {
        // non-JSON error
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF7F8] p-6">
          <div className="max-w-lg w-full bg-white border border-rose-200 rounded-lg p-8 shadow-sm">
            <p className="text-xs font-semibold text-[#9E1B32] mb-2">Application Error</p>
            <h1 className="text-xl font-bold text-[#6D0F24] mb-3">
              Monarch Academy – Operation Blocked
            </h1>
            <p className="text-sm text-slate-600 mb-6 break-words">{friendlyMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#6D0F24] text-white text-sm font-medium rounded-md hover:bg-[#861630] transition-colors cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
