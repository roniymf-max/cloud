"""A quiet original score for Renungan #13 (self-composed, synthesised here; no samples, no existing melody).
Colour of the Arabic maqamat: bayati on D (reflection), hijaz on D (the first verse), ajam on F (hope, the ending).
Instruments: a ney-like breathy flute, a soft bowed drone, qanun-like plucks (Karplus-Strong), a warm pad, a frame drum (daf).
It ducks under the narration. Output: public/audio/r13/score.wav (48 kHz stereo, the episode's length)."""
import os, wave
import numpy as np

HERE = os.path.dirname(__file__)
SR = 48000
DUR = 209.0
N_OFF = 3.0  # narration offset in the episode
n_all = int(DUR * SR)
OUT = os.path.join(HERE, '..', 'public', 'audio', 'r13', 'score.wav')
rng = np.random.default_rng(13)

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


BAY = [0, 150, 300, 500, 700, 800, 1000, 1200]

# A. night room (0 - 18.4): drone on D, a short ney opening before the voice, held tones under it
put(drone([0, 700, 1200], 19.4, 1.0) * env_adsr(int(19.4 * SR), 2.5, 1.5), 0.0, 0.0, 0.9)
put(ney([(700, 0.5), (800, 0.32), (700, 0.32), (500, 0.42), (300, 1.1)], 0.9), 0.25, -0.15)
put(ney([(150, 1.3), (0, 2.6)], 0.5), 7.2, -0.1)
put(ney([(300, 1.0), (150, 0.7), (0, 2.6)], 0.5), 12.4, -0.1)

# B. morning (18.4 - 37): the drone thins, qanun plucks open the town
put(drone([0, 700], 19.0, 0.7) * env_adsr(int(19.0 * SR), 2.0, 2.0), 18.4, 0.0)
for i, c in enumerate([0, 300, 700, 1200, 1000, 700]):
    put(qanun_fast(c - 1200, 2.0, 0.9), 22.6 + i * 0.2, (i - 3) * 0.12)
for i, c in enumerate([700, 1200, 1500]):
    put(qanun_fast(c - 1200, 2.0, 0.7), 27.8 + i * 0.22, 0.2)
for i, c in enumerate([500, 800, 1200, 1000]):
    put(qanun_fast(c - 1200, 2.0, 0.7), 31.2 + i * 0.22, -0.2)

# C. the mosque (37 - 79.3)
put(drone([0, 700, 1200], 43.0, 0.75) * env_adsr(int(43.0 * SR), 3.0, 3.0), 36.8, 0.0)
put(ney([(1200, 0.6), (1000, 0.42), (800, 0.42), (700, 1.6)], 0.6), 37.2, 0.1)
put(ney([(300, 0.8), (150, 1.4), (0, 2.2)], 0.55), 56.2, 0.05)
put(pad([0, 300, 700], 12.5, 1.0, attack=6.0, release=2.5), 67.6, 0.0)

# D. the first verse (79.3 - 95.6): hijaz
HJ = [0, 100, 400, 500, 700, 800, 1000, 1200]
put(drone([0, 700, 1200], 17.0, 0.9) * env_adsr(int(17.0 * SR), 1.5, 2.5), 79.0, 0.0)
put(ney([(0, 0.42), (100, 0.42), (400, 0.6), (500, 0.42), (700, 1.5)], 0.85), 79.7, -0.1)
put(ney([(700, 2.0), (800, 0.8, -1), (700, 1.7)], 0.55), 85.6, -0.05)
put(ney([(500, 1.0), (400, 0.8), (100, 0.8), (0, 2.6)], 0.55), 90.6, -0.05)
put(pad([0, 400, 700], 6.6, 0.9, attack=2.0, release=1.5), 84.0, 0.0)
put(pad([-700, -400, 0], 3.6, 0.9, attack=1.0, release=1.2), 90.0, 0.0)
put(pad([0, 400, 700], 4.0, 0.9, attack=1.0, release=2.0), 93.0, 0.0)

# E. du'a, standing up, the gate (95.6 - 118.8)
put(drone([0, 700], 23.5, 0.6) * env_adsr(int(23.5 * SR), 2.5, 2.0), 95.4, 0.0)
put(ney([(1200, 3.2)], 0.35, breath=0.35), 101.2, 0.2)
for i, c in enumerate([0, 300, 500, 700, 1000, 1200, 1500, 1700]):
    put(qanun_fast(c - 1200, 2.2, 0.75), 108.25 + i * 0.12, -0.3 + i * 0.08)
for k in range(9):
    put(dum(0.25 + 0.04 * k), 109.6 + k * 1.0, 0.0)
put(ney([(700, 0.5), (800, 0.5), (1000, 0.6), (1200, 1.6)], 0.5), 112.2, 0.1)

# F. the afternoon (118.8 - 139.3): ajam on F, a gentle ostinato
F3 = 300 - 1200
put(drone([300, 1000], 21.0, 0.6) * env_adsr(int(21.0 * SR), 2.5, 2.0), 118.6, 0.0)
OST = [0, 700, 1200, 1600, 1900, 1600, 1200, 700]  # F C F A C A F C (cents above F3)
for k in range(int((128.6 - 119.2) / 0.36)):
    c = F3 + OST[k % 8]
    put(qanun_fast(c, 1.6, 0.5 + 0.15 * np.sin(k * 0.7)), 119.2 + k * 0.36, ((k % 8) - 3.5) * 0.08)
put(ney([(1000, 0.3), (1200, 0.3), (1400, 0.45), (1500, 1.4)], 0.55), 129.9, 0.15)
put(pad([300, 700, 1000], 4.2, 0.9, attack=1.2, release=1.4), 135.8, 0.0)

# G. the second verse (139.3 - 151.6): warm, ajam
put(drone([300, 1000], 12.8, 0.7) * env_adsr(int(12.8 * SR), 1.5, 2.5), 139.0, 0.0)
put(ney([(300, 0.6), (500, 0.42), (700, 0.85), (800, 0.5), (700, 0.5), (500, 0.6), (700, 1.7)], 0.6), 139.6, -0.1)
put(ney([(1000, 0.85), (800, 0.5), (700, 0.6), (500, 0.6), (300, 2.4)], 0.55), 145.0, -0.1)
for c_list, at, d in [([300, 700, 1000], 139.3, 3.0), ([800, 1200, 1500], 142.2, 2.8), ([300, 700, 1000], 145.0, 3.0), ([1000, 1400, 1700], 148.0, 3.4)]:
    put(pad([c - 1200 for c in c_list], d + 0.6, 0.85, attack=1.0, release=1.2), at, 0.0)

# H. maghrib (151.6 - 170): bayati again, long tones
put(drone([0, 700, 1200], 19.0, 0.7) * env_adsr(int(19.0 * SR), 2.5, 2.0), 151.4, 0.0)
put(ney([(0, 2.0), (150, 1.0), (300, 2.6)], 0.45), 152.2, 0.05)
put(ney([(700, 2.0), (500, 1.0), (300, 1.6), (150, 0.8), (0, 2.8)], 0.45), 159.2, 0.05)
put(pad([0, 300, 700], 11.8, 0.8, attack=3.0, release=2.0), 158.4, 0.0)

# I. the desk, going out (170 - 184.7): a pulse that grows
put(drone([0, 700], 15.0, 0.6) * env_adsr(int(15.0 * SR), 1.5, 1.0), 169.9, 0.0)
beat = 0.75
for k in range(int((184.7 - 170.4) / beat)):
    tt = 170.4 + k * beat
    g = 0.25 + 0.5 * (k / 19)
    if k % 4 in (0, 3):
        put(dum(g), tt, 0.0)
    if k % 4 in (1, 3):
        put(tak(g * 0.8), tt + (0.375 if k % 4 == 3 else 0.0), 0.1)
OST2 = [0, 700, 1200, 1500, 1900, 1500, 1200, 700]  # D A D F A F D A
for k in range(int((184.6 - 172.4) / 0.1875)):
    c = -1200 + OST2[k % 8]
    put(qanun_fast(c, 1.2, 0.35 + 0.35 * (k / 65)), 172.4 + k * 0.1875, ((k % 8) - 3.5) * 0.07)
put(pad([0, 300, 700], 5.8, 0.8, attack=2.0, release=1.0), 179.0, 0.0)

# J. the new morning (184.7 - 209): ajam on F, the theme, resolving
prog = [([300, 700, 1000], 184.7, 2.8), ([-200, 300, 1000], 187.5, 2.9), ([0, 300, 700], 190.4, 3.1), ([-400, 200, 500], 193.5, 2.9), ([-200, 300, 700], 196.4, 2.1), ([-200, 400, 1000], 198.5, 2.0), ([300, 700, 1000], 200.5, 8.0)]
for c_list, at, d in prog:
    put(pad(c_list, d + 0.8, 1.1, attack=0.9, release=1.0 if d < 5 else 3.5), at, 0.0)
put(drone([300, 1000], 24.0, 0.7) * env_adsr(int(24.0 * SR), 2.0, 4.0), 184.5, 0.0)
for k in range(int((196.4 - 184.7) / beat)):
    tt = 184.7 + k * beat
    if k % 4 in (0, 3):
        put(dum(0.65), tt, 0.0)
    if k % 4 in (1, 3):
        put(tak(0.5), tt + (0.375 if k % 4 == 3 else 0.0), 0.1)
put(ney([(300, 0.6), (500, 0.42), (700, 1.0), (1000, 0.6), (800, 0.42), (700, 1.3)], 0.85), 185.0, -0.1)
put(ney([(700, 0.5), (800, 0.5), (1000, 0.8), (1200, 1.2), (1000, 0.5), (800, 1.5)], 0.85), 190.5, -0.1)
put(ney([(1200, 0.8), (1400, 0.6), (1500, 2.2), (1400, 0.5), (1200, 0.6), (1500, 3.6)], 0.9), 196.5, -0.05)
for i, c in enumerate([300, 700, 1000, 1500, 1900, 2200]):
    put(qanun_fast(c - 1200, 2.6, 0.8), 196.4 + i * 0.16, -0.3 + i * 0.12)
for i, c in enumerate([300, 1000, 1500, 1900, 2200, 2700]):
    put(qanun_fast(c - 1200, 3.4, 0.7), 201.6 + i * 0.2, -0.3 + i * 0.12)

# ---------------------------------------------------------------- the room, ducking, level
x = reverb(L, dur=3.2, decay=2.2, mix=0.42)
# duck under the narration: its envelope (fast attack, slow release), up to -6 dB
with wave.open(os.path.join(HERE, '..', 'public', 'audio', 'r13', 'narasi.wav')) as w:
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
