import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AppShell from './components/AppShell';
import Sprite from './components/Sprite';
import LoginPage from './pages/LoginPage';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { ToastProvider } from './components/ToastProvider';
import MasterPage from './features/master/MasterPage';
import MonitoringPage from './features/monitoring/MonitoringPage';
import DistribusiPage from './features/distribusi/DistribusiPage';
import PenerimaanPage from './features/penerimaan/PenerimaanPage';
import PerpindahanPage from './features/perpindahan/PerpindahanPage';
import SplittingPage from './features/splitting/SplittingPage';
import StokKeluarPage from './features/stokkeluar/StokKeluarPage';
import OpnamePage from './features/opname/OpnamePage';
import MinusPage from './features/minus/MinusPage';
import RiwayatPage from './features/riwayat/RiwayatPage';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } }
});

function Gate() {
  const { user, logout } = useAuth();
  if (!user) return <LoginPage />;
  return (
    <AppShell user={{ email: user.email, nama: user.nama }} onLogout={logout}>
      <Routes>
        <Route path="/" element={<Navigate to="/monitoring" replace />} />
        <Route path="/monitoring" element={<MonitoringPage />} />
        <Route path="/distribusi" element={<DistribusiPage />} />
        <Route path="/penerimaan" element={<PenerimaanPage />} />
        <Route path="/perpindahan" element={<PerpindahanPage />} />
        <Route path="/splitting" element={<SplittingPage />} />
        <Route path="/stokkeluar" element={<StokKeluarPage />} />
        <Route path="/opname" element={<OpnamePage />} />
        <Route path="/minus" element={<MinusPage />} />
        <Route path="/riwayat" element={<RiwayatPage />} />
        <Route path="/master" element={<MasterPage />} />
        <Route path="*" element={<Navigate to="/monitoring" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Sprite />
      <HashRouter>
        <ToastProvider>
          <AuthProvider>
            <Gate />
          </AuthProvider>
        </ToastProvider>
      </HashRouter>
    </QueryClientProvider>
  );
}
