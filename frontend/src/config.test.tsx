import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AppShell from './components/AppShell';
import { NAV_ITEMS } from './config';
import { BUDIDAYA_TOKENS } from './styles.test-data';

describe('NAV_ITEMS', () => {
  it('mendefinisikan 10 modul dengan path unik', () => {
    expect(NAV_ITEMS).toHaveLength(10);
    expect(new Set(NAV_ITEMS.map(i => i.path)).size).toBe(10);
    expect(NAV_ITEMS.map(i => i.label)).toContain('Monitoring Stok');
  });
});

describe('AppShell', () => {
  it('menampilkan menu, nama user, dan tombol keluar', () => {
    render(
      <MemoryRouter>
        <AppShell user={{ email: 'ani@javina.id', nama: 'Ani Lestari' }} onLogout={() => undefined}>
          <div>Konten uji</div>
        </AppShell>
      </MemoryRouter>
    );
    expect(screen.getAllByText('Monitoring Stok').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ani Lestari').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Keluar' })).toBeInTheDocument();
    expect(screen.getByText('Konten uji')).toBeInTheDocument();
  });
});

describe('token desain starter', () => {
  it('memuat palet dan font sesuai starter', () => {
    expect(BUDIDAYA_TOKENS.colors.royal).toBe('#0C5D25');
    expect(BUDIDAYA_TOKENS.colors.mustard).toBe('#E5A403');
    expect(BUDIDAYA_TOKENS.fonts).toContain('Figtree');
    expect(BUDIDAYA_TOKENS.fonts).toContain('Heebo');
  });
});
