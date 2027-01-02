"""
Assemble Syaikh Yasser Al-Dosari QS. Al-Insyirah [94]: 1-8 recitation + ZERO-CRACKLE studio FluidSynth & nature soundscape (68.0s / 2,040 frames).
Outputs:
  - public/audio/insyirah/recitation.mp3
  - public/audio/insyirah/bg_mix.mp3
  - public/audio/insyirah/cues_synced.json
"""
import json
import os
import struct
import subprocess
import wave
import numpy as np

ROOT = "/home/antigravity/roniymf-max/cloud"
RAW_DIR = "/tmp/insyirah_raw"
OUT_DIR = os.path.join(ROOT, "public/audio/insyirah")
SF2 = "/usr/share/sounds/sf2/FluidR3_GM.sf2"
os.makedirs(OUT_DIR, exist_ok=True)

SR = 44100
DUR = 68.0
TPQ = 480

VERSES = [
    ("basmalah", 2.2, "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", "Dengan menyebut nama Allah Yang Maha Pengasih lagi Maha Penyayang"),
    ("a1", 2.6, "أَلَمْ نَشْرَحْ لَكَ صَدْرَكَ", "Bukankah Kami telah melapangkan dadamu (Muhammad)?"),
    ("a2", 2.6, "وَوَضَعْنَا عَنكَ وِزْرَكَ", "Dan Kami telah menghilangkan beban darimu,"),
    ("a3", 2.8, "الَّذِي أَنقَضَ ظَهْرَكَ", "yang memberatkan punggungmu,"),
    ("a4", 3.8, "وَرَفَعْنَا لَكَ ذِكْرَكَ", "dan Kami tinggikan sebutan (nama)mu bagimu."),
    ("a5", 4.2, "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا", "Maka sesungguhnya beserta kesulitan ada kemudahan,"),
    ("a6", 4.2, "إِنَّ مَعَ الْعُسْرِ يُسْرًا", "sesungguhnya beserta kesulitan itu ada kemudahan."),
    ("a7", 3.6, "فَإِذَا فَرَغْتَ فَانصَبْ", "Maka apabila engkau telah selesai (dari suatu urusan), tetaplah bekerja keras (untuk urusan yang lain),"),
    ("a8", 4.5, "وَإِلَىٰ رَبِّكَ فَارْغَب", "dan hanya kepada Tuhanmulah engkau berharap."),
]


def load_mp3_pcm(path: str):
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"])
    x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
    # Clean trim + silky 30ms cosine fade-in/out so zero clicks ever occur
    mag = np.max(np.abs(x), axis=1)
    nz = np.where(mag > 0.004)[0]
    if len(nz):
        a = max(0, nz[0] - int(0.05 * SR))
        b = min(len(x), nz[-1] + int(0.12 * SR))
        x = x[a:b]
    fi = min(int(0.03 * SR), len(x) // 4)
    fo = min(int(0.06 * SR), len(x) // 4)
    if fi > 0:
        x[:fi] *= (0.5 * (1.0 - np.cos(np.pi * np.linspace(0, 1, fi))))[:, None]
    if fo > 0:
        x[-fo:] *= (0.5 * (1.0 + np.cos(np.pi * np.linspace(0, 1, fo))))[:, None]
    return x


N = int(SR * DUR)
rec = np.zeros((N, 2), dtype=np.float64)
cues = []
cur_t = 3.2  # 3.2s cinematic rain intro before Basmalah

for key, pause_after, ar, id_text in VERSES:
    seg = load_mp3_pcm(os.path.join(RAW_DIR, f"{key}.mp3"))
    dur_v = len(seg) / SR
    i0 = int(cur_t * SR)
    i1 = min(N, i0 + len(seg))
    rec[i0:i1] += seg[:i1 - i0]
    cues.append({
        "id": key,
        "from": round(cur_t, 2),
        "to": round(cur_t + dur_v, 2),
        "ar": ar,
        "id_text": id_text,
    })
    cur_t += dur_v + pause_after

# Normalize recitation cleanly and add gentle natural mosque-hall warmth via ffmpeg
rec_wav = "/tmp/insyirah_rec_raw.wav"
rec_mp3 = os.path.join(OUT_DIR, "recitation.mp3")
peak = np.max(np.abs(rec)) + 1e-9
rec_norm = (np.clip(rec / peak * 0.88, -1, 1) * 32767).astype(np.int16)
with wave.open(rec_wav, "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    wf.writeframes(rec_norm.tobytes())

subprocess.run(
    [
        "ffmpeg", "-y", "-i", rec_wav,
        "-af", "highpass=f=65,aecho=0.8:0.88:42|78:0.16|0.09,alimiter=limit=0.90:level=false",
        "-ar", str(SR), "-ac", "2", "-b:a", "192k", rec_mp3,
    ],
    check=True,
)

with open(os.path.join(OUT_DIR, "cues_synced.json"), "w", encoding="utf-8") as f:
    json.dump({"qari": "Yasser Al-Dosari", "total_duration": DUR, "cues": cues}, f, ensure_ascii=False, indent=2)

print("Synced Al-Insyirah cues:")
for c in cues:
    print(f"  {c['id']:8s}: {c['from']:5.2f}s - {c['to']:5.2f}s")

# ---------- Studio FluidSynth Emotional Score + Smooth Zero-Crackle Rain-to-Dawn Nature Ambience ----------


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

    def program(self, ch: int, prog: int, t_sec: float = 0.0, vol: int = 100, pan: int = 64, rev: int = 85):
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
mb.program(0, 49, vol=68, pan=64, rev=100)  # Lush Slow Strings Ensemble
mb.program(1, 42, vol=72, pan=54, rev=92)   # Solo Cello
mb.program(2, 46, vol=74, pan=72, rev=102)  # Orchestral Harp (dawn breakthrough!)
mb.program(3, 123, vol=44, pan=78, rev=92)  # Gentle Morning Birdsong (dawn ONLY: 36..64s)

# Emotional harmonic arc: Rainy Storm D minor (0..32s) -> Radiant Sunrise Fmaj7 -> G6 -> Dmaj9 (32..68s)
chords = [
    (0.5, 11.5, [50, 57, 60, 64], 50),        # Dm9 (stormy weight)
    (11.0, 11.5, [46, 53, 57, 62], 52),       # Bbmaj7 (burden on the back)
    (21.5, 11.5, [48, 55, 62, 64], 54),       # Csus2 (clouds parting)
    (32.0, 11.5, [41, 53, 57, 60, 64], 60),   # Fmaj7 ("Fa inna ma'al-'usri yusra!")
    (42.5, 11.5, [43, 55, 59, 62, 64], 62),   # G6 ("Inna ma'al-'usri yusra!")
    (53.0, 14.5, [50, 57, 62, 66, 73], 64),   # Dmaj9 ("Wa ila rabbika farghab!")
]
for st, dur_c, notes, vel in chords:
    for p in notes:
        mb.note(0, p, vel, st, dur_c)

# Soulful cello line
for st, dur_c, p, vel in [
    (2.0, 7.5, 50, 56), (12.0, 8.0, 46, 58), (22.5, 8.5, 48, 58),
    (33.5, 8.0, 53, 64), (44.0, 8.0, 55, 66), (54.5, 11.5, 62, 66),
]:
    mb.note(1, p, vel, st, dur_c)

# Golden sunrise harp shimmers (32.5..64s)
for base_t, seq in [
    (32.8, [65, 69, 72, 76, 77, 81]),
    (43.2, [67, 71, 74, 76, 79, 83]),
    (54.0, [62, 66, 69, 73, 74, 78, 81]),
]:
    for i, p in enumerate(seq):
        mb.note(2, p, 52 + i * 2, base_t + i * 0.25, 4.0)

# Sparse gentle morning birdsong after storm clears
for bt, p, vel in ((37.5, 69, 40), (45.5, 72, 42), (53.5, 74, 40), (60.5, 71, 36)):
    mb.note(3, p, vel, bt, 2.2)

mid_path = "/tmp/insyirah_score.mid"
fs_wav = "/tmp/insyirah_fs.wav"
amb_wav = "/tmp/insyirah_amb.wav"
mb.write(mid_path)

subprocess.run(
    [
        "fluidsynth", "-ni", "-g", "0.85", "-r", str(SR),
        "-o", "synth.reverb.active=1",
        "-o", "synth.reverb.room-size=0.76",
        "-o", "synth.reverb.damp=0.46",
        "-o", "synth.reverb.level=0.68",
        "-F", fs_wav, SF2, mid_path,
    ],
    check=True,
)

# Smooth zero-crackle rain -> distant soft thunder -> peaceful dawn river stream
t = np.linspace(0, DUR, N, endpoint=False)
rng = np.random.default_rng(94056)


def smooth_win(t_arr, a, b, fade=4.0):
    u_in = np.clip((t_arr - a) / fade, 0.0, 1.0)
    u_out = np.clip((b - t_arr) / fade, 0.0, 1.0)
    return 0.5 * (1.0 - np.cos(np.pi * u_in)) * 0.5 * (1.0 - np.cos(np.pi * u_out))


def lp_bp(sig, lo, hi):
    spec = np.fft.rfft(sig)
    freqs = np.fft.rfftfreq(len(sig), 1.0 / SR)
    w = np.ones_like(freqs)
    if lo > 0:
        w *= np.clip((freqs - lo * 0.5) / (lo * 0.5 + 1e-6), 0.0, 1.0)
    w *= np.clip((hi * 1.4 - freqs) / (hi * 0.4 + 1e-6), 0.0, 1.0)
    return np.fft.irfft(spec * w, n=len(sig))


# 1. Velvet night rain shower (warm low-mid rain patter, 160-1900 Hz — soothing, ZERO harsh white hiss!)
rain_env = smooth_win(t, -1.0, 34.5, fade=4.5) * (0.78 + 0.22 * np.sin(2 * np.pi * t / 9.0))
rL = lp_bp(rng.standard_normal(N), 160, 1850) * rain_env * 0.032
rR = lp_bp(rng.standard_normal(N), 180, 1950) * rain_env * 0.032

# 2. Distant muffled storm rumble (45-130 Hz at t=5.5s and t=21.0s)
th_env = np.exp(-((t - 5.5) / 2.2) ** 2) * 0.08 + np.exp(-((t - 21.0) / 2.5) ** 2) * 0.07
thL = lp_bp(rng.standard_normal(N), 40, 125) * th_env
thR = lp_bp(rng.standard_normal(N), 42, 130) * th_env

# 3. Gentle peaceful dawn river stream beneath stone bridge (31..67.5s, 4.5s crossfade!)
riv_env = smooth_win(t, 30.5, 67.5, fade=4.5) * (0.82 + 0.18 * np.sin(2 * np.pi * t * 0.55))
vL = lp_bp(rng.standard_normal(N), 340, 1400) * riv_env * 0.016
vR = lp_bp(rng.standard_normal(N), 370, 1480) * riv_env * 0.016

amb = np.stack([rL + thL + vL, rR + thR + vR], axis=1)
amb_pcm = (np.clip(amb, -1, 1) * 32767).astype(np.int16)
with wave.open(amb_wav, "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    wf.writeframes(amb_pcm.tobytes())

out_mp3 = os.path.join(OUT_DIR, "bg_mix.mp3")
fc = (
    f"[0:a]atrim=0:{DUR},apad=whole_dur={DUR},volume=1.35[mus];"
    f"[1:a]atrim=0:{DUR},apad=whole_dur={DUR},volume=0.88[amb];"
    "[mus][amb]amix=inputs=2:duration=first:normalize=0,"
    "highpass=f=38,lowpass=f=12000,"
    "equalizer=f=2400:width_type=o:width=1.5:g=-4.0[bed];"
    f"[2:a]apad=whole_dur={DUR},atrim=0:{DUR}[vox];"
    "[bed][vox]sidechaincompress=threshold=0.035:ratio=3.5:attack=100:release=600:makeup=1.0,"
    f"afade=t=in:st=0:d=1.6,afade=t=out:st={DUR-3.2}:d=3.2,"
    "alimiter=limit=0.88:level=false[out]"
)
subprocess.run(
    [
        "ffmpeg", "-y", "-i", fs_wav, "-i", amb_wav, "-i", rec_mp3,
        "-filter_complex", fc, "-map", "[out]",
        "-ar", str(SR), "-ac", "2", "-b:a", "192k", out_mp3,
    ],
    check=True,
)
print(f"DONE Al-Insyirah audio: recitation.mp3 & bg_mix.mp3 ({os.path.getsize(out_mp3)/1024:.1f} KB)")
