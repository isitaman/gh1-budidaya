import { HashRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AppShell from './components/AppShell';
import Sprite from './components/Sprite';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } }
});

/** Placeholder sebelum AuthProvider (Task 6). */
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Sprite />
      <HashRouter>
        <AppShell user={{ email: 'demo@javina.id', nama: 'Demo' }} onLogout={() => undefined}>
          <div className="card p-5 text-[12.5px] text-mist">Pilih modul di sidebar.</div>
        </AppShell>
      </HashRouter>
    </QueryClientProvider>
  );
}
