"""
Finalize Imam Al-Kisa'i ("Terlambat Menurut Manusia") audio:
  1) Time-scale narration.wav gently (1.10x natural pace) -> public/audio/kisai/narration.mp3 (~144.5 s)
     so the full 149.0 s episode (4470 frames @ 30fps) fits cleanly in ONE 5-runner GitHub Actions run!
  2) Write scaled timestamps -> public/audio/kisai/cues_synced.json
  3) Synthesize rich living Baghdad foley SFX (qalam reed pen scratching, parchment turns, oil lamp crackle,
     stone footsteps, evening breeze & crickets, sandstone dust trickle for the slipping ant, morning doves)
     + expressive Maqam Hijaz / Bayati plucked oud & warm strings score -> public/audio/kisai/bg_mix.mp3.
"""
import json
import os
import subprocess
import wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, "..", "public", "audio", "kisai")
os.makedirs(OUT_DIR, exist_ok=True)

SPEED = 1.10
DUR = 149.0

# 1. Scale cues.json -> cues_synced.json and encode narration.mp3 at 1.10x
with open(os.path.join(OUT_DIR, "cues.json"), encoding="utf-8") as f:
    raw_cues = json.load(f)

synced = {
    "speed": SPEED,
    "total_duration": DUR,
    "acts": [
        {"id": a["id"], "from": round(a["from"] / SPEED, 2), "to": round(a["to"] / SPEED, 2)}
        for a in raw_cues["acts"]
    ],
    "cues": [
        {
            "id": c["id"],
            "act": c["act"],
            "from": round(c["from"] / SPEED, 2),
            "to": round(c["to"] / SPEED, 2),
            "text": c["text"],
        }
        for c in raw_cues["cues"]
    ],
}
with open(os.path.join(OUT_DIR, "cues_synced.json"), "w", encoding="utf-8") as f:
    json.dump(synced, f, ensure_ascii=False, indent=2)

nar_wav = os.path.join(OUT_DIR, "narration.wav")
nar_mp3 = os.path.join(OUT_DIR, "narration.mp3")
if os.path.exists(nar_wav):
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", nar_wav, "-af", f"atempo={SPEED}", "-c:a", "libmp3lame", "-b:a", "192k", nar_mp3],
        check=True,
    )
    os.remove(nar_wav)

# 2. Reuse synth primitives from make_sfx13.py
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


def qalam_write(dur=2.4, seed=10):
    """Crisp reed pen (qalam) scratching on handmade parchment."""
    t = t_axis(dur)
    mod = (0.45 + 0.55 * np.sin(2 * np.pi * 5.2 * t) ** 2) * np.sin(np.pi * np.clip(t / dur, 0, 1))
    n = stft_filter_noise(dur, lambda tt: 3900 + 800 * np.sin(tt * 3.0), lambda tt: 0.65, lambda tt: 1.0, seed=seed)
    return (n * mod * 0.24)[: len(t)]


def scroll_rustle(seed=20):
    """Parchment scroll unrolling / turning thick manuscript leaf."""
    d = 0.72
    t = t_axis(d)
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.6
    sw = stft_filter_noise(d, lambda tt: 2100 + 1900 * np.sin(np.pi * tt / d), lambda tt: 0.75, lambda tt: 1.0, seed=seed)
    return (sw * env * 0.34)[: len(t)]


def stone_step(seed=30):
    """Leather sandal footstep on warm courtyard sandstone."""
    d = 0.22
    t = t_axis(d)
    thud = np.sin(2 * np.pi * (125 * np.exp(-t * 15)) * t) * np.exp(-t * 20) * 0.50
    grit = stft_filter_noise(d, lambda tt: 2200, lambda tt: 0.75, lambda tt: np.exp(-tt * 18), seed=seed) * 0.24
    return (thud + grit)[: len(t)]


def pebble_slip(seed=40):
    """Tiny sandstone grains & dust trickling down as the ant slips."""
    d = 0.85
    t = t_axis(d)
    r = np.random.default_rng(seed)
    grains = (r.random(len(t)) < 0.0045) * r.uniform(-1, 1, len(t))
    env = np.sin(np.pi * np.clip(t / d, 0, 1))
    return (hp(grains, 4) * env * 0.26)[: len(t)]


def oud_pluck(freq, dur=2.6, seed=100):
    """Warm resonant wooden oud string pluck (Maqam Hijaz / Bayati)."""
    t = t_axis(dur)
    sig = (
        0.58 * np.sin(2 * np.pi * freq * t) * np.exp(-t * 1.35)
        + 0.28 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 2.4)
        + 0.14 * np.sin(2 * np.pi * freq * 3.0 * t) * np.exp(-t * 3.8)
    )
    attack = np.clip(t / 0.009, 0, 1)
    return reverb(sig * attack, dur=2.2, decay=1.35, mix=0.40, seed=seed)[: len(t)]


def warm_strings(freqs, dur, seed=0):
    t = t_axis(dur)
    out = np.zeros(len(t))
    for i, f0 in enumerate(freqs):
        det = 1.0 + 0.002 * (i - len(freqs) / 2.0)
        vib = 1.0 + 0.0025 * np.sin(2 * np.pi * 4.8 * t)
        out += (
            0.56 * np.sin(2 * np.pi * f0 * det * vib * t)
            + 0.26 * np.sin(2 * np.pi * f0 * 2.0 * det * t) * np.exp(-t * 0.18)
            + 0.10 * np.sin(2 * np.pi * f0 * 3.0 * det * t) * np.exp(-t * 0.35)
        ) / len(freqs)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.35
    return reverb(out * env, dur=2.8, decay=1.9, mix=0.44, seed=seed + 900)[: len(t)]


# 1. Warm desert-city evening breeze + oil lamp room tone (0s..95s)
room_bed = lambda d, s_: stft_filter_noise(d, lambda tt: 380, lambda tt: 0.8, lambda tt: 0.9, seed=s_) * 0.16
seg(lambda d: st(room_bed, d, [2101, 2102]), 0.0, 58.0, 0.36, 1.5, 2.0)

# Subtle oil lamp flame crackles during study scenes (Act 1-2: 4s..55s)
rng_f = np.random.default_rng(2110)
for k in range(36):
    ft = 4.0 + k * 1.4 + rng_f.uniform(0, 0.7)
    add(bg, click(0.005, float(rng_f.uniform(2200, 4200)), 2120 + k, 0.25), ft, pan=-0.25, gain=0.035)

# Reed pen scratching & parchment rustle during Act 2 study (36s..55s)
add(bg, scroll_rustle(2201), 25.0, pan=0.1, gain=0.22)
add(bg, qalam_write(2.8, 2205), 44.5, pan=0.08, gain=0.22)
add(bg, qalam_write(2.6, 2206), 49.0, pan=0.08, gain=0.20)
add(bg, scroll_rustle(2202), 54.0, pan=-0.1, gain=0.22)

# Act 3: Dusk stone courtyard breeze, crickets, footsteps & ant pebble-slip foley (56s..96s)
seg(lambda d: st(lambda dd, s_: wind(dd, s_, 440, 0.8), d, [2301, 2302]), 56.0, 96.0, 0.28, 2.0, 2.0)
seg(lambda d: st(lambda dd, s_: crickets(dd, s_, 4.0, 4500) * 0.22, d, [2305, 2306]), 58.0, 95.0, 0.16, 2.0, 2.5)
for si, st_t in enumerate([57.8, 58.6, 59.4, 60.2]):
    add(bg, stone_step(2310 + si), st_t, pan=-0.12 + 0.1 * (si % 2), gain=0.22)
# Ant slipping twice on the rough sandstone blocks (synced to Act 3 narration ~79s..92s!)
add(bg, pebble_slip(2330), 80.5, pan=0.05, gain=0.24)
add(bg, pebble_slip(2331), 85.2, pan=-0.05, gain=0.22)

# Act 4-5: Baghdad Madrasa stone footsteps, manuscript turns, qalam writing & golden morning doves (95s..148s)
for si, st_t in enumerate([95.5, 96.25, 97.0, 97.75]):
    add(bg, stone_step(2400 + si), st_t, pan=0.05 * (si % 2), gain=0.20)
add(bg, scroll_rustle(2410), 107.0, pan=0.0, gain=0.22)
add(bg, qalam_write(2.8, 2415), 110.5, pan=0.1, gain=0.20)
seg(lambda d: st(lambda dd, s_: wind(dd, s_, 480, 0.65), d, [2420, 2421]), 118.0, 148.0, 0.22, 2.5, 3.0)
rng_b = np.random.default_rng(2450)
for k in range(12):
    bt = 120.5 + k * 2.1 + rng_b.uniform(0, 0.5)
    add(bg, bird_song(["dove", "bulbul", "sparrow"][k % 3], int(rng_b.integers(1e6))), bt, pan=rng_b.uniform(-0.8, 0.8), gain=0.044)

# 2. Expressive Maqam Hijaz / Bayati Score (D - Eb - F# - G - A - Bb - C - D)
chords = [
    (2.5, 16.0, [146.83, 220.00, 293.66, 369.99], 0.058),    # D Hijaz warm mystery
    (20.0, 16.0, [155.56, 233.08, 311.13, 392.00], 0.055),   # Eb maj7
    (37.5, 18.0, [146.83, 220.00, 293.66, 349.23], 0.060),   # Dm (struggle)
    (56.5, 18.0, [116.54, 174.61, 233.08, 293.66], 0.062),   # Bb (discouragement)
    (75.5, 19.0, [130.81, 196.00, 261.63, 349.23], 0.068),   # Csus4 (watching the ant!)
    (95.5, 18.0, [146.83, 220.00, 293.66, 369.99], 0.080),   # D Hijaz lift (awakening!)
    (114.5, 17.0, [196.00, 293.66, 392.00, 440.00], 0.085),  # G5 noble ascent
    (132.0, 16.0, [146.83, 220.00, 293.66, 369.99, 440.00], 0.088),  # D major/Hijaz triumphant resolve
]
for idx, (t0, cdur, freqs, gain) in enumerate(chords):
    add(bg, warm_strings(freqs, cdur, seed=idx * 23), t0, gain=gain)

# Oud plucked melodic phrases in Maqam Hijaz (D4=293.66, Eb4=311.13, F#4=369.99, G4=392.00, A4=440.00)
oud_notes = [
    (1.8, 293.66), (2.4, 369.99), (3.1, 392.00),
    (23.0, 392.00), (23.7, 369.99), (24.4, 311.13), (25.1, 293.66),
    (56.8, 293.66), (57.6, 311.13), (58.4, 293.66),
    (93.8, 293.66), (94.4, 369.99), (95.0, 392.00), (95.6, 440.00),
    (119.5, 369.99), (120.2, 392.00), (120.9, 440.00),
    (144.8, 440.00), (145.5, 392.00), (146.2, 369.99), (146.9, 293.66),
]
for idx, (ot, of) in enumerate(oud_notes):
    add(bg, oud_pluck(of, dur=2.5, seed=2800 + idx), ot, gain=0.092)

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
print("DONE: kisai narration.mp3 + bg_mix.mp3 + cues_synced.json ready!", synced["acts"])
