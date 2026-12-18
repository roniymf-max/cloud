"""Original SFX for Renungan #13 "Jalan Keluar Itu Ada" (synthesised from noise and sine partials; no voices).
48 kHz stereo WAVs in public/audio/r13/sfx/. Beds are loopable; hits are one-shots (levels are set in the scene)."""
import os, shutil
import numpy as np

HERE = os.path.dirname(__file__)
# reuse the helpers of #12 (which pull in #11 and #10)
src12 = open(os.path.join(HERE, 'make_sfx12.py')).read().split("\nW('")[0]
g = {'__file__': os.path.join(HERE, 'make_sfx12.py')}
exec(src12, g)
for k in ['SR', 'write', 't_axis', 'reverb', 'stft_filter_noise', 'bell', 'place', 'noise', 'lp', 'hp', 'click', 'loopable', 'whoosh', 'boom',
          'paper', 'heartbeat', 'motorbike', 'cup', 'step', 'taps', 'riser', 'send', 'st', 'drone', 'pad']:
    globals()[k] = g[k] if k in g else g['g10'][k]
g10 = g  # noqa
OUT = os.path.join(HERE, '..', 'public', 'audio', 'r13', 'sfx')
os.makedirs(OUT, exist_ok=True)


def W(name, x):
    write.__globals__['OUT'] = OUT
    write(name + '.wav', x)


R = np.random.default_rng(1313)


def to_st(x, pan=0.0):
    x = np.asarray(x)
    if x.ndim == 2:
        return x
    return np.stack([x * (1 - pan) * 0.5 + x * 0.5 * (1 - abs(pan)), x * (1 + pan) * 0.5 + x * 0.5 * (1 - abs(pan))], 1)


def add(dst, src, at, pan=0.0, gain=1.0):
    s = to_st(src, pan) * gain
    i = int(at * SR)
    j = min(len(dst), i + len(s))
    if j > i:
        dst[i:j] += s[: j - i]


# ---------------------------------------------------------------- small sources
def chirp(f0, f1, d, seed=0, vib=0.0):
    t = t_axis(d)
    f = f0 + (f1 - f0) * (t / d) + vib * np.sin(2 * np.pi * 40 * t) * f0 * 0.04
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 1.5
    return x


def bird_song(kind, seed):
    r = np.random.default_rng(seed)
    out = np.zeros(int(1.6 * SR))
    if kind == 'sparrow':  # quick repeated chips
        for i in range(int(r.integers(3, 7))):
            f = r.uniform(3800, 5200)
            place(out, chirp(f, f * r.uniform(0.8, 1.1), r.uniform(0.04, 0.07)) * r.uniform(0.5, 1.0), i * r.uniform(0.09, 0.13))
    elif kind == 'bulbul':  # a short melodious phrase
        notes = r.uniform(1800, 3200, size=int(r.integers(4, 7)))
        tt = 0.0
        for f in notes:
            d = r.uniform(0.08, 0.18)
            place(out, chirp(f, f * r.uniform(0.9, 1.25), d, vib=1.0) * 0.9, tt)
            tt += d + r.uniform(0.0, 0.05)
    elif kind == 'dove':  # the soft "hoo-hoo" of a turtle dove
        for i, (d, f) in enumerate([(0.32, 520), (0.22, 470), (0.45, 500)]):
            t = t_axis(d)
            x = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * np.sin(np.pi * t / d) ** 2
            place(out, lp(x, 4), 0.05 + i * 0.42)
    return out


def coo(seed):
    # pigeons: a rolling low coo
    d = 1.1
    t = t_axis(d)
    f = 360 + 60 * np.sin(2 * np.pi * 2.2 * t) - 40 * t
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.5 + 0.5 * np.sin(2 * np.pi * 7 * t)) * np.sin(np.pi * t / d) ** 2
    return lp(x, 6) * 0.7


def crickets(d, seed, rate=4.2, f=4700):
    t = t_axis(d)
    r = np.random.default_rng(seed)
    gate = (np.sin(2 * np.pi * rate * t + r.uniform(0, 6)) > 0.2).astype(float)
    gate = lp(gate, 200)
    trill = np.sin(2 * np.pi * f * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 42 * t))
    return trill * gate


def traffic(d, seed, density=1.0):
    # distant road: low rumble with slow swells of passing engines
    base = stft_filter_noise(d, lambda tt: 160 + 40 * np.sin(tt * 0.3 + seed), lambda tt: 0.9, lambda tt: 0.6 + 0.4 * np.sin(tt * 0.21 + seed) ** 2, seed=seed)
    r = np.random.default_rng(seed + 5)
    out = base * 0.7
    for _ in range(int(d / 4 * density)):
        at = r.uniform(0, d - 3)
        place(out, motorbike()[:, int(r.integers(2))] * r.uniform(0.08, 0.2), at)
    return out


def murmur(d, seed, amt=1.0):
    # many voices far away: band-limited noise with syllabic flutter (no words)
    out = np.zeros(int(d * SR))
    for k in range(6):
        out += stft_filter_noise(d, lambda tt, k=k: 450 + 150 * k + 80 * np.sin(tt * (1.3 + k * 0.4)), lambda tt: 0.35,
                                 lambda tt, k=k: 0.4 + 0.6 * np.abs(np.sin(tt * (2.7 + k * 0.9) + k)) ** 2, seed=seed + k)[: len(out)]
    return out * amt / 3


def scuffs(d, seed, n):
    # sandals and shoes on tiles
    out = np.zeros(int(d * SR))
    r = np.random.default_rng(seed)
    for _ in range(n):
        place(out, step(int(r.integers(1e6)), hard=r.random() < 0.5) * r.uniform(0.1, 0.35), r.uniform(0, d - 0.3))
    return out


def wind(d, seed, c=500, amt=1.0):
    return stft_filter_noise(d, lambda tt: c + 150 * np.sin(tt * 0.37 + seed), lambda tt: 0.9, lambda tt: 0.6 + 0.4 * np.sin(tt * 0.23 + seed) ** 2, seed=seed) * amt


# ---------------------------------------------------------------- beds (loopable)
def bed_room_night():
    d = 20.0
    hum = np.sin(2 * np.pi * 50 * t_axis(d + 1)) * 0.02 + np.sin(2 * np.pi * 100 * t_axis(d + 1)) * 0.01
    fan = stft_filter_noise(d + 1, lambda tt: 700, lambda tt: 0.8, lambda tt: 0.85 + 0.15 * np.sin(tt * 2 * np.pi * 4.1), seed=1301) * 0.35
    x = np.stack([fan + hum, fan * 0.96 + hum], 1)
    x += st(lambda dd, s_: crickets(dd, s_) * 0.025, d + 1, [1302, 1303])
    x += st(lambda dd, s_: traffic(dd, s_, 0.6) * 0.18, d + 1, [1304, 1305])
    # a far dog once, a clock tick throughout
    for i in range(int(d)):
        add(x, click(0.004, 3400, 1306 + i, 0.3) * 0.05, i + 0.1, pan=0.3)
    return loopable(x[: int(d * SR)])


def bed_room_morning():
    d = 16.0
    x = st(lambda dd, s_: wind(dd, s_, 600, 0.25), d + 1, [1311, 1312])
    x += st(lambda dd, s_: traffic(dd, s_, 1.0) * 0.22, d + 1, [1313, 1314])
    r = np.random.default_rng(1315)
    for _ in range(10):
        add(x, bird_song(['sparrow', 'bulbul'][int(r.integers(2))], int(r.integers(1e6))) * 0.08, r.uniform(0, d - 1.6), pan=r.uniform(-0.8, 0.8))
    return loopable(x[: int(d * SR)])


def bed_town_morning():
    d = 20.0
    x = st(lambda dd, s_: traffic(dd, s_, 2.0) * 0.5, d + 1, [1321, 1322])
    x += st(lambda dd, s_: murmur(dd, s_, 0.25), d + 1, [1323, 1324])
    x += st(lambda dd, s_: scuffs(dd, s_, 40) * 0.5, d + 1, [1325, 1326])
    r = np.random.default_rng(1327)
    for _ in range(8):
        add(x, bird_song('sparrow', int(r.integers(1e6))) * 0.06, r.uniform(0, d - 1.6), pan=r.uniform(-0.8, 0.8))
    for _ in range(3):  # a bell of a cart, a horn far away
        add(x, bell(r.uniform(900, 1300), 0.6, decay=6) * 0.04, r.uniform(0, d - 1), pan=r.uniform(-0.6, 0.6))
    return loopable(x[: int(d * SR)])


def bed_crowd():
    d = 16.0
    x = st(lambda dd, s_: murmur(dd, s_, 1.0), d + 1, [1331, 1332])
    x += st(lambda dd, s_: scuffs(dd, s_, 70) * 0.6, d + 1, [1333, 1334])
    r = np.random.default_rng(1335)
    for _ in range(14):  # papers and folders being handled
        add(x, paper(r.uniform(0.3, 0.6), int(r.integers(1e6))) * 0.08, r.uniform(0, d - 0.7), pan=r.uniform(-0.8, 0.8))
    return loopable(x[: int(d * SR)])


def bed_masjid_noon():
    d = 24.0
    x = st(lambda dd, s_: wind(dd, s_, 420, 0.35), d + 1, [1341, 1342])
    x += st(lambda dd, s_: traffic(dd, s_, 1.2) * 0.25, d + 1, [1343, 1344])
    x += st(lambda dd, s_: murmur(dd, s_, 0.12), d + 1, [1345, 1346])
    r = np.random.default_rng(1347)
    for _ in range(9):
        add(x, coo(int(r.integers(1e6))) * 0.07, r.uniform(0, d - 1.2), pan=r.uniform(-0.7, 0.7))
    for _ in range(6):
        add(x, bird_song(['sparrow', 'dove'][int(r.integers(2))], int(r.integers(1e6))) * 0.05, r.uniform(0, d - 1.6), pan=r.uniform(-0.8, 0.8))
    # leaves of the big tree rustling now and then
    for _ in range(4):
        at = r.uniform(0, d - 3)
        add(x, stft_filter_noise(2.5, lambda tt: 3500, lambda tt: 0.7, lambda tt: np.sin(np.pi * tt / 2.5) ** 2, seed=int(r.integers(1e6))) * 0.12, at, pan=r.uniform(-0.6, 0.6))
    return loopable(x[: int(d * SR)])


def bed_street_afternoon():
    d = 20.0
    x = st(lambda dd, s_: traffic(dd, s_, 2.4) * 0.55, d + 1, [1351, 1352])
    x += st(lambda dd, s_: murmur(dd, s_, 0.12), d + 1, [1353, 1354])
    r = np.random.default_rng(1355)
    for _ in range(6):  # cups and spoons inside the warung, a radio far off is left out (no music)
        add(x, cup() * 0.05, r.uniform(0, d - 1), pan=r.uniform(-0.4, 0.4))
    for _ in range(6):
        add(x, bird_song('sparrow', int(r.integers(1e6))) * 0.05, r.uniform(0, d - 1.6), pan=r.uniform(-0.8, 0.8))
    return loopable(x[: int(d * SR)])


def bed_dusk():
    d = 20.0
    x = st(lambda dd, s_: wind(dd, s_, 380, 0.3), d + 1, [1361, 1362])
    x += st(lambda dd, s_: traffic(dd, s_, 0.8) * 0.2, d + 1, [1363, 1364])
    x += st(lambda dd, s_: crickets(dd, s_, 3.6, 4300) * 0.03, d + 1, [1365, 1366])
    r = np.random.default_rng(1367)
    for _ in range(10):  # birds going home
        add(x, bird_song('bulbul', int(r.integers(1e6))) * 0.06, r.uniform(0, d - 1.6), pan=r.uniform(-0.9, 0.9))
    return loopable(x[: int(d * SR)])


def bed_dawn_fields():
    d = 20.0
    x = st(lambda dd, s_: wind(dd, s_, 700, 0.35), d + 1, [1371, 1372])
    # water trickling in the paddy channels
    x += st(lambda dd, s_: stft_filter_noise(dd, lambda tt: 2200 + 500 * np.sin(tt * 3.1 + s_), lambda tt: 0.5, lambda tt: 0.5 + 0.5 * np.abs(np.sin(tt * 5.3 + s_)), seed=s_) * 0.12, d + 1, [1373, 1374])
    x += st(lambda dd, s_: crickets(dd, s_, 5.0, 5200) * 0.012, d + 1, [1375, 1376])
    r = np.random.default_rng(1377)
    for _ in range(16):
        add(x, bird_song(['sparrow', 'bulbul', 'dove'][int(r.integers(3))], int(r.integers(1e6))) * 0.09, r.uniform(0, d - 1.6), pan=r.uniform(-0.9, 0.9))
    return loopable(x[: int(d * SR)])


# ---------------------------------------------------------------- one-shots
def keys(fast=False):
    return lp(taps(2.2 if not fast else 1.6, 30 if not fast else 34, seed=1381 + fast, tone=(900, 1500)), 2)


def click_mouse():
    out = np.zeros(int(0.25 * SR))
    place(out, click(0.01, 2400, 1383, 0.5), 0.0)
    place(out, click(0.008, 2000, 1384, 0.4) * 0.7, 0.07)
    return out


def clock():
    out = np.zeros(int(4.0 * SR))
    for i in range(4):
        place(out, click(0.006, 3400 if i % 2 else 2900, 1385 + i, 0.4), i * 1.0)
    return reverb(out, dur=0.6, decay=8, mix=0.2)


def tap_screen():
    out = np.zeros(int(0.4 * SR))
    place(out, click(0.01, 1600, 1386, 0.6), 0.0)
    return out


def drop_low():
    # the room sinks: a soft, low falling tone with air (no voice)
    d = 2.6
    t = t_axis(d)
    f = 110 * (1 - 0.25 * t / d)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 2 * 0.5
    x += stft_filter_noise(d, lambda tt: 900 - 300 * tt / d, lambda tt: 0.6, lambda tt: np.sin(np.pi * tt / d) ** 2, seed=1387) * 0.6
    return reverb(x, dur=2, decay=3, mix=0.4)


def birds_morning():
    out = np.zeros(int(3.0 * SR))
    for i in range(5):
        place(out, bird_song('sparrow', 1390 + i) * (0.6 + 0.1 * i), i * 0.45)
    return reverb(out, dur=1.2, decay=4, mix=0.25)


def car_pass():
    d = 3.5
    t = t_axis(d)
    pos = (t - 1.75) / 1.75
    body = stft_filter_noise(d, lambda tt: 300 + 200 * (1 - np.tanh(((tt - 1.75) / 1.75) * 3)), lambda tt: 0.8, lambda tt: 1 / (1 + 5 * ((tt - 1.75) / 1.75) ** 2), seed=1395)
    tires = stft_filter_noise(d, lambda tt: 1500, lambda tt: 0.6, lambda tt: 1 / (1 + 8 * ((tt - 1.75) / 1.75) ** 2), seed=1396) * 0.4
    x = body + tires
    return np.stack([x * (0.5 - 0.45 * np.tanh(pos * 2)), x * (0.5 + 0.45 * np.tanh(pos * 2))], 1)


def paper_handle():
    out = paper(1.2, 1397) * 0.8
    return reverb(out, dur=0.5, decay=8, mix=0.15)


def door_wood():
    d = 1.6
    t = t_axis(d)
    f = 240 + 120 * np.sin(2 * np.pi * 1.4 * t)
    creak = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 37 * t))) * np.sin(np.pi * t / d) ** 2 * 0.25
    return reverb(lp(creak, 3), dur=1.4, decay=3, mix=0.4)


def steps_tile(n=6, period=0.55, seed=1400):
    out = np.zeros(int((n * period + 0.5) * SR))
    for i in range(n):
        s_ = step(seed + i, hard=True) * (0.8 + 0.2 * (i % 2))
        # a sandal slap: short bright click after the heel
        place(out, s_, i * period)
        place(out, click(0.012, 2200, seed + 50 + i, 0.4) * 0.35, i * period + 0.06)
    return reverb(out, dur=0.9, decay=5, mix=0.3)


def cloth(d, seed):
    t = t_axis(d)
    return stft_filter_noise(d, lambda tt: 1800 + 900 * np.sin(tt * 9), lambda tt: 0.7, lambda tt: np.sin(np.pi * tt / d) ** 1.5, seed=seed)


def sit_cloth():
    out = cloth(0.9, 1410) * 0.6
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    place(out, np.sin(2 * np.pi * 90 * t) * np.exp(-t * 25) * 0.6, 0.5)
    return out


def stand_cloth():
    return cloth(1.1, 1411) * 0.6


def folder_open():
    d = 0.8
    out = np.zeros(int(d * SR))
    place(out, paper(0.5, 1412) * 0.7, 0.05)
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    place(out, lp(noise(n, 1413), 6) * np.exp(-t * 60) * 0.8, 0.0)  # the card flap
    return out


def folder_close():
    out = np.zeros(int(0.7 * SR))
    place(out, paper(0.35, 1414) * 0.5, 0.0)
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    place(out, (np.sin(2 * np.pi * 140 * t) * np.exp(-t * 40) + lp(noise(n, 1415), 8) * np.exp(-t * 50)) * 0.8, 0.32)
    return out


def page_turn():
    return paper(0.7, 1416) * 0.8


def breath_wind():
    # a long gust through the courtyard, leaves answering
    d = 4.0
    x = stft_filter_noise(d, lambda tt: 500 + 1500 * np.sin(np.pi * tt / d), lambda tt: 0.8, lambda tt: np.sin(np.pi * tt / d) ** 2, seed=1417)
    leaves = stft_filter_noise(d, lambda tt: 4000, lambda tt: 0.6, lambda tt: np.sin(np.pi * tt / d) ** 3, seed=1418) * 0.5
    return st(lambda dd, s_: x + leaves * (1 if s_ % 2 else 0.7), d, [1, 2])


def flutter_pigeons():
    d = 2.8
    out = np.zeros(int(d * SR))
    r = np.random.default_rng(1420)
    for b in range(7):
        t0 = b * 0.08 + r.uniform(0, 0.15)
        rate = r.uniform(9, 13)
        for k in range(int(rate * 1.6)):
            amp = np.exp(-k / (rate * 0.9))
            n = int(0.05 * SR)
            tt = np.arange(n) / SR
            burst = hp(noise(n, int(r.integers(1e6))), 3) * np.exp(-tt * 60) * amp
            place(out, burst * r.uniform(0.5, 1.0), t0 + k / rate)
    out += whoosh(d, 1421, 400, 2500)[: len(out)] * 0.3
    return reverb(out, dur=1.2, decay=4, mix=0.25)


def swell_soft():
    d = 3.2
    t = t_axis(d)
    x = stft_filter_noise(d, lambda tt: 600 + 2400 * (tt / d) ** 2, lambda tt: 0.5, lambda tt: np.sin(np.pi * tt / d * 0.9) ** 2, seed=1422) * 0.5
    x += sum(np.sin(2 * np.pi * f * t) for f in (293.66, 440.0, 587.33)) * np.sin(np.pi * t / d * 0.9) ** 3 * 0.08
    return reverb(x, dur=2.4, decay=2.5, mix=0.5)


def crowd_disperse():
    d = 8.0
    x = st(lambda dd, s_: scuffs(dd, s_, 60), d, [1423, 1424])
    x += st(lambda dd, s_: murmur(dd, s_, 0.6), d, [1425, 1426])
    e = np.sin(np.pi * t_axis(d) / d) ** 0.7
    return x * e[:, None]


def gate_creak():
    d = 1.4
    t = t_axis(d)
    f = 520 + 260 * np.sin(2 * np.pi * 0.9 * t)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 55 * t))) * np.sin(np.pi * t / d) ** 2 * 0.2
    clank = np.zeros_like(t)
    place(clank, bell(780, 0.8, decay=5) * 0.3, 1.0)
    return reverb(lp(x, 2) + clank, dur=1.2, decay=4, mix=0.3)


def sit_bench():
    out = cloth(0.7, 1430) * 0.5
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    creak = np.sin(2 * np.pi * np.cumsum(180 + 40 * t) / SR) * np.exp(-t * 6) * 0.25
    place(out, creak + np.sin(2 * np.pi * 75 * t) * np.exp(-t * 20) * 0.6, 0.35)
    return out


def phone_ping():
    out = np.zeros(int(1.4 * SR))
    place(out, bell(1174.66, 0.9, decay=5), 0.0)
    place(out, bell(1567.98, 0.9, decay=5) * 0.8, 0.12)
    place(out, bell(2349.32, 0.7, decay=6) * 0.45, 0.24)
    vib = np.zeros(int(0.6 * SR))
    tt = t_axis(0.25)
    place(vib, lp(np.sign(np.sin(2 * np.pi * 160 * tt)), 6) * 0.25, 0.0)
    place(out, vib, 0.0)
    return reverb(out, dur=0.9, decay=5, mix=0.25)


def glass_set():
    out = np.zeros(int(1.0 * SR))
    n = int(0.08 * SR)
    t = np.arange(n) / SR
    place(out, np.sin(2 * np.pi * 120 * t) * np.exp(-t * 50) * 0.7 + lp(noise(n, 1431), 4) * np.exp(-t * 70) * 0.5, 0.0)
    place(out, bell(3300, 0.5, decay=12) * 0.25, 0.002)
    return out


def spoon():
    out = np.zeros(int(1.4 * SR))
    for i in range(4):
        place(out, bell(4200 + 300 * (i % 2), 0.3, decay=16) * (0.5 - i * 0.08), i * 0.18)
    return out


def birds_dusk():
    out = np.zeros(int(4.0 * SR))
    for i in range(6):
        place(out, bird_song('bulbul', 1440 + i) * 0.7, i * 0.55)
    return reverb(out, dur=1.5, decay=3, mix=0.35)


def lamp_hum():
    d = 4.0
    t = t_axis(d)
    x = (np.sin(2 * np.pi * 100 * t) + 0.4 * np.sin(2 * np.pi * 200 * t)) * np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 1.0) * 0.2
    place(x, click(0.01, 1500, 1445, 0.5), 0.0)
    return x


def steps_paving():
    return steps_tile(5, 0.58, 1450)


def rise_dawn():
    d = 3.0
    t = t_axis(d)
    x = stft_filter_noise(d, lambda tt: 300 * (8 ** (tt / d)), lambda tt: 0.5, lambda tt: (tt / d) ** 1.8, seed=1455) * 0.6
    x += sum(np.sin(2 * np.pi * f * t) / (i + 1) for i, f in enumerate((174.61, 261.63, 349.23))) * (t / d) ** 2.5 * 0.2
    return reverb(x, dur=2.2, decay=2.6, mix=0.45)


def birds_dawn():
    out = np.zeros(int(5.0 * SR))
    for i in range(9):
        place(out, bird_song(['sparrow', 'bulbul', 'dove'][i % 3], 1460 + i) * 0.7, i * 0.45)
    return reverb(out, dur=1.6, decay=3, mix=0.3)


# ---------------------------------------------------------------- write
for name, fn in [
    ('bed_room_night', bed_room_night), ('bed_room_morning', bed_room_morning), ('bed_town_morning', bed_town_morning), ('bed_crowd', bed_crowd),
    ('bed_masjid_noon', bed_masjid_noon), ('bed_street_afternoon', bed_street_afternoon), ('bed_dusk', bed_dusk), ('bed_dawn_fields', bed_dawn_fields),
    ('keys', lambda: keys(False)), ('keys_fast', lambda: keys(True)), ('click', click_mouse), ('send', send), ('clock', clock), ('tap_screen', tap_screen),
    ('drop_low', drop_low), ('birds_morning', birds_morning), ('moto_pass', motorbike), ('car_pass', car_pass), ('paper_handle', paper_handle),
    ('door_wood', door_wood), ('steps_tile', steps_tile), ('sit_cloth', sit_cloth), ('stand_cloth', stand_cloth), ('heartbeat', lambda: heartbeat(3, 0.9)),
    ('folder_open', folder_open), ('folder_close', folder_close), ('page_turn', page_turn), ('breath_wind', breath_wind), ('flutter', flutter_pigeons),
    ('swell_soft', swell_soft), ('crowd_disperse', crowd_disperse), ('gate_creak', gate_creak), ('sit_bench', sit_bench), ('phone_ping', phone_ping),
    ('glass_set', glass_set), ('spoon', spoon), ('birds_dusk', birds_dusk), ('lamp_hum', lamp_hum), ('steps_paving', steps_paving),
    ('rise_dawn', rise_dawn), ('birds_dawn', birds_dawn),
]:
    W(name, fn())
    print(name, flush=True)
SFX9 = os.path.join(HERE, '..', 'public', 'audio', 'sfx')
for n in ['title', 'ayat', 'logo']:
    shutil.copy(os.path.join(SFX9, n + '.wav'), os.path.join(OUT, n + '.wav'))
print('ok')
