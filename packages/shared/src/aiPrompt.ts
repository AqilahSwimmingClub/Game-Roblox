/** Perintah siap salin untuk ChatGPT/Gemini/Claude: jawabannya langsung terbaca oleh impor soal. */
export interface AiPromptInput {
  /** 'baru' = buatkan soal; 'berkas' = rapikan soal dari foto/berkas yang dilampirkan guru. */
  mode: 'baru' | 'berkas';
  subject: string;
  grade: number;
  topic: string;
  count: number;
  mixed: boolean;
}

export const AI_EXAMPLE = `=== MULAI SOAL ===
1. Hasil dari {3/4} + {1/8} adalah ....
A. {4/12}
B. {7/8}
C. {5/8}
D. {4/8}
Kunci: B
Pembahasan: {3/4} = {6/8}, lalu {6/8} + {1/8} = {7/8}.

Bacaan untuk soal nomor 2-3
Ini banyak buku yang dipinjam di perpustakaan.
| Hari | Banyak buku |
| Senin | 24 |
| Selasa | 18 |

2. Berapa selisih buku hari Senin dan Selasa?
A. 6 buku
B. 8 buku
C. 16 buku
D. 42 buku
Kunci: A
Pembahasan: 24 - 18 = 6 buku.

3. Berapa jumlah buku selama dua hari itu?
A. 32 buku
B. 40 buku
C. 42 buku
D. 44 buku
Kunci: C
Pembahasan: 24 + 18 = 42 buku.

4. Pilih semua bilangan kelipatan 6.
A. 12
B. 16
C. 18
D. 20
Kunci: A, C
Pembahasan: 12 dan 18 habis dibagi 6.

5. Benar atau salahkah kalimat berikut?
A. Sudut 90° disebut sudut siku-siku.
B. Sudut 100° disebut sudut lancip.
C. Sudut 180° disebut sudut lurus.
Kunci: B, S, B
Pembahasan: Sudut 100° adalah sudut tumpul.
=== SELESAI SOAL ===`;

export function aiPrompt(d: AiPromptInput): string {
  const words = d.grade <= 2 ? 8 : d.grade <= 4 ? 12 : 15;
  const task =
    d.mode === 'baru'
      ? [
          `Buatkan ${d.count} soal ${d.mixed ? 'campuran pilihan ganda, pilihan ganda kompleks, dan benar/salah' : 'pilihan ganda'} untuk siswa SD kelas ${d.grade}.`,
          `Mata pelajaran: ${d.subject}. Materi: ${d.topic || '...'}.`,
          'Tingkat kesulitan campuran mudah, sedang, dan sulit.',
          'Bila saya melampirkan buku atau catatan, ambil materinya dari lampiran itu.',
          'Jangan membuat soal yang membutuhkan gambar. Bila perlu data, pakai bacaan atau tabel.',
        ]
      : [
          `Saya melampirkan berkas atau foto berisi soal ${d.subject} SD kelas ${d.grade}. Salin soal pilihannya ke format di bawah.`,
          'Jangan mengubah maksud, angka, dan urutan soal. Betulkan salah ketik yang jelas. Lewati soal uraian.',
          'Pakai kunci dari berkas bila ada. Bila tidak ada, kerjakan sendiri dengan teliti.',
          'Bila sebuah soal membutuhkan gambar, tambahkan tulisan (perlu gambar) di akhir pertanyaannya.',
        ];
  const quality = [
    `Pakai bahasa anak SD: kata sehari-hari dan kalimat pendek, paling banyak ${words} kata per kalimat.`,
    'Hitung dan periksa ulang setiap kunci. Pada pilihan ganda hanya boleh ada satu jawaban benar.',
    'Jangan memakai pilihan "semua benar" atau "A dan B benar", dan jangan menyebut nomor soal lain, karena urutannya diacak.',
  ];
  const format = [
    'Tulis semuanya di dalam satu kotak kode (code block) sebagai teks biasa, tanpa bintang dan tanpa LaTeX.',
    'Baris pertama === MULAI SOAL === dan baris terakhir === SELESAI SOAL ===.',
    'Setiap soal diawali nomor dan titik. Setiap pilihan di baris sendiri, diawali A. B. C. D.',
    'Di bawah pilihan tulis Kunci: lalu hurufnya, kemudian Pembahasan: dalam satu baris pendek.',
    ...(d.mixed || d.mode === 'berkas' ? ['Bila jawaban benar lebih dari satu tulis Kunci: A, C. Untuk benar/salah, tulis pernyataannya sebagai A. B. C. lalu Kunci: B, S, B (B = benar, S = salah).'] : []),
    'Pecahan ditulis {3/4}, pecahan campuran {2 1/2}, pangkat cm², derajat 90°.',
    'Tabel ditulis dengan garis tegak | di awal dan akhir baris.',
    'Bacaan untuk beberapa soal ditulis sebelum soal pertamanya, diawali Bacaan untuk soal nomor 2-3.',
  ];
  const list = (title: string, xs: string[]) => `${title}\n${xs.map((x) => `- ${x}`).join('\n')}`;
  return `${list('TUGAS', task)}\n\n${list('MUTU SOAL', quality)}\n\n${list('FORMAT, WAJIB DIIKUTI PERSIS', format)}\n\nContoh hasil yang benar. Tiru formatnya saja, jangan salin soalnya:\n\n${AI_EXAMPLE}`;
}
