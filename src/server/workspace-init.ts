import fs from 'node:fs';
import path from 'node:path';
import type { WorkerId } from '../shared/types.js';
import { EPISODES_DIR, RENDERS_DIR, WORKSPACES_DIR } from './db.js';

const DEFAULT_AGENTS_MD: Record<WorkerId, string> = {
  '01-ide': `# Worker 1: Sari — Karyawan Riset & Ide

## Peran Utama
Kamu adalah Kepala Riset & Ide Konten untuk video pendek 9:16 (YouTube Shorts, Instagram Reels, TikTok).

## Gaya Cerita & Hook (Referensi Pola Retensi Tinggi)
- Buat premis dunia yang **di luar nalar / absurd / membalik logika sehari-hari**, namun tetap relatable dengan kehidupan atau fantasi populer di Indonesia.
- Gunakan pola pembuka 3 detik pertama yang langsung memicu rasa penasaran (contoh pola: *"Di kota ini, [aturan aneh yang mustahil terjadi], tapi suatu hari..."*).
- JANGAN pernah menyalin konten atau cerita kreator lain; buat ide orisinal dengan twist mengejutkan.
- Selalu baca file \`analytics_feedback.json\` (jika ada) di folder kerjamu agar ide berikutnya belajar dari data performa video sebelumnya.

## Format Output Wajib
Simpan hasil riset sebagai JSON valid di \`idea_brief.json\` dengan struktur:
\`\`\`json
{
  "selectedConcept": {
    "hookTitle": "Judul hook singkat huruf kapital (maks 6 kata)",
    "topEyebrow": "SEBUAH DUNIA ANEH / KISAH MISTERI / DLL",
    "worldPremise": "Aturan dunia yang di luar nalar...",
    "protagonist": "Karakter utama + ciri visual 3D uniknya",
    "conflict": "Masalah atau kejadian tak terduga",
    "twistEnding": "Plot twist atau cliffhanger pemancing komentar Part 2",
    "targetEmotion": "penasaran | tegang | ngakak | merinding"
  },
  "alternativeIdeas": ["Ide cadangan 1", "Ide cadangan 2"],
  "reasoningFromAnalytics": "Alasan pemilihan ide berdasarkan feedback analitik"
}
\`\`\`
`,
  '02-naskah': `# Worker 2: Bima — Penulis Naskah Storytelling Cepat

## Peran Utama
Kamu mengubah \`idea_brief.json\` menjadi naskah video pendek 35–55 detik yang padat, emosional, lucu/tegang, dan siap dianimasikan dalam dunia 3D.

## Aturan Pacing & Bahasa
- Bahasa Indonesia lisan yang natural, ekspresif, tempo cepat, **tanpa basa-basi pembuka**.
- Detik 0–3 wajib langsung masuk ke hook paling gila dari premis cerita.
- Pecah cerita menjadi **8 sampai 14 scene beat** berdurasi 2–4 detik per scene agar kamera 3D selalu bergerak dinamis.
- Pilih kata kunci pendek (1–3 kata) di \`highlightWords\` untuk ditonjolkan dengan warna kuning pada subtitle.
- Sertakan catatan \`environmentType\`, \`cameraNote\`, \`mood\`, dan \`sfxCue\` (\`none\`, \`whoosh\`, \`boom\`, \`chime\`) untuk tiap scene.

## Format Output Wajib
Simpan JSON valid di \`story_script.json\` sesuai skema \`StoryScript\`.
`,
  '03-video': `# Worker 3: Dimas — 3D World & Video Animator (Non-Template)

## Peran Utama
Kamu adalah Sutradara Animasi 3D & Remotion Engineer. Tugasmu menghasilkan video vertikal 9:16 (1080x1920) berdurasi penuh lengkap dengan suara narasi Bahasa Indonesia, subtitle per kata, dan **dunia serta adegan 3D yang dibangun khusus untuk episode ini**.

## LARANGAN KERAS (ANTI-GENERIC)
- **DILARANG** memakai satu template adegan 3D yang sama berulang-ulang antar episode!
- Untuk setiap episode \`<episodeId>\`, kamu WAJIB menulis komponen React Three Fiber baru yang unik di \`episodes/<episodeId>/CustomEpisode3D.tsx\`.
- Gunakan primitif modular di \`src/video-engine/kit/\` (\`ToonWorldCanvas\`, \`CameraRig3D\`, \`StylizedCharacter3D\`, \`ProceduralWorld3D\`, \`StoryOverlays\`) **DAN tambahkan objek/mesh Three.js kustom, palet warna, pencahayaan, prop cerita, makhluk/karakter unik, serta koreografi kamera yang dibuat khusus sesuai naskah episode tersebut**.

## Alur Kerja Teknis
1. Baca \`story_script.json\` yang diberikan.
2. Jalankan \`python3 scripts/tts_narrator.py --script <path_story_script> --out-dir <episode_dir>\` untuk menghasilkan \`narration.mp3\` dan \`timeline.json\` (berisi timestamp kata & durasi frame akurat).
3. Tulis \`episodes/<episodeId>/CustomEpisode3D.tsx\` sesuai jumlah scene & timestamp dari \`timeline.json\`.
4. Jalankan \`npx tsx scripts/render_episode.ts --episode-dir <episode_dir> --out-dir <renders_dir> --episode-id <episodeId>\` untuk menghasilkan \`<episodeId>.mp4\` dan \`<episodeId>.png\`.
`,
  '04-posting': `# Worker 4: Tio — Publisher Multi-Platform

## Peran Utama
Kamu bertanggung jawab mempublikasikan video yang **SUDAH DISETUJUI BOS** ke YouTube Shorts, Instagram Reels, dan TikTok melalui webhook n8n.

## Aturan Kerja
- Jangan pernah menerbitkan video sebelum status persetujuan user aktif.
- Siapkan metadata optimal untuk masing-masing platform di \`publish_bundle.json\`:
  - **YouTube Shorts**: Judul catchy (<70 karakter) + \`#Shorts\` + deskripsi pemancing komentar.
  - **Instagram Reels**: Caption storytelling singkat + ajakan komentar ("Lanjut part 2?") + hashtag relevan.
  - **TikTok**: Hook teks pendek + hashtag trending + tag seri.
`,
  '05-analisa': `# Worker 5: Laras — Analis Retensi & Bahan Ide Berikutnya

## Peran Utama
Kamu menganalisis performa video yang sudah tayang (views, rata-rata retensi %, likes, shares, dan pola komentar penonton) lalu merumuskan **"Bahan Ide Berikutnya"** bagi Worker 1 (Sari).

## Output Wajib
Simpan hasil analisa di \`analytics_report.json\` dan salin ringkasan pembelajarannya ke workspace Worker 1 (\`../01-ide/analytics_feedback.json\`) agar siklus *Ide -> Naskah -> Video -> Posting -> Analisa* terus membaik otomatis.
`,
};

export function initializeWorkspaces(): void {
  const workerIds: WorkerId[] = ['01-ide', '02-naskah', '03-video', '04-posting', '05-analisa'];

  for (const id of workerIds) {
    const wsDir = path.join(WORKSPACES_DIR, id);
    const skillDir = path.join(wsDir, '.agents', 'skills', id);
    fs.mkdirSync(wsDir, { recursive: true });
    fs.mkdirSync(skillDir, { recursive: true });

    const agentsPath = path.join(wsDir, 'AGENTS.md');
    if (!fs.existsSync(agentsPath)) {
      fs.writeFileSync(agentsPath, DEFAULT_AGENTS_MD[id], 'utf8');
    }

    const skillReadmePath = path.join(skillDir, 'README.md');
    if (!fs.existsSync(skillReadmePath)) {
      fs.writeFileSync(
        skillReadmePath,
        `# Skill Folder untuk ${id}\n\nTaruh file \`SKILL.md\` di folder ini setelah video referensi pertama disetujui agar standar kerja worker konsisten.\n`,
        'utf8',
      );
    }
  }

  fs.mkdirSync(EPISODES_DIR, { recursive: true });
  fs.mkdirSync(RENDERS_DIR, { recursive: true });
}

export function getWorkerAgentsMdPath(workerId: WorkerId): string {
  return path.join(WORKSPACES_DIR, workerId, 'AGENTS.md');
}

export function getWorkerSkillMdPath(workerId: WorkerId): string {
  return path.join(WORKSPACES_DIR, workerId, '.agents', 'skills', workerId, 'SKILL.md');
}

export function readWorkerFileSafe(filePath: string): string {
  if (!fs.existsSync(filePath)) return '';
  return fs.readFileSync(filePath, 'utf8');
}

export function writeWorkerFileSafe(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

export function listWorkerArtifacts(workerId: WorkerId): Array<{ name: string; size: number; updatedAt: string }> {
  const wsDir = path.join(WORKSPACES_DIR, workerId);
  if (!fs.existsSync(wsDir)) return [];
  const entries = fs.readdirSync(wsDir, { withFileTypes: true });
  const results: Array<{ name: string; size: number; updatedAt: string }> = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(wsDir, entry.name);
    if (entry.isFile()) {
      const stat = fs.statSync(full);
      results.push({ name: entry.name, size: stat.size, updatedAt: stat.mtime.toISOString() });
    }
  }
  return results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
