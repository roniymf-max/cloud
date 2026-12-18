"""Original SFX for Sejarah Islam "Nabi Yunus — Doa dari Perut Ikan" (synthesised from noise and sine partials; no voices, no samples).
48 kHz stereo WAVs in public/audio/yunus/sfx/. Beds are loopable; hits are one-shots (levels are set in the scene)."""
import os, shutil
import numpy as np

HERE = os.path.dirname(__file__)
# reuse the helpers of #13 (which pull in #12, #11 and #10)
src13 = open(os.path.join(HERE, 'make_sfx13.py')).read().split('# ---------------------------------------------------------------- beds (loopable)')[0]
src13 = src13.replace("OUT = os.path.join(HERE, '..', 'public', 'audio', 'r13', 'sfx')", "OUT = os.path.join(HERE, '..', 'public', 'audio', 'yunus', 'sfx')")
G = {'__file__': os.path.join(HERE, 'make_sfx13.py')}
exec(src13, G)
for k in ['SR', 'write', 't_axis', 'reverb', 'stft_filter_noise', 'bell', 'place', 'noise', 'lp', 'hp', 'click', 'loopable', 'whoosh', 'boom',
          'paper', 'heartbeat', 'step', 'st', 'drone', 'pad', 'to_st', 'add', 'chirp', 'bird_song', 'murmur', 'scuffs', 'wind', 'crickets']:
    globals()[k] = G[k]
G12 = G['g']
crackle = G12['crackle']
thunder = G12['thunder']
rain_texture = G12['g']['rain_texture'] if 'rain_texture' not in G12 else G12['rain_texture']
OUT = os.path.join(HERE, '..', 'public', 'audio', 'yunus', 'sfx')
os.makedirs(OUT, exist_ok=True)


def W(name, x):
    write.__globals__['OUT'] = OUT
    write(name + '.wav', x)


def cloth(d, seed):
    return stft_filter_noise(d, lambda tt: 1800 + 900 * np.sin(tt * 9), lambda tt: 0.7, lambda tt: np.sin(np.pi * tt / d) ** 1.5, seed=seed)


# ---------------------------------------------------------------- sea sources
def waves(d, seed, period=7.0, size=1.0, bright=1500):
    """surf: swells of filtered noise, each with a breaking hiss and a long draw-back"""
    t = t_axis(d)
    r = np.random.default_rng(seed)
    out = stft_filter_noise(d, lambda tt: 300, lambda tt: 0.9, lambda tt: 0.5, seed=seed) * 0.3 * size
    at = r.uniform(0, period * 0.5)
    while at < d:
        p = period * r.uniform(0.8, 1.2)
        L = min(p * 1.1, d - at)
        if L > 1.0:
            sw = stft_filter_noise(L, lambda tt: bright * (0.5 + 0.8 * np.exp(-((tt - 0.25 * L) / (0.18 * L)) ** 2)), lambda tt: 0.8,
                                   lambda tt: np.minimum(1, tt / (0.25 * L)) ** 2 * np.exp(-np.maximum(0, tt - 0.25 * L) / (0.35 * L)), seed=int(r.integers(1e6)))
            place(out, sw * size * r.uniform(0.7, 1.0), at)
        at += p
    return out


def gull(seed):
    r = np.random.default_rng(seed)
    out = np.zeros(int(1.6 * SR))
    tt = 0.0
    for i in range(int(r.integers(2, 5))):
        d = r.uniform(0.18, 0.32)
        t = t_axis(d)
        f0 = r.uniform(1400, 1900)
        f = f0 * (1.25 - 0.45 * t / d)
        ph = 2 * np.pi * np.cumsum(f) / SR
        x = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph)) * np.sin(np.pi * t / d) ** 1.2
        place(out, x * (0.9 - i * 0.12), tt)
        tt += d + r.uniform(0.05, 0.12)
    return lp(out, 2)


def creak(d, seed, f0=180, amt=1.0):
    t = t_axis(d)
    r = np.random.default_rng(seed)
    f = f0 * (1 + 0.35 * np.sin(2 * np.pi * r.uniform(0.6, 1.2) * t + r.uniform(0, 6)))
    rough = 0.55 + 0.45 * np.sign(np.sin(2 * np.pi * np.cumsum(f * 0.18) / SR))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * rough * np.sin(np.pi * t / d) ** 2
    return lp(x, 3) * 0.3 * amt


def bubble(seed, f0=None):
    r = np.random.default_rng(seed)
    d = r.uniform(0.04, 0.12)
    t = t_axis(d)
    f0 = f0 or r.uniform(400, 1400)
    f = f0 * (1 + 2.5 * t / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 30) * np.minimum(1, t / 0.003)


def bubbles_n(d, seed, n):
    out = np.zeros(int(d * SR))
    r = np.random.default_rng(seed)
    for _ in range(n):
        place(out, bubble(int(r.integers(1e6))) * r.uniform(0.1, 0.5), r.uniform(0, d - 0.15))
    return out


def moan(d, f0, f1, seed, harm=(1, 0.5, 0.25, 0.12)):
    """a whale's long tonal call: slow glide with a little vibrato and formant-like harmonics (an animal sound, not a voice)"""
    t = t_axis(d)
    k = t / d
    f = f0 + (f1 - f0) * (0.5 - 0.5 * np.cos(np.pi * k)) + f0 * 0.015 * np.sin(2 * np.pi * 5 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(a * np.sin((i + 1) * ph) for i, a in enumerate(harm))
    e = np.sin(np.pi * k) ** 1.4
    return lp(x * e, 3) * 0.4


def under_filter(x, k=10):
    return lp(x, k)


# ---------------------------------------------------------------- beds (loopable)
def bed_river():
    d = 16.0
    x = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 900 + 300 * np.sin(tt * 0.8 + s), lambda tt: 0.7, lambda tt: 0.8 + 0.2 * np.sin(tt * 1.3 + s), seed=s) * 0.6, d + 1, [7001, 7002])
    x += st(lambda dd, s: wind(dd, s, 450, 0.3), d + 1, [7003, 7004])
    r = np.random.default_rng(7005)
    for _ in range(40):
        add(x, bell(r.uniform(300, 900), 0.12, decay=30) * 0.03, r.uniform(0, d), pan=r.uniform(-0.8, 0.8))
    for _ in range(10):
        add(x, bird_song(['bulbul', 'dove'][int(r.integers(2))], int(r.integers(1e6))) * 0.06, r.uniform(0, d - 1.6), pan=r.uniform(-0.9, 0.9))
    return loopable(x[: int(d * SR)])


def bed_market():
    d = 20.0
    x = st(lambda dd, s: murmur(dd, s, 0.9), d + 1, [7011, 7012])
    x += st(lambda dd, s: scuffs(dd, s, 80) * 0.5, d + 1, [7013, 7014])
    r = np.random.default_rng(7015)
    for _ in range(16):  # pots, scale pans and copper ware being set down
        add(x, bell(r.uniform(700, 2400), 0.5, decay=r.uniform(8, 16)) * 0.035, r.uniform(0, d - 0.6), pan=r.uniform(-0.8, 0.8))
    for _ in range(4):  # a cart wheel
        add(x, creak(1.6, int(r.integers(1e6)), r.uniform(150, 260)) * 0.35, r.uniform(0, d - 1.7), pan=r.uniform(-0.7, 0.7))
    for _ in range(6):
        add(x, bird_song('sparrow', int(r.integers(1e6))) * 0.05, r.uniform(0, d - 1.6), pan=r.uniform(-0.9, 0.9))
    return loopable(x[: int(d * SR)])


def bed_wind_dusk():
    d = 18.0
    x = st(lambda dd, s: wind(dd, s, 360, 0.55), d + 1, [7021, 7022])
    x += st(lambda dd, s: crickets(dd, s, 3.4, 4200) * 0.02, d + 1, [7023, 7024])
    r = np.random.default_rng(7025)
    for _ in range(3):
        add(x, thunder(False, int(r.integers(1e6))) * 0.08, r.uniform(0, d - 6.5), pan=r.uniform(-0.6, 0.6))
    return loopable(x[: int(d * SR)])


def bed_doom():
    d = 16.0
    x = st(lambda dd, s: wind(dd, s, 260, 0.9), d + 1, [7031, 7032])
    dr = drone(d + 2, 41, 7033, dark=12)[: int((d + 1) * SR)]
    x += (dr if dr.ndim == 2 else to_st(dr)) * 0.5
    r = np.random.default_rng(7034)
    for _ in range(5):
        add(x, thunder(False, int(r.integers(1e6))) * 0.15, r.uniform(0, d - 6.5), pan=r.uniform(-0.7, 0.7))
    # sand hissing over the walls
    x += st(lambda dd, s: stft_filter_noise(dd, lambda tt: 4200, lambda tt: 0.6, lambda tt: 0.5 + 0.5 * np.sin(tt * 0.7 + s) ** 2, seed=s) * 0.12, d + 1, [7035, 7036])
    return loopable(x[: int(d * SR)])


def bed_relief():
    d = 16.0
    x = st(lambda dd, s: wind(dd, s, 700, 0.25), d + 1, [7041, 7042])
    r = np.random.default_rng(7043)
    for _ in range(16):
        add(x, bird_song(['sparrow', 'bulbul', 'dove'][int(r.integers(3))], int(r.integers(1e6))) * 0.08, r.uniform(0, d - 1.6), pan=r.uniform(-0.9, 0.9))
    x += st(lambda dd, s: murmur(dd, s, 0.18), d + 1, [7044, 7045])
    return loopable(x[: int(d * SR)])


def bed_harbor():
    d = 18.0
    x = st(lambda dd, s: waves(dd, s, 5.0, 0.4, 900), d + 1, [7051, 7052])
    x += st(lambda dd, s: murmur(dd, s, 0.35), d + 1, [7053, 7054])
    r = np.random.default_rng(7055)
    for _ in range(6):
        add(x, gull(int(r.integers(1e6))) * 0.07, r.uniform(0, d - 1.6), pan=r.uniform(-0.9, 0.9))
    for _ in range(5):
        add(x, creak(2.0, int(r.integers(1e6)), r.uniform(120, 200)) * 0.4, r.uniform(0, d - 2.1), pan=r.uniform(-0.6, 0.6))
    for _ in range(10):  # water slapping the quay
        add(x, lp(noise(int(0.2 * SR), int(r.integers(1e6))), 8) * np.exp(-np.arange(int(0.2 * SR)) / SR * 25) * 0.12, r.uniform(0, d - 0.3), pan=r.uniform(-0.5, 0.5))
    return loopable(x[: int(d * SR)])


def bed_storm():
    d = 16.0
    x = st(lambda dd, s: waves(dd, s, 3.2, 1.2, 1100), d + 1, [7061, 7062])
    x += st(lambda dd, s: wind(dd, s, 650, 1.1), d + 1, [7063, 7064])
    rain = rain_texture(d + 1, 7065, density=600, bright=5000, body=0.8)
    x += rain * 0.6
    r = np.random.default_rng(7066)
    for _ in range(8):  # the hull and mast groaning
        add(x, creak(r.uniform(1.4, 2.6), int(r.integers(1e6)), r.uniform(90, 160)) * 0.6, r.uniform(0, d - 2.7), pan=r.uniform(-0.6, 0.6))
    for _ in range(6):  # the sail cracking in gusts
        n = int(0.25 * SR)
        tt = np.arange(n) / SR
        add(x, hp(noise(n, int(r.integers(1e6))), 3) * np.exp(-tt * 18) * 0.25, r.uniform(0, d - 0.3), pan=r.uniform(-0.5, 0.5))
    return loopable(x[: int(d * SR)])


def bed_under():
    d = 16.0
    x = st(lambda dd, s: stft_filter_noise(dd, lambda tt: 160 + 40 * np.sin(tt * 0.4 + s), lambda tt: 0.9, lambda tt: 0.7 + 0.3 * np.sin(tt * 0.3 + s) ** 2, seed=s), d + 1, [7071, 7072])
    x += st(lambda dd, s: bubbles_n(dd, s, 30) * 0.4, d + 1, [7073, 7074])
    dr = drone(d + 2, 36.7, 7075, dark=14)[: int((d + 1) * SR)]
    x += (dr if dr.ndim == 2 else to_st(dr)) * 0.35
    return loopable(x[: int(d * SR)])


def bed_belly():
    d = 16.0
    dr = drone(d + 2, 32.7, 7081, dark=16)[: int((d + 1) * SR)]
    x = (dr if dr.ndim == 2 else to_st(dr)) * 0.6
    x += st(lambda dd, s: stft_filter_noise(dd, lambda tt: 120, lambda tt: 0.9, lambda tt: 0.6 + 0.4 * np.sin(tt * 0.25 + s) ** 2, seed=s) * 0.6, d + 1, [7082, 7083])
    # the slow heartbeat of the great fish, about 16 beats a minute, very deep
    beat = np.zeros(int((d + 1) * SR))
    for i in range(int(d / 3.75) + 1):
        place(beat, lp(heartbeat(1, 0.9), 3) * 0.7, 0.4 + i * 3.75)
    x += to_st(beat) * 0.8
    r = np.random.default_rng(7084)
    for _ in range(14):  # wet gurgles
        add(x, lp(bubble(int(r.integers(1e6)), r.uniform(120, 300)), 3) * 0.25, r.uniform(0, d - 0.2), pan=r.uniform(-0.6, 0.6))
    return loopable(x[: int(d * SR)])


def bed_shore():
    d = 18.0
    x = st(lambda dd, s: waves(dd, s, 6.5, 0.7, 1600), d + 1, [7091, 7092])
    x += st(lambda dd, s: wind(dd, s, 800, 0.2), d + 1, [7093, 7094])
    r = np.random.default_rng(7095)
    for _ in range(5):
        add(x, gull(int(r.integers(1e6))) * 0.05, r.uniform(0, d - 1.6), pan=r.uniform(-0.9, 0.9))
    for _ in range(8):
        add(x, bird_song('sparrow', int(r.integers(1e6))) * 0.035, r.uniform(0, d - 1.6), pan=r.uniform(-0.9, 0.9))
    return loopable(x[: int(d * SR)])


def bed_morning_city():
    d = 18.0
    x = st(lambda dd, s: murmur(dd, s, 0.45), d + 1, [7101, 7102])
    x += st(lambda dd, s: wind(dd, s, 650, 0.2), d + 1, [7103, 7104])
    r = np.random.default_rng(7105)
    for _ in range(16):
        add(x, bird_song(['sparrow', 'bulbul', 'dove'][int(r.integers(3))], int(r.integers(1e6))) * 0.07, r.uniform(0, d - 1.6), pan=r.uniform(-0.9, 0.9))
    return loopable(x[: int(d * SR)])


def bed_sea_evening():
    d = 18.0
    x = st(lambda dd, s: waves(dd, s, 8.0, 0.55, 1000), d + 1, [7111, 7112])
    x += st(lambda dd, s: wind(dd, s, 420, 0.3), d + 1, [7113, 7114])
    r = np.random.default_rng(7115)
    for _ in range(3):
        add(x, gull(int(r.integers(1e6))) * 0.04, r.uniform(0, d - 1.6), pan=r.uniform(-0.9, 0.9))
    return loopable(x[: int(d * SR)])


def bed_rain_room():
    # rain on a tin roof of a stilt house over the water, drips at the eave, waves under the floor
    d = 16.0
    x = rain_texture(d + 1, 7121, density=420, bright=3800, body=1.0, drops_amp=1.0) * 0.7
    r = np.random.default_rng(7122)
    tin = np.zeros(int((d + 1) * SR))
    for _ in range(int(d * 35)):
        place(tin, bell(r.uniform(1800, 4200), 0.08, decay=40) * r.uniform(0.01, 0.05), r.uniform(0, d))
    x += to_st(tin)
    for i in range(int(d / 0.9)):  # an eave drip into a puddle, steady
        add(x, bubble(7123 + i, 900) * 0.12, 0.3 + i * 0.9 + r.uniform(-0.05, 0.05), pan=0.5)
    x += st(lambda dd, s: lp(waves(dd, s, 5.5, 0.3, 700), 4), d + 1, [7124, 7125])
    return loopable(x[: int(d * SR)])


def bed_dawn_sea():
    d = 18.0
    x = st(lambda dd, s: waves(dd, s, 7.5, 0.35, 1200), d + 1, [7131, 7132])
    x += st(lambda dd, s: wind(dd, s, 700, 0.2), d + 1, [7133, 7134])
    r = np.random.default_rng(7135)
    for _ in range(14):
        add(x, bird_song(['sparrow', 'bulbul', 'dove'][int(r.integers(3))], int(r.integers(1e6))) * 0.07, r.uniform(0, d - 1.6), pan=r.uniform(-0.9, 0.9))
    for _ in range(3):
        add(x, gull(int(r.integers(1e6))) * 0.04, r.uniform(0, d - 1.6), pan=r.uniform(-0.9, 0.9))
    return loopable(x[: int(d * SR)])


# ---------------------------------------------------------------- one-shots
def birds_far():
    out = np.zeros(int(4.0 * SR))
    for i in range(7):
        place(out, bird_song(['bulbul', 'dove'][i % 2], 7201 + i) * 0.6, i * 0.5)
    return reverb(out, dur=1.6, decay=3, mix=0.35)


def crowd_swell():
    d = 4.0
    x = st(lambda dd, s: murmur(dd, s, 1.0), d, [7211, 7212])
    e = np.sin(np.pi * t_axis(d) / d) ** 1.2
    return x * e[:, None]


def fire_crackle():
    d = 4.0
    x = np.stack([crackle(d, 7221), crackle(d, 7222)], 1)
    e = np.minimum(1, t_axis(d) / 0.3) * np.minimum(1, (d - t_axis(d)) / 1.2)
    return x * e[:, None] * 0.7


def gong_low():
    # a temple gong of the idol house: dark, inharmonic
    d = 5.0
    t = t_axis(d)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * dk) for f, a, dk in [(73, 1.0, 0.8), (118, 0.6, 1.1), (171, 0.4, 1.5), (233, 0.25, 2.0), (311, 0.15, 2.6)])
    x *= np.minimum(1, t / 0.01) * (1 + 0.15 * np.sin(2 * np.pi * 3.2 * t))
    return reverb(x * 0.4, dur=3.0, decay=2.0, mix=0.4)


def swell_soft():
    d = 3.2
    t = t_axis(d)
    x = stft_filter_noise(d, lambda tt: 600 + 2400 * (tt / d) ** 2, lambda tt: 0.5, lambda tt: np.sin(np.pi * tt / d * 0.9) ** 2, seed=7231) * 0.5
    x += sum(np.sin(2 * np.pi * f * t) for f in (293.66, 440.0, 587.33)) * np.sin(np.pi * t / d * 0.9) ** 3 * 0.08
    return reverb(x, dur=2.4, decay=2.5, mix=0.5)


def reveal():
    d = 4.0
    t = t_axis(d)
    x = whoosh(1.6, 7241, 300, 4000)[: int(1.6 * SR)] * 0.4
    out = np.zeros(len(t))
    place(out, x, 0.0)
    out += sum(np.sin(2 * np.pi * f * t) / (i + 1) for i, f in enumerate((220.0, 329.63, 440.0, 659.25))) * np.minimum(1, t / 0.8) * np.exp(-t * 0.7) * 0.12
    return reverb(out, dur=2.6, decay=2.2, mix=0.5)


def murmur_mock():
    # the crowd's dismissive stir: murmur that flares and scatters (no words, no laughter)
    d = 4.5
    x = st(lambda dd, s: murmur(dd, s, 1.1), d, [7251, 7252])
    t = t_axis(d)
    e = np.minimum(1, t / 0.4) * (0.7 + 0.3 * np.abs(np.sin(t * 5.5))) * np.exp(-t * 0.35)
    x = x * e[:, None]
    x += st(lambda dd, s: scuffs(dd, s, 25) * 0.4, d, [7253, 7254])
    return x


def wind_gust():
    d = 4.0
    x = stft_filter_noise(d, lambda tt: 400 + 1300 * np.sin(np.pi * tt / d), lambda tt: 0.85, lambda tt: np.sin(np.pi * tt / d) ** 2, seed=7261)
    return st(lambda dd, s_: x * (1 if s_ % 2 else 0.8), d, [1, 2])


def thunder_far():
    return thunder(False, 7271) * 0.8


def thunder_near():
    return thunder(True, 7281)


def steps_sand():
    out = np.zeros(int(4.0 * SR))
    r = np.random.default_rng(7291)
    for i in range(6):
        n = int(0.25 * SR)
        tt = np.arange(n) / SR
        crunch = lp(hp(noise(n, int(r.integers(1e6))), 3), 2) * np.exp(-tt * 14) * 0.5 + np.sin(2 * np.pi * 70 * tt) * np.exp(-tt * 30) * 0.3
        place(out, crunch * (0.8 + 0.2 * (i % 2)), 0.1 + i * 0.62)
    return reverb(out, dur=0.8, decay=6, mix=0.15)


def crowd_fear():
    d = 5.0
    x = st(lambda dd, s: murmur(dd, s, 1.3), d, [7301, 7302])
    x += st(lambda dd, s: scuffs(dd, s, 60) * 0.6, d, [7303, 7304])
    t = t_axis(d)
    e = np.minimum(1, t / 0.25) * np.exp(-t * 0.25)
    return x * e[:, None]


def crowd_pray():
    # a field of people kneeling: cloth, knees on dust, a low hush
    d = 6.0
    x = st(lambda dd, s: murmur(dd, s, 0.35), d, [7311, 7312])
    r = np.random.default_rng(7313)
    for _ in range(40):
        add(x, cloth(r.uniform(0.4, 0.8), int(r.integers(1e6))) * 0.1, r.uniform(0, d - 0.9), pan=r.uniform(-0.9, 0.9))
    e = np.sin(np.pi * t_axis(d) / d) ** 0.8
    return x * e[:, None]


def rise_light():
    d = 4.0
    t = t_axis(d)
    x = stft_filter_noise(d, lambda tt: 300 * (10 ** (tt / d)), lambda tt: 0.5, lambda tt: (tt / d) ** 1.6 * np.minimum(1, (d - tt) / 0.6), seed=7321) * 0.5
    x += sum(np.sin(2 * np.pi * f * t) / (i + 1) for i, f in enumerate((196.0, 293.66, 392.0, 587.33))) * (t / d) ** 2 * np.minimum(1, (d - t) / 0.8) * 0.2
    return reverb(x, dur=2.8, decay=2.2, mix=0.5)


def air_pad():
    d = 6.0
    p = pad(d, [146.83, 220.0, 293.66, 369.99], seed=7331, bright=0.6)
    return p * 0.6


def ropes_creak():
    out = np.zeros(int(3.0 * SR))
    for i in range(3):
        place(out, creak(0.9, 7341 + i, 220 + 40 * i), i * 0.8)
    return reverb(out, dur=1.0, decay=4, mix=0.3)


def gulls():
    out = np.zeros(int(3.5 * SR))
    for i in range(4):
        place(out, gull(7351 + i) * (0.8 - 0.1 * i), i * 0.6)
    return reverb(out, dur=1.4, decay=3, mix=0.35)


def wave_hit():
    d = 3.0
    t = t_axis(d)
    body = stft_filter_noise(d, lambda tt: 300 + 2500 * np.exp(-tt * 3), lambda tt: 0.9, lambda tt: np.minimum(1, tt / 0.05) * np.exp(-tt * 1.4), seed=7361)
    thud = np.sin(2 * np.pi * 55 * t) * np.exp(-t * 6) * 0.8
    x = body + thud
    return reverb(x, dur=1.6, decay=2.5, mix=0.3)


def wood_creak():
    return reverb(creak(2.4, 7371, 110, 1.4), dur=1.2, decay=3, mix=0.3)


def lots_rattle():
    # wooden lots shaken in a jar, then one drawn out
    out = np.zeros(int(2.6 * SR))
    r = np.random.default_rng(7381)
    for _ in range(40):
        place(out, click(0.012, r.uniform(900, 1800), int(r.integers(1e6)), 0.6) * r.uniform(0.2, 0.6), r.uniform(0, 1.4))
    place(out, click(0.02, 700, 7382, 0.8) * 0.8, 1.9)
    return reverb(out, dur=0.7, decay=6, mix=0.25)


def splash_big():
    d = 3.0
    t = t_axis(d)
    hit = stft_filter_noise(d, lambda tt: 2500 * np.exp(-tt * 2) + 400, lambda tt: 1.0, lambda tt: np.minimum(1, tt / 0.01) * np.exp(-tt * 2.5), seed=7391) * 1.4
    thud = np.sin(2 * np.pi * 60 * t) * np.exp(-t * 9)
    out = hit + thud
    place(out, under_filter(bubbles_n(1.8, 7392, 60), 4) * 0.8, 0.35)
    return reverb(out, dur=1.5, decay=3, mix=0.3)


def bubbles():
    d = 3.0
    x = st(lambda dd, s: bubbles_n(dd, s, 70), d, [7401, 7402])
    e = np.exp(-t_axis(d) * 0.8)
    return x * e[:, None] * 0.8


def whale_low():
    x = moan(4.0, 70, 52, 7411)
    return reverb(x, dur=3.5, decay=1.4, mix=0.6)


def whale_call():
    out = np.zeros(int(6.5 * SR))
    place(out, moan(2.6, 180, 320, 7421), 0.0)
    place(out, moan(2.2, 300, 140, 7422) * 0.8, 2.4)
    return reverb(out, dur=4.0, decay=1.2, mix=0.65)


def swallow():
    # the great mouth closing: a deep rush of water, then the hush
    d = 3.0
    t = t_axis(d)
    rush = stft_filter_noise(d, lambda tt: 200 + 900 * np.exp(-tt * 1.5), lambda tt: 0.9, lambda tt: np.minimum(1, tt / 0.3) * np.exp(-tt * 1.6), seed=7431) * 1.2
    thump = np.zeros(len(t))
    place(thump, np.sin(2 * np.pi * 42 * t_axis(1.0)) * np.exp(-t_axis(1.0) * 5) * 1.2, 0.55)
    return reverb(under_filter(rush, 6) + thump, dur=2.5, decay=1.5, mix=0.5)


def heartbeat_slow():
    return lp(heartbeat(2, 1.8), 3) * 1.2


def breach():
    # the back of the fish breaking the surface, water pouring off
    d = 5.0
    t = t_axis(d)
    rise = stft_filter_noise(d, lambda tt: 500 + 1500 * np.sin(np.pi * np.minimum(1, tt / 2.0)), lambda tt: 0.9,
                             lambda tt: np.minimum(1, tt / 1.2) ** 2 * np.exp(-np.maximum(0, tt - 1.4) * 0.9), seed=7441)
    pour = stft_filter_noise(d, lambda tt: 3200, lambda tt: 0.6, lambda tt: np.maximum(0, np.minimum(1, (tt - 1.2) / 0.3)) * np.exp(-np.maximum(0, tt - 1.5) * 0.8), seed=7442) * 0.6
    return reverb(rise + pour, dur=2.0, decay=2.4, mix=0.35)


def wave_wash():
    d = 4.0
    return waves(d, 7451, 4.5, 1.0, 1800) * np.sin(np.pi * t_axis(d) / d) ** 0.5


def grow_shimmer():
    # the gourd vine growing: soft rising rustle and small bright ticks (leaves opening)
    d = 4.5
    t = t_axis(d)
    rustle = stft_filter_noise(d, lambda tt: 2000 + 2500 * tt / d, lambda tt: 0.6, lambda tt: np.sin(np.pi * tt / d) ** 1.2, seed=7461) * 0.35
    out = rustle.copy()
    r = np.random.default_rng(7462)
    for i in range(24):
        place(out, bell(r.uniform(1800, 3600), 0.4, decay=12) * 0.05, 0.2 + i * 0.17 + r.uniform(-0.03, 0.03))
    out += sum(np.sin(2 * np.pi * f * t) / (i + 1) for i, f in enumerate((293.66, 440.0, 587.33))) * np.sin(np.pi * t / d) ** 2 * 0.06
    return reverb(out, dur=2.0, decay=3, mix=0.45)


def crowd_welcome():
    d = 6.0
    x = st(lambda dd, s: murmur(dd, s, 1.1), d, [7471, 7472])
    x += st(lambda dd, s: scuffs(dd, s, 50) * 0.5, d, [7473, 7474])
    r = np.random.default_rng(7475)
    for _ in range(4):  # a daf struck in welcome, far off (a frame drum, rhythm only)
        for k in range(4):
            n = int(0.25 * SR)
            tt = np.arange(n) / SR
            hit = (np.sin(2 * np.pi * 95 * tt) * np.exp(-tt * 18) + lp(noise(n, int(r.integers(1e6))), 3) * np.exp(-tt * 30) * 0.4) * (0.9 if k % 2 == 0 else 0.5)
            add(x, hit * 0.12, 0.6 + _ * 1.3 + k * 0.3, pan=0.3)
    e = np.minimum(1, t_axis(d) / 0.8) * np.minimum(1, (d - t_axis(d)) / 1.5)
    return x * e[:, None]


def phone_buzz():
    out = np.zeros(int(1.4 * SR))
    for i in range(2):
        tt = t_axis(0.35)
        place(out, lp(np.sign(np.sin(2 * np.pi * 150 * tt)), 6) * 0.3 * np.sin(np.pi * tt / 0.35) ** 0.3, i * 0.5)
    # rattling on the wooden table
    r = np.random.default_rng(7481)
    for _ in range(30):
        place(out, click(0.004, 900, int(r.integers(1e6)), 0.6) * 0.15, r.uniform(0, 0.85))
    return out


def paper_handle():
    return reverb(paper(1.2, 7491) * 0.8, dur=0.5, decay=8, mix=0.15)


def cloth_rise():
    return cloth(1.2, 7501) * 0.7


def door_wood():
    d = 1.6
    t = t_axis(d)
    f = 240 + 120 * np.sin(2 * np.pi * 1.4 * t)
    cr = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 37 * t))) * np.sin(np.pi * t / d) ** 2 * 0.25
    return reverb(lp(cr, 3), dur=1.4, decay=3, mix=0.4)


def steps_wood():
    out = np.zeros(int(3.4 * SR))
    for i in range(5):
        n = int(0.2 * SR)
        tt = np.arange(n) / SR
        knock = np.sin(2 * np.pi * 110 * tt) * np.exp(-tt * 30) + lp(noise(n, 7511 + i), 4) * np.exp(-tt * 40) * 0.4
        place(out, knock * 0.6, 0.1 + i * 0.6)
        place(out, creak(0.3, 7520 + i, 300) * 0.3, 0.14 + i * 0.6)
    return reverb(out, dur=0.7, decay=5, mix=0.25)


def rise_dawn():
    d = 3.0
    t = t_axis(d)
    x = stft_filter_noise(d, lambda tt: 300 * (8 ** (tt / d)), lambda tt: 0.5, lambda tt: (tt / d) ** 1.8, seed=7531) * 0.6
    x += sum(np.sin(2 * np.pi * f * t) / (i + 1) for i, f in enumerate((174.61, 261.63, 349.23))) * (t / d) ** 2.5 * 0.2
    return reverb(x, dur=2.2, decay=2.6, mix=0.45)


# ---------------------------------------------------------------- write
JOBS = [
    ('bed_river', bed_river), ('bed_market', bed_market), ('bed_wind_dusk', bed_wind_dusk), ('bed_doom', bed_doom), ('bed_relief', bed_relief),
    ('bed_harbor', bed_harbor), ('bed_storm', bed_storm), ('bed_under', bed_under), ('bed_belly', bed_belly), ('bed_shore', bed_shore),
    ('bed_morning_city', bed_morning_city), ('bed_sea_evening', bed_sea_evening), ('bed_rain_room', bed_rain_room), ('bed_dawn_sea', bed_dawn_sea),
    ('birds_far', birds_far), ('crowd_swell', crowd_swell), ('fire_crackle', fire_crackle), ('gong_low', gong_low), ('swell_soft', swell_soft),
    ('reveal', reveal), ('murmur_mock', murmur_mock), ('wind_gust', wind_gust), ('thunder_far', thunder_far), ('thunder', thunder_near),
    ('steps_sand', steps_sand), ('crowd_fear', crowd_fear), ('crowd_pray', crowd_pray), ('rise_light', rise_light), ('air_pad', air_pad),
    ('ropes_creak', ropes_creak), ('gulls', gulls), ('wave_hit', wave_hit), ('wood_creak', wood_creak), ('lots_rattle', lots_rattle),
    ('heartbeat', lambda: heartbeat(3, 0.8)), ('splash_big', splash_big), ('bubbles', bubbles), ('whale_low', whale_low), ('swallow', swallow),
    ('heartbeat_slow', heartbeat_slow), ('whale_call', whale_call), ('breach', breach), ('wave_wash', wave_wash), ('grow_shimmer', grow_shimmer),
    ('crowd_welcome', crowd_welcome), ('phone_buzz', phone_buzz), ('paper_handle', paper_handle), ('cloth_rise', cloth_rise), ('door_wood', door_wood),
    ('steps_wood', steps_wood), ('rise_dawn', rise_dawn),
]
import sys
only = set(sys.argv[1:])
for name, fn in JOBS:
    if only and name not in only:
        continue
    W(name, fn())
    print(name, flush=True)
SFX9 = os.path.join(HERE, '..', 'public', 'audio', 'sfx')
for n in ['title', 'ayat', 'logo']:
    shutil.copy(os.path.join(SFX9, n + '.wav'), os.path.join(OUT, n + '.wav'))
print('ok')
