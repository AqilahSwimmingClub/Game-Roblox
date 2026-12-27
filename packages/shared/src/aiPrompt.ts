/**
 * Perintah siap salin untuk ChatGPT/Gemini/Claude, sama dengan "Buat dengan AI" di aplikasi CBT.
 * Jawabannya langsung terbaca oleh impor soal; cbtImport.test.ts memastikan contoh dan pembacanya tetap cocok.
 */
export interface AiPromptInput {
  /** 'baru' = buatkan soal; 'berkas' = rapikan soal dari foto/berkas yang dilampirkan guru. */
  mode: 'baru' | 'berkas';
  subject: string;
  grade: number;
  topic: string;
  count: number;
  /** Sertakan PG kompleks dan Benar/Salah. */
  mixed: boolean;
  /** Tingkat kesulitan, mis. "mudah". Kosong = campuran. */
  level?: string;
  /** Sertakan gambar: AI menulis perintah gambar, aplikasi yang menggambarnya. */
  images?: boolean;
  /** Server punya pelukis ilustrasi (lihat docs/BANK-SOAL.md). Tanpa itu AI hanya diminta memakai gambar tepat & foto. */
  illustrations?: boolean;
  /** Bentuk jawaban AI: teks untuk ditempel atau berkas Word untuk diunggah. */
  output?: 'tempel' | 'word';
}

const CONTOH_PG = `1. Hasil dari {3/4} + {1/8} adalah ....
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
Pembahasan: 24 + 18 = 42 buku.`;
const CONTOH_UMUM = (n: number) => `\n\n${n}. Hujan turun saat pulang sekolah. Budi punya dua payung. Ia memberi satu payung kepada Rani.\n[ilustrasi: Budi berseragam SD memberi payung kepada Rani di depan sekolah saat hujan | An Indonesian elementary school boy in a red and white uniform gives an umbrella to a girl in front of a school in the rain]\nBagaimana sifat Budi?\nA. suka menolong\nB. suka marah\nC. malas\nD. sombong\nKunci: A\nPembahasan: Budi membantu Rani supaya tidak kehujanan.`;
const CONTOH_GAMBAR = (n: number) => `

${n}. Lihat gambar ini!
[gambar: sudut; besar=60; titik=A,B,C]
Sudut apakah itu?
A. sudut lancip
B. sudut siku-siku
C. sudut tumpul
D. sudut lurus
Kunci: A
Pembahasan: Besar sudutnya kurang dari 90°, jadi termasuk sudut lancip.`;
const CONTOH_ALUR = (n: number) => `

${n}. Lihat gambar rantai makanan ini!
[gambar: alur; data=🌾 Padi, 🐀 Tikus, 🐍 Ular, 🦅 Elang]
Hewan apa yang memakan tikus?
A. ular
B. elang
C. belalang
D. ayam
Kunci: A
Pembahasan: Panah dari tikus menuju ke ular, jadi ular memakan tikus.`;
const CONTOH_LAIN = `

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
Pembahasan: Sudut 100° adalah sudut tumpul.`;


const hitungan = (mapel: string) => /mat(?:e|h)|mtk|hitung/i.test(mapel);
export const contohSoal = (d: Pick<AiPromptInput, 'mixed' | 'images' | 'illustrations' | 'subject'>) =>
  `=== MULAI SOAL ===\n${CONTOH_PG}${d.mixed ? CONTOH_LAIN : ''}${d.images ? (hitungan(d.subject) ? CONTOH_GAMBAR : d.illustrations ? CONTOH_UMUM : CONTOH_ALUR)(d.mixed ? 6 : 4) : ''}\n=== SELESAI SOAL ===`;

export const DAFTAR_GAMBAR = ['[gambar: sudut; besar=60; titik=A,B,C]', '[gambar: busur derajat; besar=60; titik=A,B,C]', '[gambar: jam; pukul=02.30]', '[gambar: persegi; sisi=5 cm]', '[gambar: persegi panjang; panjang=8 cm; lebar=5 cm]',
  '[gambar: segitiga siku-siku; alas=6 cm; tinggi=8 cm; miring=10 cm]', '[gambar: segitiga sama kaki; alas=6 cm; tinggi=4 cm]', '[gambar: segitiga sama sisi; sisi=5 cm]',
  '[gambar: jajar genjang; alas=10 cm; tinggi=6 cm]', '[gambar: trapesium; atas=6 cm; bawah=10 cm; tinggi=5 cm]', '[gambar: belah ketupat; d1=8 cm; d2=6 cm]', '[gambar: layang-layang; d1=8 cm; d2=12 cm]', '[gambar: lingkaran; jari=7 cm]',
  '[gambar: kubus; rusuk=4 cm]', '[gambar: balok; panjang=8 cm; lebar=4 cm; tinggi=5 cm]', '[gambar: tabung; jari=7 cm; tinggi=10 cm]', '[gambar: kerucut; jari=5 cm; tinggi=12 cm]', '[gambar: bola; jari=7 cm]', '[gambar: limas]', '[gambar: prisma segitiga]',
  '[gambar: pecahan; nilai=3/4; bentuk=lingkaran]', '[gambar: garis bilangan; dari=0; sampai=10; langkah=1; tanda=4]', '[gambar: diagram batang; judul=Buah kesukaan; data=Apel:12, Jeruk:8, Mangga:15]', '[gambar: diagram lingkaran; data=Apel:40%, Jeruk:35%, Mangga:25%]'];
export const DAFTAR_UMUM = ['[gambar: emoji; isi=🐘]', '[gambar: emoji; isi=🍎🍎🍎]', '[gambar: alur; data=🌾 Padi, 🐀 Tikus, 🐍 Ular, 🦅 Elang]', '[gambar: siklus; data=🥚 Telur, 🐛 Ulat, Kepompong, 🦋 Kupu-kupu]', '[gambar: mata angin; arah=timur laut]', '[gambar: mata angin; tanya=barat]',
  '[gambar: termometer; suhu=37]', '[gambar: garis waktu; data=1908:Budi Utomo, 1928:Sumpah Pemuda, 1945:Proklamasi]', ...DAFTAR_GAMBAR.filter(g => /jam|diagram/.test(g))];
const aturanGambar = (berkas: boolean, mapel: string, ilustrasi: boolean) => ['Tentukan gambar dari isi soal itu sendiri: pikirkan dulu apa yang perlu dilihat anak, baru pilih caranya. Jangan membuat soal hanya supaya bisa memakai contoh gambar di bawah, dan jangan memasang gambar yang tidak ada hubungannya dengan soal.',
  `${berkas ? 'Soal di berkas yang memakai gambar harus tetap bergambar.' : 'Setiap bacaan dan soal cerita diberi satu gambar.'} Setiap soal yang menyebut "gambar" wajib punya gambar. Soal lain tidak perlu.`,
  'Tulis perintah gambar di satu baris sendiri, di bawah pertanyaan atau bacaannya, sebelum pilihan A. Satu soal cukup satu gambar. Ada ' + (ilustrasi ? 'tiga' : 'dua') + ' cara:',
  ...(ilustrasi ? ['CARA 1, ilustrasi, untuk cerita, percakapan, kegiatan, tempat, orang, hewan, atau benda: [ilustrasi: gambaran singkat dalam bahasa Indonesia | the same scene in English, with more detail]. Sebutkan siapa, sedang apa, dan di mana, sesuai isi ceritanya. Aplikasi melukisnya otomatis. Ilustrasi tidak bisa memuat tulisan, angka, atau jumlah benda yang tepat, jadi jangan dipakai bila anak harus membaca, mengukur, atau menghitung dari gambar.'] : []),
  `CARA ${ilustrasi ? 2 : 1}, gambar tepat, bila anak harus mengukur, menghitung, atau membaca keterangan. Ganti isinya sesuai soal dan pakai hanya yang cocok:\n${(hitungan(mapel) ? [...DAFTAR_GAMBAR, '[gambar: emoji; isi=🍎🍎🍎]'] : DAFTAR_UMUM).join('\n')}\nBila tidak ada yang cocok, tulis kode <svg viewBox="0 0 400 260"> ... </svg> dengan garis hitam di latar putih. Cara ini juga boleh menjadi pilihan jawaban, misalnya A. [gambar: jam; pukul=03.00]`,
  `CARA ${ilustrasi ? 3 : 2}, foto asli, bila bentuknya harus persis seperti aslinya, misalnya tokoh, peta, rumah adat, pakaian adat, alat musik, atau bagian tubuh: [foto: kata cari yang jelas], misalnya [foto: rumah gadang Sumatera Barat]. ${ilustrasi ? '' : 'Pakai juga cara ini untuk gambar cerita, orang, dan tempat. '}Fotonya saya pasang sendiri.`,
  'Ukuran di gambar harus sama dengan soal dan kuncinya. Jangan menampilkan jawabannya di gambar. Untuk sisi yang ditanyakan, tulis tanda tanya, misalnya lebar=?'];


/* Panjang kalimat mengikuti kelas; tanpa angka kelas dipakai ukuran tengah. */
function aturanBahasa(kelas: number, berkas: boolean): string[] {
  const k = kelas || 4, kata = k <= 2 ? 8 : k <= 4 ? 12 : 15;
  return [`Pembacanya anak SD${kelas ? ` kelas ${kelas}` : ''}. Pakai kata sehari-hari dan kalimat pendek, paling banyak ${kata} kata per kalimat. Satu kalimat berisi satu hal saja.`,
    'Jangan memakai kata yang terlalu ilmiah atau bahasa buku orang dewasa, misalnya: identifikasi, analisislah, berdasarkan, merupakan, mengilustrasikan, signifikan. Ganti dengan: cari, lihat, dari, adalah, menunjukkan, besar.',
    'Istilah pelajaran yang memang diajarkan di kelas itu tetap boleh dipakai, misalnya sudut lancip atau pecahan.',
    'Langsung ke pertanyaannya. Hindari kalimat berbelit, kalimat bertingkat, dan pertanyaan seperti "kecuali" atau "yang bukan". Bila terpaksa, tulis BUKAN dengan huruf besar.',
    'Soal cerita paling banyak 3 kalimat pendek, dengan nama dan kejadian yang dekat dengan anak: jajan, bermain, sekolah, membantu orang tua.',
    'Pembahasan juga ditulis dengan bahasa anak, seperti guru yang menjelaskan pelan-pelan.',
    'Contoh terlalu sulit: "Berdasarkan ilustrasi tersebut, identifikasilah klasifikasi sudut yang terbentuk." Contoh yang benar: "Lihat gambar. Sudut apakah itu?"',
    ...(berkas ? ['Bila kalimat di berkas terlalu sulit untuk anak SD, sederhanakan kalimatnya. Angka, maksud soal, pilihan yang benar, dan kuncinya tidak boleh berubah.'] : ['Tingkat sulit berarti langkah berpikirnya lebih banyak, bukan bahasanya yang lebih rumit.'])];
}

export function bagianPerintah(d: AiPromptInput): [string, string[]][] {
  const isi = (v: unknown, k: string) => String(v ?? '').trim() || k, berkas = d.mode === 'berkas';
  const tugas = berkas
    ? [`Saya melampirkan berkas atau foto berisi soal ${isi(d.subject, '')} SD kelas ${isi(d.grade, '...')}. Salin soal pilihannya ke format di bawah supaya terbaca aplikasi saya.`,
      'Jangan mengubah maksud, angka, dan urutan soal. Betulkan salah ketik yang jelas.',
      'Lewati soal isian, uraian, dan esai.',
      'Pakai kunci jawaban dari berkas bila ada. Bila tidak ada, kerjakan sendiri dengan teliti.',
      ...(d.images ? [] : ['Bila sebuah soal membutuhkan gambar, tetap tulis soalnya dan tambahkan tulisan (perlu gambar) di akhir pertanyaan. Gambarnya saya pasang sendiri.']),
      'Bila ada bagian yang tidak terbaca, jangan menebak. Sebutkan nomor soalnya setelah kotak jawaban.']
    : [`Buatkan ${isi(d.count, '20')} soal ${d.mixed ? 'pilihan ganda, pilihan ganda kompleks, dan benar/salah' : 'pilihan ganda'} untuk siswa SD, dengan bahasa yang mudah dipahami anak.`,
      `Mata pelajaran: ${isi(d.subject, '...')}. Kelas: ${isi(d.grade, '...')}.`,
      `Materi: ${isi(d.topic, '...')}.`,
      `Tingkat kesulitan: ${isi(d.level, 'campuran mudah, sedang, dan sulit')}.`,
      'Bila saya melampirkan buku atau catatan, ambil materinya dari lampiran itu.',
      ...(d.images ? [] : ['Jangan membuat soal yang membutuhkan gambar. Bila perlu data, pakai bacaan atau tabel.'])];
  const mutu = [
    'Hitung dan periksa ulang setiap kunci jawaban. Hanya boleh ada satu jawaban benar pada soal pilihan ganda.',
    ...(berkas ? [] : ['Sebar kunci jawaban secara merata di A, B, C, dan D. Buat pilihan salah yang masuk akal.']),
    ...(berkas ? [] : ['Jangan memakai pilihan seperti "semua benar" atau "A dan B benar", karena aplikasi mengacak urutan pilihan.']),
    ...(berkas ? [] : ['Jangan menyebut nomor soal lain di dalam pertanyaan, karena urutan soal juga diacak.'])];
  const format = [
    ...(d.output === 'word' ? ['Berikan hasilnya sebagai satu berkas Word (.docx) yang bisa saya unduh. Setiap baris menjadi satu paragraf biasa. Nomor dan huruf pilihan diketik sebagai teks, bukan penomoran otomatis. Jangan memakai kotak teks atau dua kolom.',
      'Bila kamu tidak bisa membuat berkas, tulis semuanya di dalam satu kotak kode (code block).', 'Pakai teks biasa, tanpa bintang dan tanpa LaTeX.']
      : ['Tulis semuanya di dalam satu kotak kode (code block), supaya mudah saya salin. Berupa teks biasa, tanpa huruf tebal, tanpa bintang, tanpa LaTeX.']),
    'Baris pertama === MULAI SOAL === dan baris terakhir === SELESAI SOAL ===.',
    'Setiap soal diawali nomor dan titik, misalnya 1. lalu spasi. Nomor berurutan.',
    'Setiap pilihan ditulis di baris sendiri, diawali A. B. C. D.',
    'Di bawah pilihan tulis Kunci: lalu hurufnya saja, misalnya Kunci: B',
    'Di bawah kunci tulis Pembahasan: dalam satu baris pendek.',
    ...(d.mixed || berkas ? ['Bila jawaban benar lebih dari satu, tulis Kunci: A, C. Untuk soal benar/salah, tulis pernyataannya sebagai A. B. C. lalu Kunci: B, S, B (B = benar, S = salah).'] : []),
    'Pecahan ditulis {3/4}, pecahan campuran {2 1/2}, pangkat ditulis cm², derajat ditulis 90°.',
    'Tabel ditulis dengan garis tegak | di awal dan akhir baris, tanpa baris pemisah ---.',
    'Bacaan atau tabel yang dipakai beberapa soal ditulis sebelum soal pertamanya, diawali Bacaan untuk soal nomor 2-3.',
    'Bila jawabanmu terpotong karena terlalu panjang, berhenti setelah soal yang utuh, lalu lanjutkan nomor berikutnya saat saya menulis: lanjut.'];
  return [['Tugas', tugas], ['Bahasa soal, sangat penting', aturanBahasa(d.grade, berkas)], ['Mutu soal', mutu], ...(d.images ? [['Gambar soal', aturanGambar(berkas, d.subject, !!d.illustrations)] as [string, string[]]] : []), ['Format penulisan, wajib diikuti persis', format]];
}

export const PENUTUP = 'Contoh hasil yang benar. Tiru formatnya saja, jangan salin soalnya:';
const contohUntuk = (d: AiPromptInput) => contohSoal({ ...d, mixed: d.mixed || d.mode === 'berkas' });
export const aiPrompt = (d: AiPromptInput): string =>
  `${bagianPerintah(d).map(([judul, isi]) => `${judul.toUpperCase()}\n${isi.map((x) => `- ${x}`).join('\n')}`).join('\n\n')}\n\n${PENUTUP}\n\n${contohUntuk(d)}`;
