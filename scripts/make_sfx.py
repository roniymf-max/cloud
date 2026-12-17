"""Synthesise the Diyaul Islah SFX set (original, made from noise and sine partials).

Outputs 48 kHz stereo WAVs in public/audio/sfx/.
"""
import os
import wave

import numpy as np

SR = 48000
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'audio', 'sfx')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)


def write(name, x):
    x = np.asarray(x, dtype=np.float64)
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    peak = np.abs(x).max()
    x = x / peak * 0.89  # -1 dBFS; levels are set in the mix
    pcm = (x * 32767).astype('<i2')
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print(name, f'{len(x) / SR:.2f}s')


def t_axis(dur):
    return np.arange(int(dur * SR)) / SR


def reverb(x, dur=2.2, decay=3.2, mix=0.35, seed=1):
    """Stereo convolution with exponentially decaying filtered noise."""
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    outs = []
    for ch in range(2):
        ir = r.standard_normal(n) * np.exp(-decay * t)
        # darken the tail a little
        ir = np.convolve(ir, np.ones(6) / 6, mode='same')
        ir[: int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
        ir /= np.sqrt((ir ** 2).sum())
        L = len(x) + n
        y = np.fft.irfft(np.fft.rfft(x, L) * np.fft.rfft(ir, L), L)
        outs.append(y)
    wet = np.stack(outs, 1)
    dry = np.zeros_like(wet)
    dry[: len(x)] = x[:, None]
    return dry * (1 - mix) + wet * mix * 3.0


def stft_filter_noise(dur, center_fn, width_fn, env_fn, seed=0):
    """Noise shaped per STFT frame by a gaussian band around center_fn(t)."""
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    noise = r.standard_normal(n + 4096)
    hop, win = 512, 2048
    w = np.hanning(win)
    freqs = np.fft.rfftfreq(win, 1 / SR)
    out = np.zeros(n + 4096)
    norm = np.zeros(n + 4096)
    for i in range(0, n, hop):
        tt = i / SR
        seg = noise[i:i + win] * w
        S = np.fft.rfft(seg)
        c, bw = center_fn(tt), width_fn(tt)
        g = np.exp(-0.5 * (np.log(np.maximum(freqs, 1) / c) / bw) ** 2)
        out[i:i + win] += np.fft.irfft(S * g, win) * w * env_fn(tt)
        norm[i:i + win] += w ** 2
    out = out / np.maximum(norm, 1e-3)
    return out[:n]


def bell(freq, dur, amp=1.0, decay=2.5, partials=((1, 1), (2.756, 0.45), (5.404, 0.22), (8.933, 0.1))):
    t = t_axis(dur)
    y = np.zeros_like(t)
    for ratio, a in partials:
        y += a * np.sin(2 * np.pi * freq * ratio * t) * np.exp(-decay * ratio ** 0.6 * t)
    att = np.minimum(t / 0.004, 1)
    return amp * y * att


def place(dst, src, at):
    i = int(at * SR)
    j = min(len(dst), i + len(src))
    dst[i:j] += src[: j - i]


def smooth_env(t, a, peak, b):
    """rise from a to peak, fall to b (seconds), cosine shaped."""
    up = np.clip((t - a) / (peak - a), 0, 1)
    dn = np.clip((b - t) / (b - peak), 0, 1)
    return np.where(t < peak, 0.5 - 0.5 * np.cos(np.pi * up), 0.5 - 0.5 * np.cos(np.pi * dn))


# 1. Title: airy whoosh rising into a soft glint ------------------------------
def title_sting():
    dur = 3.2
    wh = stft_filter_noise(
        1.4,
        center_fn=lambda t: 350 * (3200 / 350) ** min(t / 0.95, 1),
        width_fn=lambda t: 0.55,
        env_fn=lambda t: float(smooth_env(np.array(t), 0.0, 0.95, 1.4)),
        seed=11,
    )
    x = np.zeros(int(dur * SR))
    place(x, wh * 0.55, 0.0)
    for k, (f, at, a) in enumerate([(1318.5, 0.92, 0.32), (1760.0, 1.02, 0.22), (2637.0, 1.10, 0.14)]):
        place(x, bell(f, 2.2, a, decay=2.2), at)
    return reverb(x, dur=2.4, decay=2.6, mix=0.4, seed=3)


# 2. Time-skip swish (soft, short) --------------------------------------------
def swish():
    dur = 0.9
    wh = stft_filter_noise(
        dur,
        center_fn=lambda t: 600 * (2400 / 600) ** (t / dur),
        width_fn=lambda t: 0.45,
        env_fn=lambda t: float(smooth_env(np.array(t), 0.0, 0.42, dur)),
        seed=21,
    )
    return reverb(wh, dur=1.2, decay=4.5, mix=0.3, seed=5)


# 3. Ayat chime: warm low bell with a gentle pad swell -------------------------
def ayat_chime():
    dur = 4.5
    t = t_axis(dur)
    x = bell(392.0, dur, 0.55, decay=1.1) + bell(587.3, dur, 0.28, decay=1.3)
    pad = sum(np.sin(2 * np.pi * f * t + p) for f, p in [(196.0, 0), (293.7, 1.1), (392.0, 2.3)])
    pad *= smooth_env(t, 0.0, 1.4, dur) * 0.09
    return reverb(x + pad, dur=3.0, decay=2.0, mix=0.45, seed=9)


# 4. Logo sting: whoosh in, soft low hit, sparkle ----------------------------
def logo_sting():
    dur = 3.6
    x = np.zeros(int(dur * SR))
    wh = stft_filter_noise(
        0.9,
        center_fn=lambda t: 250 * (2600 / 250) ** min(t / 0.6, 1),
        width_fn=lambda t: 0.6,
        env_fn=lambda t: float(smooth_env(np.array(t), 0.0, 0.6, 0.9)),
        seed=31,
    )
    place(x, wh * 0.5, 0.0)
    th = t_axis(1.4)
    f0 = 95 * np.exp(-th * 3) + 48
    hit = np.sin(2 * np.pi * np.cumsum(f0) / SR) * np.exp(-th * 4.2) * np.minimum(th / 0.006, 1)
    place(x, hit * 0.9, 0.6)
    place(x, bell(784.0, 2.6, 0.38, decay=1.6), 0.6)
    place(x, bell(1568.0, 2.2, 0.18, decay=2.0), 0.66)
    for k, f in enumerate([2093.0, 2637.0, 3136.0, 3951.0]):
        place(x, bell(f, 1.2, 0.07, decay=3.5), 0.72 + 0.06 * k)
    return reverb(x, dur=2.6, decay=2.4, mix=0.38, seed=13)


write('title.wav', title_sting())
write('swish.wav', swish())
write('ayat.wav', ayat_chime())
write('logo.wav', logo_sting())
