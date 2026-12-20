import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

function ErrorScreen({ message }: { message: string }) {
  const { t } = useTranslation();

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-xl content-center gap-3 px-4 py-10">
      <h1 className="text-xl font-semibold text-text">{t('errors.title')}</h1>
      <p className="text-sm text-muted">{t('errors.description')}</p>
      {message ? (
        <pre className="overflow-auto rounded-row border border-border bg-bg-subtle p-3 text-xs text-muted">
          {message}
        </pre>
      ) : null}
      <div>
        <Link className="btn btn-primary w-fit" to="/">
          {t('errors.goHome')}
        </Link>
      </div>
    </main>
  );
}

export class AppErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  override render() {
    if (this.state.error) {
      return <ErrorScreen message={this.state.error.message} />;
    }
    return this.props.children;
  }
}
