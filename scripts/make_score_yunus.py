"""An original score for Sejarah Islam "Nabi Yunus — Doa dari Perut Ikan" (self-composed, synthesised here; no samples, no existing melody).
Maqam colours: bayati on D (Ninawa, reflection), hijaz on D (the warning, the storm), a near-silence in the darkness,
ajam on F (relief, the shore, the dawn). Instruments: ney-like flute, bowed drone, qanun-like plucks, warm pad, daf.
Under every Arabic recitation (the du'a and the verse) only a soft drone sounds, no melody.
It ducks under the narration. Output: public/audio/yunus/score.wav (48 kHz stereo, the episode's length)."""
import os, wave
import numpy as np

HERE = os.path.dirname(__file__)
SR = 48000
DUR = 236.0
N_OFF = 3.0  # narration offset in the episode
n_all = int(DUR * SR)
OUT = os.path.join(HERE, '..', 'public', 'audio', 'yunus', 'score.wav')
rng = np.random.default_rng(1088)

D4 = 293.66


def hz(c, base=D4):
    return base * 2 ** (c / 1200)


def lp1(x, fc):
    # one-pole low pass
    from scipy.signal import lfilter
    a = np.exp(-2 * np.pi * fc / SR)
    return lfilter([1 - a], [1, -a], x)


def bp(x, f0, q):
    from scipy.signal import iirpeak, lfilter
    b, a = iirpeak(f0 / (SR / 2), q)
    return lfilter(b, a, x)


def reverb(x, dur=2.8, decay=2.6, mix=0.35, seed=5):
    """stereo convolution with decaying filtered noise (an original hall)"""
    from scipy.signal import fftconvolve
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = []
    mono = x if x.ndim == 1 else x.mean(1)
    for ch in range(2):
        ir = r.standard_normal(n) * np.exp(-decay * t)
        ir = lp1(ir, 5200)
        ir[: int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
        ir /= np.sqrt((ir ** 2).sum())
        w = fftconvolve(mono, ir)[: len(mono)]
        out.append(w)
    wet = np.stack(out, 1)
    dry = x if x.ndim == 2 else np.stack([x, x], 1)
    return dry * (1 - mix) + wet * mix * 1.6


def pan(x, p):
    return np.stack([x * np.sqrt((1 - p) / 2), x * np.sqrt((1 + p) / 2)], 1)


def env_adsr(n, a, r, sustain=1.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-3)) * sustain
    rel = int(r * SR)
    if rel > 0 and rel < n:
        e[-rel:] *= np.linspace(1, 0, rel) ** 1.5
    return e


# ---------------------------------------------------------------- instruments
def ney(notes, vel=1.0, base=D4, glide=0.07, vib=16, breath=0.22):
    """notes: (cents, seconds[, dyn]); legato phrase with glides, delayed vibrato, breath"""
    total = sum(n[1] for n in notes) + 0.5
    n = int(total * SR)
    f = np.zeros(n)
    a = np.zeros(n)
    t0 = 0
    prev = None
    for k, nt in enumerate(notes):
        c, d = nt[0], nt[1]
        dyn = nt[2] if len(nt) > 2 else 1.0
        m = int(d * SR)
        seg_t = np.arange(m) / SR
        fc = hz(c, base)
        if prev is not None:
            g = np.minimum(1, seg_t / glide)
            fcur = prev + (fc - prev) * (g * g * (3 - 2 * g))
        else:
            fcur = np.full(m, fc)
        depth = vib * np.clip((seg_t - 0.22) / 0.5, 0, 1) * (1 if d > 0.45 else 0.3)
        fcur = fcur * 2 ** (depth * np.sin(2 * np.pi * 5.1 * seg_t + k) / 1200)
        f[t0:t0 + m] = fcur
        # each note swells a little; the phrase breathes between notes only where marked by dyn < 0
        amp = (0.75 + 0.25 * np.sin(np.pi * np.clip(seg_t / d, 0, 1))) * abs(dyn)
        if dyn < 0:  # re-articulate (tongue)
            amp *= np.minimum(1, seg_t / 0.05)
        a[t0:t0 + m] = amp
        t0 += m
        prev = fc
    f[t0:] = prev
    a[t0:] = 0
    # phrase envelope
    a *= np.minimum(1, np.arange(n) / (0.09 * SR))
    rel = int(0.35 * SR)
    a[t0 - rel:t0] *= np.linspace(1, 0, rel) ** 1.2
    a = lp1(a, 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = np.sin(ph) + 0.28 * np.sin(2 * ph + 0.3) + 0.1 * np.sin(3 * ph + 0.7) + 0.04 * np.sin(4 * ph)
    br = rng.standard_normal(n)
    br = bp(br, 1800, 1.2) * 0.6 + bp(br, 3500, 2) * 0.4
    x = tone * a + br * a * breath * (0.6 + 0.4 * np.abs(np.sin(ph * 0.5)))
    return x * vel * 0.32


def qanun_fast(c, dur=2.0, vel=1.0, base=D4):
    """the same pluck, computed with a decaying harmonic series (fast); used for the many ostinato notes"""
    t = np.arange(int(dur * SR)) / SR
    out = np.zeros_like(t)
    for det in (-3.0, 0.0, 2.5):
        f0 = hz(c + det, base)
        for h in range(1, 9):
            out += np.sin(2 * np.pi * f0 * h * t + h) * (0.9 / h ** 1.1) * np.exp(-t * (1.3 + 0.9 * h))
    att = np.minimum(1, t / 0.003)
    click = rng.standard_normal(len(t)) * np.exp(-t * 300) * 0.15
    return (out * att + click) * vel * 0.05


def drone(c_list, dur, vel=1.0, base=D4 / 4):
    """a soft bowed drone: harmonic tones with slow shimmering partials"""
    t = np.arange(int(dur * SR)) / SR
    out = np.zeros_like(t)
    for j, c in enumerate(c_list):
        f0 = hz(c, base)
        for h in range(1, 11):
            mod = 0.6 + 0.4 * np.sin(2 * np.pi * (0.05 + 0.031 * h + 0.017 * j) * t + h * 1.7 + j)
            out += np.sin(2 * np.pi * f0 * h * t + h * j) * mod / h ** 1.35
    return lp1(out, 1400) * vel * 0.05


def pad(c_list, dur, vel=1.0, base=D4 / 2, attack=1.2, release=1.6):
    t = np.arange(int(dur * SR)) / SR
    out = np.zeros_like(t)
    for c in c_list:
        for det in (-5, 0, 6):
            f0 = hz(c + det, base)
            for h in range(1, 7):
                out += np.sin(2 * np.pi * f0 * h * t + h * 0.7 + det) / h ** 1.6
    out = lp1(out, 1800)
    e = np.minimum(1, t / attack) * np.minimum(1, (dur - t) / release)
    return out * np.clip(e, 0, 1) ** 1.5 * vel * 0.018


def dum(vel=1.0):
    t = np.arange(int(0.6 * SR)) / SR
    f = 68 * (1 + 0.8 * np.exp(-t * 30))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7)
    skin = lp1(rng.standard_normal(len(t)), 900) * np.exp(-t * 40) * 0.5
    return (x + skin) * vel * 0.5


def tak(vel=1.0):
    t = np.arange(int(0.3 * SR)) / SR
    x = bp(rng.standard_normal(len(t)), 900, 3) * np.exp(-t * 35) + np.sin(2 * np.pi * 320 * t) * np.exp(-t * 45) * 0.4
    return x * vel * 0.35


# ---------------------------------------------------------------- the score
L = np.zeros((n_all, 2))


def put(x, at, p=0.0, gain=1.0):
    x = pan(x, p) if x.ndim == 1 else x
    i = int(at * SR)
    j = min(n_all, i + len(x))
    if j > i:
        L[i:j] += x[: j - i] * gain


def dr(c, at, d, v=0.8, a=2.0, r=2.0):
    put(drone(c, d, v) * env_adsr(int(d * SR), a, r), at, 0.0)


F3 = 300 - 1200

# A. Ninawa by the Tigris (0 - 10.9): the theme on the ney over the title (bayati)
dr([0, 700, 1200], 0.0, 11.6, 0.9, 2.5, 1.5)
put(ney([(0, 0.5), (150, 0.35), (300, 0.5), (500, 0.9), (300, 0.42), (150, 0.42), (300, 1.3)], 0.85), 0.3, -0.1)
put(ney([(700, 0.8), (500, 0.5), (300, 0.6), (150, 0.5), (0, 2.2)], 0.5), 5.6, -0.1)

# B. the city, the idols (10.9 - 24.2): plucks for the market, darker drone at the idol, light at the reveal
dr([0, 700], 10.6, 14.0, 0.7)
for i, c in enumerate([0, 300, 500, 700, 1000, 700, 500, 300]):
    put(qanun_fast(c - 1200, 1.8, 0.8), 11.2 + i * 0.24, (i - 4) * 0.1)
for i, c in enumerate([-1200, -900, -1200]):
    put(qanun_fast(c, 2.4, 0.8), 14.4 + i * 0.6, 0.0)
put(pad([0, 300, 700], 6.0, 1.0, attack=1.5, release=2.0), 18.1, 0.0)
put(ney([(700, 0.6), (800, 0.45), (1000, 0.6), (1200, 2.0)], 0.6), 18.6, 0.1)

# C. the call and the rejection (24.2 - 38.6)
dr([0, 700], 24.0, 15.0, 0.6)
put(ney([(300, 1.2), (150, 0.8), (0, 2.0)], 0.4), 25.4, -0.05)
put(pad([0, 150, 700], 6.0, 0.7, attack=2.0, release=2.0), 32.2, 0.0)

# D. he leaves at dusk (38.6 - 50.2): hijaz, descending
HJ = [0, 100, 400, 500, 700, 800, 1000, 1200]
dr([0, 700, 1200], 38.4, 12.2, 0.75, 1.5, 2.0)
put(ney([(1200, 0.6), (1000, 0.5), (800, 0.6), (700, 1.4)], 0.55), 39.0, 0.1)
put(ney([(500, 0.8), (400, 0.6), (100, 0.8), (0, 2.6)], 0.45), 44.4, 0.05)

# E. the signs of punishment, the repentance (50.2 - 62.2): low pulse that grows
dr([-1200, 0, 700], 50.0, 12.6, 1.0, 1.0, 1.5)
beat = 0.8
for k in range(int((62.0 - 50.4) / beat)):
    tt = 50.4 + k * beat
    g = 0.25 + 0.55 * k / 14
    put(dum(g), tt, 0.0)
    if k % 2 == 1:
        put(tak(g * 0.6), tt + 0.4, 0.1)
put(pad([-1200, -1100, -500], 6.0, 1.0, attack=2.0, release=1.5), 51.0, 0.0)
put(ney([(0, 0.8), (100, 0.6), (400, 1.0), (100, 0.8), (0, 2.4)], 0.5), 57.6, -0.05)

# F. the punishment lifted (62.2 - 72.1): ajam on F, opening up
dr([300, 1000], 62.0, 10.6, 0.7, 2.0, 2.0)
for c_list, at, d in [([300, 700, 1000], 62.2, 3.4), ([800, 1200, 1500], 65.6, 3.0), ([300, 700, 1000], 68.6, 3.6)]:
    put(pad([c - 1200 for c in c_list], d + 0.8, 1.0, attack=1.0, release=1.4), at, 0.0)
put(ney([(300, 0.5), (500, 0.42), (700, 0.8), (1000, 0.6), (1200, 2.2)], 0.7), 62.8, -0.1)
for i, c in enumerate([300, 700, 1000, 1500, 1900]):
    put(qanun_fast(c - 1200, 2.4, 0.7), 66.0 + i * 0.18, -0.3 + i * 0.15)

# G. the harbor (72.1 - 77)
dr([0, 700], 72.0, 5.4, 0.5)
for k in range(12):
    c = [0, 700, 1200, 700][k % 4] - 1200
    put(qanun_fast(c, 1.4, 0.45), 72.4 + k * 0.38, ((k % 4) - 1.5) * 0.1)

# H. the storm and the lots (77 - 91.6): hijaz, a driving daf
dr([-1200, 0, 100], 76.8, 15.2, 1.0, 0.8, 1.5)
beat = 0.6
for k in range(int((90.8 - 77.2) / beat)):
    tt = 77.2 + k * beat
    g = 0.45 + 0.35 * min(1, k / 18)
    if k % 4 in (0, 3):
        put(dum(g), tt, 0.0)
    if k % 4 in (1, 2, 3):
        put(tak(g * 0.6), tt + (0.3 if k % 4 == 3 else 0.0), 0.15)
put(ney([(700, 0.5), (800, 0.5), (700, 0.5), (400, 0.6), (100, 0.6), (0, 2.0)], 0.6), 78.6, -0.1)
put(ney([(1200, 0.5), (1000, 0.5), (800, 0.8), (700, 2.4)], 0.6), 84.0, -0.1)
put(pad([-1200, -1100, -800], 3.0, 1.2, attack=0.4, release=1.6), 87.3, 0.0)

# I. the three darknesses (91.6 - 110): almost nothing, a very low drone
dr([-1200, -500], 91.6, 19.0, 0.6, 3.0, 2.0)
put(ney([(0, 3.0)], 0.25, breath=0.5), 97.8, 0.2)

# J. the du'a (110 - 124): only a soft drone under the recitation, then a pad for the meaning
dr([0, 700], 109.8, 14.8, 0.55, 2.0, 2.5)
put(pad([0, 300, 700], 8.0, 0.7, attack=2.5, release=2.5), 116.0, 0.0)

# K. the long swim, the answer (124.2 - 152.2)
dr([0, 700], 124.0, 11.2, 0.6, 2.0, 1.5)
put(ney([(300, 1.0), (150, 0.6), (300, 0.8), (500, 2.0)], 0.4), 124.6, -0.05)
# 21:88 recited at 135.2 - 141.7: drone only
dr([300, 1000], 134.8, 18.0, 0.6, 1.5, 2.0)
put(pad([F3 + 0, F3 + 400, F3 + 700], 12.0, 0.9, attack=3.0, release=2.0), 141.4, 0.0)
put(ney([(300, 0.6), (500, 0.42), (700, 0.85), (1000, 0.6), (1200, 0.6), (1500, 2.6)], 0.6), 142.4, -0.1)
for i, c in enumerate([300, 1000, 1500, 1900, 2200]):
    put(qanun_fast(c - 1200, 3.0, 0.6), 147.0 + i * 0.22, -0.3 + i * 0.15)

# L. the shore, the gourd, the return (152.2 - 176)
dr([300, 1000], 152.0, 24.4, 0.6, 2.0, 2.0)
put(ney([(1000, 0.8), (800, 0.5), (700, 0.6), (500, 0.6), (300, 2.4)], 0.5), 152.6, -0.1)
for i, c in enumerate([300, 700, 1000, 1500, 1900, 2200, 2700]):
    put(qanun_fast(c - 1200, 2.4, 0.55), 158.4 + i * 0.28, -0.3 + i * 0.1)
OST = [0, 700, 1200, 1600, 1900, 1600, 1200, 700]
for k in range(int((175.6 - 162.8) / 0.36)):
    c = F3 + OST[k % 8]
    put(qanun_fast(c, 1.5, 0.45 + 0.2 * min(1, k / 20)), 162.8 + k * 0.36, ((k % 8) - 3.5) * 0.08)
for k in range(int((175.6 - 169.3) / 0.72)):
    put(dum(0.4), 169.3 + k * 0.72, 0.0)
    put(tak(0.3), 169.3 + k * 0.72 + 0.36, 0.1)
put(ney([(300, 0.6), (500, 0.42), (700, 1.0), (1000, 0.6), (800, 0.42), (700, 1.6)], 0.75), 169.8, -0.1)

# M. Dzun Nun, the hadith (176 - 194.3): the theme again, quiet
dr([0, 700, 1200], 176.0, 18.6, 0.6, 2.0, 2.5)
put(ney([(0, 0.5), (150, 0.35), (300, 0.5), (500, 0.9), (300, 0.42), (150, 0.42), (300, 1.6)], 0.55), 176.4, -0.1)
put(pad([0, 300, 700], 10.0, 0.7, attack=3.0, release=2.5), 183.8, 0.0)

# N. today (194.3 - 215.1): bayati, sparse, then a slow pulse of resolve
dr([0, 700], 194.2, 21.0, 0.55, 2.0, 1.5)
put(ney([(300, 1.0), (150, 0.8), (0, 2.6)], 0.35), 195.0, 0.1)
put(pad([0, 150, 700], 6.0, 0.7, attack=2.0, release=2.0), 200.6, 0.0)
beat = 0.75
for k in range(int((215.0 - 206.0) / beat)):
    put(dum(0.2 + 0.03 * k), 206.0 + k * beat, 0.0)
put(ney([(700, 0.5), (800, 0.5), (1000, 0.6), (1200, 1.8)], 0.45), 211.0, 0.1)

# O. dawn (215.1 - 236): ajam on F, the theme resolving; only a drone under the final du'a (223.2 - 227.6)
prog = [([300, 700, 1000], 215.1, 2.8), ([-200, 300, 1000], 217.9, 2.6), ([0, 300, 700], 220.5, 2.7)]
for c_list, at, d in prog:
    put(pad(c_list, d + 0.8, 1.0, attack=0.9, release=1.0), at, 0.0)
dr([300, 1000], 215.0, 21.0, 0.7, 2.0, 4.0)
put(ney([(300, 0.6), (500, 0.42), (700, 1.0), (1000, 0.6), (800, 0.42), (700, 1.6)], 0.8), 215.4, -0.1)
for k in range(int((222.6 - 215.1) / 0.75)):
    put(dum(0.45), 215.1 + k * 0.75 * 2, 0.0) if k < 5 else None
put(pad([300, 700, 1000], 9.0, 1.1, attack=2.0, release=4.0), 227.4, 0.0)
put(ney([(1200, 0.8), (1400, 0.6), (1500, 2.2), (1400, 0.5), (1200, 0.6), (1500, 3.4)], 0.8), 228.0, -0.05)
for i, c in enumerate([300, 1000, 1500, 1900, 2200, 2700]):
    put(qanun_fast(c - 1200, 3.4, 0.7), 229.2 + i * 0.2, -0.3 + i * 0.12)

# ---------------------------------------------------------------- the room, ducking, level
x = reverb(L, dur=3.2, decay=2.2, mix=0.42)
# duck under the narration: its envelope (fast attack, slow release), up to -6 dB
with wave.open(os.path.join(HERE, '..', 'public', 'audio', 'yunus', 'narasi.wav')) as w:
    nar = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(float) / 32768
    if w.getnchannels() == 2:
        nar = nar.reshape(-1, 2).mean(1)
    nsr = w.getframerate()
if nsr != SR:
    nar = np.interp(np.arange(int(len(nar) * SR / nsr)) / SR, np.arange(len(nar)) / nsr, nar)
env = np.zeros(n_all)
i0 = int(N_OFF * SR)
env[i0:i0 + len(nar)] = np.abs(nar[: n_all - i0])
from scipy.ndimage import maximum_filter1d
env = maximum_filter1d(env, int(0.25 * SR))
env = lp1(env, 1.2)
env = np.clip(env / (np.percentile(env[env > 0.001], 70) + 1e-9), 0, 1)
duck = 10 ** (-6.0 * env / 20)
x *= duck[:, None]
# fade in/out
t = np.arange(n_all) / SR
x *= np.clip(t / 0.3, 0, 1)[:, None] * np.clip((DUR - t) / 1.2, 0, 1)[:, None]
peak = np.abs(x).max()
x = x / peak * 0.5  # peak -6 dBFS; the scene plays it at volume 1 under a -16 LUFS voice
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
print('score', OUT, round(len(x) / SR, 2), 's')
