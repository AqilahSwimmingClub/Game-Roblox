/** "sudut; besar=60; titik=A,B,C" → kode SVG. Melempar galat bila bentuknya tidak dikenal atau isinya tidak lengkap. */
export function gambarkan(perintah: string): string;
/** Kode SVG → PNG. Dibuka sebagai gambar, jadi skrip dan tautan di dalamnya tidak berjalan. */
export function cetakPng(kode: string): Promise<Uint8Array>;
