# Kantor AI 3D — Studio Otomasi Video Shorts

Aplikasi **Kantor AI 3D Bertingkat** dengan:
- **Gedung 3 Lantai Interaktif** (Lantai 1 aktif: Tim Video Shorts Otomatis, Lantai 2 & 3: *Coming Soon*).
- **5 AI Worker Interaktif** (`Sari`, `Bima`, `Dimas`, `Tio`, `Laras`), masing-masing memiliki terminal PTY persisten (`node-pty` + `@xterm/xterm`) yang menjalankan `agy` CLI di folder kerjanya sendiri.
- **Non-Template 3D Story Video Engine** (`Remotion` + `@remotion/three` + `edge-tts` + `ffmpeg`) di mana Worker 3 (`Dimas`) menulis komponen 3D kustom (`CustomEpisode3D.tsx`) khusus per episode.
- **Human-in-the-Loop Approval** di Meja Bos sebelum video diposting via **n8n** ke YouTube Shorts, Instagram Reels, dan TikTok.

## Autentikasi `agy` CLI di Container Coolify (Cukup Sekali)
1. Buka `https://office.hafizfajar.com` lalu klik **Terminal & Login agy** (atau lewat menu **Terminal** di Coolify dan pilih container `kantor-ai-3d`).
2. Jalankan `agy auth login`, buka URL di browser, lalu paste kode otorisasi kembali ke terminal.
3. Sesi tersimpan di volume persisten `/root/.gemini`.

## Integrasi n8n
Import workflow siap pakai dari folder `n8n/`:
- `n8n/publish-shorts-ig-tiktok.workflow.json`
- `n8n/sync-video-analytics.workflow.json`
