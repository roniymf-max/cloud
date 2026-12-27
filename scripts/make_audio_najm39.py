"""
Synthesize DRAMATIC, CINEMATIC 30.0s natural Indonesian countryside soundscape
for Tadabbur QS. An-Najm [53]: 39-40 (Silent Drama + Murottal, no music):
  - 0..10s : Dramatic sweeping pre-dawn wind gusts (stereo pan), rustling leaves, gentle bamboo creaks,
             tactile wet-soil patting & seed-planting foley, distant night crickets
  - 10..20s: Rich blessing rain crescendo pattering on terracotta tiles & wet soil, crisp puddle drops,
             plus a soft distant rolling thunder swell at 13.5s for cinematic depth
  - 20..30s: Dramatic golden sunrise wind clearing the mist + melodic stereo village morning birdsong
"""
import os
import subprocess
import wave
import numpy as np

ROOT = "/home/antigravity/roniymf-max/cloud"
OUT_DIR = os.path.join(ROOT, "public/audio/najm39")
os.makedirs(OUT_DIR, exist_ok=True)

SR = 44100
DUR = 30.0
N = int(SR * DUR)
t = np.linspace(0, DUR, N, endpoint=False)
rng = np.random.default_rng(53392)


def bp(sig, lo, hi):
    spec = np.fft.rfft(sig)
    freqs = np.fft.rfftfreq(len(sig), 1.0 / SR)
    mask = (freqs >= lo) & (freqs <= hi)
    return np.fft.irfft(spec * mask, n=len(sig))


L = np.zeros(N, dtype=np.float64)
R = np.zeros(N, dtype=np.float64)

# 1. DRAMATIC SWEEPING WIND GUSTS (low resonant body + mid-high rustling leaves sweeping stereo!)
gust_env = (
    0.35
    + 0.45 * np.exp(-((t - 2.2) / 1.8) ** 2)
    + 0.55 * np.exp(-((t - 8.5) / 2.2) ** 2)
    + 0.50 * np.exp(-((t - 15.2) / 2.4) ** 2)
    + 0.60 * np.exp(-((t - 22.8) / 2.6) ** 2)
)
pan_wind = 0.5 + 0.32 * np.sin(2 * np.pi * t / 9.5)
wind_low = bp(rng.standard_normal(N), 65, 290) * gust_env * 0.16
wind_mid = bp(rng.standard_normal(N), 320, 1450) * gust_env * 0.095
leaves_hi = bp(rng.standard_normal(N), 1800, 5800) * (gust_env ** 1.4) * 0.045
L += (wind_low + wind_mid + leaves_hi) * (1.0 - pan_wind * 0.65)
R += (wind_low * 0.92 + bp(rng.standard_normal(N), 340, 1500) * gust_env * 0.095 + leaves_hi * 0.9) * (0.35 + pan_wind * 0.65)

# 2. Subtle bamboo / wooden saung creaks during strong wind gusts
for ct in (2.4, 8.8, 15.6, 23.1):
    idx = int(ct * SR)
    clen = int(0.42 * SR)
    if idx + clen < N:
        lt = np.linspace(0, 0.42, clen)
        f_creak = 240 + 90 * np.sin(2 * np.pi * 3.5 * lt)
        creak = np.sin(2 * np.pi * np.cumsum(f_creak) / SR) * np.sin(np.pi * lt / 0.42) ** 2 * 0.018
        L[idx:idx + clen] += creak * 0.72
        R[idx:idx + clen] += creak * 0.28

# 3. Tactile wet-soil patting & seed-planting foley (1.2s .. 9.5s while farmer kneels)
for pt in (1.6, 3.1, 4.7, 6.3, 7.8, 9.1):
    idx = int(pt * SR)
    plen = int(0.24 * SR)
    if idx + plen < N:
        lt = np.linspace(0, 0.24, plen)
        soil = bp(rng.standard_normal(plen), 220, 1800) * np.exp(-lt * 16.0) * 0.085
        L[idx:idx + plen] += soil * 0.55
        R[idx:idx + plen] += soil * 0.45

# 4. Pre-dawn crickets (0..11.5s)
crick_env = np.clip(1.0 - (t - 8.5) / 3.0, 0.0, 1.0) * np.clip(t / 1.2, 0.0, 1.0)
for freq, rate, pan, amp in ((4320, 3.7, 0.22, 0.016), (4660, 4.2, 0.80, 0.013)):
    chirp = np.maximum(0.0, np.sin(2 * np.pi * rate * t)) ** 6
    pulse = np.maximum(0.0, np.sin(2 * np.pi * 24.0 * t))
    sig = np.sin(2 * np.pi * freq * t) * chirp * pulse * crick_env * amp
    L += sig * (1.0 - pan)
    R += sig * pan

# 5. Blessing rain patter on terracotta tiles & wet soil (10.0..20.2s) + soft distant thunder swell (13.2s)
rain_env = np.clip((t - 9.8) / 2.0, 0.0, 1.0) * np.clip((20.8 - t) / 2.4, 0.0, 1.0)
L += bp(rng.standard_normal(N), 850, 6800) * rain_env * 0.090
R += bp(rng.standard_normal(N), 900, 7000) * rain_env * 0.090

# Crisp individual raindrop plinks on puddle & clay roof tiles
for _ in range(240):
    dt = rng.uniform(10.2, 20.2)
    idx = int(dt * SR)
    dlen = int(0.042 * SR)
    if idx + dlen >= N:
        continue
    lt = np.linspace(0, 0.042, dlen)
    f0 = rng.uniform(1050, 3100)
    drop = np.sin(2 * np.pi * (f0 * lt + 950 * lt * lt)) * np.exp(-lt * 100.0) * rng.uniform(0.014, 0.036)
    pan = rng.uniform(0.12, 0.88)
    L[idx:idx + dlen] += drop * (1.0 - pan)
    R[idx:idx + dlen] += drop * pan

# Soft distant rolling thunder rumble at 13.2s
th_idx = int(13.2 * SR)
th_len = int(3.8 * SR)
if th_idx + th_len < N:
    lt = np.linspace(0, 3.8, th_len)
    th_env = np.sin(np.pi * lt / 3.8) ** 1.4 * np.exp(-lt * 0.45)
    th = bp(rng.standard_normal(th_len), 38, 125) * th_env * 0.24
    L[th_idx:th_idx + th_len] += th * 0.62
    R[th_idx:th_idx + th_len] += th * 0.55

# 6. Golden sunrise melodic village birdsong (19.6..29.4s)
for bt in (19.9, 21.1, 22.3, 23.6, 24.9, 26.2, 27.5, 28.6):
    pan = rng.uniform(0.15, 0.85)
    for note_i in range(rng.integers(2, 5)):
        st = bt + note_i * rng.uniform(0.12, 0.20)
        idx = int(st * SR)
        nlen = int(0.15 * SR)
        if idx + nlen >= N:
            continue
        lt = np.linspace(0, 0.15, nlen)
        f_start = rng.uniform(2100, 3400)
        f_end = f_start + rng.uniform(-550, 650)
        freq_sweep = f_start + (f_end - f_start) * (lt / 0.15)
        env = np.sin(np.pi * lt / 0.15) ** 1.5
        chirp = np.sin(2 * np.pi * np.cumsum(freq_sweep) / SR) * env * 0.028
        L[idx:idx + nlen] += chirp * (1.0 - pan)
        R[idx:idx + nlen] += chirp * pan

fade = np.clip(t / 1.0, 0.0, 1.0) * np.clip((DUR - t) / 1.4, 0.0, 1.0)
stereo = np.stack([L * fade, R * fade], axis=1)
peak = np.max(np.abs(stereo)) + 1e-9
stereo = stereo / peak * 0.52  # dramatic & rich while keeping Quran recitation crystal clear

wav_path = "/tmp/najm39_ambience.wav"
mp3_path = os.path.join(OUT_DIR, "ambience.mp3")
pcm = (np.clip(stereo, -1, 1) * 32767).astype(np.int16)
with wave.open(wav_path, "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    wf.writeframes(pcm.tobytes())
subprocess.run(["ffmpeg", "-y", "-i", wav_path, "-b:a", "192k", mp3_path], check=True)
print(f"DONE: {mp3_path} ({os.path.getsize(mp3_path)/1024:.1f} KB)")
