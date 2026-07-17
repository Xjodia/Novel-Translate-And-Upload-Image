import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-50 text-slate-800 p-8">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Đã xảy ra lỗi giao diện (Crash)</h1>
          <p className="mb-4 text-center max-w-2xl">
            Ứng dụng gặp lỗi khi hiển thị. Dữ liệu của bạn có thể vẫn an toàn trong bộ nhớ.
            Vui lòng tải lại trang.
          </p>
          <div className="bg-slate-200 p-4 rounded text-sm font-mono max-w-2xl overflow-auto mb-6">
            {this.state.error?.toString()}
          </div>
          <button 
            onClick={() => window.location.reload()}
            className="px-6 py-2 bg-indigo-600 text-white rounded-lg shadow hover:bg-indigo-700"
          >
            Tải lại trang
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
