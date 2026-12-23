"""
Synthesize cinematic lived-in SFX + gentle maqam bayati ambient score for Renungan #14
("Akhir Tahun, Tapi Belum Jadi Apa-Apa", 144.0 s) and compress narration + bg to 192 kbps MP3.
Reuses synth primitives from scripts/make_sfx13.py.
"""
import os
import subprocess
import wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, "..", "public", "audio", "r14")
os.makedirs(OUT_DIR, exist_ok=True)

# Reuse synth primitives from make_sfx13.py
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


def distant_firework(seed):
    """Soft muffled distant New Year's Eve firework pop + faint crackle."""
    r = np.random.default_rng(seed)
    d = 2.6
    t = t_axis(d)
    # Soft low muffled thump
    thump = np.sin(2 * np.pi * (95 * np.exp(-t * 8.0)) * t) * np.exp(-t * 5.5) * 0.45
    # High muffled shimmer crackle
    crackle = stft_filter_noise(d, lambda tt: 1600 - 500 * tt / d, lambda tt: 0.7, lambda tt: np.exp(-tt * 2.2), seed=seed + 1) * 0.14
    mono = lp(thump + crackle, 18)
    wet = reverb(mono, dur=2.2, decay=1.4, mix=0.55, seed=seed + 2)
    return wet[: len(t)]


def warm_pad_chord(freqs, dur, seed=0):
    """Gentle warm acoustic-like harmonic pad (maqam bayati color)."""
    t = t_axis(dur)
    out = np.zeros(len(t))
    for i, f0 in enumerate(freqs):
        det = 1.0 + 0.0018 * (i - len(freqs) / 2.0)
        wave_s = (
            0.55 * np.sin(2 * np.pi * f0 * det * t)
            + 0.25 * np.sin(2 * np.pi * f0 * 2.0 * det * t) * np.exp(-t * 0.22)
            + 0.10 * np.sin(2 * np.pi * f0 * 3.0 * det * t) * np.exp(-t * 0.45)
        )
        out += wave_s / len(freqs)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.35
    sig = out * env
    wet = reverb(sig, dur=2.6, decay=1.8, mix=0.42, seed=seed + 700)
    return wet[: len(t)]


# 1. Warm room tone + soft rain on window/corrugated roof (0s .. 116s, fading gently at dawn)
rain_room = lambda d, s_: stft_filter_noise(d, lambda tt: 950, lambda tt: 0.85, lambda tt: 1.0, seed=s_) * 0.18
seg(lambda d: st(rain_room, d, [1401, 1402]), 0.0, 56.0, 0.42, 1.5, 2.0)

# Stronger cozy rain on veranda corrugated roof during Act 3 (54s .. 87s)
rain_veranda = lambda d, s_: stft_filter_noise(d, lambda tt: 1550, lambda tt: 0.9, lambda tt: 1.0, seed=s_) * 0.24
seg(lambda d: st(rain_veranda, d, [1403, 1404]), 54.0, 88.0, 0.52, 1.8, 2.5)

# Quiet late-night rain easing into stillness during Act 4 prayer corner (86s .. 116s)
seg(lambda d: st(rain_room, d, [1405, 1406]), 86.0, 117.0, 0.26, 1.5, 3.5)

# 2. Gentle wall-clock ticking in the quiet December room (Acts 1-2: 1s .. 54s)
for sec in range(1, 54):
    add(bg, click(0.006, 3100 if sec % 2 else 2650, 1420 + sec, 0.32), sec + 0.25, pan=0.42, gain=0.045)

# 3. Distant muffled New Year's Eve fireworks outside the rainy window (Acts 1-2)
for idx, ft in enumerate([11.5, 22.8, 36.4, 44.2, 50.8]):
    add(bg, distant_firework(1460 + idx * 5), ft, pan=-0.35 + 0.18 * idx, gain=0.14)

# 4. Pre-dawn & January 1st morning breeze + gentle birdsong (Act 5: 113s .. 142s)
seg(lambda d: st(lambda dd, s_: wind(dd, s_, 420, 0.7), d, [1480, 1481]), 112.0, 143.0, 0.24, 2.5, 3.0)
rng = np.random.default_rng(1490)
for k in range(10):
    bt = 115.5 + k * 2.3 + rng.uniform(0, 0.6)
    add(bg, bird_song(["sparrow", "bulbul", "dove"][k % 3], int(rng.integers(1e6))), bt, pan=rng.uniform(-0.75, 0.75), gain=0.036)

# 5. Subtle contemplative Maqam Bayati / D-minor harmonic score (soft, never overpowering voice)
# Act 1-2: sparse pensive chords; Act 3-5: warm hopeful progression lifting at dawn
chords = [
    (4.0, 14.0, [146.83, 220.00, 293.66, 349.23], 0.055),    # Dm (pensive)
    (22.0, 14.0, [130.81, 196.00, 261.63, 329.63], 0.050),   # C
    (38.0, 15.0, [116.54, 174.61, 233.08, 293.66], 0.055),   # Bbmaj7 (melancholy)
    (56.0, 15.0, [146.83, 220.00, 261.63, 349.23], 0.065),   # Dm7 (turning inward)
    (72.0, 15.0, [130.81, 196.00, 293.66, 329.63], 0.065),   # Cadd9
    (87.5, 16.0, [116.54, 174.61, 220.00, 293.66], 0.075),   # Bbmaj7 (prayer warmth)
    (103.5, 14.0, [130.81, 196.00, 261.63, 329.63], 0.080),  # C (verse resolution)
    (117.5, 15.0, [146.83, 220.00, 293.66, 369.99], 0.085),  # D major (golden Jan 1st dawn!)
    (132.0, 11.5, [146.83, 220.00, 293.66, 440.00], 0.075),  # D5 warm resolve
]
for idx, (t0, cdur, freqs, gain) in enumerate(chords):
    add(bg, warm_pad_chord(freqs, cdur, seed=idx * 17), t0, gain=gain)

# Normalize gentle background bed (-14 dBFS max so voice sits clearly on top)
peak = float(np.abs(bg).max()) or 1.0
bg = bg / peak * 0.28

bg_wav = os.path.join(OUT_DIR, "bg_mix.wav")
with wave.open(bg_wav, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((np.clip(bg, -1.0, 1.0) * 32767).astype("<i2").tobytes())

# Encode lightweight 192 kbps MP3s for git repo & fast Remotion loading
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(OUT_DIR, "narration.wav"), "-c:a", "libmp3lame", "-b:a", "192k", os.path.join(OUT_DIR, "narration.mp3")], check=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", bg_wav, "-c:a", "libmp3lame", "-b:a", "192k", os.path.join(OUT_DIR, "bg_mix.mp3")], check=True)
# Remove large intermediate WAVs so git stays light
os.remove(os.path.join(OUT_DIR, "narration.wav"))
os.remove(bg_wav)
print("DONE: narration.mp3 + bg_mix.mp3 ready in", OUT_DIR)
