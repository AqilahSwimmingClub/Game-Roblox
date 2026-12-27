/* GAMBAR SOAL DARI TULISAN, sama dengan mesin gambar di aplikasi CBT.
   AI cukup menulis  [gambar: sudut; besar=60; titik=A,B,C]  dan browser guru yang menggambarnya, jadi ukurannya selalu tepat.
   Bentuk lain boleh ditulis sebagai kode <svg>...</svg>. Keduanya diubah menjadi gambar biasa sebelum disimpan. */

const aman = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const TINTA = '#172b4a', BIRU = '#1568bd', ISI = '#dcebfb', r1 = n => Math.round(n * 10) / 10, rad = d => d * Math.PI / 180;
const angka = v => { const n = parseFloat(String(v ?? '').replace(',', '.').replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : null; };
const garis = (a, b, lain = '') => `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}" ${lain}/>`;
const putus = 'stroke-dasharray="7 6" stroke-width="2"', jalur = (d, lain = `fill="${ISI}"`) => `<path d="${d}" ${lain}/>`;
const poligon = (p, isi = ISI) => jalur(`M${p.map(x => x.map(r1).join(' ')).join('L')}Z`, `fill="${isi}"`);
const teks = (x, y, t, { besar = 21, tebal = 600, warna = TINTA, rata = 'middle' } = {}) => (t ? `<text x="${r1(x)}" y="${r1(y + besar * .35)}" font-size="${besar}" font-weight="${tebal}" fill="${warna}" text-anchor="${rata}" stroke="#fff" stroke-width="5" paint-order="stroke">${aman(t)}</text>` : '');
const lebarTeks = (t, b = 21) => String(t ?? '').length * b * .56;

/* Bingkai dihitung dari titik yang dipakai, jadi tulisan di tepi tidak terpotong. */
function bingkai(titik, isi, tepi = 46) {
  const xs = titik.map(p => p[0]), ys = titik.map(p => p[1]), x = Math.min(...xs) - tepi, y = Math.min(...ys) - tepi, w = Math.max(...xs) - x + tepi, h = Math.max(...ys) - y + tepi;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r1(x)} ${r1(y)} ${r1(w)} ${r1(h)}" width="${r1(w)}" height="${r1(h)}"><rect x="${r1(x)}" y="${r1(y)}" width="100%" height="100%" fill="#fff"/><g fill="none" stroke="${TINTA}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" font-family="Arial, Roboto, sans-serif">${isi}</g></svg>`;
}
/* Tulisan sisi dan sudut diletakkan di luar bangun. */
function bangun(p, sisi = [], nama = '', tambahan = '', lebih = []) {
  const cx = p.reduce((a, q) => a + q[0], 0) / p.length, cy = p.reduce((a, q) => a + q[1], 0) / p.length, semua = [...p, ...lebih]; let s = poligon(p) + tambahan;
  sisi.forEach((t, i) => { if (!t) return; const a = p[i], b = p[(i + 1) % p.length], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; let nx = b[1] - a[1], ny = a[0] - b[0]; const n = Math.hypot(nx, ny); nx /= n; ny /= n; if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; }
    const j = 20 + Math.abs(nx) * lebarTeks(t) / 2, x = mx + nx * j, y = my + ny * j; s += teks(x, y, t); semua.push([x - lebarTeks(t) / 2 + 30, y], [x + lebarTeks(t) / 2 - 30, y]); });
  nama.split('').forEach((h, i) => { if (!p[i]) return; const dx = p[i][0] - cx, dy = p[i][1] - cy, n = Math.hypot(dx, dy); s += teks(p[i][0] + dx / n * 22, p[i][1] + dy / n * 22, h, { warna: BIRU }); });
  return bingkai(semua, s);
}
const siku = (x, y, dx, dy) => jalur(`M${x + dx} ${y}L${x + dx} ${y + dy}L${x} ${y + dy}`, 'stroke-width="2"');
const banding = (a, b, awal, min, maks) => { const x = angka(a), y = angka(b); return Math.min(maks, Math.max(min, x > 0 && y > 0 ? y / x : awal)); };
const huruf = (o, awal = '') => String(o.titik ?? awal).replace(/[^A-Za-z]/g, '').toUpperCase();
const data = o => { const d = String(o.data ?? '').split(/\s*,\s*(?=[^,:]+:)/).map(x => x.match(/^(.*?)\s*:\s*(.+)$/)).filter(Boolean).map(m => [m[1].trim(), angka(m[2]), m[2].trim()]); if (d.length < 2 || d.some(x => x[1] === null || x[1] < 0)) throw new Error('Data diagram tidak lengkap.'); return d; };

/* Gambar hewan, tumbuhan, dan benda memakai emoji. Gambarnya dicetak menjadi PNG di perangkat guru, jadi semua siswa melihat yang sama. */
const EMOJI = /^((?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}[\ufe0f\p{Emoji_Modifier}]*(?:\u200d\p{Extended_Pictographic}[\ufe0f\p{Emoji_Modifier}]*)*))\s*/u;
const emoji = (x, y, e, besar) => `<text x="${r1(x)}" y="${r1(y + besar * .35)}" font-size="${besar}" text-anchor="middle" stroke="none" fill="${TINTA}" font-family="Noto Color Emoji, Apple Color Emoji, Segoe UI Emoji, sans-serif">${e}</text>`;
const pecahEmoji = t => { const h = []; let s = String(t ?? '').trim(), m; while ((m = s.match(EMOJI))) { h.push(m[1]); s = s.slice(m[0].length).replace(/^,\s*/, ''); } return [h, s]; };
const daftar = (o, min = 2) => { const d = String(o.data ?? o.isi ?? '').split(/\s*(?:,|→|->)\s*/).filter(Boolean).map(t => { const [e, sisa] = pecahEmoji(t); return { e: e[0] ?? '', t: sisa }; }); if (d.length < min || d.length > 9) throw new Error('Isi gambar tidak lengkap.'); return d; };
const kata = t => { const b = ['']; for (const k of t.split(/\s+/)) { if (b.at(-1) && b.at(-1).length + k.length > 12) b.push(k); else b[b.length - 1] = `${b.at(-1)} ${k}`.trim(); } return b; };
const kartu = (x, y, d) => `<rect x="${r1(x - 62)}" y="${r1(y - 56)}" width="124" height="112" rx="14" fill="#f3f8fd" stroke="#9db8d3" stroke-width="2"/>${d.e ? emoji(x, y - 16, d.e, 54) : ''}${kata(d.t).slice(0, 2).map((b, i, a) => teks(x, y + (d.e ? (a.length > 1 ? 24 : 34) : a.length > 1 ? -10 : 0) + i * 19, b, { besar: 17 })).join('')}`;
const panahKe = (a, b) => { const w = Math.atan2(b[1] - a[1], b[0] - a[0]), s = k => [b[0] - 13 * Math.cos(w + k), b[1] - 13 * Math.sin(w + k)]; return garis(a, b, `stroke="${BIRU}" stroke-width="4"`) + garis(b, s(.5), `stroke="${BIRU}" stroke-width="4"`) + garis(b, s(-.5), `stroke="${BIRU}" stroke-width="4"`); };
const ARAH = { utara: 0, timurlaut: 45, timur: 90, tenggara: 135, selatan: 180, baratdaya: 225, barat: 270, baratlaut: 315 };

const BENTUK = {
  emoji(o) {
    const [e] = pecahEmoji(o.isi ?? o.nilai); if (!e.length || e.length > 30) throw new Error('Emoji belum diisi.');
    const n = e.length <= 3 ? e.length : e.length === 4 ? 2 : 5, u = e.length === 1 ? 170 : 96, j = u * 1.18, baris = Math.ceil(e.length / n);
    return bingkai([[-u / 2, -u / 2], [(n - 1) * j + u / 2, (baris - 1) * j + u / 2 + (o.tulis ? 34 : 0)]], e.map((x, i) => emoji((i % n) * j, Math.floor(i / n) * j, x, u)).join('') + teks((n - 1) * j / 2, (baris - 1) * j + u / 2 + 26, o.tulis), 22);
  },
  /* Panah berurutan, berbelok setiap 3 kotak supaya tulisannya tetap terbaca di HP. */
  alur(o) {
    const d = daftar(o), di = i => { const b = Math.floor(i / 3), k = i % 3; return [(b % 2 ? 2 - k : k) * 176, b * 164]; };
    return bingkai(d.flatMap((_, i) => { const [x, y] = di(i); return [[x - 62, y - 56], [x + 62, y + 56]]; }), d.map((x, i) => { const p = di(i), q = di(i + 1); return kartu(...p, x) + (i === d.length - 1 ? '' : p[1] === q[1] ? panahKe([p[0] + Math.sign(q[0] - p[0]) * 67, p[1]], [q[0] - Math.sign(q[0] - p[0]) * 69, q[1]]) : panahKe([p[0], p[1] + 61], [q[0], q[1] - 62])); }).join(''), 16);
  },
  siklus(o) {
    const d = daftar(o, 3), n = d.length, R = Math.max(150, n * 38), di = (s, r = R) => [r * 1.12 * Math.sin(rad(s)), -r * Math.cos(rad(s))]; let s = '';
    for (let i = 0; i < n; i += 1) { const a = di(360 * i / n), b = di(360 * (i + 1) / n), l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, tepi = Math.min(62 / Math.max(.01, Math.abs(ux)), 56 / Math.max(.01, Math.abs(uy))) + 7; s += panahKe([a[0] + ux * tepi, a[1] + uy * tepi], [b[0] - ux * tepi, b[1] - uy * tepi]); }
    return bingkai(d.flatMap((_, i) => { const [x, y] = di(360 * i / n); return [[x - 62, y - 56], [x + 62, y + 56]]; }), s + d.map((x, i) => kartu(...di(360 * i / n), x)).join(''), 16);
  },
  mataangin(o) {
    const a = ARAH[kunciNama(o.arah ?? '')], di = (s, r) => [r * Math.sin(rad(s)), -r * Math.cos(rad(s))]; if (o.arah && a === undefined) throw new Error('Arah tidak dikenal.');
    const sembunyi = kunciNama(o.tanya ?? ''), nama = k => (kunciNama(k) === sembunyi ? '?' : k); let s = `<circle r="112" fill="${ISI}"/>`; for (let i = 0; i < 8; i += 1) s += garis(di(i * 45, 112), di(i * 45, i % 2 ? 102 : 94));
    return bingkai([[-190, -140], [190, 140]], s + [['Utara', 0], ['Timur', 90], ['Selatan', 180], ['Barat', 270]].map(([k, w]) => teks(...(w % 180 ? [Math.sign(di(w, 1)[0]) * 152, 0] : di(w, 134)), nama(k), { besar: 20 })).join('') + (a === undefined ? '' : panahKe([0, 0], di(a, 82))) + `<circle r="7" fill="${TINTA}"/>`, 14);
  },
  termometer(o) {
    const v = angka(o.suhu ?? o.nilai); if (v === null) throw new Error('Suhu belum diisi.'); const a = angka(o.dari) ?? Math.min(0, Math.floor(v / 10) * 10), z = angka(o.sampai) ?? (v > 50 ? 100 : 50), l = z - a > 50 ? 10 : 5; if (v < a || v > z || (z - a) / l > 40) throw new Error('Suhu di luar ukuran.');
    const y = t => -(t - a) / (z - a) * 260; let s = `<rect x="-15" y="-285" width="30" height="300" rx="15" fill="#fff"/><rect x="-7" y="${r1(y(v))}" width="14" height="${r1(-y(v) + 24)}" fill="#d9362b" stroke="none"/><circle cy="34" r="26" fill="#d9362b"/>`;
    for (let t = a; t <= z; t += 1) { const besar = (t - a) % l === 0; if (besar || l === 5) s += garis([18, y(t)], [besar ? 34 : 25, y(t)], `stroke-width="${besar ? 2.5 : 1.2}"`); if (besar) s += teks(42, y(t), String(t), { besar: 17, rata: 'start' }); }
    return bingkai([[-60, -290], [90, 62]], s + teks(-40, -270, '°C', { besar: 18 }), 14);
  },
  gariswaktu(o) {
    const d = String(o.data ?? '').split(/\s*,\s*(?=[^,:]+:)/).map(x => x.match(/^(.*?)\s*:\s*(.+)$/)).filter(Boolean); if (d.length < 2 || d.length > 8) throw new Error('Garis waktu tidak lengkap.'); const l = Math.max(...d.map(x => lebarTeks(x[2], 19)));
    return bingkai([[-90, -10], [30 + l, (d.length - 1) * 62 + 10]], garis([0, 0], [0, (d.length - 1) * 62], `stroke="${BIRU}" stroke-width="5"`) + d.map((x, i) => `<circle cy="${i * 62}" r="10" fill="#fff"/>${teks(-24, i * 62, x[1], { besar: 20, warna: BIRU, rata: 'end' })}${teks(26, i * 62, x[2], { besar: 19, rata: 'start' })}`).join(''), 24);
  },
  sudut(o) {
    const d = angka(o.besar ?? o.nilai); if (!(d > 0 && d <= 360)) throw new Error('Besar sudut belum diisi.');
    const L = 190, n = huruf(o), a = [L, 0], b = [L * Math.cos(rad(d)), -L * Math.sin(rad(d))], q = d === 90 ? 26 : 44, t = o.tulis ?? '';
    const busur = d === 90 ? siku(0, 0, q, -q) : d === 360 ? `<circle r="${q}" stroke="${BIRU}"/>` : jalur(`M${q} 0A${q} ${q} 0 ${d > 180 ? 1 : 0} 0 ${r1(q * Math.cos(rad(d)))} ${r1(-q * Math.sin(rad(d)))}`, `stroke="${BIRU}"`);
    const panah = (p, m) => { const s = k => [p[0] - 15 * Math.cos(rad(m + k)), p[1] + 15 * Math.sin(rad(m + k))]; return garis(p, s(24)) + garis(p, s(-24)); }, j = 74 + (d < 40 ? 34 : 0), v = d >= 180 ? [0, -24] : [-20 * Math.cos(rad(d / 2)) - 4, 20 * Math.sin(rad(d / 2)) + 8];
    return bingkai([a, b, [0, 0], [0, 20], ...(t ? [[j * Math.cos(rad(d / 2)), -j * Math.sin(rad(d / 2))]] : [])], garis([0, 0], a) + garis([0, 0], b) + panah(a, 0) + panah(b, d) + busur + `<circle r="4.5" fill="${TINTA}"/>`
      + teks(j * Math.cos(rad(d / 2)), -j * Math.sin(rad(d / 2)), t, { warna: BIRU }) + teks(b[0] - 24 * Math.sin(rad(d)), b[1] - 24 * Math.cos(rad(d)), n[0]) + teks(d >= 180 ? 0 : v[0], d >= 180 ? 26 : v[1], n[1]) + teks(L - 6, 26, n[2]));
  },
  busur(o) {
    const d = angka(o.besar ?? o.nilai), R = 210, n = huruf(o), di = (s, r) => [r * Math.cos(rad(s)), -r * Math.sin(rad(s))]; if (!(d > 0 && d <= 180)) throw new Error('Besar sudut belum diisi.');
    let s = jalur(`M${R} 0A${R} ${R} 0 0 0 ${-R} 0V16H${R}Z`, `fill="${ISI}"`);
    for (let i = 0; i <= 180; i += 1) s += garis(di(i, R), di(i, R - (i % 10 ? i % 5 ? 7 : 12 : 18)), `stroke-width="${i % 10 ? 1 : 2.2}"`);
    for (let i = 0; i <= 180; i += 10) s += teks(...di(i, R - 33), String(i), { besar: 15 });
    const a = di(0, R + 34), b = di(d, R + 34), gaya = `stroke="${BIRU}" stroke-width="4.5"`;
    return bingkai([[-R, -R], [R, 40], a, b, di(d, R + 60), di(0, R + 60)], s + garis([0, 0], a, gaya) + garis([0, 0], b, gaya) + `<circle r="6" fill="${BIRU}"/>` + teks(...di(d, R + 54), n[0]) + teks(0, 34, n[1]) + teks(R + 54, 0, n[2]), 14);
  },
  jam(o) {
    const m = String(o.pukul ?? o.nilai ?? '').match(/(\d{1,2})(?:\s*[.:]\s*(\d{1,2}))?/); if (!m || m[1] > 24 || (m[2] ?? 0) > 59) throw new Error('Pukul belum diisi.');
    const j = Number(m[1]) % 12, mn = Number(m[2] ?? 0), R = 135, di = (s, r) => [r * Math.sin(rad(s)), -r * Math.cos(rad(s))]; let s = `<circle r="${R}" fill="#fff" stroke-width="7"/>`;
    for (let i = 0; i < 60; i += 1) s += garis(di(i * 6, R - 8), di(i * 6, R - (i % 5 ? 14 : 20)), `stroke-width="${i % 5 ? 1.5 : 3.5}"`);
    for (let i = 1; i <= 12; i += 1) s += teks(...di(i * 30, R - 38), String(i), { besar: 24 });
    return bingkai([[-R, -R], [R, R]], s + garis([0, 0], di(j * 30 + mn / 2, 56), 'stroke-width="9"') + garis([0, 0], di(mn * 6, 82), `stroke="${BIRU}" stroke-width="5"`) + `<circle r="8" fill="${TINTA}"/>`, 14);
  },
  persegi: o => bangun([[0, 0], [190, 0], [190, 190], [0, 190]], ['', '', o.sisi], huruf(o)),
  persegipanjang(o) { const t = 270 * banding(o.panjang, o.lebar, .55, .3, .9); return bangun([[0, 0], [270, 0], [270, t], [0, t]], ['', o.lebar, o.panjang], huruf(o)); },
  segitiga(o) {
    const j = String(o.jenis ?? '').toLowerCase().replace(/[^a-z]/g, ''), alas = o.alas ?? o.sisi, n = huruf(o);
    if (j.includes('siku')) { const t = 230 * banding(alas, o.tinggi, .75, .4, 1.4); return bangun([[0, -t], [230, 0], [0, 0]], [o.miring, alas, o.tinggi], n, siku(0, 0, 20, -20)); }
    const sama = j.includes('samasisi'), t = sama ? 199 : 230 * banding(alas, o.tinggi, .85, .4, 1.1), x = j.includes('sembarang') ? 70 : j.includes('tumpul') ? -60 : 115;
    const tinggi = o.tinggi ? garis([x, -t], [x, 0], putus) + (x < 0 ? garis([x, 0], [0, 0], putus) : '') + teks(x + 12 + lebarTeks(o.tinggi) / 2, -t * .38, o.tinggi) : '';
    return bangun([[x, -t], [230, 0], [0, 0]], [sama ? o.sisi : o.miring ?? (o.alas ? o.sisi : ''), alas, sama ? o.sisi : ''], n, tinggi);
  },
  jajargenjang(o) { const t = 230 * banding(o.alas, o.tinggi, .55, .35, .8); return bangun([[70, 0], [300, 0], [230, t], [0, t]], ['', o.miring ?? o.sisi, o.alas], huruf(o), o.tinggi ? garis([70, 0], [70, t], putus) + teks(84 + lebarTeks(o.tinggi) / 2, t / 2, o.tinggi) : ''); },
  trapesium(o) { const b = o.bawah ?? o.alas, a = 270 * Math.min(.85, banding(b, o.atas, .55, .25, .85)), k = (270 - a) / 2; return bangun([[k, 0], [k + a, 0], [270, 150], [0, 150]], [o.atas, o.miring, b], huruf(o), o.tinggi ? garis([k, 0], [k, 150], putus) + teks(k + 14 + lebarTeks(o.tinggi) / 2, 75, o.tinggi) : ''); },
  belahketupat: o => bangun([[130, 0], [260, 85], [130, 170], [0, 85]], [o.sisi], huruf(o), (o.d1 || o.d2 ? garis([0, 85], [260, 85], putus) + garis([130, 0], [130, 170], putus) : '') + teks(68, 100, o.d1) + teks(136 + lebarTeks(o.d2) / 2, 38, o.d2)),
  layanglayang: o => bangun([[100, 0], [200, 80], [100, 270], [0, 80]], [o.pendek, o.panjang], huruf(o), (o.d1 || o.d2 ? garis([0, 80], [200, 80], putus) + garis([100, 0], [100, 270], putus) : '') + teks(52, 96, o.d1) + teks(108 + lebarTeks(o.d2) / 2, 150, o.d2)),
  lingkaran(o) { const d = o.diameter, t = d ?? o.jari ?? o.jarijari; return bingkai([[-115, -115], [115, 115]], `<circle r="115" fill="${ISI}"/>${t ? garis([d ? -115 : 0, 0], [115, 0], `stroke="${BIRU}"`) : ''}<circle r="4.5" fill="${TINTA}"/>${teks(d ? 0 : 58, -18, t)}`, 14); },
  kubus: o => ruang(170, 170, 70, ['', '', o.rusuk ?? o.sisi]),
  balok(o) { const p = 240, t = p * banding(o.panjang, o.tinggi, .5, .3, .9), l = Math.min(110, Math.max(45, p * .5 * banding(o.panjang, o.lebar, .6, .25, 1))); return ruang(p, t, l, [o.tinggi, o.lebar, o.panjang]); },
  tabung(o) { const j = o.jari ?? o.jarijari, t = j ?? o.diameter; return bingkai([[-85, -28], [85 + 20 + lebarTeks(o.tinggi), 208]], jalur('M-85 0V180A85 26 0 0 0 85 180V0Z') + jalur('M-85 180A85 26 0 0 1 85 180', putus) + `<ellipse rx="85" ry="26" fill="#fff"/>${t ? garis([j ? 0 : -85, 0], [85, 0], `stroke="${BIRU}"`) : ''}${teks(j ? 42 : 0, -14 - 26, t)}${teks(100 + lebarTeks(o.tinggi) / 2, 90, o.tinggi)}`, 30); },
  kerucut(o) { const j = o.jari ?? o.jarijari; return bingkai([[-95, 0], [95 + lebarTeks(o.pelukis) / 2, 236]], jalur('M0 0L95 205A95 27 0 0 1 -95 205Z') + jalur('M-95 205A95 27 0 0 1 95 205', putus) + (o.tinggi ? garis([0, 0], [0, 205], putus) : '') + (j ? garis([0, 205], [95, 205], putus) : '') + teks(-10 - lebarTeks(o.tinggi) / 2, 130, o.tinggi) + teks(46, 190, j) + teks(62 + lebarTeks(o.pelukis) / 2, 90, o.pelukis), 30); },
  bola: o => bingkai([[-110, -110], [110, 110]], `<circle r="110" fill="${ISI}"/>${jalur('M-110 0A110 30 0 0 0 110 0', 'stroke-width="2"')}${jalur('M-110 0A110 30 0 0 1 110 0', putus)}${o.jari ? garis([0, 0], [110, 0], `stroke="${BIRU}"`) : ''}${teks(55, -18, o.jari)}`, 14),
  limas(o) { const [a, b, c, d, p] = [[0, 200], [190, 200], [260, 140], [70, 140], [130, 0]]; return bingkai([a, b, c, p, [0, 215]], poligon([p, c, b, a]) + garis(p, b) + garis(a, d, putus) + garis(d, c, putus) + garis(d, p, putus) + (o.tinggi ? garis(p, [130, 170], `stroke="${BIRU}" ${putus}`) : '') + teks(124 - lebarTeks(o.tinggi) / 2, 110, o.tinggi) + teks(95, 222, o.alas ?? o.sisi)); },
  prisma(o) { const [a, b, c] = [[0, 130], [120, 130], [50, 20]], g = p => [p[0] + 170, p[1] - 40], [d, e, f] = [a, b, c].map(g); return bingkai([a, b, c, d, e, f, [0, 145]], poligon([a, b, e, f, c]) + garis(c, b) + garis(a, d, putus) + garis(d, e, putus) + garis(d, f, putus) + teks(60, 152, o.alas) + teks(222, 128, o.panjang ?? o.tinggi)); },
  pecahan(o) {
    const m = String(o.nilai ?? '').match(/(\d+)\s*\/\s*(\d+)/), a = Number(m?.[1]), n = Number(m?.[2]); if (!(n > 0 && n <= 24 && a <= n)) throw new Error('Nilai pecahan belum benar.');
    if (/persegi|kotak|batang/i.test(o.bentuk ?? '')) { const w = 320 / n; return bingkai([[0, 0], [320, 90]], Array.from({ length: n }, (_, i) => `<rect x="${r1(i * w)}" width="${r1(w)}" height="90" fill="${i < a ? '#5fa8e8' : '#fff'}"/>`).join(''), 14); }
    const di = i => [110 * Math.sin(rad(360 * i / n)), -110 * Math.cos(rad(360 * i / n))].map(r1);
    return bingkai([[-110, -110], [110, 110]], n === 1 ? `<circle r="110" fill="${a ? '#5fa8e8' : '#fff'}"/>` : Array.from({ length: n }, (_, i) => jalur(`M0 0L${di(i).join(' ')}A110 110 0 0 1 ${di(i + 1).join(' ')}Z`, `fill="${i < a ? '#5fa8e8' : '#fff'}"`)).join(''), 14);
  },
  garisbilangan(o) {
    const a = angka(o.dari) ?? 0, z = angka(o.sampai) ?? 10, l = angka(o.langkah) || 1, n = Math.round((z - a) / l); if (!(n > 0 && n <= 30)) throw new Error('Garis bilangan belum benar.');
    const j = Math.max(32, Math.min(52, 520 / n)), x = v => (v - a) / l * j, t = String(o.tanda ?? '').split(/\s*,\s*(?=-?\d)/).map(angka).filter(v => v !== null && v >= a && v <= z), sembunyi = /tidak/i.test(o.angka ?? '');
    return bingkai([[-20, -14], [n * j + 20, 30]], garis([-24, 0], [n * j + 24, 0]) + [[-24, 1], [n * j + 24, -1]].map(([p, k]) => garis([p, 0], [p + 11 * k, -7]) + garis([p, 0], [p + 11 * k, 7])).join('') + Array.from({ length: n + 1 }, (_, i) => garis([i * j, -9], [i * j, 9]) + (sembunyi && t.includes(a + i * l) ? '' : teks(i * j, 30, String(r1(a + i * l)).replace('.', ','), { besar: 18 }))).join('') + t.map(v => `<circle cx="${r1(x(v))}" r="8" fill="${BIRU}"/>`).join(''), 24);
  },
  diagrambatang(o) {
    const d = data(o), maks = Math.max(...d.map(x => x[1])) || 1, kasar = maks / 5, p10 = 10 ** Math.floor(Math.log10(kasar)), l = Math.max([1, 2, 5, 10].map(k => k * p10).find(k => k >= kasar), d.every(x => Number.isInteger(x[1])) ? 1 : 0), atas = Math.ceil(maks / l) * l, H = 220, w = Math.max(74, ...d.map(x => lebarTeks(x[0], 17) + 16)), y = v => -v / atas * H; let s = '';
    for (let v = 0; v <= atas + l / 2; v += l) s += garis([0, y(v)], [d.length * w, y(v)], 'stroke="#c9d5e1" stroke-width="1.5"') + teks(-12, y(v), String(r1(v)).replace('.', ','), { besar: 17, rata: 'end' });
    d.forEach(([n, v], i) => { s += `<rect x="${r1(i * w + w * .2)}" y="${r1(y(v))}" width="${r1(w * .6)}" height="${r1(-y(v))}" fill="#5fa8e8" stroke-width="2"/>${teks((i + .5) * w, 22, n, { besar: 17 })}`; });
    return bingkai([[-30, -H - (o.judul ? 34 : 0)], [d.length * w, 24]], s + garis([0, 0], [d.length * w, 0]) + garis([0, 0], [0, -H]) + teks(d.length * w / 2, -H - 34, o.judul), 24);
  },
  diagramlingkaran(o) {
    const d = data(o), semua = d.reduce((a, x) => a + x[1], 0), W = ['#5fa8e8', '#ffcf70', '#8fd0a6', '#f2a59d', '#c3b1e8', '#9adbe0', '#e6d3a8', '#cfd8e3']; if (!semua) throw new Error('Data diagram kosong.'); let a = 0, s = '', lebar = 130;
    d.forEach(([n, v, asli], i) => { const b = a + 360 * v / semua, di = (k, r) => [r1(r * Math.sin(rad(k))), r1(-r * Math.cos(rad(k)))], t = /tidak/i.test(o.angka ?? '') ? n : `${n} ${asli}`, m = di((a + b) / 2, 150), kiri = m[0] < -1;
      if (v > 0) { s += b - a >= 359.9 ? `<circle r="125" fill="${W[i % 8]}"/>` : jalur(`M0 0L${di(a, 125).join(' ')}A125 125 0 ${b - a > 180 ? 1 : 0} 1 ${di(b, 125).join(' ')}Z`, `fill="${W[i % 8]}" stroke-width="2"`); s += teks(Math.abs(m[0]) < 30 ? m[0] : m[0] + (kiri ? 8 : -8), m[1], t, { besar: 17, rata: Math.abs(m[0]) < 30 ? 'middle' : kiri ? 'end' : 'start' }); lebar = Math.max(lebar, Math.abs(m[0]) + lebarTeks(t, 17)); }
      a = b; });
    return bingkai([[-lebar, -150], [lebar, 150]], s + teks(0, -186, o.judul), o.judul ? 50 : 20);
  },
};
function ruang(p, t, l, [tg, lb, pj]) {
  const k = l * .8, m = l * .62, q = (x, y) => [x, y], a = q(0, 0), b = q(p, 0), c = q(p, -t), d = q(0, -t), g = ([x, y]) => [x + k, y - m], [e, f, h, i] = [a, b, c, d].map(g);
  return bingkai([a, f, i, [p, 14], [p + k + lebarTeks(lb) - 30, 0], [-lebarTeks(tg) + 20, 0]], poligon([a, b, f, h, i, d]) + garis(d, c) + garis(c, b) + garis(c, h) + garis(a, e, putus) + garis(e, f, putus) + garis(e, i, putus) + teks(p / 2, 24, pj) + teks(p + k / 2 + 12 + lebarTeks(lb) / 2, -m / 2 + 12, lb) + teks(-12 - lebarTeks(tg) / 2, -t / 2, tg));
}
const LAIN = { busurderajat: 'busur', gambaremoji: 'emoji', benda: 'emoji', rantaimakanan: 'alur', diagramalur: 'alur', urutan: 'alur', daurhidup: 'siklus', daur: 'siklus', metamorfosis: 'siklus', kompas: 'mataangin', arahmataangin: 'mataangin', timeline: 'gariswaktu', persegisamasisi: 'persegi', bujursangkar: 'persegi', segiempat: 'persegipanjang', jajaran: 'jajargenjang', layang: 'layanglayang', silinder: 'tabung', limassegiempat: 'limas', prismasegitiga: 'prisma', jamdinding: 'jam', jamanalog: 'jam', batang: 'diagrambatang', grafikbatang: 'diagrambatang', diagramlingkar: 'diagramlingkaran', diagrampie: 'diagramlingkaran' };
const kunciNama = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const kenal = s => { const n = kunciNama(s); return BENTUK[n] ? n : LAIN[n] ?? (n.startsWith('segitiga') ? 'segitiga' : null); };

/* "sudut; besar=60; titik=A,B,C" -> kode SVG */
export function gambarkan(perintah) {
  const [awal, ...sisa] = String(perintah).split(/\s*[;|]\s*/), m = awal.trim().match(/^([a-z\s-]+?)\s*(?::|=|(?=\d)|(?=\p{Extended_Pictographic})|$)\s*(.*)$/iu), n = m && kenal(m[1]); if (!n) throw new Error('Bentuk gambar tidak dikenal.');
  const o = m[2] ? { nilai: m[2] } : {}; if (n === 'segitiga') o.jenis = m[1].replace(/^\s*segitiga/i, '');
  for (const b of sisa) { const c = b.match(/^([^=:]+?)\s*[=:]\s*(.*)$/); if (c && c[2].trim()) o[kunciNama(c[1])] = c[2].trim(); }
  return BENTUK[n](o);
}

/* SVG dibuka sebagai gambar biasa, jadi skrip dan tautan di dalamnya tidak berjalan. */
export async function cetakPng(kode) {
  let s = kode; if (!/\sxmlns=/.test(s)) s = s.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  if (/xlink:/.test(s) && !/xmlns:xlink/.test(s)) s = s.replace(/<svg/i, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  const dok = new DOMParser().parseFromString(s, 'image/svg+xml'), e = dok.documentElement; if (e.localName !== 'svg' || dok.querySelector('parsererror')) throw new Error('Kode gambar rusak.');
  const v = (e.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number), ok = v.length === 4 && v[2] > 0 && v[3] > 0, w = ok ? v[2] : parseFloat(e.getAttribute('width')) || 400, h = ok ? v[3] : parseFloat(e.getAttribute('height')) || 300;
  if (!ok) e.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const skala = Math.min(900 / w, 700 / h, Math.max(1.6, 480 / w)), W = Math.max(1, Math.round(w * skala)), H = Math.max(1, Math.round(h * skala)); e.setAttribute('width', W); e.setAttribute('height', H);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(e)], { type: 'image/svg+xml' }));
  try {
    const g = new Image(); g.src = url; await g.decode();
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(g, 0, 0, W, H);
    return new Uint8Array(await (await new Promise((ya, tidak) => c.toBlob(b => (b ? ya(b) : tidak(new Error('Gambar gagal dibuat.'))), 'image/png'))).arrayBuffer());
  } finally { URL.revokeObjectURL(url); }
}
