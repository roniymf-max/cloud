"""Original SFX for Tadabbur QS. Ad-Duha (synthesised from noise and inharmonic partials; no music,
no voices, no tonal pads). 48 kHz stereo WAVs in public/audio/sfxd/."""
import os, shutil
import numpy as np

HERE = os.path.dirname(__file__)
src11 = open(os.path.join(HERE, 'make_sfx11.py')).read().split('\n# --- write -')[0]
g = {'__file__': os.path.join(HERE, 'make_sfx11.py')}
exec(src11, g)
g10 = {'__file__': os.path.join(HERE, 'make_sfx10.py')}
exec(open(os.path.join(HERE, 'make_sfx10.py')).read().split('\n# --- write -')[0], g10)
for k, v in g10.items():
    g.setdefault(k, v)
for k in ['SR', 'write', 't_axis', 'reverb', 'stft_filter_noise', 'bell', 'place', 'noise', 'lp', 'hp', 'click', 'loopable', 'whoosh', 'boom', 'paper', 'step']:
    globals()[k] = g[k]
OUT = os.path.join(HERE, '..', 'public', 'audio', 'sfxd')
os.makedirs(OUT, exist_ok=True)


def W(name, x):
    write.__globals__['OUT'] = OUT
    write(name + '.wav', x)


def st(fn, d, seeds):
    return np.stack([fn(d, s) for s in seeds], 1)


def chirps(buf, d, n, seed, lo=2400, hi=4200, amp=0.05, notes=(2, 4)):
    """small bird calls: quick inharmonic chirp groups (not melodic)"""
    r = np.random.default_rng(seed)
    for _ in range(n):
        at = r.uniform(0.3, d - 1.0)
        f0 = r.uniform(lo, hi)
        k = int(r.integers(*notes))
        call = np.zeros(int(0.08 * k * SR + SR * 0.2))
        for j in range(k):
            tt = t_axis(0.06)
            sweep = f0 * (1 + 0.35 * np.sin(np.pi * tt / 0.06)) * r.uniform(0.9, 1.1)
            c = np.sin(2 * np.pi * np.cumsum(sweep) / SR) * np.sin(np.pi * tt / 0.06) ** 2
            place(call, c, j * r.uniform(0.07, 0.11))
        place(buf[:, int(r.integers(2))], call * amp * r.uniform(0.5, 1.0), at)


# --- beds --------------------------------------------------------------------------
def bed_dawn():
    # still air before sunrise, a far breeze, the first one or two birds
    d = 14.0
    air = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 380 + 80 * np.sin(tt * 0.3 + s), lambda tt: 0.7, lambda tt: 0.6 + 0.3 * np.sin(tt * 0.21 + s), seed=s), d + 1, [2101, 2102])
    chirps(air, d, 4, 2103, amp=0.06)
    return loopable(air[: int(d * SR)])


def bed_night():
    # a rooftop at night: low wind, the hum of the city below, far traffic, a dog or a motor far away
    d = 16.0
    wind = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 420 + 160 * np.sin(tt * 0.33 + s), lambda tt: 0.8, lambda tt: 0.55 + 0.35 * np.sin(tt * 0.27 + s), seed=s), d + 1, [2111, 2112])
    hum = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 140, lambda tt: 0.5, lambda tt: 1.0, seed=s), d + 1, [2113, 2114]) * 0.5
    traffic = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 700, lambda tt: 0.6, lambda tt: 0.3 + 0.7 * max(0.0, np.sin(tt * 0.45 + s)) ** 3, seed=s), d + 1, [2115, 2116]) * 0.35
    x = wind + hum + traffic
    # crickets: very soft, high, intermittent
    t = t_axis(d + 1)
    cr = np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 28 * t) > 0.6) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.7 * t)) ** 4 * 0.025
    x[:, 0] += cr
    x[:, 1] += np.roll(cr, 9000) * 0.8
    return loopable(x[: int(d * SR)])


def bed_morning():
    # a bright morning: light wind in leaves, several birds, a soft air
    d = 16.0
    leaves = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 2600 + 600 * np.sin(tt * 0.5 + s), lambda tt: 0.6, lambda tt: 0.4 + 0.4 * np.sin(tt * 0.37 + s) ** 2, seed=s), d + 1, [2121, 2122]) * 0.5
    air = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 500, lambda tt: 0.8, lambda tt: 0.7, seed=s), d + 1, [2123, 2124]) * 0.5
    x = leaves + air
    chirps(x, d, 14, 2125, amp=0.07)
    chirps(x, d, 6, 2126, lo=1500, hi=2200, amp=0.05, notes=(1, 3))
    return loopable(x[: int(d * SR)])


def bed_dream():
    # memories: a slow, breathing air, filtered and wide (noise only, no tones)
    d = 16.0
    x = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 700 + 300 * np.sin(tt * 0.4 + s), lambda tt: 0.35, lambda tt: 0.5 + 0.5 * np.sin(tt * 0.39 + s) ** 2, seed=s), d + 1, [2131, 2132])
    hi = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 5200, lambda tt: 0.4, lambda tt: 0.3 + 0.3 * np.sin(tt * 0.6 + s), seed=s), d + 1, [2133, 2134]) * 0.25
    n = int(d * SR)
    y = reverb((x + hi)[:n].mean(1), dur=3.0, decay=1.6, mix=0.6)
    y = y[:n] if y.ndim == 2 else y[:n, None].repeat(2, 1)
    return loopable(y * 0.7 + (x + hi)[:n] * 0.3)


def bed_street():
    # a housing lane in the morning: birds, a far motorbike now and then, a broom, open air
    d = 16.0
    air = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 600, lambda tt: 0.8, lambda tt: 0.7 + 0.2 * np.sin(tt * 0.3 + s), seed=s), d + 1, [2141, 2142]) * 0.6
    far = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 300 + 150 * max(0.0, np.sin(tt * 0.5 + s)), lambda tt: 0.5, lambda tt: 0.1 + 0.9 * max(0.0, np.sin(tt * 0.4 + s * 3)) ** 4, seed=s), d + 1, [2143, 2144]) * 0.45
    x = air + far
    chirps(x, d, 12, 2145, amp=0.06)
    r = np.random.default_rng(2146)
    for k in range(6):  # a broom on paving, far
        at = 2.0 + k * 0.75
        sw = stft_filter_noise(0.5, lambda tt: 3500, lambda tt: 0.6, lambda tt: np.sin(np.pi * min(1.0, tt / 0.5)), seed=int(r.integers(1e6))) * 0.06
        place(x[:, 1], sw, at)
    return loopable(x[: int(d * SR)])


# --- cues --------------------------------------------------------------------------
def swell():
    # out of black: a low air rising and opening
    d = 5.0
    a = stft_filter_noise(d, lambda tt: 160 + 500 * (tt / d) ** 1.5, lambda tt: 0.6, lambda tt: np.minimum(1, tt / 3.0) * np.minimum(1, (d - tt) / 1.4), seed=2201)
    return reverb(a, dur=3.0, decay=1.8, mix=0.5)


def shimmer():
    # first light: a fine, high glitter of air with scattered inharmonic glints
    d = 4.0
    air = stft_filter_noise(d, lambda tt: 5500 + 1000 * np.sin(tt), lambda tt: 0.35, lambda tt: np.minimum(1, tt / 1.2) * np.minimum(1, (d - tt) / 1.8), seed=2211) * 0.6
    r = np.random.default_rng(2212)
    for _ in range(26):
        place(air, bell(r.uniform(3000, 7000), 0.7, decay=7) * r.uniform(0.04, 0.12), r.uniform(0.2, d - 1))
    return reverb(air, dur=2.5, decay=2.0, mix=0.5)


def flash():
    # a quick memory-cut: soft reversed air into a short hush
    d = 1.4
    a = stft_filter_noise(d, lambda tt: 900 + 3000 * (tt / d), lambda tt: 0.5, lambda tt: (tt / 0.5) ** 2 if tt < 0.5 else np.exp(-(tt - 0.5) * 6), seed=2221)
    return reverb(a, dur=1.6, decay=2.6, mix=0.5)


def beam():
    # light falling from above: a slow descending air and soft glints (not a chord)
    d = 5.0
    a = stft_filter_noise(d, lambda tt: 5200 - 2600 * min(1.0, tt / 3.0), lambda tt: 0.3, lambda tt: np.minimum(1, tt / 1.6) * np.minimum(1, (d - tt) / 2.0), seed=2231) * 0.5
    r = np.random.default_rng(2232)
    for _ in range(30):
        place(a, bell(r.uniform(2200, 5200), 1.0, decay=5) * r.uniform(0.03, 0.09), r.uniform(0.3, d - 1.5))
    return reverb(a, dur=3.0, decay=1.8, mix=0.55)


def drop():
    # one tear on the roof tile: a tiny, close drip
    d = 0.8
    t = t_axis(0.12)
    f0 = 1700 * np.exp(-t * 18) + 1100
    plink = np.sin(2 * np.pi * np.cumsum(f0) / SR) * np.exp(-t * 45) * np.minimum(1, t / 0.0015)
    out = np.zeros(int(d * SR))
    place(out, plink, 0.0)
    place(out, click(0.004, 5200, seed=2241, body=0.2) * 0.3, 0.0)
    return reverb(out, dur=0.9, decay=4, mix=0.25)


def gust():
    d = 3.6
    return stft_filter_noise(d, lambda tt: 500 + 900 * np.sin(np.pi * tt / d), lambda tt: 0.8, lambda tt: np.sin(np.pi * tt / d) ** 1.5, seed=2251)


def leaves():
    d = 3.2
    x = stft_filter_noise(d, lambda tt: 3200, lambda tt: 0.6, lambda tt: np.sin(np.pi * tt / d) * (0.6 + 0.4 * np.abs(np.sin(tt * 9))), seed=2261)
    r = np.random.default_rng(2262)
    for _ in range(40):
        place(x, click(0.01, r.uniform(2500, 5000), seed=int(r.integers(1e6)), body=0.1) * 0.08, r.uniform(0, d - 0.1))
    return x


def step_grass():
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    thump = np.sin(2 * np.pi * 75 * t) * np.exp(-t * 40) * 0.5
    swish = stft_filter_noise(0.3, lambda tt: 2800, lambda tt: 0.8, lambda tt: np.exp(-tt * 14) * np.minimum(1, tt / 0.01), seed=2271)[:n]
    return thump + swish * 0.7


def memory():
    # into a memory: a wide breath of air that blooms and fades, with a far glint
    d = 3.0
    a = stft_filter_noise(d, lambda tt: 1200 + 1800 * np.sin(np.pi * tt / d), lambda tt: 0.45, lambda tt: np.sin(np.pi * tt / d) ** 2, seed=2281)
    place(a, bell(2637 * 1.07, 1.6, decay=3) * 0.12, 0.7)
    return reverb(a, dur=3.0, decay=1.6, mix=0.6)


def lamp():
    # a warm light appears in the fog: a soft air bloom with low warmth
    d = 3.0
    t = t_axis(d)
    a = stft_filter_noise(d, lambda tt: 800, lambda tt: 0.4, lambda tt: np.minimum(1, tt / 0.8) * np.minimum(1, (d - tt) / 1.5), seed=2291)
    low = np.sin(2 * np.pi * 82 * t) * np.minimum(1, t / 0.8) * np.minimum(1, (d - t) / 1.5) * 0.25
    return reverb(a + low, dur=2.5, decay=2.0, mix=0.5)


def bowl():
    # a ceramic bowl set down on wood
    d = 1.2
    out = np.zeros(int(d * SR))
    knock = sum(bell(f0, 0.6, decay=14) * a for f0, a in [(1480, 0.5), (2630, 0.3), (4020, 0.15)])
    place(out, knock * 0.5, 0.0)
    place(out, step(2301) * 0.5, 0.0)
    return reverb(out, dur=0.7, decay=5, mix=0.2)


def present():
    # out of the dream into today: air opening forward
    d = 1.8
    a = stft_filter_noise(d, lambda tt: 3000 - 1800 * tt / d, lambda tt: 0.6, lambda tt: np.minimum(1, tt / 0.2) * np.exp(-tt * 1.8), seed=2311)
    return reverb(a, dur=1.4, decay=3, mix=0.35)


def book():
    d = 0.9
    out = np.zeros(int(d * SR))
    place(out, paper(0.5, 2321) * 0.6, 0.0)
    place(out, step(2322, hard=True) * 0.25, 0.32)
    return out


def rise():
    d = 5.0
    a = stft_filter_noise(d, lambda tt: 400 + 2400 * (tt / d) ** 1.4, lambda tt: 0.5, lambda tt: np.minimum(1, tt / 2.0) * np.minimum(1, (d - tt) / 1.5), seed=2331)
    return reverb(a, dur=2.6, decay=2.0, mix=0.5)


# --- write -------------------------------------------------------------------------
W('bed_dawn', bed_dawn())
W('bed_night', bed_night())
W('bed_morning', bed_morning())
W('bed_dream', bed_dream())
W('bed_street', bed_street())
W('swell', swell())
W('shimmer', shimmer())
W('flash', flash())
W('beam', beam())
W('drop', drop())
W('gust', gust())
W('leaves', leaves())
W('step_grass', step_grass())
W('memory', memory())
W('lamp', lamp())
W('bowl', bowl())
W('present', present())
W('book', book())
W('paper', paper(0.7, 2341))
W('rise', rise())
shutil.copy(os.path.join(HERE, '..', 'public', 'audio', 'sfx12', 'logo.wav'), os.path.join(OUT, 'logo.wav'))
print('ok')
