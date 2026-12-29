/**
 * Penyusun misi: 1 soal = 1 misi, berapa pun jumlah soalnya. Lima kategori bergantian. Bila waktunya cukup, tiap misi
 * pindah ke wilayah lain yang jauh; bila soalnya banyak dan waktunya sempit, pulau dikelilingi wilayah demi wilayah. Jarak minimum antarmisi
 * mengikuti waktu per soal, jadi tujuan tidak pernah tepat di depan mata tetapi ujian tetap selesai. Hasilnya tetap untuk siswa yang sama walau HP-nya berganti.
 */
import { isiPulau } from '../peta/isi.js';
import { BANTALAN, HALTE, TANJAKAN, zonaDi } from '../peta/zona.js';

export const KATEGORI = {
  kurir: { nama: 'Kurir Kota', ikon: 'paket', warna: '#ffb02e' },
  tolong: { nama: 'Penyelamat', ikon: 'tolong', warna: '#ff5d73' },
  kejar: { nama: 'Kejar Waktu', ikon: 'sasaran', warna: '#38c8ff' },
  cari: { nama: 'Pencarian Kapsul', ikon: 'kapsul', warna: '#b07bff' },
  akrobat: { nama: 'Akrobat', ikon: 'lompat', warna: '#5fe08a' },
};
const URUT_ZONA = ['kota', 'pantai', 'hutan', 'salju', 'masa', 'bandara'];
/** [judul, tahap 1, tahap 2?]; kendaraan yang disarankan ada di SARAN. */
const CERITA = {
  kurir: {
    kota: [['Buku untuk Perpustakaan', 'Ambil kardus buku', 'Antar ke perpustakaan'], ['Bekal yang Tertinggal', 'Ambil kotak bekal', 'Antar ke temanmu'], ['Kue Ulang Tahun', 'Ambil kue di toko', 'Antar, jangan sampai terlambat']],
    pantai: [['Es Kelapa Segar', 'Ambil es kelapa', 'Antar ke penjaga pantai'], ['Pelampung Baru', 'Ambil pelampung', 'Antar ke dermaga']],
    hutan: [['Bibit Pohon', 'Ambil bibit pohon', 'Antar ke penjaga hutan'], ['Peta Pendaki', 'Ambil peta', 'Antar ke kemah']],
    bandara: [['Koper yang Tertukar', 'Ambil koper', 'Antar ke pemiliknya'], ['Suku Cadang Pesawat', 'Ambil peti suku cadang', 'Antar ke hanggar']],
    salju: [['Cokelat Panas', 'Ambil termos cokelat', 'Antar ke pos salju'], ['Selimut Hangat', 'Ambil selimut', 'Antar ke pendaki']],
    masa: [['Baterai Surya', 'Ambil baterai', 'Antar ke stasiun surya'], ['Lensa Teleskop', 'Ambil lensa', 'Antar dengan hati-hati']],
  },
  tolong: {
    kota: [['Kucing di Atas Pohon', 'Berhenti di dekat kucing'], ['Lampu Lalu Lintas Mati', 'Berhenti dan nyalakan lampunya']],
    pantai: [['Penyu Kembali ke Laut', 'Berhenti dan bantu penyu'], ['Layang-layang Tersangkut', 'Berhenti dan ambil layang-layang']],
    hutan: [['Pendaki Tersesat', 'Jemput pendaki'], ['Anak Rusa Terpisah', 'Temukan dan tuntun anak rusa']],
    bandara: [['Penumpang Ketinggalan', 'Jemput penumpang'], ['Rambu Landasan Roboh', 'Berhenti dan tegakkan rambu']],
    salju: [['Mobil Terjebak Salju', 'Berhenti dan tarik mobilnya'], ['Anjing Penyelamat', 'Jemput anjing penyelamat']],
    masa: [['Robot Kehabisan Daya', 'Berhenti dan isi dayanya'], ['Drone Jatuh', 'Ambil drone yang jatuh']],
  },
  kejar: { kota: [['Paket Kilat Pusat Kota']], pantai: [['Kejar Kapal Terakhir']], hutan: [['Patroli Rimba']], bandara: [['Antar Pilot ke Landasan']], salju: [['Sebelum Badai Salju']], masa: [['Jemput Ilmuwan']] },
  cari: { kota: [['Kapsul Waktu Kota']], pantai: [['Mutiara yang Hilang']], hutan: [['Artefak Rimba']], bandara: [['Kotak Data Pilot']], salju: [['Kristal Es Purba']], masa: [['Inti Energi']] },
  akrobat: { kota: [['Lompatan Bintang']], pantai: [['Terbang di Atas Ombak']], hutan: [['Loncatan Rimba']], bandara: [['Aksi Udara']], salju: [['Lompatan Salju']], masa: [['Lompatan Neon']] },
};
const SARAN = {
  kurir: { kota: 'skuter', pantai: 'buggy', hutan: 'trail', bandara: 'bus', salju: 'hover', masa: 'skuter' },
  tolong: { kota: 'bus', pantai: 'amfibi', hutan: 'heli', bandara: 'trail', salju: 'heli', masa: 'hover' },
  kejar: { kota: 'sport', pantai: 'sport', hutan: 'trail', bandara: 'sport', salju: 'hover', masa: 'sport' },
  cari: { kota: 'skuter', pantai: 'buggy', hutan: 'buggy', bandara: 'sport', salju: 'trail', masa: 'hover' },
  akrobat: { kota: 'sport', pantai: 'heli', hutan: 'trail', bandara: 'vtol', salju: 'buggy', masa: 'heli' },
};
/** Jarak dekat di jalan rata: bersepeda saja. */
const SEPEDA = { kota: 'sepeda', masa: 'sepeda', pantai: 'sepeda', hutan: 'mtb', bandara: 'mtb' };
const JARAK_SEPEDA = 330;

function pengacak(kunci) {
  let s = 2166136261;
  for (const c of String(kunci)) s = Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const kocok = (isi, acak) => {
  const a = [...isi];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(acak() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

let titikZona;
/** Titik-titik di jalan tiap zona yang bisa menjadi tujuan. */
function tempat() {
  if (titikZona) return titikZona;
  const { peta } = isiPulau();
  titikZona = Object.fromEntries(URUT_ZONA.map((z) => [z, []]));
  for (const e of peta.ruas) {
    if (e.jenis === 'layang') continue;
    for (let s = Math.min(35, e.total / 2); s <= e.total - 34; s += 45) {
      const p = peta.titik(e, s, (Math.round(s / 45) % 2 ? 1 : -1) * e.lebar * 0.22);
      titikZona[zonaDi(p.x, p.z).id].push({ x: p.x, y: p.y, z: p.z, e, s });
    }
  }
  return titikZona;
}
const jauh = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Titik acak berjarak kira-kira d dari asal, dan bila mungkin tidak lebih dekat dari `kurang`. */
function pilihTitik(isi, asal, d, acak, kurang = d * 0.6) {
  for (const longgar of [0.25, 0.5, 1, 2.5]) {
    const c = isi.filter((p) => jauh(p, asal) >= Math.max(kurang, d * (1 - longgar)) && jauh(p, asal) <= d * (1 + longgar));
    if (c.length > 1) return c[Math.floor(acak() * c.length)];
  }
  // tidak ada yang pas: ambil yang jaraknya paling mendekati
  return isi.reduce((a, b) => (Math.abs(jauh(b, asal) - d) < Math.abs(jauh(a, asal) - d) ? b : a));
}

/** Wilayah tiap misi saat waktunya sempit: berkeliling pulau mulai dari zona pilihan guru, tiap wilayah mendapat bagian yang sama. */
export function urutanZona(jumlah, mulai, acak) {
  const i0 = Math.max(0, URUT_ZONA.indexOf(mulai));
  const arah = acak() < 0.5 ? 1 : -1;
  const n = Math.min(6, jumlah);
  return Array.from({ length: jumlah }, (_, i) => URUT_ZONA[(i0 + arah * Math.floor((i * n) / jumlah) + 12) % 6]);
}
/** Jarak perjalanan yang pantas untuk waktu per misi: sekitar 20 detik disisihkan untuk menjawab. */
export const jarakMisi = (detik) => Math.max(170, Math.min(2600, (detik - 20) * 17));
/** Di atas jarak ini setiap misi pindah wilayah. */
export const JARAK_PINDAH = 800;

/** Titik di luar jalan yang bisa didatangi dengan berjalan kaki: di tanah kering, tidak di dalam bangunan. */
function sampingJalan(P, p, acak) {
  for (let i = 0; i < 14; i++) {
    const sisi = i % 2 ? 1 : -1;
    const q = P.peta.titik(p.e, p.s, sisi * (p.e.lebar / 2 + 9 + acak() * 16));
    const y = P.peta.tanah(q.x, q.z);
    if (y > 0.8 && Math.abs(y - p.y) < 6 && !P.tabrak(q.x, q.z, 2.2, y, {}) && !P.peta.jalanDi(q.x, q.z, 1e9, 2, {})) return { x: q.x, y, z: q.z };
  }
  return null;
}

/** kunci = kode ruang + nomor absen; detik = waktu ujian ÷ jumlah misi, menentukan jauhnya perjalanan. */
export function susunMisi({ jumlah, kunci, zona = 'kota', detik = 40 }) {
  const P = isiPulau();
  const { peta } = P;
  const acak = pengacak(`misi-${kunci}`);
  const T = tempat();
  const D = jarakMisi(detik);
  const R = D * 0.6; // jarak minimum dari tempat misi sebelumnya
  const pindah = D >= JARAK_PINDAH;
  const keliling = pindah ? null : urutanZona(jumlah, zona, acak);
  const kunjungan = Object.fromEntries(URUT_ZONA.map((z) => [z, 0]));
  /** Wilayah berikutnya: bukan yang sekarang, yang paling jarang dikunjungi, dan jaraknya mendekati D. */
  const zonaBerikut = (kini, dari) => {
    const sepi = Math.min(...URUT_ZONA.map((z) => kunjungan[z]));
    const nilai = (z) => {
      let dekat = 1e9;
      for (const p of T[z]) dekat = Math.min(dekat, Math.abs(jauh(p, dari) - D));
      return dekat / D + (kunjungan[z] - sepi) * 0.8 + acak() * 0.45;
    };
    return URUT_ZONA.filter((z) => z !== kini).map((z) => [nilai(z), z]).sort((a, b) => a[0] - b[0])[0][1];
  };
  let kini = peta.simpang[HALTE.find((h) => h.zona === zona)?.id ?? 'k23'];
  let putaran = [];
  let terakhir = null;
  let zonaKini = null;
  const pakai = {};
  return Array.from({ length: jumlah }, (_, i) => {
    if (!putaran.length) {
      putaran = kocok(Object.keys(KATEGORI), acak);
      if (putaran[0] === terakhir) putaran.push(putaran.shift());
    }
    const j = (terakhir = putaran.shift());
    const z = !pindah ? keliling[i] : i ? zonaBerikut(zonaKini, kini) : zona;
    kunjungan[z]++;
    zonaKini = z;
    const asal = kini;
    const cerita = CERITA[j][z];
    const c = (pakai[j + z] = (pakai[j + z] ?? Math.floor(acak() * cerita.length)) + 1);
    const [judul, t1, t2] = cerita[c % cerita.length];
    const tahap = [];
    const isi = T[z];
    let batas = 0;
    if (j === 'kurir') {
      const a = pilihTitik(isi, kini, D * 0.75, acak, R);
      tahap.push({ j: 'capai', ...a, r: 9, teks: t1 }, { j: 'capai', ...pilihTitik(isi, a, Math.min(700, D * 0.35), acak, 90), r: 9, teks: t2 });
    } else if (j === 'tolong') {
      const p = pilihTitik(isi, kini, D * 0.95, acak, R);
      const q = !p.e.melayang && acak() < 0.7 ? sampingJalan(P, p, acak) : null;
      // sebagian harus turun dari kendaraan dan berjalan kaki
      if (q) tahap.push({ j: 'capai', ...p, r: 11, teks: 'Datangi lokasinya' }, { j: 'kaki', ...q, r: 4.5, teks: t1.replace(/^Berhenti (di dekat|dan) /, (_, w) => (w === 'dan' ? 'Turun, lalu ' : 'Turun, hampiri ')).replace(/^(Jemput|Temukan|Ambil)/, (w) => `Turun, lalu ${w.toLowerCase()}`) });
      else tahap.push({ j: 'berhenti', ...p, r: 10, teks: t1 });
    }
    else if (j === 'kejar') {
      const akhir = pilihTitik(isi, kini, D * 0.95, acak, R);
      const r = peta.rute(kini.x, kini.z, akhir.x, akhir.z);
      const n = Math.max(2, Math.min(6, Math.round(r.jarak / 160)));
      for (let k = 1; k <= n; k++) {
        const p = r.titik[Math.min(r.titik.length - 1, Math.round(((r.titik.length - 1) * k) / n))];
        tahap.push({ j: 'gerbang', x: p[0], y: p[1], z: p[2], r: 10, teks: k === n ? 'Menuju titik terakhir' : 'Ikuti titik di peta' });
      }
      batas = Math.round(r.jarak / 17 + 12);
    } else if (j === 'cari') {
      const pusat = pilihTitik(isi, kini, D * 0.85, acak, R);
      const dekat = kocok(isi.filter((p) => jauh(p, pusat) < 190 && jauh(p, asal) > R * 0.7), acak);
      let a = kini;
      for (let k = 0; k < 3; k++) {
        const p = dekat.length > k ? dekat[k] : pilihTitik(isi, a, 90, acak);
        a = p;
        tahap.push({ j: 'kapsul', ...p, r: 6.5, teks: 'Temukan 3 kapsul' });
      }
      // diambil dari yang terdekat supaya tidak bolak-balik
      tahap.sort((p, q) => jauh(p, kini) - jauh(q, kini));
    } else {
      const ramp = TANJAKAN.filter(([a, b, f]) => {
        const e = peta.ruasAntara(a, b);
        const p = peta.titik(e, (e.a === a ? f : 1 - f) * e.total);
        return zonaDi(p.x, p.z).id === z && jauh(p, kini) > R * 0.8;
      });
      const pad = BANTALAN.filter(([s]) => zonaDi(peta.simpang[s].x, peta.simpang[s].z).id === z && jauh(peta.simpang[s], kini) > R * 0.8);
      const undi = acak();
      if (undi < 0.34 || !(ramp.length + pad.length)) {
        // cincin di udara: turun dari kendaraan lalu jetpack, atau tembus langsung dengan helikopter
        const p = pilihTitik(isi.filter((q) => !q.e.melayang), kini, D * 0.9, acak, R);
        tahap.push({ j: 'capai', ...p, r: 11, teks: 'Datangi tempat latihan jetpack' });
        const a = acak() * 6.28;
        for (const [d, t] of [[16, 11], [30, 19]]) {
          const [x, z2] = [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d];
          let y = Math.max(0, peta.tanah(x, z2)) + t;
          while (P.tabrak(x, z2, 4, y - 4, {}) && y < p.y + 90) y += 6; // di atas gedung bila perlu
          tahap.push({ j: 'cincin', x, y, z: z2, r: 7, teks: 'Turun, tahan Jetpack, tembus cincinnya' });
        }
      } else if (ramp.length && (undi < 0.67 || !pad.length)) {
        const [a, b, f] = ramp[Math.floor(acak() * ramp.length)];
        const p = titikTanjakan(peta, a, b, f);
        tahap.push({ j: 'lompat', x: p.x, y: p.y, z: p.z, a: p.a, r: 9, teks: 'Lompat dari tanjakan, tembus cincinnya' });
      } else {
        const [s, dx, dz] = pad[Math.floor(acak() * pad.length)];
        const p = peta.simpang[s];
        tahap.push({ j: 'mendarat', x: p.x + dx, y: peta.tanah(p.x + dx, p.z + dz), z: p.z + dz, r: 9, teks: 'Mendarat dan berhenti di bantalan H' });
      }
    }
    kini = tahap.at(-1);
    const dekat = jauh(asal, tahap[0]) < JARAK_SEPEDA;
    return { no: i + 1, j, zona: z, judul, kendaraan: dekat && (j === 'cari' || j === 'kurir') ? (SEPEDA[z] ?? SARAN[j][z]) : SARAN[j][z], batas, tahap: tahap.map(({ e, s, ...x }) => x) };
  });
}
/** Letak cincin lompat: 11 m setelah bibir tanjakan. Tanjakannya sendiri di titik ini − 11 m. */
export function titikTanjakan(peta, a, b, f, maju = 13) {
  const e = peta.ruasAntara(a, b);
  const s = (e.a === a ? f : 1 - f) * e.total;
  const p = peta.titik(e, s + maju, e.lebar * 0.22);
  return { ...p, e, s };
}
