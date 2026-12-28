import { describe, expect, it } from 'vitest';
import { formatAngka, formatTgl, hariIni, intNonNeg, intNonZero, intPos, wajib } from './form';

describe('form helpers', () => {
  it('intPos', () => {
    expect(() => intPos('0', 'Qty')).toThrow(/harus bilangan bulat > 0/);
    expect(() => intPos('2.5', 'Qty')).toThrow();
    expect(() => intPos('', 'Qty')).toThrow(/wajib diisi/);
    expect(intPos('3', 'Qty')).toBe(3);
    expect(intPos(7, 'Qty')).toBe(7);
  });

  it('intNonNeg', () => {
    expect(intNonNeg('0', 'Qty')).toBe(0);
    expect(() => intNonNeg('-1', 'Qty')).toThrow(/>= 0/);
    expect(() => intNonNeg('abc', 'Qty')).toThrow();
  });

  it('intNonZero', () => {
    expect(() => intNonZero('0', 'Jumlah')).toThrow(/!= 0/);
    expect(intNonZero('-4', 'Jumlah')).toBe(-4);
  });

  it('wajib', () => {
    expect(() => wajib('   ', 'Nama')).toThrow(/wajib diisi/);
    expect(wajib('  Ani ', 'Nama')).toBe('Ani');
  });

  it('hariIni format yyyy-MM-dd', () => {
    expect(hariIni()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('formatAngka memuat pemisah ribuan', () => {
    const s = formatAngka(1500);
    expect(s).toMatch(/1[.,]500/);
    expect(formatAngka(-2)).toBe('-2');
  });

  it('formatTgl kosong / valid', () => {
    expect(formatTgl('')).toBe('');
    expect(formatTgl('bukan tanggal')).toBe('');
    expect(formatTgl('2026-01-02T03:04:05.000Z')).toMatch(/^02\/01\/2026/);
  });
});
