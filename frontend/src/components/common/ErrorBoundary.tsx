import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

interface Props {
  children: React.ReactNode;
  fallbackTitle?: string;
}

class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Something went wrong rendering this section.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught error:', error);
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-5 rounded-2xl bg-[#FEE2E2]/60 dark:bg-[#7F1D1D]/30 border border-[#FECACA] dark:border-[#7F1D1D] text-center space-y-3">
          <p className="text-sm font-semibold text-[#991B1B] dark:text-[#FCA5A5]">
            {this.props.fallbackTitle || 'Unable to display this content'}
          </p>
          <p className="text-xs text-[#7F1D1D] dark:text-[#FECACA]">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="px-4 py-1.5 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold transition-colors"
          >
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
