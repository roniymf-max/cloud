"""
Synthesize rich, living foley SFX + expressive maqam bayati ambient score for Renungan #14
("Akhir Tahun, Tapi Belum Jadi Apa-Apa", 144.0 s) -> public/audio/r14/bg_mix.mp3.
Includes: phone chimes, notebook & mushaf page flips, pen scratches, wall clock ticks,
wooden door & footsteps, corrugated-roof rain drops, distant fireworks, morning birds,
and warm plucked arpeggio + pad score.
"""
import os
import subprocess
import wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, "..", "public", "audio", "r14")
os.makedirs(OUT_DIR, exist_ok=True)

src = open(os.path.join(HERE, "make_sfx13.py")).read().split("# ---------------------------------------------------------------- write")[0]
g = {"__file__": os.path.join(HERE, "make_sfx13.py"), "__name__": "sfx13"}
exec(src, g)
SR = g["SR"]
t_axis, reverb, click, lp, hp = g["t_axis"], g["reverb"], g["click"], g["lp"], g["hp"]
stft_filter_noise, bird_song, crickets, wind, add, st = (
    g["stft_filter_noise"],
    g["bird_song"],
    g["crickets"],
    g["wind"],
    g["add"],
    g["st"],
)

DUR = 144.0
N = int(DUR * SR)
bg = np.zeros((N, 2), dtype=np.float64)


def fade(x, a, b):
    n = len(x)
    e = np.ones(n)
    na, nb = int(a * SR), int(b * SR)
    if na > 0:
        e[:na] = np.linspace(0, 1, na) ** 1.5
    if nb > 0:
        e[-nb:] *= np.linspace(1, 0, nb) ** 1.5
    return x * (e[:, None] if x.ndim == 2 else e)


def seg(fn, t0, t1, gain, fi=1.2, fo=1.5):
    d = t1 - t0
    x = fn(d)
    x = x if x.ndim == 2 else np.stack([x, x], 1)
    add(bg, fade(x[: int(d * SR)], fi, fo), t0, gain=gain)


def phone_chime(seed=1):
    """Soft muted glass two-tone smartphone notification chime."""
    d = 0.75
    t = t_axis(d)
    n1 = np.sin(2 * np.pi * 880 * t) * np.exp(-t * 9.0) * (t < 0.25)
    t2 = np.maximum(0, t - 0.14)
    n2 = np.sin(2 * np.pi * 1174.66 * t2) * np.exp(-t2 * 7.5) * (t >= 0.14)
    return reverb((n1 + n2) * 0.45, dur=0.7, decay=0.45, mix=0.35, seed=seed)[: len(t)]


def page_flip(seed=10):
    """Crisp paper rustle of turning a notebook or mushaf page."""
    d = 0.55
    t = t_axis(d)
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.8
    swish = stft_filter_noise(d, lambda tt: 2400 + 1800 * np.sin(np.pi * tt / d), lambda tt: 0.75, lambda tt: 1.0, seed=seed)
    return (swish * env * 0.35)[: len(t)]


def pen_scratch(seed=20):
    """Gentle ballpoint/reed pen writing strokes on paper."""
    d = 1.4
    t = t_axis(d)
    r = np.random.default_rng(seed)
    mod = (0.5 + 0.5 * np.sin(2 * np.pi * 4.5 * t)) * np.sin(np.pi * t / d)
    n = stft_filter_noise(d, lambda tt: 3600, lambda tt: 0.6, lambda tt: 1.0, seed=seed + 1)
    return (n * mod * 0.18)[: len(t)]


def footstep(seed=30, wet=True):
    """Soft footstep on damp veranda tile."""
    d = 0.24
    t = t_axis(d)
    thud = np.sin(2 * np.pi * (110 * np.exp(-t * 14)) * t) * np.exp(-t * 18) * 0.55
    grit = stft_filter_noise(d, lambda tt: 2600 if wet else 1400, lambda tt: 0.8, lambda tt: np.exp(-tt * 16), seed=seed) * 0.22
    return (thud + grit)[: len(t)]


def door_creak(seed=40):
    """Subtle wooden door opening creak."""
    d = 0.9
    t = t_axis(d)
    f0 = 260 + 85 * np.sin(2 * np.pi * 1.1 * t)
    s = (np.sin(2 * np.pi * np.cumsum(f0) / SR) + 0.35 * np.sin(4 * np.pi * np.cumsum(f0) / SR))
    env = np.sin(np.pi * t / d) ** 1.6 * (0.65 + 0.35 * np.sin(2 * np.pi * 14 * t))
    return lp(s * env * 0.16, 12)[: len(t)]


def distant_firework(seed):
    d = 2.6
    t = t_axis(d)
    thump = np.sin(2 * np.pi * (92 * np.exp(-t * 8.0)) * t) * np.exp(-t * 5.2) * 0.50
    crackle = stft_filter_noise(d, lambda tt: 1700 - 550 * tt / d, lambda tt: 0.7, lambda tt: np.exp(-tt * 2.1), seed=seed + 1) * 0.16
    wet = reverb(lp(thump + crackle, 18), dur=2.2, decay=1.4, mix=0.55, seed=seed + 2)
    return wet[: len(t)]


def plucked_note(freq, dur=2.4, seed=100):
    """Warm modal oud/nylon-string plucked note."""
    t = t_axis(dur)
    sig = (
        0.65 * np.sin(2 * np.pi * freq * t) * np.exp(-t * 1.45)
        + 0.25 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 2.8)
        + 0.10 * np.sin(2 * np.pi * freq * 3.0 * t) * np.exp(-t * 4.5)
    )
    attack = np.clip(t / 0.012, 0, 1)
    return reverb(sig * attack, dur=2.0, decay=1.2, mix=0.38, seed=seed)[: len(t)]


def warm_pad_chord(freqs, dur, seed=0):
    t = t_axis(dur)
    out = np.zeros(len(t))
    for i, f0 in enumerate(freqs):
        det = 1.0 + 0.0018 * (i - len(freqs) / 2.0)
        out += (
            0.55 * np.sin(2 * np.pi * f0 * det * t)
            + 0.24 * np.sin(2 * np.pi * f0 * 2.0 * det * t) * np.exp(-t * 0.22)
            + 0.09 * np.sin(2 * np.pi * f0 * 3.0 * det * t) * np.exp(-t * 0.45)
        ) / len(freqs)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.35
    return reverb(out * env, dur=2.6, decay=1.8, mix=0.42, seed=seed + 700)[: len(t)]


# 1. Layered Rain Ambience (indoor muffled -> rich corrugated-zinc veranda -> quiet late night)
rain_room = lambda d, s_: stft_filter_noise(d, lambda tt: 920, lambda tt: 0.85, lambda tt: 1.0, seed=s_) * 0.20
seg(lambda d: st(rain_room, d, [1401, 1402]), 0.0, 55.5, 0.44, 1.5, 1.8)

rain_veranda = lambda d, s_: stft_filter_noise(d, lambda tt: 1650, lambda tt: 0.92, lambda tt: 1.0, seed=s_) * 0.26
seg(lambda d: st(rain_veranda, d, [1403, 1404]), 54.5, 87.0, 0.56, 1.4, 2.2)
# Individual metallic raindrops pinging softly on the corrugated zinc roof (55s..85s)
rng_drop = np.random.default_rng(1414)
for k in range(55):
    dt = 55.2 + k * 0.54 + rng_drop.uniform(0, 0.35)
    add(bg, click(0.009, float(rng_drop.uniform(1800, 3400)), 1500 + k, 0.4), dt, pan=float(rng_drop.uniform(-0.85, 0.85)), gain=0.045)

seg(lambda d: st(rain_room, d, [1405, 1406]), 85.5, 116.5, 0.26, 1.5, 3.5)

# 2. Living Foley Synced to Exact Narrative Moments!
# Wall clock ticking gently in the quiet December room (0.5s..54s)
for sec in range(1, 54):
    add(bg, click(0.006, 3150 if sec % 2 else 2680, 1420 + sec, 0.34), sec + 0.25, pan=0.45, gain=0.052)

# Soft phone chimes during "layar ponsel penuh dengan ringkasan pencapaian"
add(bg, phone_chime(1601), 10.2, pan=0.25, gain=0.16)
add(bg, phone_chime(1602), 14.8, pan=0.25, gain=0.11)

# Notebook page flip & pen scratch during "buku catatan" & "daftar belum tercentang"
add(bg, page_flip(1610), 25.8, pan=-0.15, gain=0.24)
add(bg, page_flip(1611), 32.8, pan=-0.10, gain=0.20)
add(bg, pen_scratch(1615), 37.2, pan=0.05, gain=0.16)

# Distant muffled New Year's Eve fireworks
for idx, ft in enumerate([11.5, 22.8, 36.4, 44.2, 50.8]):
    add(bg, distant_firework(1460 + idx * 5), ft, pan=-0.35 + 0.18 * idx, gain=0.17)

# Wooden door opening + footsteps stepping onto rainy veranda (Act 3 transition)
add(bg, door_creak(1620), 54.4, pan=0.20, gain=0.22)
for si, st_t in enumerate([55.4, 56.15, 56.9, 57.65]):
    add(bg, footstep(1630 + si, wet=True), st_t, pan=-0.1 + 0.08 * (si % 2), gain=0.22)

# Quiet evening crickets & breeze on veranda
seg(lambda d: st(lambda dd, s_: crickets(dd, s_, 4.2, 4600) * 0.22, d, [1640, 1641]), 62.0, 96.0, 0.14, 2.5, 3.0)

# Mushaf page turn in prayer corner (Act 4)
add(bg, page_flip(1650), 87.2, pan=0.0, gain=0.24)
add(bg, page_flip(1651), 100.8, pan=0.05, gain=0.20)

# Golden Jan 1st morning breeze & birdsong (Act 5)
seg(lambda d: st(lambda dd, s_: wind(dd, s_, 420, 0.7), d, [1480, 1481]), 112.0, 143.0, 0.25, 2.5, 3.0)
rng = np.random.default_rng(1490)
for k in range(12):
    bt = 114.8 + k * 2.1 + rng.uniform(0, 0.5)
    add(bg, bird_song(["sparrow", "bulbul", "dove"][k % 3], int(rng.integers(1e6))), bt, pan=rng.uniform(-0.78, 0.78), gain=0.042)

# 3. Expressive Maqam Bayati / D-minor Pad + Delicate Plucked Oud-Like Arpeggio Accents
chords = [
    (3.5, 15.0, [146.83, 220.00, 293.66, 349.23], 0.058),
    (21.5, 14.5, [130.81, 196.00, 261.63, 329.63], 0.055),
    (37.5, 15.5, [116.54, 174.61, 233.08, 293.66], 0.060),
    (55.5, 15.5, [146.83, 220.00, 261.63, 349.23], 0.068),
    (71.5, 15.0, [130.81, 196.00, 293.66, 329.63], 0.068),
    (87.0, 16.0, [116.54, 174.61, 220.00, 293.66], 0.078),
    (103.0, 14.0, [130.81, 196.00, 261.63, 329.63], 0.082),
    (117.0, 15.5, [146.83, 220.00, 293.66, 369.99], 0.090),
    (132.0, 11.5, [146.83, 220.00, 293.66, 440.00], 0.080),
]
for idx, (t0, cdur, freqs, gain) in enumerate(chords):
    add(bg, warm_pad_chord(freqs, cdur, seed=idx * 17), t0, gain=gain)

# Delicate modal plucked notes breathing during pauses & emotional lifts
plucks = [
    (2.2, 293.66), (2.9, 329.63), (30.2, 349.23), (31.0, 329.63), (53.8, 293.66), (54.6, 261.63),
    (85.0, 293.66), (85.8, 349.23), (112.6, 329.63), (113.4, 369.99), (114.1, 440.00),
    (136.8, 440.00), (137.5, 369.99), (138.3, 293.66),
]
for idx, (pt, pf) in enumerate(plucks):
    add(bg, plucked_note(pf, dur=2.6, seed=1800 + idx), pt, gain=0.085)

peak = float(np.abs(bg).max()) or 1.0
bg = bg / peak * 0.30

bg_wav = os.path.join(OUT_DIR, "bg_mix.wav")
with wave.open(bg_wav, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((np.clip(bg, -1.0, 1.0) * 32767).astype("<i2").tobytes())

subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", bg_wav, "-c:a", "libmp3lame", "-b:a", "192k", os.path.join(OUT_DIR, "bg_mix.mp3")], check=True)
os.remove(bg_wav)
print("DONE: upgraded living foley + score ->", os.path.join(OUT_DIR, "bg_mix.mp3"))
