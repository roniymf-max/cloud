"""Original SFX for Renungan #12 (synthesised from noise and sine partials; no music, no voices).
48 kHz stereo WAVs in public/audio/sfx12/."""
import os, shutil
import numpy as np

HERE = os.path.dirname(__file__)
# reuse the #11 helpers (which pull in #10's)
src11 = open(os.path.join(HERE, 'make_sfx11.py')).read().split('\n# --- write -')[0]
g = {'__file__': os.path.join(HERE, 'make_sfx11.py')}
exec(src11, g)
g10 = {'__file__': os.path.join(HERE, 'make_sfx10.py')}
exec(open(os.path.join(HERE, 'make_sfx10.py')).read().split('\n# --- write -')[0], g10)
for k, v in g10.items():
    g.setdefault(k, v)
for k in ['SR', 'write', 't_axis', 'reverb', 'stft_filter_noise', 'bell', 'place', 'noise', 'lp', 'hp', 'click', 'stereo', 'loopable', 'whoosh', 'boom', 'impact',
          'drone', 'paper', 'sparkle', 'page', 'dust', 'glow', 'scribble', 'thunder']:
    globals()[k] = g[k]
riser = g['riser'] if 'riser' in g else None
ding10 = g['ding']
OUT = os.path.join(HERE, '..', 'public', 'audio', 'sfx12')
os.makedirs(OUT, exist_ok=True)


def W(name, x):
    write.__globals__['OUT'] = OUT
    write(name + '.wav', x)


def st(fn, d, seeds):
    return np.stack([fn(d, s) for s in seeds], 1)


# --- beds ------------------------------------------------------------------------
def bed_city():
    # evening over the old city: wind, distant crowd murmur (filtered noise, no words), a far bird or two
    d = 16.0
    wind = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 500 + 150 * np.sin(tt * 0.4 + s), lambda tt: 0.8, lambda tt: 0.7 + 0.3 * np.sin(tt * 0.3 + s), seed=s), d + 1, [1201, 1202])
    murmur = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 900, lambda tt: 0.45, lambda tt: 0.5 + 0.5 * np.abs(np.sin(tt * 1.7 + s)), seed=s), d + 1, [1203, 1204]) * 0.25
    x = wind + murmur
    r = np.random.default_rng(1205)
    for _ in range(5):
        at = r.uniform(0.5, d - 1)
        f0 = r.uniform(2600, 3600)
        chirp = np.concatenate([bell(f0 * r.uniform(0.95, 1.1), 0.12, decay=25) for _ in range(3)])
        place(x[:, int(r.integers(2))], chirp * 0.05, at)
    return loopable(x[: int(d * SR)])


def bed_hall():
    # a big stone room: low air, faint page turns and a far quill
    d = 16.0
    air = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 260, lambda tt: 0.6, lambda tt: 1.0, seed=s), d + 1, [1211, 1212])
    x = air.copy()
    r = np.random.default_rng(1213)
    for _ in range(6):
        at = r.uniform(0.5, d - 1.5)
        place(x[:, int(r.integers(2))], paper(0.7, int(r.integers(1e6))) * 0.18, at)
    for _ in range(3):
        at = r.uniform(0.5, d - 2.5)
        place(x[:, int(r.integers(2))], scribble(1.6, int(r.integers(1e6))) * 0.08, at)
    n = int(d * SR)
    y = reverb(x[:n].mean(1), dur=2.2, decay=2.4, mix=0.5)
    y = y[:n] if y.ndim == 2 else y[:n, None].repeat(2, 1)
    return loopable(y * 0.9 + x[:n] * 0.1)


def crackle(d, seed, density=60, roar=0.8):
    t = t_axis(d)
    base = stft_filter_noise(d, lambda tt: 700, lambda tt: 0.8, lambda tt: 0.8 + 0.2 * np.sin(tt * 2.1), seed=seed) * roar
    r = np.random.default_rng(seed + 1)
    for _ in range(int(d * density)):
        at = r.uniform(0, d - 0.02)
        place(base, click(0.006, r.uniform(1500, 5000), seed=int(r.integers(1e6)), body=0.4) * r.uniform(0.05, 0.5), at)
    return base


def bed_fire():
    d = 14.0
    x = np.stack([crackle(d + 1, 1221), crackle(d + 1, 1225)], 1)
    return loopable(x[: int(d * SR)])


def bed_river():
    d = 14.0
    x = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 900 + 300 * np.sin(tt * 0.8 + s), lambda tt: 0.7, lambda tt: 0.8 + 0.2 * np.sin(tt * 1.3 + s), seed=s), d + 1, [1231, 1232])
    r = np.random.default_rng(1233)
    for _ in range(40):
        at = r.uniform(0, d)
        place(x[:, int(r.integers(2))], bell(r.uniform(300, 900), 0.12, decay=30) * 0.04, at)
    return loopable(x[: int(d * SR)])


def bed_void():
    d = 14.0
    x = drone(d + 2, 49, 1240, dark=14)[: int(d * SR)]
    return loopable(x * 0.75)


def bed_paper():
    # a sunny courtyard: water lapping in the vat, wind in the hanging sheets
    d = 14.0
    wind = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 1800, lambda tt: 0.5, lambda tt: 0.4 + 0.6 * np.abs(np.sin(tt * 0.5 + s)), seed=s), d + 1, [1251, 1252]) * 0.6
    x = wind.copy()
    r = np.random.default_rng(1253)
    for _ in range(25):
        at = r.uniform(0, d)
        place(x[:, int(r.integers(2))], bell(r.uniform(400, 1100), 0.2, decay=18) * 0.05, at)
    for _ in range(4):
        at = r.uniform(0, d - 1)
        place(x[:, int(r.integers(2))], paper(0.6, int(r.integers(1e6))) * 0.25, at)
    return loopable(x[: int(d * SR)])


def bed_wind():
    d = 14.0
    x = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 700 + 400 * np.sin(tt * 0.35 + s), lambda tt: 0.9, lambda tt: 0.6 + 0.4 * np.sin(tt * 0.25 + s), seed=s), d + 1, [1261, 1262])
    sand = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 5000, lambda tt: 0.5, lambda tt: 0.3 + 0.3 * np.sin(tt * 0.7 + s), seed=s), d + 1, [1263, 1264]) * 0.3
    return loopable((x + sand)[: int(d * SR)])


def bed_room():
    # a quiet room at night: low hum, far traffic
    d = 14.0
    hum = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 180, lambda tt: 0.5, lambda tt: 1.0, seed=s), d + 1, [1271, 1272])
    far = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 450, lambda tt: 0.8, lambda tt: 0.5 + 0.5 * np.sin(tt * 0.2 + s), seed=s), d + 1, [1273, 1274]) * 0.4
    return loopable((hum + far)[: int(d * SR)])


# --- cues ------------------------------------------------------------------------
def coins():
    d = 1.4
    out = np.zeros(int(d * SR))
    r = np.random.default_rng(1301)
    at = 0.0
    for i in range(9):
        at += r.uniform(0.03, 0.12)
        partials = sum(bell(f0, 0.5, decay=r.uniform(8, 14)) * a for f0, a in [(r.uniform(3200, 4200), 0.5), (r.uniform(5200, 6800), 0.3), (r.uniform(7600, 8800), 0.2)])
        place(out, partials * r.uniform(0.3, 0.7) * (1 - i / 12), at)
    return reverb(out, dur=0.8, decay=5, mix=0.25)


def scale_clank():
    # a brass beam tipping: a low metallic clank and a creak
    d = 2.0
    out = np.zeros(int(d * SR))
    clank = sum(bell(f0, 1.6, decay=3.5) * a for f0, a in [(420, 0.4), (733, 0.3), (1190, 0.25), (1810, 0.15)])
    place(out, clank, 0.0)
    place(out, boom(0.8, 90, 1302) * 0.4, 0.0)
    creak = stft_filter_noise(0.5, lambda tt: 900 + 900 * tt, lambda tt: 0.25, lambda tt: np.sin(np.pi * tt / 0.5) * (0.6 + 0.4 * np.abs(np.sin(tt * 60))), seed=1303) * 0.3
    place(out, creak, 0.05)
    return reverb(out, dur=1.6, decay=2.6, mix=0.4)


def door():
    # a heavy wooden door swinging open (a long creak and a soft air push)
    d = 2.0
    creak = stft_filter_noise(1.4, lambda tt: 500 + 300 * tt, lambda tt: 0.2, lambda tt: np.sin(np.pi * np.minimum(1, tt / 1.4)) * (0.5 + 0.5 * np.abs(np.sin(tt * 35))), seed=1311) * 0.5
    out = np.zeros(int(d * SR))
    place(out, creak, 0.0)
    place(out, whoosh(1.2, 1312, 150, 1500) * 0.5, 0.2)
    return reverb(out, dur=2.0, decay=2.4, mix=0.5)


def timelapse():
    # time rushing: rising air with fast ticks
    d = 3.2
    t = t_axis(d)
    air = stft_filter_noise(d, lambda tt: 600 + 2500 * tt / d, lambda tt: 0.5, lambda tt: np.minimum(1, tt / 0.4) * np.minimum(1, (d - tt) / 0.6), seed=1321) * 0.6
    r = np.random.default_rng(1322)
    k = 0.0
    while k < d - 0.2:
        place(air, click(0.008, 2600, seed=int(r.integers(1e6)), body=0.2) * 0.15, k)
        k += 0.11 - 0.06 * k / d
    return reverb(air, dur=1.2, decay=3, mix=0.3)


def flutter():
    # many sheets of paper in the wind
    d = 3.0
    out = np.zeros(int(d * SR))
    r = np.random.default_rng(1331)
    for _ in range(26):
        place(out, paper(r.uniform(0.3, 0.7), int(r.integers(1e6))) * r.uniform(0.15, 0.45), r.uniform(0, d - 0.8))
    out += whoosh(d, 1332, 300, 3000)[: len(out)] * 0.4
    return reverb(out, dur=1.5, decay=3, mix=0.35)


def splash(small=False, seed=1341):
    d = 1.4
    t = t_axis(d)
    body = stft_filter_noise(d, lambda tt: 1400 - 600 * tt, lambda tt: 0.8, lambda tt: np.exp(-tt * (9 if small else 5)), seed=seed)
    plop = np.sin(2 * np.pi * (420 - 260 * t) * t) * np.exp(-t * 22) * 0.6
    r = np.random.default_rng(seed + 1)
    drops = np.zeros(len(t))
    for _ in range(18 if not small else 6):
        place(drops, bell(r.uniform(700, 1800), 0.1, decay=35) * r.uniform(0.05, 0.2), r.uniform(0.08, 0.7))
    return reverb((body + plop + drops) * (0.6 if small else 1.0), dur=1.0, decay=4, mix=0.25)


def quill():
    return reverb(scribble(1.6, 1351) * 0.7, dur=1.0, decay=4, mix=0.3)


def chalk():
    d = 0.45
    t = t_axis(d)
    x = stft_filter_noise(d, lambda tt: 3000, lambda tt: 0.35, lambda tt: np.sin(np.pi * tt / d) ** 0.5, seed=1361) * 0.7
    return reverb(x, dur=0.8, decay=5, mix=0.25)


def ding():
    out = sum(bell(f0, 1.6, decay=3.2) * a for f0, a in [(1318.5, 0.5), (2637, 0.2), (3951, 0.1)])
    return reverb(out, dur=1.6, decay=2.6, mix=0.4)


def morph():
    d = 0.9
    t = t_axis(d)
    x = stft_filter_noise(d, lambda tt: 1500 + 5000 * tt / d, lambda tt: 0.4, lambda tt: np.sin(np.pi * tt / d), seed=1371) * 0.6
    sh = sum(bell(f0, 0.6, decay=6) * 0.08 for f0 in (3100, 4200, 5300))
    place(x, sh, 0.45)
    return reverb(x, dur=1.0, decay=4, mix=0.35)


def phone_swipe():
    d = 0.3
    x = stft_filter_noise(d, lambda tt: 2500 + 3000 * tt / d, lambda tt: 0.4, lambda tt: np.sin(np.pi * tt / d), seed=1381) * 0.35
    return x


def lamp():
    # an oil lamp catching: a soft fwoomp and a tiny flutter
    d = 1.2
    t = t_axis(d)
    x = stft_filter_noise(d, lambda tt: 500, lambda tt: 0.8, lambda tt: np.minimum(1, tt / 0.05) * np.exp(-tt * 4), seed=1391) * 0.6
    return reverb(x, dur=1.0, decay=4, mix=0.3)


def rise():
    d = 3.0
    t = t_axis(d)
    air = stft_filter_noise(d, lambda tt: 800 + 3500 * (tt / d) ** 2, lambda tt: 0.45, lambda tt: (tt / d) ** 1.5 * np.minimum(1, (d - tt) / 0.5), seed=1401) * 0.6
    low = np.sin(2 * np.pi * (70 + 40 * t / d) * t) * 0.2 * (t / d)
    return reverb(air + low, dur=2.0, decay=2.5, mix=0.4)


def iqra():
    # light pouring in: a long shimmer (no tones in a melody) over a deep swell
    x = glow()
    d = len(x) / SR
    t = t_axis(d)
    swell = stft_filter_noise(d, lambda tt: 300, lambda tt: 0.6, lambda tt: np.sin(np.pi * np.minimum(1, tt / d)), seed=1411) * 0.4
    return x + (swell[: len(x), None] if x.ndim == 2 else swell[: len(x)])


def drums():
    # war drums and hooves far off (rhythmic low thumps, irregular)
    d = 3.2
    out = np.zeros(int(d * SR))
    r = np.random.default_rng(1421)
    at = 0.0
    while at < d - 0.5:
        place(out, boom(0.5, r.uniform(55, 75), int(r.integers(1e6))) * r.uniform(0.5, 0.9), at)
        at += r.choice([0.36, 0.36, 0.18, 0.54])
    for _ in range(24):
        place(out, click(0.02, r.uniform(300, 700), seed=int(r.integers(1e6)), body=0.8) * r.uniform(0.1, 0.25), r.uniform(0, d - 0.1))
    return reverb(lp(out, 6), dur=2.4, decay=2, mix=0.45)


def fire_whoosh():
    d = 2.6
    x = whoosh(1.2, 1431, 200, 2500)
    out = np.zeros(int(d * SR))
    place(out, x * 0.8, 0.0)
    out += crackle(d, 1432, density=120, roar=1.0) * np.minimum(1, t_axis(d) / 0.3) * np.minimum(1, (d - t_axis(d)) / 0.8)
    return reverb(out, dur=1.5, decay=3, mix=0.3)


def ink():
    # ink blooming in water: a slow, dark underwater swell
    d = 3.0
    t = t_axis(d)
    x = stft_filter_noise(d, lambda tt: 220, lambda tt: 0.7, lambda tt: np.sin(np.pi * tt / d), seed=1441) * 0.9
    x += np.sin(2 * np.pi * 52 * t) * 0.25 * np.sin(np.pi * t / d)
    return reverb(x, dur=2.0, decay=2, mix=0.5)


def swirl():
    d = 2.8
    out = whoosh(d, 1451, 400, 5000) * 0.6
    r = np.random.default_rng(1452)
    for _ in range(14):
        place(out, paper(0.3, int(r.integers(1e6))) * 0.25, r.uniform(0.2, d - 0.5))
    for _ in range(12):
        place(out, bell(r.uniform(3000, 6000), 0.4, decay=9) * 0.07, r.uniform(0.2, d - 0.5))
    return reverb(out, dur=1.4, decay=3, mix=0.35)


def book_open():
    d = 0.9
    out = np.zeros(int(d * SR))
    place(out, click(0.03, 400, seed=1461, body=0.9) * 0.4, 0.0)
    place(out, paper(0.6, 1462) * 0.6, 0.05)
    return reverb(out, dur=0.8, decay=4, mix=0.25)


def blow():
    d = 1.0
    x = stft_filter_noise(d, lambda tt: 1200, lambda tt: 0.6, lambda tt: np.sin(np.pi * tt / d) ** 0.7, seed=1471) * 0.5
    return reverb(x, dur=0.8, decay=4, mix=0.25)


# --- write -----------------------------------------------------------------------
W('bed_city', bed_city())
W('bed_hall', bed_hall())
W('bed_fire', bed_fire())
W('bed_river', bed_river())
W('bed_void', bed_void())
W('bed_paper', bed_paper())
W('bed_wind', bed_wind())
W('bed_room', bed_room())
W('coins', coins())
W('scale_clank', scale_clank())
W('whoosh', whoosh(0.6, 2))
W('whoosh_small', whoosh(0.35, 6, 600, 6000))
W('door', door())
W('timelapse', timelapse())
W('page', page())
W('sparkle', g['sparkle']())
W('splash_small', splash(True, 1342))
W('splash', splash(False, 1343))
W('flutter', flutter())
W('quill', quill())
W('chalk', chalk())
W('ding', ding())
W('morph', morph())
W('phone_swipe', phone_swipe())
W('lamp', lamp())
W('rise', rise())
W('iqra', iqra())
W('impact', impact())
W('drums', drums())
W('fire_whoosh', fire_whoosh())
W('ink', ink())
W('swirl', swirl())
W('dust', dust())
W('book_open', book_open())
W('blow', blow())
SFX9 = os.path.join(HERE, '..', 'public', 'audio', 'sfx')
for n in ['title', 'ayat', 'logo']:
    shutil.copy(os.path.join(SFX9, n + '.wav'), os.path.join(OUT, n + '.wav'))
print('ok')
