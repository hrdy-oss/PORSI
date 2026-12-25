import { createBrowserRouter } from 'react-router';
import { AppRoot } from '@/app/router/AppRoot';
import { OnboardingGate, RequireOnboarding } from '@/app/router/guards';
import { AppShell } from '@/components/navigation/AppShell';
import { BudgetPage } from '@/features/budget/BudgetPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { NotFoundPage } from '@/features/not-found/NotFoundPage';
import { OnboardingPage } from '@/features/onboarding/OnboardingPage';
import { ProfilePage } from '@/features/settings/ProfilePage';
import { SavingsPage } from '@/features/savings/SavingsPage';
import { TransactionsPage } from '@/features/transactions/TransactionsPage';

export const routes = [
  {
    element: <AppRoot />,
    children: [
      {
        path: '/onboarding',
        element: (
          <OnboardingGate>
            <OnboardingPage />
          </OnboardingGate>
        ),
      },
      {
        path: '/',
        element: (
          <RequireOnboarding>
            <AppShell />
          </RequireOnboarding>
        ),
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'transaksi', element: <TransactionsPage /> },
          { path: 'anggaran', element: <BudgetPage /> },
          { path: 'tabungan', element: <SavingsPage /> },
          { path: 'profil', element: <ProfilePage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
