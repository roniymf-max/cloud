# diyaul-3d

Pipeline: karakter humanoid dibuat di Blender, dunia dan render video di Remotion + Three.js.

## Alur

1. **Karakter (Blender)** — `blender/make_humanoid.py` membuat humanoid low-poly, armature 11 tulang, dan tiga klip (`idle`, `walk`, `pray`), lalu export ke GLB.
   ```
   blender -b --factory-startup -P blender/make_humanoid.py -- out/humanoid.glb
   cp out/humanoid.glb public/models/humanoid.glb
   ```
2. **Dunia & animasi (Remotion + Three.js)** — `src/components/Humanoid.tsx` memuat GLB, memutar klip berdasarkan frame (deterministik via `AnimationMixer.setTime`). `src/components/World.tsx` berisi ruangan malam dengan hujan dan latar fajar dengan masjid siluet.
3. **Scene**
   - `src/scenes/Ayat07.tsx`: ruangan (doa saat hujan) lalu jalan ke masjid saat fajar.
   - `src/scenes/Renungan09.tsx` "Kembalian yang Terlupa": warung (`src/components/Warung.tsx`), narasi `public/audio/renungan-09.wav` (75,6 detik). Potongan adegan diletakkan di jeda antarparagraf rekaman (diukur dengan Whisper lokal + `silencedetect`).

**Aturan pipeline:** Blender hanya untuk karakter manusia. Dunia, cahaya, hujan, dan teks dibuat di Three.js dalam Remotion.

**Cara memakai karakter di scene:** muat GLB di sisi DOM dengan `useHumanoidAsset()` (di luar `<ThreeCanvas>`, karena `delayRender` hanya menahan frame di sana), lalu kirim ke `<Humanoid asset={...} clip="idle" />`. Di dalam `Sequence`, frame sudah lokal, jadi `startFrame` biasanya dibiarkan 0.

## Perintah

```
npm install
npx tsc --noEmit -p .                              # type check
npx remotion still Ayat07 out/still.png --frame=300  # cek satu frame
npm run render                                     # render penuh ke out/ayat-07.mp4
npm start                                          # Remotion Studio
```

## Catatan

- Karakter saat ini masih primitif (kotak, silinder, bola). Ganti dengan mesh yang lebih detail di `make_humanoid.py` tanpa mengubah nama tulang dan klip.
- Durasi scene (20 detik ruangan) masih placeholder. Sesuaikan dengan tilawah dan narasi.
- Audio (tilawah Rizal Wahid) belum ditambahkan. Perlu izin sebelum dipakai.
- Render WebGL di container memakai SwiftShader (CPU): sekitar 5–7 menit untuk 75 detik video.
- Remotion diarahkan ke Chromium bawaan container (`remotion.config.ts`), karena host unduhan Chrome milik Remotion diblokir di sini.
