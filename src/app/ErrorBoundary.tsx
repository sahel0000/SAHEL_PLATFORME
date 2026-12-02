import { Component, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="grid min-h-screen place-items-center p-6 text-center">
        <div><p className="mb-3">حدث خطأ غير متوقع · Une erreur est survenue · Something went wrong</p>
          <button className="btn-primary" onClick={() => location.reload()}>↻</button></div>
      </main>
    );
  }
}
