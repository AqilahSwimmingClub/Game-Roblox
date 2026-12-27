import { describe, it, expect } from 'vitest';
import { ServerClock } from './index.js';

const OFF = 5000; // jam server 5 dtk di depan perangkat

describe('ServerClock', () => {
  it('balasan yang tertahan (HP sibuk) tidak menggeser jam', () => {
    const c = new ServerClock();
    c.addOneWay(1000 + OFF, 1000 + 1200); // pesan pertama terbaca 1,2 dtk terlambat
    expect(c.offset()).toBe(OFF - 1200);
    c.addRoundTrip(3000, 3020 + OFF, 4500); // tertahan
    c.addRoundTrip(5000, 5020 + OFF, 5040); // cepat
    c.addRoundTrip(6000, 6020 + OFF, 7800); // tertahan lagi
    c.addOneWay(8000 + OFF, 9000);
    expect(c.offset()).toBe(OFF);
  });
  it('galat paling besar setengah waktu tempuh, walau jalur tidak simetris', () => {
    const c = new ServerClock();
    c.addRoundTrip(0, 280 + OFF, 300);
    expect(Math.abs(c.offset() - OFF)).toBeLessThanOrEqual(150);
  });
  it('server lama (hanya satu arah): memakai pesan yang paling sedikit terlambat', () => {
    const c = new ServerClock();
    for (const late of [900, 30, 400]) c.addOneWay(1000 + OFF, 1000 + late);
    expect(c.offset()).toBe(OFF - 30);
  });
  it('jam perangkat diubah di tengah permainan → mengikuti contoh baru', () => {
    const c = new ServerClock();
    c.addRoundTrip(1000, 1010 + OFF, 1020);
    c.addRoundTrip(61_000, 61_050 + OFF - 60_000, 61_100);
    expect(c.offset()).toBe(OFF - 60_000);
  });
  it('contoh tidak sah diabaikan', () => {
    const c = new ServerClock();
    c.addRoundTrip(1000, Number.NaN, 1010);
    c.addRoundTrip(1000, 1000, 900);
    c.addOneWay(Number.NaN, 0);
    expect(c.offset()).toBe(0);
  });
});
