"""
ZERO-CRACKLE Studio Cinematic Score & Smooth Natural Ambience for Sejarah Islam: Shuhaib ar-Rumi r.a. (160.0s / 2m 40s)
Fixes the transition crackle completely:
  - REMOVED GM 122 (Seashore) which caused a sudden 4.5x static hiss burst at t=31s and t=97s!
  - Uses FluidSynth + FluidR3_GM.sf2 (142MB studio multi-sampled SoundFont) for lush musical score:
      Slow Strings Ensemble (49), Solo Cello (42), Nylon Oud (24), Breath Pan Flute/Ney (75),
      Orchestral Harp (46), Deep Frame Drum/Taiko (116), and sparse natural Morning Birdsong (123).
  - Blends silky-smooth, heavily low-passed natural desert breeze (4s cosine crossfade!) & soft oasis stream murmur
    with zero step discontinuities, vocal-clarity EQ, and automatic sidechain ducking under Puck narration!
"""
import os
import struct
import subprocess
import wave
import numpy as np

ROOT = "/home/antigravity/roniymf-max/cloud"
OUT_DIR = os.path.join(ROOT, "public/audio/shuhaib")
SF2 = "/usr/share/sounds/sf2/FluidR3_GM.sf2"
NARR_MP3 = os.path.join(OUT_DIR, "narration.mp3")
OUT_MP3 = os.path.join(OUT_DIR, "bg_mix.mp3")
os.makedirs(OUT_DIR, exist_ok=True)

TPQ = 480  # 60 BPM -> 480 ticks = 1.000 s
SR = 44100
DUR = 160.0


def vlq(val: int) -> bytes:
    out = [val & 0x7F]
    val >>= 7
    while val:
        out.append((val & 0x7F) | 0x80)
        val >>= 7
    return bytes(reversed(out))


class MidiBuilder:
    def __init__(self):
        self.events = []

    def program(self, ch: int, prog: int, t_sec: float = 0.0, vol: int = 100, pan: int = 64, rev: int = 75):
        tk = int(round(t_sec * TPQ))
        self.events.append((tk, 0, bytes([0xC0 | ch, prog])))
        self.events.append((tk, 1, bytes([0xB0 | ch, 7, vol])))
        self.events.append((tk, 1, bytes([0xB0 | ch, 10, pan])))
        self.events.append((tk, 1, bytes([0xB0 | ch, 91, rev])))

    def note(self, ch: int, pitch: int, vel: int, start_s: float, dur_s: float):
        t0 = max(0, int(round(start_s * TPQ)))
        t1 = max(t0 + 10, int(round((start_s + dur_s) * TPQ)))
        self.events.append((t0, 2, bytes([0x90 | ch, pitch, max(1, min(127, vel))])))
        self.events.append((t1, 3, bytes([0x80 | ch, pitch, 0])))

    def write(self, path: str):
        self.events.append((0, -1, b"\xFF\x51\x03" + struct.pack(">I", 1000000)[1:]))
        self.events.sort(key=lambda x: (x[0], x[1]))
        trk = bytearray()
        prev = 0
        for tk, _, data in self.events:
            trk.extend(vlq(tk - prev))
            trk.extend(data)
            prev = tk
        trk.extend(b"\x00\xFF\x2F\x00")
        with open(path, "wb") as f:
            f.write(b"MThd" + struct.pack(">IHHH", 6, 0, 1, TPQ))
            f.write(b"MTrk" + struct.pack(">I", len(trk)) + trk)


mb = MidiBuilder()

# Studio Multi-Sampled Instruments (NO GM 122 Seashore hiss!)
mb.program(0, 49, vol=76, pan=64, rev=95)   # Slow Strings Ensemble
mb.program(1, 42, vol=78, pan=52, rev=88)   # Solo Cello
mb.program(2, 24, vol=84, pan=74, rev=84)   # Acoustic Nylon Guitar / Oud
mb.program(3, 75, vol=66, pan=58, rev=105)  # Breath Pan Flute / Desert Ney
mb.program(4, 46, vol=76, pan=70, rev=98)   # Orchestral Harp
mb.program(5, 116, vol=66, pan=64, rev=92)  # Deep Frame Drum / Taiko (subtle tension)
mb.program(7, 123, vol=46, pan=76, rev=92)  # Sparse gentle Morning Birdsong (Madinah dawn ONLY)

# 1. Lush Overlapping Strings Bed (smooth 2.0s harmonic overlaps across scene cuts!)
string_chords = [
    (0.6, 15.8, [50, 57, 62, 66], 54),
    (14.8, 17.5, [50, 57, 63, 66], 52),
    (30.5, 15.0, [43, 55, 58, 62], 56),
    (44.0, 15.5, [48, 55, 58, 62], 58),
    (58.0, 19.5, [50, 57, 60, 64], 58),
    (76.0, 22.0, [48, 55, 62, 64], 56),
    (96.5, 13.0, [41, 53, 57, 60, 64], 60),
    (108.0, 12.5, [43, 55, 59, 62, 64], 62),
    (119.0, 17.5, [50, 57, 62, 66, 69], 66),
    (135.0, 12.0, [43, 55, 59, 66, 69], 64),
    (145.5, 13.0, [50, 57, 62, 66, 73], 62),
]
for st, dur, notes, vel in string_chords:
    for p in notes:
        mb.note(0, p, vel, st, dur)

# 2. Soulful Solo Cello Counter-Melody
cello_notes = [
    (2.5, 5.5, 50, 60), (8.2, 5.5, 51, 58), (14.2, 6.0, 50, 60), (21.0, 7.5, 45, 58),
    (32.5, 6.0, 43, 64), (39.0, 6.0, 46, 62), (46.0, 9.5, 48, 64),
    (59.5, 7.0, 50, 64), (67.0, 7.5, 53, 66), (75.5, 8.0, 52, 62), (84.5, 10.0, 50, 60),
    (98.5, 6.5, 53, 64), (105.5, 6.5, 55, 66), (112.5, 6.5, 57, 68),
    (121.0, 8.0, 62, 70), (130.0, 7.0, 61, 66), (138.0, 7.5, 59, 68), (146.5, 10.5, 62, 66),
]
for st, dur, p, vel in cello_notes:
    mb.note(1, p, vel, st, dur)

# 3. Acoustic Nylon / Oud Maqam Hijaz -> Madinah Dawn
oud_phrases = [
    (3.2, [62, 63, 66, 69, 66, 63, 62]),
    (16.2, [62, 66, 69, 70, 69, 66, 62]),
    (25.0, [57, 62, 63, 66, 62]),
    (33.5, [55, 58, 62, 67, 62, 58]),
    (47.5, [60, 62, 67, 65, 62]),
    (60.5, [62, 65, 69, 72, 69, 65, 64]),
    (73.5, [60, 64, 67, 72, 69, 67]),
    (86.0, [57, 60, 64, 69, 64]),
    (99.0, [65, 69, 72, 76, 72, 69]),
    (110.5, [67, 71, 74, 76, 74, 71]),
    (122.0, [62, 66, 69, 74, 73, 69, 66]),
    (136.5, [67, 71, 74, 78, 74, 71]),
    (147.0, [62, 66, 69, 74, 78, 81]),
]
for base_t, seq in oud_phrases:
    for idx, p in enumerate(seq):
        mb.note(2, p, 58 + (idx % 3) * 6, base_t + idx * 0.72, 2.2)

# 4. Airy Desert Ney / Pan Flute
ney_notes = [
    (11.5, 4.2, 74, 52), (16.0, 4.0, 75, 48), (20.2, 4.5, 74, 46),
    (64.5, 4.5, 74, 54), (69.5, 4.5, 76, 56), (74.5, 5.0, 77, 52),
    (102.0, 4.5, 77, 54), (107.0, 4.5, 79, 56), (112.0, 5.0, 81, 58),
    (126.5, 5.5, 86, 60), (132.5, 4.5, 85, 56), (144.0, 6.5, 86, 58),
]
for st, dur, p, vel in ney_notes:
    mb.note(3, p, vel, st, dur)

# 5. Radiant Orchestral Harp Shimmers (Acts 4-5)
harp_arps = [
    (98.0, [65, 69, 72, 76, 77, 81]),
    (109.0, [67, 71, 74, 76, 79, 83]),
    (120.0, [62, 66, 69, 73, 74, 78, 81]),
    (136.0, [67, 71, 74, 78, 79, 83]),
    (148.0, [62, 66, 69, 74, 78, 81, 86]),
]
for base_t, seq in harp_arps:
    for i, p in enumerate(seq):
        mb.note(4, p, 54 + i * 2, base_t + i * 0.24, 3.8)

# 6. Subtle Deep Frame Drum Heartbeat during Quraisy Desert Ambush (33..72s)
for k in range(15):
    bt = 33.5 + k * 2.45
    mb.note(5, 45, 50 if k % 2 == 0 else 38, bt, 1.2)
    if k % 2 == 0:
        mb.note(5, 43, 34, bt + 0.65, 0.9)

# 7. Gentle Morning Birdsong at Quba / Madinah (GM 123, fades smoothly after scene cut at 100s+)
for bt, pitch, vel in (
    (101.0, 67, 40), (108.5, 72, 38), (116.0, 69, 40),
    (125.0, 74, 42), (135.0, 71, 38), (145.5, 72, 40),
):
    mb.note(7, pitch, vel, bt, 2.2)

mid_path = "/tmp/shuhaib_score.mid"
fs_wav = "/tmp/shuhaib_fluidsynth.wav"
amb_wav = "/tmp/shuhaib_ambience.wav"
mb.write(mid_path)

subprocess.run(
    [
        "fluidsynth", "-ni", "-g", "0.85", "-r", str(SR),
        "-o", "synth.reverb.active=1",
        "-o", "synth.reverb.room-size=0.74",
        "-o", "synth.reverb.damp=0.48",
        "-o", "synth.reverb.level=0.65",
        "-o", "synth.chorus.active=1",
        "-F", fs_wav, SF2, mid_path,
    ],
    check=True,
)

# Synthesize SILKY-SMOOTH, ZERO-CRACKLE Velvet Ambience (4.5s cosine crossfades across every transition!)
N = int(SR * DUR)
t = np.linspace(0, DUR, N, endpoint=False)
rng = np.random.default_rng(16099)


def smooth_win(t_arr, a, b, fade=4.5):
    u_in = np.clip((t_arr - a) / fade, 0.0, 1.0)
    u_out = np.clip((b - t_arr) / fade, 0.0, 1.0)
    return 0.5 * (1.0 - np.cos(np.pi * u_in)) * 0.5 * (1.0 - np.cos(np.pi * u_out))


def lp_bp(sig, lo, hi):
    spec = np.fft.rfft(sig)
    freqs = np.fft.rfftfreq(len(sig), 1.0 / SR)
    # Smooth cosine-rolled frequency band (zero ringing / zero harsh hiss!)
    w = np.ones_like(freqs)
    if lo > 0:
        w *= np.clip((freqs - lo * 0.5) / (lo * 0.5 + 1e-6), 0.0, 1.0)
    w *= np.clip((hi * 1.4 - freqs) / (hi * 0.4 + 1e-6), 0.0, 1.0)
    return np.fft.irfft(spec * w, n=len(sig))


# Smooth low-warmth desert canyon wind (85-380 Hz ONLY — warm breathy breeze, ZERO high-frequency static!)
wind_env = smooth_win(t, 28.0, 99.0, fade=4.5) * (0.65 + 0.35 * np.sin(2 * np.pi * t / 11.0))
wL = lp_bp(rng.standard_normal(N), 85, 360) * wind_env * 0.040
wR = lp_bp(rng.standard_normal(N), 90, 380) * wind_env * 0.040

# Gentle warm torch fire warmth during desert pass (subtle low 120-260Hz rumble, zero harsh crackle!)
fire_env = smooth_win(t, 30.0, 96.0, fade=4.0) * (0.75 + 0.25 * np.sin(2 * np.pi * t * 1.7))
fL = lp_bp(rng.standard_normal(N), 100, 260) * fire_env * 0.018
fR = lp_bp(rng.standard_normal(N), 110, 280) * fire_env * 0.018

# Soft silky Quba oasis water murmur (smooth 400-1400 Hz filtered babble, 4.5s crossfade!)
oasis_env = smooth_win(t, 95.5, 159.0, fade=4.5) * (0.80 + 0.20 * np.sin(2 * np.pi * t * 0.45))
oL = lp_bp(rng.standard_normal(N), 380, 1350) * oasis_env * 0.014
oR = lp_bp(rng.standard_normal(N), 420, 1450) * oasis_env * 0.014

amb = np.stack([wL + fL + oL, wR + fR + oR], axis=1)
amb_pcm = (np.clip(amb, -1, 1) * 32767).astype(np.int16)
with wave.open(amb_wav, "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    wf.writeframes(amb_pcm.tobytes())

# Blend FluidSynth orchestral score + velvet crossfaded ambience -> vocal EQ + smooth sidechain ducking under Puck!
fc = (
    "[0:a]atrim=0:160.0,apad=whole_dur=160.0,volume=1.50[mus];"
    "[1:a]atrim=0:160.0,apad=whole_dur=160.0,volume=0.85[amb];"
    "[mus][amb]amix=inputs=2:duration=first:normalize=0,"
    "highpass=f=38,lowpass=f=12500,"
    "equalizer=f=2800:width_type=o:width=1.4:g=-3.5[bed];"
    "[2:a]apad=whole_dur=160.0,atrim=0:160.0[vox];"
    "[bed][vox]sidechaincompress=threshold=0.04:ratio=3.2:attack=120:release=650:makeup=1.0,"
    "afade=t=in:st=0:d=1.8,afade=t=out:st=156.5:d=3.5,"
    "alimiter=limit=0.88:level=false[out]"
)
subprocess.run(
    [
        "ffmpeg", "-y", "-i", fs_wav, "-i", amb_wav, "-i", NARR_MP3,
        "-filter_complex", fc, "-map", "[out]",
        "-ar", "44100", "-ac", "2", "-b:a", "192k", OUT_MP3,
    ],
    check=True,
)
print(f"DONE ZERO-CRACKLE bg_mix: {OUT_MP3} ({os.path.getsize(OUT_MP3)/1024:.1f} KB)")
