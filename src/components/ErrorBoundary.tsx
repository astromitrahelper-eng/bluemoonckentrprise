import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-xl bg-white border border-[#DCE4F0] p-8 shadow-sm">
            <h1 className="text-2xl font-display font-semibold text-[#0B1936]">
              Unable to complete request
            </h1>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Something interrupted this action. Please refresh or sign in again to continue shopping.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 rounded-lg bg-[#0B1936] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#132954]"
            >
              Reload Store
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
