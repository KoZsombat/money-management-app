import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSession } from '../lib/auth-client';
import { getDb } from '../lib/db';
import { DataProvider, useData } from '../lib/data';
import { AppShell } from './AppShell';
import { ErrorState, FullScreenLoader } from './ui';

export function SignedInDestination() {
  const { t } = useTranslation();
  const session = useSession();
  const userId = session.data?.user.id;
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    getDb(userId)
      .profile.get('profile')
      .then((profile) => {
        if (!active) return;
        const shared = window.sessionStorage.getItem('mm-shared-text');
        if (!profile) {
          setTarget('/onboarding');
          return;
        }
        if (shared && shared.trim()) {
          window.sessionStorage.removeItem('mm-shared-text');
          setTarget(`/import?tab=message&text=${encodeURIComponent(shared)}`);
          return;
        }
        setTarget('/home');
      })
      .catch(() => {
        if (active) setTarget('/onboarding');
      });
    return () => {
      active = false;
    };
  }, [userId]);

  if (!target) return <FullScreenLoader label={t('ui.loading')} />;
  return <Navigate to={target} replace />;
}

export function PublicOnly({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const session = useSession();
  if (session.isPending) return <FullScreenLoader label={t('ui.loading')} />;
  if (session.data?.user) return <SignedInDestination />;
  return <>{children}</>;
}

function DataError({ message }: { message: string }) {
  const { t } = useTranslation();
  return (
    <ErrorState
      title={t('errors.title')}
      body={`${t('errors.loadFailed')} (${message})`}
      retryLabel={t('actions.retry')}
      onRetry={() => window.location.reload()}
    />
  );
}

function ProfileGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const data = useData();
  if (data.status === 'loading') {
    return <FullScreenLoader label={t('ui.loading')} />;
  }
  if (data.status === 'error') return <DataError message={data.error} />;
  if (!data.data.profile) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

function ProfileReverseGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const data = useData();
  if (data.status === 'loading') {
    return <FullScreenLoader label={t('ui.loading')} />;
  }
  if (data.status === 'error') return <DataError message={data.error} />;
  if (data.data.profile) return <Navigate to="/home" replace />;
  return <>{children}</>;
}

export function AuthedLayout() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.isPending) return <FullScreenLoader label={t('ui.loading')} />;
  const user = session.data?.user;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <DataProvider userId={user.id}>
      <ProfileGate>
        <AppShell />
      </ProfileGate>
    </DataProvider>
  );
}

export function OnboardingLayout() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.isPending) return <FullScreenLoader label={t('ui.loading')} />;
  const user = session.data?.user;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <DataProvider userId={user.id}>
      <ProfileReverseGate>
        <Outlet />
      </ProfileReverseGate>
    </DataProvider>
  );
}
