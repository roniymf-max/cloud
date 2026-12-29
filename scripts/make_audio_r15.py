"""
Synthesize rich, dramatic 138.0s foley SFX & warm emotional Maqam Nahawand/Bayati score
(public/audio/r15/bg_mix.mp3) for Kisah Renungan #15: "Memulai Ulang dari Nol, Tanpa Merasa Kalah".
  - Acts 1-2 (0..50.5s) : Misty pre-dawn wind gusts, rolling metal shutter clatter + padlock click (7.8s),
                          distant street breeze & crickets, sparse melancholic low strings/piano pad
  - Act 3   (50.5..85.5s): Quiet village mosque serambi at cold subuh, gentle wind, warm contemplative chords
  - Acts 4-5 (85.5..138s): Golden January sunrise breakthrough — kettle steam hiss, ceramic coffee cup clinks,
                          melodic village morning birdsong, uplifting warm acoustic oud + major-resolution strings!
"""
import os
import subprocess
import wave
import numpy as np

ROOT = "/home/antigravity/roniymf-max/cloud"
OUT_DIR = os.path.join(ROOT, "public/audio/r15")
os.makedirs(OUT_DIR, exist_ok=True)

SR = 44100
DUR = 160.0
N = int(SR * DUR)
t = np.linspace(0, DUR, N, endpoint=False)
rng = np.random.default_rng(15015)


def bp(sig, lo, hi):
    spec = np.fft.rfft(sig)
    freqs = np.fft.rfftfreq(len(sig), 1.0 / SR)
    return np.fft.irfft(spec * ((freqs >= lo) & (freqs <= hi)), n=len(sig))


L = np.zeros(N, dtype=np.float64)
R = np.zeros(N, dtype=np.float64)

# 1. Sweeping dramatic pre-dawn & morning wind gusts (stereo)
gust = (
    0.28
    + 0.45 * np.exp(-((t - 6.0) / 3.5) ** 2)
    + 0.42 * np.exp(-((t - 40.0) / 4.2) ** 2)
    + 0.38 * np.exp(-((t - 78.0) / 4.5) ** 2)
    + 0.50 * np.exp(-((t - 108.0) / 4.8) ** 2)
    + 0.42 * np.exp(-((t - 140.0) / 4.5) ** 2)
)
pan = 0.5 + 0.30 * np.sin(2 * np.pi * t / 14.0)
w_lo = bp(rng.standard_normal(N), 70, 280) * gust * 0.085
w_hi = bp(rng.standard_normal(N), 600, 2800) * (gust ** 1.3) * 0.030
L += (w_lo + w_hi) * (1.0 - pan * 0.6)
R += (w_lo * 0.94 + bp(rng.standard_normal(N), 640, 2900) * (gust ** 1.3) * 0.030) * (0.4 + pan * 0.6)

# 2. Metal shutter & brass padlock click foley (Acts 1-2: 7.4s & 13.0s)
for ct, f0, dur_s, amp in ((7.4, 520, 0.22, 0.14), (7.68, 1650, 0.09, 0.16), (13.0, 1480, 0.08, 0.10)):
    idx = int(ct * SR)
    clen = int(dur_s * SR)
    if idx + clen < N:
        lt = np.linspace(0, dur_s, clen)
        clang = (np.sin(2 * np.pi * f0 * lt) + 0.6 * np.sin(2 * np.pi * f0 * 2.31 * lt) + 0.4 * bp(rng.standard_normal(clen), 800, 4200)) * np.exp(-lt * 26.0) * amp
        L[idx:idx + clen] += clang * 0.58
        R[idx:idx + clen] += clang * 0.42

# 3. Pre-dawn crickets (0..93s, fading as sunrise arrives)
c_env = np.clip(1.0 - (t - 85.0) / 9.0, 0.0, 1.0) * np.clip(t / 1.5, 0.0, 1.0)
for freq, rate, p_pan, amp in ((4280, 3.6, 0.25, 0.010), (4610, 4.1, 0.78, 0.008)):
    sig = np.sin(2 * np.pi * freq * t) * (np.maximum(0, np.sin(2 * np.pi * rate * t)) ** 6) * np.maximum(0, np.sin(2 * np.pi * 22 * t)) * c_env * amp
    L += sig * (1.0 - p_pan)
    R += sig * p_pan

# 4. Warm morning kettle steam hiss + ceramic coffee cup clinks (Acts 4-5: 94..155s)
steam_env = np.clip((t - 94.5) / 3.0, 0.0, 1.0) * np.clip((156.0 - t) / 4.0, 0.0, 1.0)
L += bp(rng.standard_normal(N), 2400, 7500) * steam_env * 0.020
R += bp(rng.standard_normal(N), 2500, 7600) * steam_env * 0.020

for clink_t in (98.5, 108.2, 119.4, 134.0, 145.5):
    idx = int(clink_t * SR)
    clen = int(0.18 * SR)
    if idx + clen < N:
        lt = np.linspace(0, 0.18, clen)
        clink = (np.sin(2 * np.pi * 2420 * lt) + 0.5 * np.sin(2 * np.pi * 3890 * lt)) * np.exp(-lt * 34.0) * 0.045
        L[idx:idx + clen] += clink * 0.42
        R[idx:idx + clen] += clink * 0.58

# 5. Morning village birdsong (95..156s)
for bt in np.linspace(96.5, 155.0, 19):
    p_pan = rng.uniform(0.15, 0.85)
    for ni in range(rng.integers(2, 4)):
        st = bt + ni * rng.uniform(0.13, 0.22)
        idx = int(st * SR)
        nlen = int(0.15 * SR)
        if idx + nlen >= N:
            continue
        lt = np.linspace(0, 0.15, nlen)
        fs = rng.uniform(2100, 3300)
        fe = fs + rng.uniform(-500, 600)
        chirp = np.sin(2 * np.pi * np.cumsum(fs + (fe - fs) * (lt / 0.15)) / SR) * (np.sin(np.pi * lt / 0.15) ** 1.5) * 0.022
        L[idx:idx + nlen] += chirp * (1.0 - p_pan)
        R[idx:idx + nlen] += chirp * p_pan

# 6. Warm Emotional Ambient Pad & Plucked Acoustic Motif (D minor -> F major / D sus2 hopeful dawn!)
chords = [
    (0.0, 31.0, [146.83, 220.00, 261.63, 329.63]),    # Dm9 (melancholic pre-dawn)
    (31.0, 62.6, [116.54, 174.61, 220.00, 293.66]),   # Bbmaj7 (weight & reflection)
    (62.6, 94.0, [130.81, 196.00, 246.94, 293.66]),   # Csus2 / G (quiet mosque subuh peace)
    (94.0, 132.2, [174.61, 220.00, 261.63, 349.23]),  # Fmaj7 (golden dawn hope!)
    (132.2, 160.0, [146.83, 220.00, 293.66, 369.99]), # Dmaj7/9 (bright triumphant renewal!)
]
pad = np.zeros(N, dtype=np.float64)
for a, b, freqs in chords:
    ia, ib = int(a * SR), min(N, int(b * SR))
    lt = t[ia:ib] - a
    dur_c = (ib - ia) / SR
    env = np.clip(lt / 2.2, 0.0, 1.0) * np.clip((dur_c - lt) / 2.2, 0.0, 1.0)
    ch = np.zeros(ib - ia)
    for fi, f_hz in enumerate(freqs):
        ch += (0.55 * np.sin(2 * np.pi * f_hz * lt) + 0.18 * np.sin(2 * np.pi * f_hz * 2.0 * lt + fi)) * (0.28 / len(freqs))
    pad[ia:ib] += ch * env * 0.24

# Gentle plucked acoustic notes synced to emotional phrases
plucks = [
    (4.0, 293.66), (9.5, 329.63), (15.0, 261.63), (23.5, 220.00),
    (34.0, 293.66), (42.5, 349.23), (52.0, 261.63), (58.5, 220.00),
    (66.0, 293.66), (74.0, 329.63), (82.5, 392.00), (89.5, 329.63),
    (97.5, 349.23), (105.0, 440.00), (114.5, 523.25), (124.0, 440.00),
    (135.5, 587.33), (142.0, 440.00), (148.5, 523.25), (154.0, 587.33),
]
for pt, f_hz in plucks:
    idx = int(pt * SR)
    plen = int(2.6 * SR)
    if idx + plen < N:
        lt = np.linspace(0, 2.6, plen)
        note = (np.sin(2 * np.pi * f_hz * lt) + 0.35 * np.sin(2 * np.pi * f_hz * 2 * lt)) * np.exp(-lt * 1.9) * (1.0 - np.exp(-lt * 55.0)) * 0.065
        L[idx:idx + plen] += note * 0.56
        R[idx:idx + plen] += note * 0.44

L += pad * 0.95
R += pad * 1.05

fade = np.clip(t / 1.5, 0.0, 1.0) * np.clip((DUR - t) / 2.2, 0.0, 1.0)
stereo = np.stack([L * fade, R * fade], axis=1)
peak = np.max(np.abs(stereo)) + 1e-9
stereo = stereo / peak * 0.48

wav_path = "/tmp/r15_bg_mix.wav"
mp3_path = os.path.join(OUT_DIR, "bg_mix.mp3")
pcm = (np.clip(stereo, -1, 1) * 32767).astype(np.int16)
with wave.open(wav_path, "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    wf.writeframes(pcm.tobytes())
subprocess.run(["ffmpeg", "-y", "-i", wav_path, "-b:a", "192k", mp3_path], check=True)
print(f"DONE: {mp3_path} ({os.path.getsize(mp3_path)/1024:.1f} KB)")
