/**
 * Ilustrasi soal dari Cloudflare Workers AI, sama dengan aplikasi CBT (di sini lewat REST karena server ada di Railway).
 * Hanya gambaran adegan yang dikirim, tidak ada data siswa.
 */
export class GambarGagal extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
const GAYA =
  'Simple cheerful flat cartoon illustration for an Indonesian elementary school worksheet, clean outlines, bright soft colors, one clear scene, plain light background, modest clothing, child friendly. No text, no letters, no numbers, no watermark.';

export function pelukis(accountId: string, token: string, fetcher: typeof fetch = fetch) {
  const run = async (model: string, input: unknown): Promise<Record<string, string>> => {
    const r = await fetcher(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(45_000),
    });
    const j = (await r.json().catch(() => null)) as { result?: Record<string, string>; errors?: { message?: string }[] } | null;
    if (!r.ok || !j?.result) throw new Error(`${r.status} ${j?.errors?.[0]?.message ?? ''}`);
    return j.result;
  };
  /** Mengembalikan data URL JPEG. */
  return async (isi: string, inggris: string): Promise<string> => {
    try {
      const en = inggris || (await run('@cf/meta/m2m100-1.2b', { text: isi, source_lang: 'id', target_lang: 'en' })).translated_text || isi;
      const { image } = await run('@cf/black-forest-labs/flux-1-schnell', { prompt: `${en.slice(0, 900)}. ${GAYA}`, steps: 4 });
      if (!image) throw new Error('jawaban tanpa gambar');
      return `data:image/jpeg;base64,${image}`;
    } catch (e) {
      const why = (e as Error).message;
      console.error('[gambar-ai]', why);
      if (/neuron|allocation|quota|4006|limit|429/i.test(why)) throw new GambarGagal(429, 'Jatah gambar otomatis hari ini habis. Coba lagi besok, atau pasang gambar sendiri.');
      throw new GambarGagal(502, 'Gambar ini belum berhasil dibuat. Tekan Buat gambar untuk mencoba lagi.');
    }
  };
}
