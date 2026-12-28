/** Nama game yang sedang dibuka (atribut data-permainan di <html>): awalan semua simpanan di browser, supaya antar-game tidak tertukar. */
export const AWALAN = globalThis.document?.documentElement.dataset.permainan ?? 'ekspedisi';
