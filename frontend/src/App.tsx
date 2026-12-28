import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import {
  BarChart3,
  Bird,
  CalendarDays,
  CircleUserRound,
  Home,
  Package,
  Settings,
  Syringe,
  type LucideIcon
} from 'lucide-react';
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation
} from 'react-router-dom';
import { BottomNav } from './components/common/BottomNav';
import { ToastProvider } from './components/ui/Toast';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { DailyEntryProvider } from './hooks/useDailyEntry';
import { ThemeProvider } from './hooks/useTheme';
import { BatchCreation } from './pages/BatchCreation';
import { BatchDetail } from './pages/BatchDetail';
import { Calendar } from './pages/Calendar';
import { CareTemplate } from './pages/CareTemplate';
import { DailyEntry } from './pages/DailyEntry';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/Login';
import { Population } from './pages/Population';
import { PopulationGroup } from './pages/PopulationGroup';
import { Settings as SettingsPage } from './pages/Settings';
import { StockManagement } from './pages/StockManagement';
import { VaccineSchedule } from './pages/VaccineSchedule';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false
    }
  }
});

const railLinks: Array<{ to: string; label: string; icon: LucideIcon }> = [
  { to: '/', label: 'Tableau', icon: Home },
  { to: '/entry', label: 'Saisie', icon: BarChart3 },
  { to: '/population', label: 'Cheptel', icon: Bird },
  { to: '/calendar', label: 'Calendrier', icon: CalendarDays },
  { to: '/stock', label: 'Stock', icon: Package },
  { to: '/vaccines', label: 'Entretien', icon: Syringe },
  { to: '/settings', label: 'Réglages', icon: Settings }
];

function DesktopRail() {
  return (
    <aside className="desktop-rail">
      <div className="brand-mark">MP</div>
      {railLinks.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) => (isActive ? 'active' : '')}
        >
          <Icon size={21} />
          <span>{label}</span>
        </NavLink>
      ))}
      <NavLink to="/settings" className="rail-profile">
        <CircleUserRound size={22} />
        <span>Mon profil</span>
      </NavLink>
    </aside>
  );
}

function Layout() {
  const location = useLocation();
  const hasFixedAction =
    location.pathname === '/entry' || location.pathname === '/batches/new';

  useEffect(() => {
    window.scrollTo({ top: 0 });
    document.querySelector<HTMLElement>('.app-content')?.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="app-canvas">
      <div className="app-shell">
        <DesktopRail />
        <main className={`app-content ${hasFixedAction ? 'has-fixed-action' : ''}`}>
          <div className="page-enter" key={location.pathname}>
            <Outlet />
          </div>
        </main>
        <BottomNav />
      </div>
    </div>
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="app-canvas">
        <div className="app-loading">
          <div className="brand-mark large">MP</div>
          <div className="app-loading-bar">
            <span />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/entry" element={<DailyEntry />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/stock" element={<StockManagement />} />
        <Route path="/batches/new" element={<BatchCreation />} />
        <Route path="/batches/:batchId" element={<BatchDetail />} />
        <Route path="/population" element={<Population />} />
        <Route path="/population/:batchId" element={<PopulationGroup />} />
        <Route path="/vaccines" element={<VaccineSchedule />} />
        <Route path="/care-template" element={<CareTemplate />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <DailyEntryProvider>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </DailyEntryProvider>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
