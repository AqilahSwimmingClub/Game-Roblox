/**
 * Penyusun misi: 1 soal = 1 misi, berapa pun jumlah soalnya. Lima kategori bergantian dan enam zona dikunjungi berurutan
 * mengelilingi pulau, jadi 10 maupun 100 misi tetap beragam. Hasilnya tetap untuk siswa yang sama walau HP-nya berganti.
 */
import { isiPulau } from '../peta/isi.js';
import { BANTALAN, HALTE, TANJAKAN, zonaDi } from '../peta/zona.js';

export const KATEGORI = {
  kurir: { nama: 'Kurir Kota', ikon: 'paket', warna: '#ffb02e' },
  tolong: { nama: 'Penyelamat', ikon: 'tolong', warna: '#ff5d73' },
  kejar: { nama: 'Kejar Target', ikon: 'bendera', warna: '#38c8ff' },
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
  kejar: { kota: [['Balap Keliling Kota']], pantai: [['Lomba Tepi Laut']], hutan: [['Reli Rimba']], bandara: [['Uji Kecepatan Landasan']], salju: [['Slalom Salju']], masa: [['Kejar Cahaya']] },
  cari: { kota: [['Kapsul Waktu Kota']], pantai: [['Mutiara yang Hilang']], hutan: [['Artefak Rimba']], bandara: [['Kotak Data Pilot']], salju: [['Kristal Es Purba']], masa: [['Inti Energi']] },
  akrobat: { kota: [['Lompatan Bintang']], pantai: [['Terbang di Atas Ombak']], hutan: [['Loncatan Rimba']], bandara: [['Aksi Udara']], salju: [['Lompatan Salju']], masa: [['Lompatan Neon']] },
};
const SARAN = {
  kurir: { kota: 'sport', pantai: 'buggy', hutan: 'buggy', bandara: 'bus', salju: 'hover', masa: 'hover' },
  tolong: { kota: 'bus', pantai: 'amfibi', hutan: 'heli', bandara: 'bus', salju: 'heli', masa: 'hover' },
  kejar: { kota: 'sport', pantai: 'sport', hutan: 'buggy', bandara: 'vtol', salju: 'hover', masa: 'sport' },
  cari: { kota: 'hover', pantai: 'buggy', hutan: 'buggy', bandara: 'sport', salju: 'buggy', masa: 'hover' },
  akrobat: { kota: 'sport', pantai: 'heli', hutan: 'buggy', bandara: 'vtol', salju: 'buggy', masa: 'heli' },
};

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
/** Titik acak berjarak kira-kira d dari asal. */
function pilihTitik(isi, asal, d, acak) {
  for (const longgar of [0.3, 0.6, 1.2, 99]) {
    const c = isi.filter((p) => jauh(p, asal) > Math.max(45, d * (1 - Math.min(0.7, longgar))) && jauh(p, asal) < d * (1 + longgar));
    if (c.length > 1 || (longgar === 99 && c.length)) return c[Math.floor(acak() * c.length)];
  }
  return isi[Math.floor(acak() * isi.length)];
}

/** Zona tiap misi: berkeliling pulau mulai dari zona pilihan guru, tiap zona mendapat bagian yang sama. */
export function urutanZona(jumlah, mulai, acak) {
  const i0 = Math.max(0, URUT_ZONA.indexOf(mulai));
  const arah = acak() < 0.5 ? 1 : -1;
  const n = Math.min(6, jumlah);
  return Array.from({ length: jumlah }, (_, i) => URUT_ZONA[(i0 + arah * Math.floor((i * n) / jumlah) + 12) % 6]);
}

/** kunci = kode ruang + nomor absen; detik = waktu ujian ÷ jumlah misi, menentukan jauhnya perjalanan. */
export function susunMisi({ jumlah, kunci, zona = 'kota', detik = 40 }) {
  const P = isiPulau();
  const { peta } = P;
  const acak = pengacak(`misi-${kunci}`);
  const zonaMisi = urutanZona(jumlah, zona, acak);
  const T = tempat();
  const D = Math.max(110, Math.min(620, (detik - 16) * 10));
  let kini = peta.simpang[HALTE.find((h) => h.zona === zona)?.id ?? 'k23'];
  let putaran = [];
  let terakhir = null;
  const pakai = {};
  return Array.from({ length: jumlah }, (_, i) => {
    if (!putaran.length) {
      putaran = kocok(Object.keys(KATEGORI), acak);
      if (putaran[0] === terakhir) putaran.push(putaran.shift());
    }
    const j = (terakhir = putaran.shift());
    const z = zonaMisi[i];
    if (i && zonaMisi[i - 1] !== z) kini = T[z].reduce((a, b) => (jauh(b, kini) < jauh(a, kini) ? b : a)); // pindah zona naik bus kilat atau lewat jalan
    const cerita = CERITA[j][z];
    const c = (pakai[j + z] = (pakai[j + z] ?? Math.floor(acak() * cerita.length)) + 1);
    const [judul, t1, t2] = cerita[c % cerita.length];
    const tahap = [];
    const isi = T[z];
    let batas = 0;
    if (j === 'kurir') {
      const a = pilihTitik(isi, kini, D * 0.4, acak);
      tahap.push({ j: 'capai', ...a, r: 9, teks: t1 }, { j: 'capai', ...pilihTitik(isi, a, D * 0.6, acak), r: 9, teks: t2 });
    } else if (j === 'tolong') tahap.push({ j: 'berhenti', ...pilihTitik(isi, kini, D * 0.85, acak), r: 10, teks: t1 });
    else if (j === 'kejar') {
      const akhir = pilihTitik(isi, kini, D, acak);
      const r = peta.rute(kini.x, kini.z, akhir.x, akhir.z);
      const n = Math.max(2, Math.min(5, Math.round(r.jarak / 90)));
      for (let k = 1; k <= n; k++) {
        const p = r.titik[Math.min(r.titik.length - 1, Math.round(((r.titik.length - 1) * k) / n))];
        tahap.push({ j: 'gerbang', x: p[0], y: p[1], z: p[2], r: 10, teks: k === n ? 'Lewati gerbang terakhir' : 'Kejar semua gerbang' });
      }
      batas = Math.round(r.jarak / 13 + 8);
    } else if (j === 'cari') {
      const pusat = pilihTitik(isi, kini, D * 0.6, acak);
      const dekat = kocok(isi.filter((p) => jauh(p, pusat) < 190), acak);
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
        return zonaDi(p.x, p.z).id === z;
      });
      const pad = BANTALAN.filter(([s]) => zonaDi(peta.simpang[s].x, peta.simpang[s].z).id === z);
      if (ramp.length && (acak() < 0.5 || !pad.length)) {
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
    return { no: i + 1, j, zona: z, judul, kendaraan: SARAN[j][z], batas, tahap: tahap.map(({ e, s, ...x }) => x) };
  });
}
/** Letak cincin lompat: 11 m setelah bibir tanjakan. Tanjakannya sendiri di titik ini − 11 m. */
export function titikTanjakan(peta, a, b, f, maju = 13) {
  const e = peta.ruasAntara(a, b);
  const s = (e.a === a ? f : 1 - f) * e.total;
  const p = peta.titik(e, s + maju, e.lebar * 0.22);
  return { ...p, e, s };
}
