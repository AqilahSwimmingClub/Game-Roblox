import { QUESTION_IMAGE_MAX } from '@eduverse/shared';

/** Perkecil gambar di perangkat guru (WebP; JPEG bila peramban tidak bisa) agar hemat penyimpanan database dan ringan di HP siswa. `src` = berkas pilihan guru atau data URL dari Word. */
export async function shrinkImage(src: Blob | string, size = 720, max = QUESTION_IMAGE_MAX): Promise<string> {
  const url = typeof src === 'string' ? src : URL.createObjectURL(src);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('Gambar rusak'));
      i.src = url;
    });
    const k = Math.min(1, size / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * k));
    c.height = Math.max(1, Math.round(img.height * k));
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    // sasaran ±40 KB (gambar soal) / ±12 KB (gambar pilihan); mutu tidak diturunkan di bawah 0,5 supaya tulisan tetap terbaca
    const sasaran = size > 400 ? 55_000 : 16_000;
    let kecil = '';
    for (const q of [0.8, 0.65, 0.5]) {
      const webp = c.toDataURL('image/webp', q);
      const d = webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', q);
      if (!kecil || d.length < kecil.length) kecil = d;
      if (d.length <= sasaran) break;
    }
    if (kecil.length <= max) return kecil;
    throw new Error('Gambar terlalu besar');
  } finally {
    if (typeof src !== 'string') URL.revokeObjectURL(url);
  }
}
