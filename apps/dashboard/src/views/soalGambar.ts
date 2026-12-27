import { QUESTION_IMAGE_MAX } from '@eduverse/shared';

/** Perkecil gambar di perangkat guru (JPEG) agar ringan di HP siswa. `src` = berkas pilihan guru atau data URL dari Word. */
export async function shrinkImage(src: Blob | string, size = 800, max = QUESTION_IMAGE_MAX): Promise<string> {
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
    for (const q of [0.82, 0.7, 0.55, 0.4]) {
      const d = c.toDataURL('image/jpeg', q);
      if (d.length <= max) return d;
    }
    throw new Error('Gambar terlalu besar');
  } finally {
    if (typeof src !== 'string') URL.revokeObjectURL(url);
  }
}
