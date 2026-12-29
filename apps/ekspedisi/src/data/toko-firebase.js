/** Firebase Realtime Database. Hanya dimuat bila firebase-config.js sudah diisi. */
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signOut, connectAuthEmulator } from 'firebase/auth';
import { getDatabase, ref, get, set, update, onValue, onDisconnect, goOffline, goOnline, forceWebSockets, connectDatabaseEmulator } from 'firebase/database';

export class TokoFirebase {
  jenis = 'firebase';
  /** nama: hanya untuk uji, supaya beberapa siswa bisa hidup dalam satu proses. */
  constructor(konfigurasi, nama) {
    const { emulator, ...isi } = konfigurasi;
    const app = initializeApp(isi, nama);
    forceWebSockets();
    this.auth = getAuth(app);
    this.db = getDatabase(app);
    if (emulator) {
      connectAuthEmulator(this.auth, `http://${emulator.host}:${emulator.auth}`, { disableWarnings: true });
      connectDatabaseEmulator(this.db, emulator.host, emulator.database);
    }
    this.selisih = 0;
  }
  /** Masuk tanpa akun: tiap HP mendapat tanda pengenal sendiri yang bertahan setelah halaman dimuat ulang. */
  async siap() {
    await this.auth.authStateReady();
    this.uid = (this.auth.currentUser ?? (await signInAnonymously(this.auth)).user).uid;
    // Sambungan database baru dibuka setelah masuk. Bila dibuka lebih dulu, tanda masuknya kadang tidak terkirim dan semua permintaan ditolak.
    onValue(ref(this.db, '.info/serverTimeOffset'), (s) => (this.selisih = s.val() ?? 0));
    return this.uid;
  }
  sekarang() {
    return Date.now() + this.selisih;
  }
  pantauSambungan(cb) {
    return onValue(ref(this.db, '.info/connected'), (s) => cb(!!s.val()));
  }
  async baca(p) {
    return (await get(ref(this.db, p))).val();
  }
  async tulis(p, v) {
    await set(ref(this.db, p), v);
  }
  async perbarui(isi) {
    await update(ref(this.db), isi);
  }
  pantau(p, cb, galat) {
    return onValue(ref(this.db, p), (s) => cb(s.val()), (e) => galat?.(e));
  }
  /** HP yang sama dipakai siswa lain: tanda pengenal baru, jawaban siswa sebelumnya tidak tersentuh. Sambungan dibuka ulang supaya memakai tanda yang baru. */
  async gantiIdentitas() {
    goOffline(this.db);
    try {
      await signOut(this.auth);
      this.uid = (await signInAnonymously(this.auth)).user.uid;
    } finally {
      goOnline(this.db);
    }
  }
  saatPutus(p) {
    void onDisconnect(ref(this.db, p)).remove();
  }
}
