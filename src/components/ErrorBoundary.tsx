import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#EAF3FC] p-6">
          <div className="bg-white border border-[#C2D6EA] rounded-2xl p-6 max-w-md w-full text-center space-y-4">
            <h1 className="font-display text-xl font-bold text-[#132338]">
              Terjadi kendala saat memuat aplikasi
            </h1>
            <p className="text-sm text-[#455870] leading-relaxed">
              Silakan muat ulang halaman ini. Jika kendala terus muncul, pastikan koneksi internet aktif.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#1B5E9A] hover:bg-[#2A72B5] text-white text-sm font-semibold cursor-pointer"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
