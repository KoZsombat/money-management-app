import { Suspense, lazy, type ComponentType, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { AppShell } from './components/AppShell';
import { loadNamespaces } from './i18n';
import AuthLayout from './pages/auth/AuthLayout';

type PageModule = { default: ComponentType };

function lazyPage(
  namespaces: Parameters<typeof loadNamespaces>[0],
  loadPage: () => Promise<PageModule>,
) {
  return lazy(async () => {
    const [page] = await Promise.all([loadPage(), loadNamespaces(namespaces)]);
    return page;
  });
}

const OnboardingPage = lazyPage(['onboarding'], () =>
  import('./pages/OnboardingPage'),
);
const HomePage = lazyPage(['home'], () => import('./pages/HomePage'));
const TransactionsPage = lazyPage(['transactions'], () =>
  import('./pages/TransactionsPage'),
);
const TransactionNewPage = lazyPage(['transactions'], () =>
  import('./pages/TransactionNewPage'),
);
const PlanPage = lazyPage(['plan'], () => import('./pages/PlanPage'));
const GoalsPage = lazyPage(['goals'], () => import('./pages/GoalsPage'));
const SettingsPage = lazyPage(['settings'], () =>
  import('./pages/SettingsPage'),
);
const NotFoundPage = lazyPage([], () => import('./pages/NotFoundPage'));
const SignInPage = lazyPage(['auth'], () => import('./pages/auth/SignInPage'));
const SignUpPage = lazyPage(['auth'], () => import('./pages/auth/SignUpPage'));

function AppLoading() {
  const { t } = useTranslation();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl items-center justify-center border-x-2 border-black bg-white p-6">
      <p className="text-xs font-bold uppercase tracking-widest">
        {t('ui.loading')}
      </p>
    </main>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const location = useLocation();

  return (
    <AppErrorBoundary key={location.pathname}>
      {children}
    </AppErrorBoundary>
  );
}

export function App() {
  return (
    <RoutedErrorBoundary>
      <Suspense fallback={<AppLoading />}>
        <Routes>
          <Route path="/onboarding" element={<OnboardingPage />} />

          <Route element={<AppShell />}>
            <Route index element={<HomePage />} />
            <Route path="transactions" element={<TransactionsPage />} />
            <Route path="transactions/new" element={<TransactionNewPage />} />
            <Route path="plan" element={<PlanPage />} />
            <Route path="goals" element={<GoalsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          <Route element={<AuthLayout />}>
            <Route path="login" element={<SignInPage />} />
            <Route path="register" element={<SignUpPage />} />
          </Route>

          <Route path="/auth" element={<Navigate to="/login" replace />} />
          <Route
            path="/auth/sign-in"
            element={<Navigate to="/login" replace />}
          />
          <Route
            path="/auth/sign-up"
            element={<Navigate to="/register" replace />}
          />
        </Routes>
      </Suspense>
    </RoutedErrorBoundary>
  );
}
