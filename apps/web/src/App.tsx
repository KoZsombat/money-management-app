import { Suspense, lazy, type ComponentType, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import {
  AuthedLayout,
  OnboardingLayout,
  PublicOnly,
} from './components/RouteGuards';
import { FullScreenLoader } from './components/ui';
import { loadNamespaces } from './i18n';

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

const LandingPage = lazyPage(
  ['landing', 'auth'],
  () => import('./pages/LandingPage'),
);
const SignInPage = lazyPage(['auth'], () => import('./pages/auth/SignInPage'));
const SignUpPage = lazyPage(['auth'], () => import('./pages/auth/SignUpPage'));
const VerifyEmailPage = lazyPage(
  ['auth'],
  () => import('./pages/auth/VerifyEmailPage'),
);
const ForgotPasswordPage = lazyPage(
  ['auth'],
  () => import('./pages/auth/ForgotPasswordPage'),
);
const ResetPasswordPage = lazyPage(
  ['auth'],
  () => import('./pages/auth/ResetPasswordPage'),
);
const OnboardingPage = lazyPage(
  ['onboarding'],
  () => import('./pages/OnboardingPage'),
);
const HomePage = lazyPage(['home'], () => import('./pages/HomePage'));
const TransactionsPage = lazyPage(
  ['transactions'],
  () => import('./pages/TransactionsPage'),
);
const TransactionNewPage = lazyPage(
  ['transactions'],
  () => import('./pages/TransactionNewPage'),
);
const ImportPage = lazyPage(['import'], () => import('./pages/ImportPage'));
const SharePage = lazyPage([], () => import('./pages/SharePage'));
const BankCallbackPage = lazyPage(
  ['import'],
  () => import('./pages/BankCallbackPage'),
);
const PlanPage = lazyPage(['plan'], () => import('./pages/PlanPage'));
const GoalsPage = lazyPage(['goals'], () => import('./pages/GoalsPage'));
const SettingsPage = lazyPage(
  ['settings'],
  () => import('./pages/SettingsPage'),
);
const NotFoundPage = lazyPage([], () => import('./pages/NotFoundPage'));

function AppLoading() {
  const { t } = useTranslation();

  return <FullScreenLoader label={t('ui.loading')} />;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const location = useLocation();

  return (
    <AppErrorBoundary key={location.pathname}>{children}</AppErrorBoundary>
  );
}

export function App() {
  return (
    <RoutedErrorBoundary>
      <Suspense fallback={<AppLoading />}>
        <Routes>
          <Route
            path="/"
            element={
              <PublicOnly>
                <LandingPage />
              </PublicOnly>
            }
          />
          <Route
            path="/login"
            element={
              <PublicOnly>
                <SignInPage />
              </PublicOnly>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnly>
                <SignUpPage />
              </PublicOnly>
            }
          />
          <Route
            path="/verify-email"
            element={
              <PublicOnly>
                <VerifyEmailPage />
              </PublicOnly>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <PublicOnly>
                <ForgotPasswordPage />
              </PublicOnly>
            }
          />
          <Route
            path="/reset-password"
            element={
              <PublicOnly>
                <ResetPasswordPage />
              </PublicOnly>
            }
          />
          <Route path="/share" element={<SharePage />} />

          <Route element={<OnboardingLayout />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
          </Route>

          <Route element={<AuthedLayout />}>
            <Route path="/home" element={<HomePage />} />
            <Route path="/transactions" element={<TransactionsPage />} />
            <Route path="/transactions/new" element={<TransactionNewPage />} />
            <Route
              path="/transactions/:id/edit"
              element={<TransactionNewPage />}
            />
            <Route path="/import" element={<ImportPage />} />
            <Route path="/bank/callback" element={<BankCallbackPage />} />
            <Route path="/plan" element={<PlanPage />} />
            <Route path="/goals" element={<GoalsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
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
