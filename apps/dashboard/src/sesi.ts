/** Guru yang sedang masuk + pengaturan sekolah, dipakai bersama oleh semua halaman. */
import { api } from './lib.js';

export interface Batas {
  istimewa: number;
  baik: number;
  memadai: number;
}
export interface Saya {
  id: string;
  name: string;
  email: string;
  admin: boolean;
  classes: string[];
  sekolah: string;
  batas: Batas;
}
let saya: Saya | null = null;
export const me = () => saya!;
export const sudahMasuk = () => !!saya;
export function lupakan() {
  saya = null;
}
export async function muatSaya() {
  const r = await api<{ teacher: Omit<Saya, 'sekolah' | 'batas'>; sekolah: string; batas: Batas }>('/auth/me');
  saya = { ...r.teacher, sekolah: r.sekolah, batas: r.batas };
}
