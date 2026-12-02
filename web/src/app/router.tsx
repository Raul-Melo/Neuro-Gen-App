import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppShell } from '@/shared/components/layout/AppShell'
import { PageSpinner } from '@/shared/components/ui'
import { useAuthStore } from '@/shared/stores/auth.store'

const lazy_ = <T extends React.ComponentType>(fn: () => Promise<{ [k: string]: T }>, key: string) =>
  lazy(() => fn().then((m) => ({ default: m[key] as T })))

// Auth
const LoginPage            = lazy_(() => import('@/features/auth/pages/LoginPage'),            'LoginPage')
const RegisterPage         = lazy_(() => import('@/features/auth/pages/RegisterPage'),         'RegisterPage')
const ForgotPasswordPage   = lazy_(() => import('@/features/auth/pages/ForgotPasswordPage'),   'ForgotPasswordPage')
const ResetPasswordPage    = lazy_(() => import('@/features/auth/pages/ResetPasswordPage'),    'ResetPasswordPage')
const VerifyEmailPage      = lazy_(() => import('@/features/auth/pages/VerifyEmailPage'),      'VerifyEmailPage')
const TermsPage            = lazy_(() => import('@/features/auth/pages/TermsPage'),            'TermsPage')
const PrivacyPage          = lazy_(() => import('@/features/auth/pages/PrivacyPage'),          'PrivacyPage')
const OnboardingPage       = lazy_(() => import('@/features/onboarding/pages/OnboardingPage'), 'OnboardingPage')
const AcceptInvitePage     = lazy_(() => import('@/features/links/pages/AcceptInvitePage'),    'AcceptInvitePage')

// App
const DashboardPage      = lazy_(() => import('@/features/dashboard/pages/DashboardPage'),       'DashboardPage')
const AgendaPage         = lazy_(() => import('@/features/agenda/pages/AgendaPage'),             'AgendaPage')
const FocusPage          = lazy_(() => import('@/features/focus/pages/FocusPage'),               'FocusPage')
const EmotionalPage      = lazy_(() => import('@/features/emotional/pages/EmotionalPage'),       'EmotionalPage')
const VaultPage          = lazy_(() => import('@/features/vault/pages/VaultPage'),               'VaultPage')
const LinksPage          = lazy_(() => import('@/features/links/pages/LinksPage'),               'LinksPage')
const NotificationsPage  = lazy_(() => import('@/features/notifications/pages/NotificationsPage'), 'NotificationsPage')
const SettingsPage       = lazy_(() => import('@/features/settings/pages/SettingsPage'),         'SettingsPage')

// eslint-disable-next-line react-refresh/only-export-components
function S({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PageSpinner />}>{children}</Suspense>
}

// Home por papel: Apoio acompanha o Titular pela Agenda; Titular vê o painel.
function homeFor(role?: string) {
  return role === 'APOIO' ? '/agenda' : '/dashboard'
}

// eslint-disable-next-line react-refresh/only-export-components
function RequireAuth({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <>{children}</>
}

// Rotas exclusivas do Titular. Apoio é redirecionado para a home dele (Agenda).
// eslint-disable-next-line react-refresh/only-export-components
function RequireTitular({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  if (user?.role !== 'TITULAR') return <Navigate to="/agenda" replace />
  return <>{children}</>
}

// Onboarding só se aplica ao Titular; Apoio vai direto para a experiência dele.
// eslint-disable-next-line react-refresh/only-export-components
function RequireOnboarding({ children }: { children: React.ReactNode }) {
  const hasCompletedOnboarding = useAuthStore((s) => s.hasCompletedOnboarding)
  const user = useAuthStore((s) => s.user)
  if (user?.role !== 'APOIO' && !hasCompletedOnboarding) return <Navigate to="/onboarding" replace />
  return <>{children}</>
}

// eslint-disable-next-line react-refresh/only-export-components
function HomeRedirect() {
  const user = useAuthStore((s) => s.user)
  return <Navigate to={homeFor(user?.role)} replace />
}

export const router = createBrowserRouter([
  // Públicas
  { path: '/login',            element: <S><LoginPage /></S> },
  { path: '/register',         element: <S><RegisterPage /></S> },
  { path: '/forgot-password',  element: <S><ForgotPasswordPage /></S> },
  { path: '/reset-password',   element: <S><ResetPasswordPage /></S> },
  { path: '/verify-email',     element: <S><VerifyEmailPage /></S> },
  { path: '/terms',            element: <S><TermsPage /></S> },
  { path: '/privacy',          element: <S><PrivacyPage /></S> },
  { path: '/invite/accept',    element: <S><AcceptInvitePage /></S> },

  // Onboarding — requer auth, mas NÃO exige onboarding completo
  {
    path: '/onboarding',
    element: <RequireAuth><S><OnboardingPage /></S></RequireAuth>,
  },

  // Protegidas — requer auth + onboarding completo
  {
    element: (
      <RequireAuth>
        <RequireOnboarding>
          <AppShell />
        </RequireOnboarding>
      </RequireAuth>
    ),
    children: [
      { path: '/dashboard',     element: <RequireTitular><S><DashboardPage /></S></RequireTitular> },
      { path: '/agenda',        element: <S><AgendaPage /></S> },
      { path: '/focus',         element: <RequireTitular><S><FocusPage /></S></RequireTitular> },
      { path: '/emotional',     element: <S><EmotionalPage /></S> },
      { path: '/vault',         element: <RequireTitular><S><VaultPage /></S></RequireTitular> },
      { path: '/links',         element: <RequireTitular><S><LinksPage /></S></RequireTitular> },
      { path: '/notifications', element: <RequireTitular><S><NotificationsPage /></S></RequireTitular> },
      { path: '/settings',      element: <S><SettingsPage /></S> },
    ],
  },

  { path: '/',  element: <RequireAuth><HomeRedirect /></RequireAuth> },
  { path: '*',  element: <RequireAuth><HomeRedirect /></RequireAuth> },
])
