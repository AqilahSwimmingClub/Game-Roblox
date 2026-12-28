/** Halaman depan Djawas EduPlay: katalog game + satu kotak kode yang membuka game pilihan guru. */
import { gameTablet } from '@eduverse/shared';
import { SERVER_URL } from './net/server.js';

const form = document.querySelector<HTMLFormElement>('#masuk')!;
const input = document.querySelector<HTMLInputElement>('#kode')!;
const pesan = document.querySelector<HTMLElement>('#pesan')!;
const tombol = form.querySelector('button')!;

input.addEventListener('input', () => {
  input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  pesan.textContent = '';
});
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const kode = input.value;
  if (kode.length < 4) {
    pesan.textContent = 'Ketik kode di kartumu atau kode dari guru.';
    return input.focus();
  }
  tombol.disabled = true;
  pesan.textContent = 'Mencari permainanmu…';
  let game = 'eduverse';
  try {
    const r = await fetch(`${SERVER_URL}/api/public/masuk/${kode}`, { signal: AbortSignal.timeout(10_000) });
    const d = (await r.json()) as { game?: string; error?: string };
    if (!r.ok) {
      tombol.disabled = false;
      pesan.textContent = d.error ?? 'Kode tidak ditemukan. Periksa lagi kodenya.';
      return;
    }
    game = d.game ?? game;
  } catch {
    tombol.disabled = false;
    pesan.textContent = 'Internet terputus. Periksa Wi-Fi, lalu tekan Masuk lagi.';
    return;
  }
  location.href = gameTablet(game) ? `/${game}/?kode=${kode}` : `/?kode=${kode}`;
});
// kembali dari game lewat tombol Kembali peramban
addEventListener('pageshow', () => {
  tombol.disabled = false;
  pesan.textContent = '';
});
