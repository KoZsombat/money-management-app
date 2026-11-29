import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { primaryButtonClass } from './ui';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

function ErrorScreen({ message }: { message: string }) {
  const { t } = useTranslation();

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-3xl content-center gap-3 border-x-2 border-black bg-white p-6">
      <p className="text-xs font-bold uppercase tracking-widest">
        {t('errors.title')}
      </p>
      <h1 className="text-2xl font-bold uppercase tracking-wide">
        {t('errors.title')}
      </h1>
      <p className="text-sm">{t('errors.description')}</p>
      {message ? (
        <pre className="overflow-auto border-2 border-black p-2 text-xs">
          {message}
        </pre>
      ) : null}
      <Link className={`${primaryButtonClass} w-fit`} to="/">
        {t('errors.goHome')}
      </Link>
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
