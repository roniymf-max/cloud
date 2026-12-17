"""Original SFX for Renungan #10 (synthesised from noise and sine partials). 48 kHz stereo WAVs in public/audio/sfx10/."""
import os, shutil
import numpy as np

HERE = os.path.dirname(__file__)
src = open(os.path.join(HERE, 'make_sfx.py')).read().split('# 1. Title')[0]
g = {'__file__': os.path.join(HERE, 'make_sfx.py')}
exec(src, g)
SR, write, t_axis, reverb, stft_filter_noise, bell, place, smooth_env = (g[k] for k in ['SR', 'write', 't_axis', 'reverb', 'stft_filter_noise', 'bell', 'place', 'smooth_env'])
OUT = os.path.join(HERE, '..', 'public', 'audio', 'sfx10')
os.makedirs(OUT, exist_ok=True)
g['OUT'] = OUT
rng = np.random.default_rng(10)


def W(name, x):
    g['OUT'] = OUT
    write(name + '.wav', x)


def noise(n, seed=None):
    r = np.random.default_rng(seed) if seed is not None else rng
    return r.standard_normal(n)


def lp(x, k):
    """simple moving-average low-pass (k samples), repeated twice"""
    ker = np.ones(k) / k
    return np.convolve(np.convolve(x, ker, 'same'), ker, 'same')


def hp(x, k):
    return x - lp(x, k)


def bandnoise(dur, lo_k, hi_k, seed=None):
    n = int(dur * SR)
    x = noise(n, seed)
    return lp(hp(x, hi_k), lo_k)


def env_ad(n, a, d, curve=3.0):
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-6), np.exp(-curve * (t - a) / max(d, 1e-6)))
    return e


def click(dur=0.012, tone=3200, seed=None, body=0.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = hp(noise(n, seed), 6) * np.exp(-t * 600) + body * np.sin(2 * np.pi * tone * t) * np.exp(-t * 900)
    return x


def taps(dur, count, seed=1, tone=(2600, 3800), gain=(0.5, 1.0), jitter=0.35):
    out = np.zeros(int((dur + 0.1) * SR))
    r = np.random.default_rng(seed)
    step = dur / count
    for i in range(count):
        at = i * step + (r.random() - 0.5) * step * jitter
        c = click(0.015, r.uniform(*tone), seed=seed * 100 + i) * r.uniform(*gain)
        place(out, c, max(0, at))
    return out


def stereo(x, pan=0.0):
    l = np.cos((pan + 1) * np.pi / 4)
    rr = np.sin((pan + 1) * np.pi / 4)
    return np.stack([x * l, x * rr], 1)


def loopable(x, fade=1.0):
    n = int(fade * SR)
    head = x[:n].copy()
    body = x[n:].copy()
    w = np.linspace(0, 1, n)[:, None] if x.ndim == 2 else np.linspace(0, 1, n)
    body[-n:] = body[-n:] * (1 - w) + head * w
    return body


# --- phone ------------------------------------------------------------------
def vibrate():
    out = np.zeros(int(0.9 * SR))
    for at in (0.0, 0.45):
        n = int(0.3 * SR)
        t = np.arange(n) / SR
        buzz = np.sign(np.sin(2 * np.pi * 165 * t)) * 0.4 + np.sin(2 * np.pi * 165 * t)
        buzz = lp(buzz, 6) * smooth_env(t, 0.02, 0.05, 0.3) if False else lp(buzz, 6) * np.minimum(1, t / 0.02) * np.minimum(1, (0.3 - t) / 0.04)
        rattle = hp(noise(n), 3) * 0.25 * (np.sin(2 * np.pi * 82 * t) > 0.6)
        place(out, buzz + rattle, at)
    return out


def ding():
    a = bell(1318.5, 0.9, decay=5.5)
    b = bell(1975.5, 0.9, decay=5.0)
    out = np.zeros(int(1.2 * SR))
    place(out, a, 0.0)
    place(out, b * 0.85, 0.11)
    return reverb(out, dur=0.8, decay=6, mix=0.25)


def send():
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    f = 500 + 2200 * (t / 0.3) ** 1.5
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / 0.3) ** 2
    air = stft_filter_noise(0.3, lambda tt: 1500 + tt * 9000, lambda tt: 0.5, lambda tt: np.sin(np.pi * tt / 0.3) ** 2, seed=4)
    return tone * 0.4 + air


def delete():
    out = taps(0.5, 14, seed=7, tone=(1800, 2400), gain=(0.7, 1.0), jitter=0.1)
    return out


# --- whooshes / risers / hits -------------------------------------------------
def whoosh(dur=0.6, seed=2, lo=300, hi=5000):
    return stft_filter_noise(dur, lambda tt: lo * (hi / lo) ** np.sin(np.pi * tt / dur), lambda tt: 0.6, lambda tt: np.sin(np.pi * tt / dur) ** 2, seed=seed)


def riser(dur, seed=3):
    t = t_axis(dur)
    x = stft_filter_noise(dur, lambda tt: 400 * (12 ** (tt / dur)), lambda tt: 0.45, lambda tt: (tt / dur) ** 2.2, seed=seed)
    tone = np.sin(2 * np.pi * np.cumsum(220 * (4 ** (t / dur))) / SR) * (t / dur) ** 2.5 * 0.25
    return x + tone


def boom(dur=1.6, f0=70, seed=5):
    t = t_axis(dur)
    f = f0 * (1 + 1.5 * np.exp(-t * 18))
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.2)
    crack = hp(noise(len(t), seed), 4) * np.exp(-t * 40) * 0.8
    body = lp(noise(len(t), seed + 1), 30) * np.exp(-t * 7) * 2.0
    return sub * 1.2 + crack + body


def impact():
    out = np.zeros(int(2.6 * SR))
    place(out, boom(2.2, 55, 9), 0.0)
    shimmer = stft_filter_noise(1.6, lambda tt: 7000, lambda tt: 0.4, lambda tt: np.exp(-tt * 3), seed=12) * 0.3
    place(out, shimmer, 0.01)
    return reverb(out, dur=2.0, decay=2.8, mix=0.35)


def reverse_riser():
    d = 1.2
    x = stft_filter_noise(d, lambda tt: 3000 + 3000 * tt, lambda tt: 0.8, lambda tt: np.exp(-(d - tt) * 3.5), seed=21)
    y = reverb(x, dur=1.0, decay=4, mix=0.3)[:, 0]
    return y[: int(d * SR)] * np.linspace(0.2, 1, int(d * SR))


def crash_zoom():
    out = np.zeros(int(1.4 * SR))
    place(out, whoosh(0.3, 31, 600, 7000) * 1.2, 0.0)
    place(out, boom(1.1, 90, 33) * 0.8, 0.28)
    place(out, click(0.03, 5200, 34, 1.0) * 1.2, 0.29)
    return reverb(out, dur=1.2, decay=4, mix=0.25)


def sting_low():
    t = t_axis(2.2)
    x = sum(np.sin(2 * np.pi * f * t + p) for f, p in [(73.4, 0), (110, 1), (146.8, 2), (73.9, 0.3)]) * np.exp(-t * 1.6) * np.minimum(1, t / 0.03)
    return reverb(lp(x, 8), dur=1.6, decay=3, mix=0.3)


def sparkle():
    out = np.zeros(int(1.4 * SR))
    for i, f in enumerate([1760, 2349, 2637, 3520, 4186]):
        place(out, bell(f, 0.6, decay=7) * (0.9 - i * 0.1), i * 0.05)
    place(out, stft_filter_noise(0.5, lambda tt: 9000, lambda tt: 0.3, lambda tt: np.sin(np.pi * tt / 0.5), seed=41) * 0.3, 0)
    return reverb(out, dur=1.2, decay=4, mix=0.35)


# --- clocks / heart ------------------------------------------------------------
def tick_seq(dur, times, seed=50, tone=2100):
    out = np.zeros(int(dur * SR))
    for i, at in enumerate(times):
        c = click(0.02, tone if i % 2 == 0 else tone * 0.8, seed + i, 0.8)
        place(out, c, at)
    return reverb(out, dur=0.5, decay=8, mix=0.25)


def clock_spin():
    d = 2.5
    times = []
    t = 0.0
    k = 0
    while t < d - 0.05:
        times.append(t)
        t += max(0.025, 0.16 * (1 - t / d) ** 2)
        k += 1
    ticks = tick_seq(d + 0.6, times, 60)[:, 0]
    r = np.zeros_like(ticks)
    place(r, riser(d, 61) * 0.5, 0)
    return ticks + r


def heartbeat(n_beats=2, period=0.85, dur=None, grow=False):
    dur = dur or n_beats * period + 0.6
    out = np.zeros(int(dur * SR))
    for i in range(n_beats):
        g_ = (0.6 + 0.4 * i / max(1, n_beats - 1)) if grow else 1.0
        for off, f0, a in [(0.0, 52, 1.0), (0.17, 46, 0.7)]:
            t = t_axis(0.3)
            x = np.sin(2 * np.pi * np.cumsum(f0 * (1 + np.exp(-t * 30))) / SR) * np.exp(-t * 14) * np.minimum(1, t / 0.005)
            place(out, x * a * g_, i * period + off)
    return lp(out, 4)


# --- foley ---------------------------------------------------------------------
def paper(dur=0.9, seed=70):
    n = int(dur * SR)
    t = np.arange(n) / SR
    am = np.abs(lp(noise(n, seed), 400)) * 30
    x = hp(noise(n, seed + 1), 5) * am * np.sin(np.pi * t / dur) ** 0.5
    crinkle = np.zeros(n)
    r = np.random.default_rng(seed)
    for _ in range(int(dur * 25)):
        place(crinkle, click(0.006, r.uniform(3000, 6000), int(r.integers(1e6)), 0.2) * r.uniform(0.2, 0.7), r.uniform(0, dur - 0.01))
    return x * 0.5 + crinkle


def step(seed, hard=False):
    n = int(0.18 * SR)
    t = np.arange(n) / SR
    thump = np.sin(2 * np.pi * 85 * t) * np.exp(-t * 35)
    scuff = lp(hp(noise(n, seed), 8), 3 if hard else 6) * np.exp(-t * (40 if hard else 25)) * (0.8 if hard else 0.5)
    return thump * 0.8 + scuff


def steps(times, dur, hard=False, seed=80):
    out = np.zeros(int(dur * SR))
    for i, at in enumerate(times):
        place(out, step(seed + i, hard) * (0.8 + 0.2 * ((i * 7) % 3) / 2), at)
    return out


def chair():
    d = 0.55
    n = int(d * SR)
    t = np.arange(n) / SR
    f = 180 + 60 * np.sin(2 * np.pi * 3 * t)
    squeak = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25
    fr = lp(hp(noise(n, 90), 6), 4) * 0.8
    e = np.minimum(1, t / 0.03) * np.exp(-t * 4)
    roll = lp(noise(n, 91), 60) * 3
    return (squeak + fr + roll) * e


def motorbike():
    d = 3.0
    t = t_axis(d)
    pos = (t - 1.5) / 1.5
    f = 95 * (1 - 0.06 * np.tanh(pos * 3))
    ph = np.cumsum(f) / SR * 2 * np.pi
    eng = sum(np.sin(ph * h) / h for h in range(1, 9)) + 0.4 * np.sign(np.sin(ph * 0.5))
    eng = lp(eng, 5) + lp(noise(len(t), 95), 10) * 0.6
    amp = 1 / (1 + 6 * pos ** 2)
    x = eng * amp
    return np.stack([x * (0.5 - 0.45 * np.tanh(pos * 2)), x * (0.5 + 0.45 * np.tanh(pos * 2))], 1)


def cup():
    out = np.zeros(int(0.9 * SR))
    place(out, bell(2900, 0.6, decay=9) * 0.6, 0.0)
    place(out, bell(4100, 0.4, decay=11) * 0.35, 0.002)
    place(out, click(0.02, 1200, 99, 0.6), 0.0)
    return out


def scribble(dur=2.4, seed=110):
    n = int(dur * SR)
    t = np.arange(n) / SR
    strokes = (np.sin(2 * np.pi * 3.1 * t) > -0.2) * (np.sin(2 * np.pi * 0.7 * t + 1) > -0.6)
    strokes = lp(strokes.astype(float), 400)
    x = hp(noise(n, seed), 3) * (0.6 + 0.4 * np.sin(2 * np.pi * 11 * t)) * strokes
    return lp(x, 2)


# --- musical -------------------------------------------------------------------
def pad(dur, freqs, seed=120, bright=1.0):
    t = t_axis(dur)
    x = np.zeros_like(t)
    for i, f in enumerate(freqs):
        for det in (-0.6, 0.6):
            x += np.sin(2 * np.pi * (f + det) * t + i) / (1 + i * 0.3)
    x = lp(x, int(6 / bright))
    e = np.minimum(1, t / (dur * 0.35)) * np.minimum(1, (dur - t) / (dur * 0.35))
    return reverb(x * e, dur=2.5, decay=2.2, mix=0.4)


def chime_soft():
    out = np.zeros(int(2.0 * SR))
    for i, f in enumerate([659.3, 987.8, 1318.5]):
        place(out, bell(f, 1.4, decay=3.5) * (0.8 - i * 0.15), i * 0.12)
    return reverb(out, dur=1.8, decay=3, mix=0.4)


def chime_month():
    out = np.zeros(int(2.8 * SR))
    notes = [523.3, 659.3, 784.0, 987.8, 1046.5, 1318.5, 1568.0]
    for i, f in enumerate(notes):
        place(out, bell(f, 1.6, decay=3.2) * (0.9 - i * 0.06), i * 0.065)
    place(out, whoosh(0.6, 130, 800, 6000) * 0.25, 0)
    return reverb(out, dur=2.2, decay=2.6, mix=0.45)


def bubble_pop(seed=140):
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    f = 300 + 700 * np.exp(-t * 25)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 18) * np.minimum(1, t / 0.004)
    out = np.zeros(int(0.8 * SR))
    place(out, x, 0)
    place(out, bell(1760, 0.4, decay=9) * 0.25, 0.01)
    return reverb(out, dur=0.8, decay=4, mix=0.35)


def dissolve():
    d = 1.6
    x = np.zeros(int(d * SR))
    r = np.random.default_rng(150)
    for i in range(26):
        at = r.uniform(0, d - 0.5)
        place(x, bell(r.uniform(1500, 5000), 0.4, decay=10) * r.uniform(0.1, 0.4) * (1 - at / d), at)
    air = stft_filter_noise(d, lambda tt: 6000 - 3000 * tt / d, lambda tt: 0.5, lambda tt: np.exp(-tt * 1.5), seed=151) * 0.4
    return reverb(x + air, dur=1.5, decay=3, mix=0.4)


def drone(dur, base, seed, dark=8):
    t = t_axis(dur)
    x = sum(np.sin(2 * np.pi * f * t + i) * a for i, (f, a) in enumerate([(base, 1), (base * 1.5, 0.4), (base * 2.01, 0.3), (base * 0.5, 0.6)]))
    x = x * (1 + 0.15 * np.sin(2 * np.pi * 0.23 * t))
    air = stft_filter_noise(dur, lambda tt: 500, lambda tt: 0.5, lambda tt: 1.0, seed=seed) * 0.6
    e = np.minimum(1, t / 1.2) * np.minimum(1, (dur - t) / 1.5)
    return reverb(lp(x, dark) * e + air * e, dur=2.5, decay=2, mix=0.35)


# --- ambience beds (loopable) ----------------------------------------------------
def bed_office():
    d = 21.0
    n = int(d * SR)
    t = np.arange(n) / SR
    hum = lp(noise(n, 200), 120) * 6 + np.sin(2 * np.pi * 60 * t) * 0.03
    murmur = stft_filter_noise(d, lambda tt: 380 + 80 * np.sin(tt * 1.3), lambda tt: 0.35, lambda tt: 0.5 + 0.3 * np.sin(tt * 0.9) ** 2, seed=201) * 0.5
    keys = np.zeros(n)
    r = np.random.default_rng(202)
    at = 0.3
    while at < d - 1:
        burst = r.uniform(0.5, 2.0)
        place(keys, taps(burst, int(burst * 7), seed=int(r.integers(1e5)), tone=(900, 1500), gain=(0.2, 0.45)), at)
        at += burst + r.uniform(1.0, 3.0)
    x = hum * 0.6 + murmur + lp(keys, 3) * 0.35
    L = x + lp(noise(n, 203), 200) * 2
    R = np.roll(x, 2400) + lp(noise(n, 204), 200) * 2
    return loopable(np.stack([L, R], 1))


def bed_kopi():
    d = 22.0
    n = int(d * SR)
    t = np.arange(n) / SR
    wind = stft_filter_noise(d, lambda tt: 700 + 300 * np.sin(tt * 0.4), lambda tt: 0.8, lambda tt: 0.5 + 0.3 * np.sin(tt * 0.31) ** 2, seed=300)
    st = np.stack([wind, np.roll(wind, 3000)], 1) * 0.5
    r = np.random.default_rng(301)
    # birds: little chirps
    for _ in range(26):
        at = r.uniform(0, d - 1)
        k = int(r.integers(2, 5))
        f0 = r.uniform(2600, 4200)
        for j in range(k):
            m = int(0.07 * SR)
            tt = np.arange(m) / SR
            f = f0 * (1 + 0.35 * np.sin(np.pi * tt / 0.07)) * (1 + 0.04 * j)
            c = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / 0.07) ** 2 * r.uniform(0.05, 0.12)
            place(st, stereo(c, r.uniform(-0.8, 0.8)), at + j * 0.11)
    # distant motorbikes
    for at in (2.0, 9.5, 15.0):
        mb = motorbike() * 0.12
        place(st, mb, at)
    # cups and spoon on glass
    for at in r.uniform(0.5, d - 1, 8):
        place(st, stereo(cup() * 0.08, r.uniform(-0.5, 0.2)), at)
    # distant murmur
    st += np.stack([stft_filter_noise(d, lambda tt: 330, lambda tt: 0.3, lambda tt: 0.4, seed=302)] * 2, 1) * 0.15
    return loopable(st)


def bed_void():
    d = 14.0
    x = drone(d + 2, 49, 400, dark=12)[: int(d * SR)]
    return loopable(x * 0.8)


# --- write -----------------------------------------------------------------------
W('vibrate', vibrate())
W('ding', ding())
W('send', send())
W('delete', delete())
W('taps_short', taps(0.8, 16, seed=3))
W('typing', taps(2.85, 46, seed=4))
W('typing_fast', lp(taps(1.6, 24, seed=5, tone=(900, 1600)), 2))
W('whoosh', whoosh(0.6, 2))
W('whoosh_small', whoosh(0.35, 6, 600, 6000))
W('clock_spin', clock_spin())
W('paper', paper())
W('steps', steps([0.0, 0.42, 0.82, 1.2, 1.52], 1.8))
W('run_steps', steps([0.0, 0.17, 0.33, 0.5, 0.66, 0.83], 1.1, hard=True, seed=180))
W('run_steps_stop', steps([0.0, 0.17, 0.34, 0.6, 0.66], 1.2, hard=True, seed=190))
W('sting_low', sting_low())
W('sparkle', sparkle())
W('tick', tick_seq(2.0, [0.0, 1.0]))
W('tick_tense', np.concatenate([tick_seq(2.8, [0.0, 0.5, 1.0, 1.5, 2.0])[:, 0]]) + np.concatenate([heartbeat(3, 0.9, 2.8 + 0.5)[: int(3.3 * SR)], np.zeros(0)])[: int(3.3 * SR)] * 0.5)
W('riser_short', riser(0.6, 7))
W('crash_zoom', crash_zoom())
W('heartbeat', heartbeat(2, 0.8))
W('heartbeat_slow', heartbeat(3, 0.85, grow=True))
W('drone_low', drone(6.0, 55, 410))
W('drone_void', drone(7.6, 49, 420))
W('bubble_pop', bubble_pop())
W('dissolve', dissolve())
W('reverse_riser', reverse_riser())
W('impact', impact())
W('chair', chair())
W('swell', pad(2.0, [196, 246.9, 293.7, 392], seed=500))
W('motorbike', motorbike())
W('cup', cup())
W('chime_soft', chime_soft())
W('scribble', scribble())
W('chime_month', chime_month())
W('pad', pad(5.5, [220, 277.2, 329.6, 440, 554.4], seed=510, bright=1.3))
W('bed_office', bed_office())
W('bed_kopi', bed_kopi())
W('bed_void', bed_void())
SFX9 = os.path.join(HERE, '..', 'public', 'audio', 'sfx')
for n in ['title', 'ayat', 'logo']:
    shutil.copy(os.path.join(SFX9, n + '.wav'), os.path.join(OUT, n + '.wav'))
