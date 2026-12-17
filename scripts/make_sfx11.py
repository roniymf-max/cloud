"""Original SFX for Renungan #11 (synthesised from noise and sine partials; no music, no voices).
48 kHz stereo WAVs in public/audio/sfx11/."""
import os, shutil
import numpy as np

HERE = os.path.dirname(__file__)
# reuse the #10 helpers (everything before its write section)
src10 = open(os.path.join(HERE, 'make_sfx10.py')).read().split('# --- write')[0]
g = {'__file__': os.path.join(HERE, 'make_sfx10.py')}
exec(src10, g)
for k in ['SR', 'write', 't_axis', 'reverb', 'stft_filter_noise', 'bell', 'place', 'smooth_env', 'noise', 'lp', 'hp', 'click', 'taps', 'stereo',
          'loopable', 'whoosh', 'boom', 'impact', 'crash_zoom', 'heartbeat', 'drone', 'bubble_pop', 'send', 'vibrate', 'paper', 'sparkle']:
    globals()[k] = g[k]
OUT = os.path.join(HERE, '..', 'public', 'audio', 'sfx11')
os.makedirs(OUT, exist_ok=True)


def W(name, x):
    write.__globals__['OUT'] = OUT
    write(name + '.wav', x)


R = np.random.default_rng(11)


# --- rain ----------------------------------------------------------------------
def rain_texture(d, seed, density=900, bright=5500, body=0.7, drops_amp=0.5):
    """steady hiss + many small drop ticks, stereo"""
    chans = []
    for ch in range(2):
        hiss = stft_filter_noise(d, lambda tt: bright, lambda tt: 0.9, lambda tt: 1.0, seed=seed + ch)
        low = stft_filter_noise(d, lambda tt: 600, lambda tt: 0.7, lambda tt: 1.0, seed=seed + 10 + ch) * body
        x = hiss + low
        r = np.random.default_rng(seed + 20 + ch)
        n = int(d * density)
        for _ in range(n):
            at = r.uniform(0, d - 0.02)
            c = click(0.01, r.uniform(2500, 7000), seed=int(r.integers(1e6)), body=0.2) * r.uniform(0.05, 0.3) * drops_amp
            place(x, c, at)
        chans.append(x)
    return np.stack(chans, 1)


def bed_rain_room():
    # heard through the window: darker, with drops on the glass
    d = 14.0
    x = rain_texture(d + 1, 600, density=140, bright=2600, body=1.0, drops_amp=1.4)
    x = np.stack([lp(x[:, 0], 6), lp(x[:, 1], 6)], 1)
    return loopable(x[: int(d * SR)])


def bed_rain_out():
    d = 14.0
    x = rain_texture(d + 1, 610, density=500, bright=5200, body=0.8)
    return loopable(x[: int(d * SR)])


def bed_teras():
    # rain on the yard + a gutter stream + drips on a tin roof edge
    d = 14.0
    x = rain_texture(d + 1, 620, density=400, bright=4600, body=0.9)
    gutter = stft_filter_noise(d + 1, lambda tt: 900 + 200 * np.sin(tt * 3), lambda tt: 0.4, lambda tt: 1.0, seed=625) * 0.5
    x[:, 0] += gutter * 0.6
    x[:, 1] += gutter
    r = np.random.default_rng(626)
    for _ in range(60):
        at = r.uniform(0, d)
        n = int(0.06 * SR)
        t = np.arange(n) / SR
        ping = np.sin(2 * np.pi * r.uniform(1800, 2600) * t) * np.exp(-t * 60) * 0.25
        place(x[:, int(r.integers(2))], ping, at)
    return loopable(x[: int(d * SR)])


def bed_city():
    # after the rain: distant traffic wash, a far motorbike, wet tyres
    d = 14.0
    wash = np.stack([stft_filter_noise(d + 1, lambda tt: 350, lambda tt: 0.8, lambda tt: 1.0, seed=630 + c) for c in range(2)], 1)
    hiss = np.stack([stft_filter_noise(d + 1, lambda tt: 3000, lambda tt: 0.6, lambda tt: 1.0, seed=640 + c) for c in range(2)], 1) * 0.25
    x = wash + hiss
    t = t_axis(d + 1)
    tyre = stft_filter_noise(d + 1, lambda tt: 1200, lambda tt: 0.5, lambda tt: np.exp(-((tt - 6) / 1.5) ** 2), seed=650) * 0.8
    x[:, 0] += tyre * np.clip((t - 4) / 4, 0, 1)
    x[:, 1] += tyre * np.clip((8 - t) / 4, 0, 1)
    return loopable(x[: int(d * SR)])


def bed_office():
    d = 12.0
    hum = np.stack([stft_filter_noise(d + 1, lambda tt: 220, lambda tt: 0.5, lambda tt: 1.0, seed=660 + c) for c in range(2)], 1)
    t = t_axis(d + 1)
    mains = (np.sin(2 * np.pi * 100 * t) * 0.03)[:, None]
    return loopable((hum + mains)[: int(d * SR)])


def bed_void():
    d = 14.0
    x = drone(d + 2, 44, 670, dark=14)[: int(d * SR)]
    return loopable(x * 0.8)


# --- phone -----------------------------------------------------------------------
def notif():
    out = np.zeros(int(1.0 * SR))
    place(out, bell(1567.98, 0.7, decay=7), 0.0)
    place(out, bell(2093.0, 0.7, decay=7) * 0.7, 0.085)
    return reverb(out, dur=0.7, decay=6, mix=0.22)


def pop_dry():
    out = np.zeros(int(0.5 * SR))
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    f = 500 + 900 * np.exp(-t * 40)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 35) * np.minimum(1, t / 0.003)
    place(out, x, 0)
    place(out, bell(2637, 0.3, decay=12) * 0.25, 0.005)
    return out


def pop():
    return reverb(pop_dry(), dur=0.5, decay=6, mix=0.2)


def tap(seed):
    out = np.zeros(int(0.12 * SR))
    place(out, click(0.014, 2300 + seed * 230, seed=900 + seed, body=0.35), 0.0)
    # a soft glass thock
    n = int(0.05 * SR)
    t = np.arange(n) / SR
    place(out, np.sin(2 * np.pi * (180 + seed * 15) * t) * np.exp(-t * 90) * 0.5, 0.0)
    return lp(out, 2)


def emoji():
    out = np.zeros(int(1.0 * SR))
    place(out, pop_dry() * 0.7, 0.0)
    for i, f in enumerate([2093, 2637, 3136]):
        place(out, bell(f, 0.5, decay=9) * (0.5 - i * 0.1), 0.02 + i * 0.04)
    return reverb(out[: int(1.0 * SR)], dur=0.8, decay=5, mix=0.3)


def buzz():
    return vibrate()


def phone_down():
    n = int(0.6 * SR)
    t = np.arange(n) / SR
    thud = np.sin(2 * np.pi * 120 * t) * np.exp(-t * 40) + lp(noise(n, 700), 12) * np.exp(-t * 50) * 1.5
    rustle = stft_filter_noise(0.6, lambda tt: 2500, lambda tt: 0.6, lambda tt: np.exp(-tt * 8), seed=701) * 0.3
    return reverb(thud + rustle, dur=0.6, decay=7, mix=0.15)


# --- weather -----------------------------------------------------------------------
def thunder(near, seed):
    d = 5.5 if near else 6.5
    t = t_axis(d)
    out = np.zeros(len(t))
    if near:
        crack = stft_filter_noise(0.5, lambda tt: 3000, lambda tt: 1.0, lambda tt: np.exp(-tt * 9), seed=seed) * 1.4
        place(out, crack, 0.0)
    body = stft_filter_noise(d, lambda tt: 90 + 60 * np.exp(-tt), lambda tt: 0.9,
                             lambda tt: (np.minimum(1, tt / (0.05 if near else 0.6))) * np.exp(-tt * (0.8 if near else 0.6)) * (1 + 0.5 * np.sin(tt * 7) ** 2), seed=seed + 1) * 3.0
    place(out, body, 0.02 if near else 0.0)
    return reverb(out, dur=3.0, decay=1.6, mix=0.4)


# --- crowd / office ----------------------------------------------------------------
def applause():
    d = 3.4
    out = np.zeros(int(d * SR))
    r = np.random.default_rng(720)
    for _ in range(420):
        at = r.uniform(0, d - 0.1) ** 1.0
        n = int(0.03 * SR)
        t = np.arange(n) / SR
        c = hp(noise(n, int(r.integers(1e6))), 3) * np.exp(-t * 180) * r.uniform(0.3, 1.0)
        c = lp(c, int(r.integers(1, 4)))
        place(out, c, at)
    t = t_axis(d)
    out *= np.minimum(1, t / 0.25) * np.clip((d - t) / 1.2, 0, 1)
    return reverb(out, dur=1.2, decay=4, mix=0.3)


def keys_office():
    return lp(taps(1.4, 18, seed=730, tone=(900, 1500)), 2)


# --- void ---------------------------------------------------------------------------
def drone_red():
    d = 8.2
    t = t_axis(d)
    x = drone(d, 41, 740, dark=10)
    # uneasy beating pair
    beat = (np.sin(2 * np.pi * 82 * t) + np.sin(2 * np.pi * 83.3 * t)) * 0.25 * np.minimum(1, t / 1.5) * np.minimum(1, (d - t) / 1.5)
    x[: len(beat), 0] += lp(beat, 8)
    x[: len(beat), 1] += lp(beat, 8)
    return x


def word_hiss():
    # the sentence rising out of the phone: airy sweep + soft letter ticks
    d = 1.8
    x = stft_filter_noise(d, lambda tt: 800 * (6 ** (tt / d)), lambda tt: 0.5, lambda tt: np.sin(np.pi * tt / d) ** 2, seed=750)
    r = np.random.default_rng(751)
    for i in range(11):
        place(x, click(0.01, r.uniform(3000, 5000), seed=760 + i, body=0.4) * 0.35, 0.1 + i * 0.12)
    return reverb(x, dur=1.4, decay=3, mix=0.4)


def laugh_pops():
    # bubbly pops in a quick irregular rhythm (no voices)
    d = 2.6
    out = np.zeros((int(d * SR), 2))
    r = np.random.default_rng(770)
    at = 0.0
    while at < d - 0.4:
        b = bubble_pop(int(r.integers(1000)))[: int(0.4 * SR)] * r.uniform(0.4, 1.0)
        place(out, b, at)
        at += r.uniform(0.07, 0.2)
    t = t_axis(d)
    return out * np.clip((d - t) / 0.8, 0, 1)[:, None]


def timestop():
    # inhale-like reverse swell, then a glassy ring and near silence
    d = 3.2
    out = np.zeros(int(d * SR))
    rev = stft_filter_noise(0.5, lambda tt: 1200 + 8000 * tt, lambda tt: 0.6, lambda tt: (tt / 0.5) ** 3, seed=780)
    place(out, rev, 0.0)
    place(out, boom(1.2, 48, 781) * 0.5, 0.48)
    ring = sum(bell(f, 2.6, decay=1.6) * a for f, a in [(1046.5, 0.5), (1568, 0.35), (2349, 0.2)])
    place(out, ring, 0.5)
    return reverb(out, dur=2.6, decay=1.8, mix=0.45)


def timestart():
    # time resumes: a soft forward whoosh
    return reverb(whoosh(0.7, 790, 300, 3500), dur=1.0, decay=4, mix=0.3)


def glow():
    # warm, non-melodic shimmer of light (noise bands + inharmonic partials)
    d = 4.5
    t = t_axis(d)
    air = stft_filter_noise(d, lambda tt: 4000 + 1500 * np.sin(tt * 1.3), lambda tt: 0.35, lambda tt: np.minimum(1, tt / 1.0) * np.minimum(1, (d - tt) / 1.6), seed=800) * 0.6
    sh = np.zeros(len(t))
    r = np.random.default_rng(801)
    for _ in range(40):
        at = r.uniform(0, d - 0.8)
        place(sh, bell(r.uniform(2500, 6000), 0.8, decay=6) * r.uniform(0.05, 0.18), at)
    low = np.sin(2 * np.pi * 98 * t) * 0.15 * np.minimum(1, t / 1.5) * np.minimum(1, (d - t) / 1.5)
    return reverb(air + sh + low, dur=2.5, decay=2.2, mix=0.45)


def page():
    x = paper(0.8, 810)
    return reverb(x, dur=1.4, decay=3, mix=0.35)


def inscribe():
    # writing in light: a fine scratch with glints
    d = 2.4
    t = t_axis(d)
    scratch = stft_filter_noise(d, lambda tt: 3800, lambda tt: 0.4, lambda tt: 0.6 + 0.4 * np.abs(np.sin(tt * 19)) * np.minimum(1, (d - tt) / 0.4), seed=820) * 0.45
    out = scratch.copy()
    r = np.random.default_rng(821)
    for i in range(14):
        place(out, bell(r.uniform(3000, 5200), 0.5, decay=10) * 0.12, i * 0.16)
    return reverb(out, dur=1.6, decay=3, mix=0.4)


def dust():
    d = 2.2
    out = np.zeros(int(d * SR))
    r = np.random.default_rng(830)
    for _ in range(300):
        at = (r.uniform(0, 1) ** 1.2) * (d - 0.2)
        c = click(0.008, r.uniform(1500, 6000), seed=int(r.integers(1e6)), body=0.1) * r.uniform(0.05, 0.3) * (1 - at / d)
        place(out, c, at)
    sand = stft_filter_noise(d, lambda tt: 2500 - 800 * tt / d, lambda tt: 0.7, lambda tt: np.exp(-tt * 1.4), seed=831) * 0.6
    return reverb(out + sand, dur=1.5, decay=3, mix=0.35)


def glitch():
    d = 0.9
    out = np.zeros(int(d * SR))
    r = np.random.default_rng(840)
    at = 0.0
    while at < d - 0.05:
        n = int(r.uniform(0.015, 0.06) * SR)
        t = np.arange(n) / SR
        kind = r.integers(3)
        if kind == 0:
            x = np.sign(np.sin(2 * np.pi * r.uniform(200, 1200) * t)) * 0.4
        elif kind == 1:
            x = hp(noise(n, int(r.integers(1e6))), 2) * 0.6
        else:
            x = np.sin(2 * np.pi * r.uniform(2000, 6000) * t) * 0.4
        place(out, x * np.hanning(n), at)
        at += n / SR + r.uniform(0.0, 0.05)
    return out


def crack():
    # glass cracking: sharp tick, splintering ticks, low thump
    out = np.zeros(int(2.0 * SR))
    place(out, click(0.03, 4500, 850, 1.2) * 1.5, 0.0)
    r = np.random.default_rng(851)
    for i in range(24):
        at = 0.01 + (i / 24) ** 1.6 * 0.5
        place(out, click(0.01, r.uniform(3000, 8000), seed=860 + i, body=0.6) * r.uniform(0.2, 0.7) * (1 - i / 30), at)
    place(out, boom(1.0, 70, 852) * 0.35, 0.0)
    return reverb(out, dur=1.6, decay=3.2, mix=0.35)


# --- write -----------------------------------------------------------------------
W('bed_rain_room', bed_rain_room())
W('bed_rain_out', bed_rain_out())
W('bed_teras', bed_teras())
W('bed_city', bed_city())
W('bed_office', bed_office())
W('bed_void', bed_void())
W('notif', notif())
W('pop', pop())
for i in range(4):
    W(f'tap{i}', tap(i))
W('emoji', emoji())
W('buzz', buzz())
W('phone_down', phone_down())
W('thunder_far', thunder(False, 870))
W('thunder_near', thunder(True, 880))
W('applause', applause())
W('keys_office', keys_office())
W('drone_red', drone_red())
W('word_hiss', word_hiss())
W('laugh_pops', laugh_pops())
W('timestop', timestop())
W('timestart', timestart())
W('glow', glow())
W('page', page())
W('inscribe', inscribe())
W('dust', dust())
W('glitch', glitch())
W('crack', crack())
W('send', send())
W('drone_low', drone(6.0, 55, 410))
W('crash_zoom', crash_zoom())
W('impact', impact())
W('heartbeat', heartbeat(2, 0.8))
W('heartbeat_slow', heartbeat(3, 0.85, grow=True))
W('whoosh', whoosh(0.6, 2))
W('whoosh_small', whoosh(0.35, 6, 600, 6000))
SFX9 = os.path.join(HERE, '..', 'public', 'audio', 'sfx')
for n in ['title', 'ayat', 'logo']:
    shutil.copy(os.path.join(SFX9, n + '.wav'), os.path.join(OUT, n + '.wav'))
