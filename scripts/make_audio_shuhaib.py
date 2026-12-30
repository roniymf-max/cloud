"""
Studio-Grade Cinematic Score & Natural Foley SFX for Sejarah Islam: Shuhaib ar-Rumi r.a. (160.0s / 2m 40s)
Engine: FluidSynth + FluidR3_GM.sf2 (142MB studio multi-sampled SoundFont) + ffmpeg vocal-sidechain ducking & mastering.
  - Real sampled Slow Strings Ensemble (GM 49) + Solo Cello (GM 42)
  - Real sampled Acoustic Nylon Guitar / Oud Maqam Hijaz -> Dmaj9 (GM 24)
  - Real sampled Breath Pan Flute / Desert Ney (GM 75)
  - Real sampled Orchestral Harp (GM 46) for Madinah Golden Dawn
  - Real sampled Taiko / Frame Drum (GM 116) for subtle desert tension
  - Real sampled Nature Ambience: Flowing Oasis Water / Wind Wash (GM 122) & Natural Morning Birdsong (GM 123)
  - Automatic ffmpeg sidechain ducking keyed off public/audio/shuhaib/narration.mp3 + vocal-clarity EQ!
"""
import os
import struct
import subprocess

ROOT = "/home/antigravity/roniymf-max/cloud"
OUT_DIR = os.path.join(ROOT, "public/audio/shuhaib")
SF2 = "/usr/share/sounds/sf2/FluidR3_GM.sf2"
NARR_MP3 = os.path.join(OUT_DIR, "narration.mp3")
OUT_MP3 = os.path.join(OUT_DIR, "bg_mix.mp3")
os.makedirs(OUT_DIR, exist_ok=True)

TPQ = 480  # ticks per quarter note at 60 BPM -> 480 ticks = exactly 1.0 second!


def vlq(val: int) -> bytes:
    out = [val & 0x7F]
    val >>= 7
    while val:
        out.append((val & 0x7F) | 0x80)
        val >>= 7
    return bytes(reversed(out))


class MidiBuilder:
    def __init__(self):
        self.events = []  # (tick, priority, bytes)

    def program(self, ch: int, prog: int, t_sec: float = 0.0, vol: int = 100, pan: int = 64, rev: int = 75):
        tk = int(round(t_sec * TPQ))
        self.events.append((tk, 0, bytes([0xC0 | ch, prog])))
        self.events.append((tk, 1, bytes([0xB0 | ch, 7, vol])))
        self.events.append((tk, 1, bytes([0xB0 | ch, 10, pan])))
        self.events.append((tk, 1, bytes([0xB0 | ch, 91, rev])))  # Reverb send

    def cc(self, ch: int, ctrl: int, val: int, t_sec: float):
        tk = int(round(t_sec * TPQ))
        self.events.append((tk, 1, bytes([0xB0 | ch, ctrl, max(0, min(127, val))])))

    def note(self, ch: int, pitch: int, vel: int, start_s: float, dur_s: float):
        t0 = max(0, int(round(start_s * TPQ)))
        t1 = max(t0 + 10, int(round((start_s + dur_s) * TPQ)))
        self.events.append((t0, 2, bytes([0x90 | ch, pitch, max(1, min(127, vel))])))
        self.events.append((t1, 3, bytes([0x80 | ch, pitch, 0])))

    def write(self, path: str):
        # Tempo = 1,000,000 us/quarter (60 BPM -> 1 beat = 1 second)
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

# Instrument Setup (FluidR3_GM Studio Multi-Sampled Patches)
mb.program(0, 49, vol=72, pan=64, rev=95)   # Slow Strings Ensemble (lush warm bed)
mb.program(1, 42, vol=76, pan=52, rev=88)   # Solo Cello (soulful emotional line)
mb.program(2, 24, vol=82, pan=74, rev=82)   # Nylon Acoustic Guitar / Oud (Maqam Hijaz plucks)
mb.program(3, 75, vol=64, pan=58, rev=105)  # Pan Flute / Desert Ney (airy breathy motif)
mb.program(4, 46, vol=74, pan=70, rev=98)   # Orchestral Harp (Madinah golden sunrise!)
mb.program(5, 116, vol=68, pan=64, rev=92)  # Taiko / Deep Frame Drum (subtle desert tension)
mb.program(6, 122, vol=44, pan=48, rev=100) # Real Sampled Seashore / Wind & Oasis Water Wash
mb.program(7, 123, vol=54, pan=78, rev=85)  # Real Sampled Morning Birdsong (Quba / Madinah!)

# 1. Lush Cinematic Strings Bed (D Hijaz -> Gm -> Dm9 -> Fmaj7 -> Dmaj9)
# MIDI note reference: D3=50, Eb3=51, F3=53, F#3=54, G3=55, A3=57, Bb3=58, C4=60, D4=62, E4=64, F4=65, F#4=66, G4=67, A4=69
string_chords = [
    # Act 1: Makkah Night (D Hijaz contemplative)
    (0.8, 14.5, [50, 57, 62, 66], 54),
    (15.0, 15.5, [50, 57, 63, 66], 52),
    # Act 2: Rocky Desert Pass (Gm / C tension)
    (31.0, 13.5, [43, 55, 58, 62], 58),
    (44.5, 13.5, [48, 55, 58, 62], 60),
    # Act 3: Noble Courage & Sacrifice (Dm9 -> Csus2 -> Asus4)
    (58.5, 18.0, [50, 57, 60, 64], 58),
    (76.5, 20.0, [48, 55, 62, 64], 56),
    # Act 4: Quba / Madinah Golden Dawn (Fmaj7 -> G6)
    (97.0, 11.5, [41, 53, 57, 60, 64], 62),
    (108.5, 10.5, [43, 55, 59, 62, 64], 64),
    # Act 5: "Rabihal-bai'u Aba Yahya!" (Radiant Dmaj9 -> Gmaj7 -> Dmaj9)
    (119.5, 16.0, [50, 57, 62, 66, 69], 68),
    (135.5, 10.5, [43, 55, 59, 66, 69], 66),
    (146.0, 12.5, [50, 57, 62, 66, 73], 64),
]
for st, dur, notes, vel in string_chords:
    for p in notes:
        mb.note(0, p, vel, st, dur)

# 2. Soulful Solo Cello Counter-Melody (warm low-mid emotional anchor)
cello_notes = [
    (2.5, 5.5, 50, 62), (8.2, 5.5, 51, 58), (14.2, 6.0, 50, 60), (21.0, 7.5, 45, 58),
    (32.5, 6.0, 43, 66), (39.0, 6.0, 46, 64), (46.0, 9.5, 48, 66),
    (59.5, 7.0, 50, 64), (67.0, 7.5, 53, 66), (75.5, 8.0, 52, 62), (84.5, 10.0, 50, 60),
    (98.0, 6.5, 53, 66), (105.0, 6.5, 55, 68), (112.0, 6.5, 57, 70),
    (121.0, 8.0, 62, 72), (130.0, 7.0, 61, 68), (138.0, 7.5, 59, 70), (146.5, 10.5, 62, 68),
]
for st, dur, p, vel in cello_notes:
    mb.note(1, p, vel, st, dur)

# 3. Acoustic Nylon / Oud Maqam Hijaz -> Dawn Arpeggios (human micro-timing & gentle dynamics)
oud_phrases = [
    # Act 1 (Makkah Hijaz: D, Eb, F#, G, A)
    (3.2, [62, 63, 66, 69, 66, 63, 62]),
    (16.2, [62, 66, 69, 70, 69, 66, 62]),
    (25.0, [57, 62, 63, 66, 62]),
    # Act 2 (Desert pass suspense)
    (33.5, [55, 58, 62, 67, 62, 58]),
    (47.5, [60, 62, 67, 65, 62]),
    # Act 3 (Dignified sacrifice)
    (60.5, [62, 65, 69, 72, 69, 65, 64]),
    (73.5, [60, 64, 67, 72, 69, 67]),
    (86.0, [57, 60, 64, 69, 64]),
    # Act 4 (Quba sunrise)
    (99.0, [65, 69, 72, 76, 72, 69]),
    (110.5, [67, 71, 74, 76, 74, 71]),
    # Act 5 (Triumphant renewal)
    (122.0, [62, 66, 69, 74, 73, 69, 66]),
    (136.5, [67, 71, 74, 78, 74, 71]),
    (147.0, [62, 66, 69, 74, 78, 81]),
]
for base_t, seq in oud_phrases:
    for idx, p in enumerate(seq):
        mb.note(2, p, 58 + (idx % 3) * 6, base_t + idx * 0.72, 2.2)

# 4. Airy Breath Pan Flute / Desert Ney (haunting emotional highlights during pauses & peaks)
ney_notes = [
    (11.5, 4.2, 74, 54), (16.0, 4.0, 75, 50), (20.2, 4.5, 74, 48),
    (64.5, 4.5, 74, 56), (69.5, 4.5, 76, 58), (74.5, 5.0, 77, 54),
    (102.0, 4.5, 77, 56), (107.0, 4.5, 79, 58), (112.0, 5.0, 81, 60),
    (126.5, 5.5, 86, 62), (132.5, 4.5, 85, 58), (144.0, 6.5, 86, 60),
]
for st, dur, p, vel in ney_notes:
    mb.note(3, p, vel, st, dur)

# 5. Radiant Orchestral Harp Shimmers (Acts 4-5 Madinah Golden Hour!)
harp_arps = [
    (97.5, [65, 69, 72, 76, 77, 81]),
    (109.0, [67, 71, 74, 76, 79, 83]),
    (120.0, [62, 66, 69, 73, 74, 78, 81]),
    (136.0, [67, 71, 74, 78, 79, 83]),
    (148.0, [62, 66, 69, 74, 78, 81, 86]),
]
for base_t, seq in harp_arps:
    for i, p in enumerate(seq):
        mb.note(4, p, 56 + i * 2, base_t + i * 0.24, 3.8)

# 6. Subtle Deep Frame Drum / Taiko Heartbeat (Acts 2-3 Desert Ambush tension ONLY: 32..72s)
for k in range(16):
    bt = 32.5 + k * 2.4
    mb.note(5, 45, 52 if k % 2 == 0 else 40, bt, 1.2)
    if k % 2 == 0:
        mb.note(5, 43, 36, bt + 0.65, 0.9)

# 7. Real Sampled Nature Ambience (FluidR3_GM GM 122 Wind/Oasis Water & GM 123 Natural Morning Birdsong)
# Soft desert night wind wash during Acts 2-3 (31..96s)
mb.note(6, 48, 36, 31.0, 32.0)
mb.note(6, 50, 34, 63.0, 33.0)
# Gentle Madinah oasis water stream trickle (higher register GM 122, Acts 4-5: 97..156s)
mb.note(6, 64, 42, 97.0, 30.0)
mb.note(6, 64, 40, 127.0, 29.0)
# Natural real-sampled morning birdsong at Quba / Madinah (GM 123, sparse & pleasant!)
for bt, pitch, vel in (
    (99.5, 67, 46), (106.0, 72, 42), (114.0, 69, 44),
    (123.5, 74, 46), (133.0, 71, 42), (143.5, 72, 44), (151.0, 69, 38),
):
    mb.note(7, pitch, vel, bt, 2.4)

mid_path = "/tmp/shuhaib_score.mid"
raw_wav = "/tmp/shuhaib_fluidsynth.wav"
mb.write(mid_path)

# Render MIDI -> Studio 44.1 kHz Stereo WAV via FluidSynth + FluidR3_GM.sf2
subprocess.run(
    [
        "fluidsynth", "-ni", "-g", "0.85", "-r", "44100",
        "-o", "synth.reverb.active=1",
        "-o", "synth.reverb.room-size=0.72",
        "-o", "synth.reverb.damp=0.45",
        "-o", "synth.reverb.level=0.65",
        "-o", "synth.chorus.active=1",
        "-F", raw_wav, SF2, mid_path,
    ],
    check=True,
)

# Cinema Mastering + Automatic Vocal Sidechain Ducking keyed off narration.mp3!
# - Carves -3.5 dB around 2.8 kHz so Puck's voice sits crystal-clear in front
# - Sidechain compresses bg_mix smoothly underneath narration speech (-4.5 dB dip, 650ms release)
# - Smooth 1.5s fade-in and 3.0s fade-out at 160.0s
fc = (
    "[0:a]atrim=0:160.0,apad=whole_dur=160.0,"
    "highpass=f=38,lowpass=f=13500,"
    "equalizer=f=2800:width_type=o:width=1.4:g=-3.5,"
    "volume=1.55[bed];"
    "[1:a]apad=whole_dur=160.0,atrim=0:160.0[vox];"
    "[bed][vox]sidechaincompress=threshold=0.04:ratio=3.2:attack=120:release=650:makeup=1.0,"
    "afade=t=in:st=0:d=1.5,afade=t=out:st=156.8:d=3.2,"
    "alimiter=limit=0.88:level=false[out]"
)
subprocess.run(
    [
        "ffmpeg", "-y", "-i", raw_wav, "-i", NARR_MP3,
        "-filter_complex", fc, "-map", "[out]",
        "-ar", "44100", "-ac", "2", "-b:a", "192k", OUT_MP3,
    ],
    check=True,
)
print(f"DONE Studio FluidSynth + Sidechain bg_mix: {OUT_MP3} ({os.path.getsize(OUT_MP3)/1024:.1f} KB)")
