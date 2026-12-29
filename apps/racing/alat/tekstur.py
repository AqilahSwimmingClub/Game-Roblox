"""Membuat public/tekstur/detail.webp (16 lapis detail permukaan, abu-abu, 4x4) dan daun.webp (atlas daun).
Jalankan: python3 -I alat/tekstur.py <folder aset aframe-enviropacks (foto CC0 Poly Haven dan ambientCG)>
Sumber foto tidak ikut disimpan di repo; yang dibuat sendiri: aspal, rumput, pasir, bulu, sisik, kulit, dan seluruh atlas daun."""
import os, sys, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
A = sys.argv[1]
KE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'tekstur')
os.makedirs(KE, exist_ok=True)
N = 512
random.seed(7); rng = np.random.default_rng(7)

def buram(x, r):
    """Buram yang menyambung di tepi (lewat FFT)."""
    f = np.fft.fftfreq(x.shape[0])[:, None] ** 2 + np.fft.fftfreq(x.shape[1])[None, :] ** 2
    return np.real(np.fft.ifft2(np.fft.fft2(x) * np.exp(-2 * (math.pi * r) ** 2 * f)))
def rata(x, kuat=0.17, r=70):
    x = x - buram(x, r)
    return np.clip(0.5 + (x - x.mean()) / (x.std() + 1e-6) * kuat, 0, 1)
def foto(p, tinggi=None, campur=0.5, kuat=0.17, r=70):
    x = np.asarray(Image.open(os.path.join(A, p)).convert('L').resize((N, N), Image.LANCZOS), float) / 255
    if tinggi:
        y = np.asarray(Image.open(os.path.join(A, tinggi)).convert('L').resize((N, N), Image.LANCZOS), float) / 255
        return rata(rata(x, 1 - campur, r) + rata(y, campur, r), kuat, r)
    return rata(x, kuat, r)
def lembar(n=2):
    return Image.new('L', (N * n, N * n), 0)
def bungkus(gambar, daftar, n=2):
    """Gambar tiap benda juga di seberang tepi supaya menyambung."""
    im = lembar(n); d = ImageDraw.Draw(im); L = N * n
    for x, y, r, isi in daftar:
        for ox in ([0, L] if x < r else [0, -L] if x > L - r else [0]):
            for oy in ([0, L] if y < r else [0, -L] if y > L - r else [0]):
                gambar(d, x + ox, y + oy, r, isi)
    return np.asarray(im.resize((N, N), Image.LANCZOS), float) / 255

def aspal():
    def kerikil(d, x, y, r, w):
        d.polygon([(x + math.cos(a + w) * r * random.uniform(.7, 1.05), y + math.sin(a + w) * r * random.uniform(.7, 1.05)) for a in np.linspace(0, 6.28, 7)[:-1]], fill=w)
    z = [(random.random() * 1024, random.random() * 1024, random.uniform(3, 11) if i % 3 else random.uniform(8, 15), random.randint(70, 235)) for i in range(9000)]
    x = bungkus(kerikil, z)
    return rata(x + buram(rng.random((N, N)), .6) * .5, .19, 40)
def garis(n, pj, lebar, sudut, sebar):
    def g(d, x, y, r, w):
        a = sudut + random.gauss(0, sebar); q = [(x, y)]
        for _ in range(5): a += random.gauss(0, .12); q.append((q[-1][0] + math.cos(a) * r / 5, q[-1][1] + math.sin(a) * r / 5))
        d.line(q, fill=w, width=lebar)
    return bungkus(g, [(random.random() * 1024, random.random() * 1024, random.uniform(.6, 1.2) * pj, int(40 + 200 * (i / n) ** 1.3 * random.uniform(.6, 1.1))) for i in range(n)])
def pasir():
    y, x = np.mgrid[0:N, 0:N] / N * 2 * math.pi
    n = .28 * sum(rng.normal() * np.sin(a * x + b * y + rng.random() * 6.28) / (1 + a * a + b * b) ** .5 for a in range(-3, 4) for b in range(-3, 4))
    return np.clip(rata(np.sin(y * 9 + n * 1.5 + np.sin(x * 2) * .25) * .55 + np.sin(y * 17 + n * 3) * .12, .13, 200) + (buram(rng.random((N, N)), .7) - .5) * .5, 0, 1)
def sisik():
    s = 32; yy, xx = np.mgrid[0:N, 0:N]
    x = np.full((N, N), 9.)
    for b in range(-1, 2 * N // s + 2):
        ox = (b % 2) * s / 2; cx = (np.round((xx - ox) / s) * s + ox)
        r = np.hypot(xx - cx, (yy - b * s / 2) * 1.0) / (s * .56)
        x = np.where((r < 1) & (yy >= b * s / 2 - s * .3), r, x)
    return rata(np.where(x > 1, 0, 1 - x ** 3), .2, 60)
def kulit():
    return rata(buram(rng.random((N, N)), 1.6) * 3 + buram(rng.random((N, N)), 5) * 5, .1, 40)

LAPIS = [aspal(), rata(foto('sandstone_cracks_2k_jpg/sandstone_cracks_diff_2k.jpg', kuat=.09) + (buram(rng.random((N, N)), 1) - .5) * .7, .11), foto('rock_05_2k_jpg/rock_05_diff_2k.jpg', 'rock_05_2k_jpg/rock_05_disp_2k.jpg', .5, .19), foto('mossy_rock_2k_jpg/mossy_rock_diff_2k.jpg', 'mossy_rock_2k_jpg/mossy_rock_disp_2k.jpg', .4, .2),
    foto('bark_brown_02_2k_jpg/bark_brown_02_diff_2k.jpg', 'bark_brown_02_2k_jpg/bark_brown_02_disp_2k.jpg', .6, .22), foto('brown_planks_04_2k_jpg/brown_planks_04_diff_2k.jpg', kuat=.18, r=120), foto('forrest_ground_03_2k_jpg/forrest_ground_03_diff_2k.jpg', kuat=.2), rata(garis(15000, 60, 4, -1.57, .7), .2, 50),
    pasir(), foto('Snow003_2K-JPG/Snow003_2K_Displacement.jpg', kuat=.13), foto('Metal009_2K-JPG/Metal009_2K_Color.jpg', kuat=.1), foto('Fabric026_2K-JPG/Fabric026_2K_Color.jpg', kuat=.17),
    rata(garis(22000, 95, 3, 1.57, .22), .2, 40), foto('sandstone_cracks_2k_jpg/sandstone_cracks_diff_2k.jpg', kuat=.19), sisik(), kulit()]
im = np.zeros((N * 4, N * 4))
for i, x in enumerate(LAPIS): im[(i // 4) * N:(i // 4 + 1) * N, (i % 4) * N:(i % 4 + 1) * N] = x
Image.fromarray((im * 255).astype('uint8')).save(os.path.join(KE, 'detail.webp'), quality=62, method=6)

# ---------- atlas daun: 2x2 sel 512, terang = warna penuh, gelap = teduh ----------
M = 1024
def daun(d, x, y, a, p, l, w, tulang=True):
    c, s = math.cos(a), math.sin(a)
    t = [(u, l * math.sin(math.pi * u ** .8) * (1 - u * .25)) for u in np.linspace(0, 1, 9)]
    f = lambda u, v: (x + c * u * p - s * v, y + s * u * p + c * v)
    d.polygon([f(u, v) for u, v in t] + [f(u, -v) for u, v in t[::-1]], fill=(w, w, w, 255))
    g = int(w * .8); d.polygon([f(u, v) for u, v in t] + [f(1, 0), f(0, 0)], fill=(g, g, g, 255))
    if tulang: h = min(255, int(w * 1.22)); d.line([f(0, 0), f(.92, 0)], fill=(h, h, h, 255), width=max(2, int(l * .16)))
def sel():
    im = Image.new('RGBA', (M, M), (0, 0, 0, 0)); return im, ImageDraw.Draw(im)
def rimbun():
    im, d = sel(); n = 330
    for i in range(n):
        f = i / n; a = random.random() * 6.283; r = M * .36 * random.random() ** .72 * (1.08 - f * .25)
        x, y = M / 2 + math.cos(a) * r, M / 2 + math.sin(a) * r
        daun(d, x, y, a + random.gauss(0, .8), random.uniform(80, 130), random.uniform(17, 27), int(70 + 160 * f + random.uniform(-22, 22) - 30 * (y / M - .5)))
    return im
def jarum():
    im, d = sel()
    def dahan(x, y, a, p, w):
        q = (x + math.cos(a) * p, y + math.sin(a) * p); d.line([(x, y), q], fill=(90, 78, 66, 255), width=9)
        for i in range(int(p / 5)):
            t = i / (p / 5); X, Y = x + (q[0] - x) * t, y + (q[1] - y) * t
            for s in (-1, 1):
                b = a + s * random.uniform(.55, .95); l = random.uniform(48, 72) * (1.1 - t * .5); g = int(w * random.uniform(.7, 1.15)); d.line([(X, Y), (X + math.cos(b) * l, Y + math.sin(b) * l)], fill=(g, g, g, 255), width=5)
    for t in np.linspace(.04, .9, 12):
        for s in (-1, 1): dahan(M / 2, M * .985 - t * M * .93, -math.pi / 2 + s * 1.0, (1 - t) * M * .47 + 60, 110 + 90 * t)
    dahan(M / 2, M * .99, -math.pi / 2, M * .93, 220)
    return im
def pelepah():
    im, d = sel(); y0 = M / 2
    for s in (-1, 1):
        for i in range(74):
            t = i / 74; x = M * .02 + t * M * .9; l = M * .47 * math.sin(math.pi * min(1, t * .86 + .12)) ** .7; a = s * (1.12 - t * .75) + random.gauss(0, .04); w = int(random.uniform(125, 215) * (1 if s < 0 else .84))
            daun(d, x, y0, a, l, 10.5, w, False)
    d.line([(0, y0), (M * .97, y0)], fill=(235, 235, 205, 255), width=14)
    return im
def rumpun():
    im, d = sel()
    for i in range(120):
        f = i / 120; x = M / 2 + random.gauss(0, M * .15); a = -math.pi / 2 + (x - M / 2) / M * 1.9 + random.gauss(0, .16); p = random.uniform(.45, .96) * M; lb = random.uniform(9, 17); q = [(x, M)]
        for k in range(8): a += (x - M / 2) / M * .16 + random.gauss(0, .03); q.append((q[-1][0] + math.cos(a) * p / 8, q[-1][1] + math.sin(a) * p / 8))
        for k in range(8):
            g = int((75 + 150 * f) * (.45 + .55 * (k + 1) / 8) * random.uniform(.95, 1.05)); d.line([q[k], q[k + 1]], fill=(g, g, g, 255), width=max(2, int(lb * (1 - k / 8.6))))
    return im
atlas = Image.new('RGBA', (1024, 1024))
for i, x in enumerate([rimbun(), jarum(), pelepah(), rumpun()]):
    x = np.asarray(x.resize((512, 512), Image.LANCZOS), float)
    # warna di luar daun diisi rata-rata sekitar supaya tepinya tidak menggelap
    a = x[..., 3:] / 255; isi = np.stack([buram(x[..., k] * a[..., 0], 10) for k in range(3)], -1) / np.maximum(1e-3, buram(a[..., 0], 10))[..., None]
    x = np.concatenate([np.clip(x[..., :3] * a + isi * (1 - a), 20, 255), x[..., 3:]], -1).astype('uint8')
    atlas.paste(Image.fromarray(x, 'RGBA'), ((i % 2) * 512, (i // 2) * 512))
# bintik penuh di pojok tiap sel: dipakai batang dan bagian tanpa gambar daun
ImageDraw.Draw(atlas).rectangle([1008, 1008, 1023, 1023], fill=(255, 255, 255, 255))
atlas.save(os.path.join(KE, 'daun.webp'), quality=72, method=6, exact=True)
