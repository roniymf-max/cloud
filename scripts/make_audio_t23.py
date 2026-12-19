"""Audio for Tadabbur QS. Al-Mu'minun [23]: 111-114 "Hanya Sebentar".
The recitation (supplied by the user) plays from REC seconds. Under it there is no music, only quiet
self-made ambience synthesised here (room tone, birds, clock, wind, sand, crickets). A soft natural
reverb tail is added after the last word, because the supplied clip ends right on it.
Output: public/audio/tadabur23/mix.wav (48 kHz stereo, the episode's length, not yet loudness-normalised)."""
import os, sys, subprocess
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
# reuse the synth helpers of #13 (everything above its write loop)
src = open(os.path.join(HERE, 'make_sfx13.py')).read().split('# ---------------------------------------------------------------- write')[0]
g = {'__file__': os.path.join(HERE, 'make_sfx13.py'), '__name__': 'sfx13'}
exec(src, g)
SR = g['SR']
t_axis, place, reverb, click, lp, hp = g['t_axis'], g['place'], g['reverb'], g['click'], g['lp'], g['hp']
stft_filter_noise, bird_song, crickets, wind, add, st = g['stft_filter_noise'], g['bird_song'], g['crickets'], g['wind'], g['add'], g['st']

REC_IN = sys.argv[1]
OUT = os.path.join(HERE, '..', 'public', 'audio', 'tadabur23', 'mix.wav')
os.makedirs(os.path.dirname(OUT), exist_ok=True)
DUR = 52.0
REC = 2.5
N = int(DUR * SR)
mix = np.zeros((N, 2))
amb = np.zeros((N, 2))


def fade(x, a, b):
    """fade in over a seconds and out over b seconds"""
    n = len(x)
    e = np.ones(n)
    na, nb = int(a * SR), int(b * SR)
    if na:
        e[:na] = np.linspace(0, 1, na) ** 1.5
    if nb:
        e[-nb:] *= np.linspace(1, 0, nb) ** 1.5
    return x * (e[:, None] if x.ndim == 2 else e)


def seg(fn, t0, t1, gain, fi=1.0, fo=1.0):
    x = fn(t1 - t0)
    x = x if x.ndim == 2 else np.stack([x, x], 1)
    add(amb, fade(x[: int((t1 - t0) * SR)], fi, fo), t0, gain=gain)


# ---------------------------------------------------------------- recitation
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', REC_IN, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
rec = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
rec = fade(rec, 0.0, 0.12)
# the reverb tail: the last 1.6 s through a long, dark hall, wet only, ringing out after the cut
last = rec[-int(1.6 * SR):].mean(1)
pad = np.concatenate([last, np.zeros(int(3.5 * SR))])
wet = reverb(pad, dur=3.4, decay=1.7, mix=1.0, seed=23)
wet = wet[int(1.6 * SR) - int(0.05 * SR):]
wet = fade(wet, 0.05, 2.6) * 0.07
add(mix, rec, REC)
add(mix, wet, REC + len(rec) / SR - 0.05)

# ---------------------------------------------------------------- ambience (video time)
# 0 - 16.6: the old man's room before dawn, then first light: room tone, a clock, the first birds outside
room = lambda d: stft_filter_noise(d, lambda tt: 420, lambda tt: 0.8, lambda tt: 0.9, seed=2301) * 0.25  # noqa: E731
seg(lambda d: st(lambda dd, s_: room(dd), d, [2301, 2302]), 0.0, 33.8, 0.5, 1.2, 1.5)
for i in range(int(33)):
    add(amb, click(0.006, 3300 if i % 2 else 2850, 2303 + i, 0.35), 0.35 + i * 1.0, pan=0.45, gain=0.05)
seg(lambda d: st(lambda dd, s_: crickets(dd, s_, 4.4, 4800) * 0.25, d, [2310, 2311]), 0.0, 8.0, 0.14, 0.8, 3.0)
r = np.random.default_rng(2320)
for k in range(9):  # birds wake one by one as the window lightens
    add(amb, bird_song(['sparrow', 'bulbul', 'dove'][k % 3], int(r.integers(1e6))), 5.5 + k * 1.15 + r.uniform(0, 0.4), pan=r.uniform(-0.8, 0.8), gain=0.045 + 0.004 * k)
# 17 - 22.9: outside, the days racing by: wind rising and falling with each day, a low air whoosh
def days(d):
    t = t_axis(d)
    w = wind(d, 2330, 520, 1.0)
    return w * (0.55 + 0.45 * np.sin(2 * np.pi * t / 2.0 - 1.2) ** 2)
seg(lambda d: st(lambda dd, s_: days(dd), d, [2330, 2331]), 16.4, 23.4, 0.5, 0.8, 0.8)
r = np.random.default_rng(2335)
for k in range(10):
    add(amb, bird_song(['sparrow', 'bulbul'][k % 2], int(r.integers(1e6))), 16.8 + k * 0.6, pan=r.uniform(-0.9, 0.9), gain=0.03)
# 23.35 - 33.5: one day in the room, morning to dusk: daytime birds give way to crickets
seg(lambda d: st(lambda dd, s_: wind(dd, s_, 650, 0.6), d, [2340, 2341]), 23.0, 34.0, 0.18, 0.8, 1.2)
r = np.random.default_rng(2345)
for k in range(8):
    add(amb, bird_song(['sparrow', 'bulbul', 'dove'][k % 3], int(r.integers(1e6))), 23.6 + k * 0.95, pan=r.uniform(-0.8, 0.8), gain=0.04 * (1 - k / 10))
seg(lambda d: st(lambda dd, s_: crickets(dd, s_, 3.8, 4400) * 0.3, d, [2350, 2351]), 29.5, 47.5, 0.16, 3.0, 3.0)
# 34 - 38.4: the hourglass close: falling sand (fine high hiss with grain), the last grains thinning out
def sand(d):
    t = t_axis(d)
    flow = np.clip(1.0 - (t - (d - 1.8)) / 1.6, 0.0, 1.0)
    hiss = stft_filter_noise(d, lambda tt: 5200, lambda tt: 0.5, lambda tt: 1.0, seed=2360) * 0.35
    rr = np.random.default_rng(2361)
    grains = (rr.random(len(t)) < 0.004 * flow) * rr.uniform(-1, 1, len(t))
    return (hiss + hp(grains, 3) * 0.6) * flow
seg(lambda d: st(lambda dd, s_: sand(dd), d, [2360, 2362]), 33.8, 38.6, 0.22, 0.4, 0.3)
# 38.4 - 47.5: the empty room, then the grave under the frangipani at dusk: evening wind, a few far birds going home
seg(lambda d: st(lambda dd, s_: wind(dd, s_, 380, 1.0), d, [2370, 2371]), 38.2, 49.5, 0.32, 1.5, 3.0)
r = np.random.default_rng(2375)
for k in range(4):
    add(amb, bird_song('bulbul', int(r.integers(1e6))), 41.5 + k * 1.3, pan=r.uniform(-0.9, 0.9), gain=0.025)
# closing card: a soft low air swell (no tones), then silence
def swell(d):
    t = t_axis(d)
    return stft_filter_noise(d, lambda tt: 240 + 160 * tt / d, lambda tt: 0.6, lambda tt: np.sin(np.pi * tt / d) ** 2, seed=2380)
seg(lambda d: st(lambda dd, s_: swell(dd), d, [2380, 2381]), 46.6, 51.8, 0.35, 0.5, 0.5)

# the ambience sits well under the recitation; while a verse is recited it ducks a further 4 dB
duck = np.ones(N)
t = np.arange(N) / SR
for a, b in [(3.2, 16.4), (17.0, 22.9), (23.35, 33.5), (34.05, 45.8)]:
    duck = np.minimum(duck, 1 - 0.37 * np.clip(np.minimum(t - a + 0.4, b + 0.6 - t) / 0.4, 0, 1))
mix += amb * duck[:, None]
mix = mix[:N]
peak = np.abs(mix).max()
mix = mix / peak * 0.89
import wave
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes())
print('wrote', OUT, round(len(mix) / SR, 2), 's')
