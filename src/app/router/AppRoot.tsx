import { Outlet } from 'react-router';
import { AppProvider } from '@/app/providers/AppProvider';

export function AppRoot() {
  return (
    <AppProvider>
      <Outlet />
    </AppProvider>
  );
}
