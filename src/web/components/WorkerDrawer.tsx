import React, { useEffect, useRef, useState } from 'react';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import { FileCode2, FolderOpen, Save, Sparkles, TerminalSquare, X } from 'lucide-react';
import type { WorkerId, WorkerProfile } from '../../shared/types';

interface WorkerDrawerProps {
  worker: WorkerProfile | null;
  onClose: () => void;
  sendWs: (msg: Record<string, unknown>) => void;
  subscribePty: (sessionId: string, onChunk: (chunk: string, isHistory: boolean) => void) => () => void;
}

const DEFAULT_SKILL_TEMPLATES: Record<WorkerId, string> = {
  '01-ide': `---
name: viral-story-ideation
description: Standar ide cerita 3D di luar nalar untuk Shorts/Reels/TikTok.
---
# Aturan Baku Ideasi
1. Buka 3 detik pertama dengan premis aturan dunia terbalik ("Di kota ini...").
2. Pastikan konflik muncul sebelum detik ke-8 dan ada twist atau cliffhanger Part 2.
3. Selalu prioritaskan pola retensi tinggi dari \`analytics_feedback.json\`.`,
  '02-naskah': `---
name: fast-paced-story-script
description: Standar naskah storytelling Indonesia cepat 35-52 detik.
---
# Aturan Baku Naskah
1. Pecah menjadi 8-14 scene beat (2-4 detik per beat).
2. Zero basa-basi; kalimat pendek bertenaga dengan 1-3 highlightWords per scene.
3. Wajib cantumkan environmentType, cameraNote, mood, dan sfxCue.`,
  '03-video': `---
name: custom-3d-remotion-director
description: Standar produksi animasi 3D non-template dengan Remotion Three + edge-tts.
---
# Aturan Baku Video 3D
1. Selalu tulis \`CustomEpisode3D.tsx\` unik per episode (dilarang copy-paste template).
2. Gunakan minimal 4 variasi sudut kamera 3D di \`CameraRig3D\`.
3. Sinkronkan \`narration.mp3\` dan \`timeline.json\` sebelum render 1080x1920.`,
  '04-posting': `---
name: multi-platform-publisher
description: Standar caption dan hashtag YT Shorts, IG Reels, dan TikTok.
---
# Aturan Baku Posting
1. Hanya eksekusi setelah Bos klik Setuju.
2. Siapkan CTA komentar pemancing Part 2 di caption.`,
  '05-analisa': `---
name: retention-loop-analyst
description: Standar analisa metrik untuk bahan ide berikutnya.
---
# Aturan Baku Analisa
1. Evaluasi retensi rata-rata, views, dan komentar terbanyak.
2. Tulis rekomendasi konkret ke \`../01-ide/analytics_feedback.json\`.`,
};

export const WorkerDrawer: React.FC<WorkerDrawerProps> = ({
  worker,
  onClose,
  sendWs,
  subscribePty,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const termContainerRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);

  const [tab, setTab] = useState<'terminal' | 'jobdesk' | 'files'>('terminal');
  const [name, setName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [model, setModel] = useState('Gemini 4 Carbon');
  const [effort, setEffort] = useState<'low' | 'medium' | 'high'>('medium');
  const [agentsMd, setAgentsMd] = useState('');
  const [skillMd, setSkillMd] = useState('');
  const [artifacts, setArtifacts] = useState<Array<{ name: string; size: number; updatedAt: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  // Sync native <dialog> open/close state
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (worker) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [worker]);

  // Fetch worker workspace config & artifacts
  useEffect(() => {
    if (!worker) return;
    setName(worker.name);
    setRoleTitle(worker.roleTitle);
    setModel(worker.model);
    setEffort(worker.effort);
    setSaveNotice(null);

    fetch(`/api/workers/${worker.id}`)
      .then((r) => r.json())
      .then((data) => {
        setAgentsMd(data.agentsMd || '');
        setSkillMd(data.skillMd || '');
        setArtifacts(Array.isArray(data.artifacts) ? data.artifacts : []);
      })
      .catch(() => {});
  }, [worker?.id]);

  // Attach xterm.js to worker PTY session
  useEffect(() => {
    if (!worker || tab !== 'terminal' || !termContainerRef.current) return;

    const term = new Terminal({
      cursorBlink: true,
      fontSize: 12.5,
      fontFamily: 'JetBrains Mono, Consolas, monospace',
      theme: {
        background: '#050816',
        foreground: '#E2E8F0',
        cursor: '#FACC15',
      },
      convertEol: true,
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(termContainerRef.current);
    fitAddon.fit();

    xtermRef.current = term;
    fitRef.current = fitAddon;

    const unsub = subscribePty(worker.id, (chunk, isHistory) => {
      if (isHistory) {
        term.clear();
      }
      term.write(chunk);
    });

    sendWs({ type: 'pty:attach', sessionId: worker.id });
    sendWs({ type: 'pty:resize', sessionId: worker.id, cols: term.cols, rows: term.rows });

    const disposable = term.onData((data) => {
      sendWs({ type: 'pty:input', sessionId: worker.id, data });
    });

    const onResize = () => {
      fitAddon.fit();
      sendWs({ type: 'pty:resize', sessionId: worker.id, cols: term.cols, rows: term.rows });
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      disposable.dispose();
      unsub();
      term.dispose();
      xtermRef.current = null;
      fitRef.current = null;
    };
  }, [worker?.id, tab]);

  const handleSaveConfig = async () => {
    if (!worker) return;
    setSaving(true);
    setSaveNotice(null);
    try {
      const res = await fetch(`/api/workers/${worker.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, roleTitle, model, effort, agentsMd, skillMd }),
      });
      if (res.ok) {
        setSaveNotice('Jobdesk, model & SKILL.md tersimpan!');
      } else {
        setSaveNotice('Gagal menyimpan perubahan.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="WorkerDrawer"
      aria-labelledby="worker-drawer-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
          onClose();
        }
      }}
    >
      <div ref={sheetRef} className="WorkerDrawer-sheet">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl text-sm font-black text-slate-950"
              style={{ backgroundColor: worker?.accentColor || '#FACC15' }}
            >
              {worker?.code || 'W'}
            </span>
            <div>
              <h1 id="worker-drawer-title" className="text-base font-bold text-white">
                {worker ? `${worker.name} — ${worker.roleTitle}` : 'Worker Terminal'}
              </h1>
              <p className="text-xs text-slate-400">
                Workspace: <code className="text-amber-300">{worker?.workspacePath}</code>
              </p>
            </div>
          </div>

          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Tutup panel worker"
            className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:border-amber-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-800 bg-slate-950/60 px-5 py-2.5">
          <button
            type="button"
            onClick={() => setTab('terminal')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'terminal' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <TerminalSquare className="h-3.5 w-3.5" />
            Live Terminal (`agy`)
          </button>
          <button
            type="button"
            onClick={() => setTab('jobdesk')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'jobdesk' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Custom Jobdesk & SKILL.md
          </button>
          <button
            type="button"
            onClick={() => setTab('files')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === 'files' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Output ({artifacts.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'terminal' && (
            <div className="flex h-full flex-col gap-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Terminal PTY interaktif khusus worker ini — ketik langsung perintah bash / agy di sini.</span>
                <button
                  type="button"
                  onClick={() => worker && sendWs({ type: 'pty:input', sessionId: worker.id, data: 'agy --version\r' })}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-amber-300 hover:border-amber-400"
                >
                  Cek agy --version
                </button>
              </div>
              <div
                ref={termContainerRef}
                className="min-h-[420px] flex-1 overflow-hidden rounded-xl border border-slate-800 bg-[#050816] p-2"
              />
            </div>
          )}

          {tab === 'jobdesk' && worker && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-medium text-slate-300">
                  Nama Worker
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="text-xs font-medium text-slate-300">
                  Jabatan
                  <input
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="text-xs font-medium text-slate-300">
                  Model `agy` CLI
                  <select
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                  >
                    <option value="Gemini 4 Carbon">Gemini 4 Carbon (Entitled / Hemat Kuota)</option>
                    <option value="Gemini 4 Hydrogen">Gemini 4 Hydrogen (Cepat & Ringan)</option>
                    <option value="Gemini 4 Neon">Gemini 4 Neon (High Capability)</option>
                    <option value="Gemini 4 Argon">Gemini 4 Argon</option>
                    <option value="Gemini 3.8 Flash">Gemini 3.8 Flash</option>
                    <option value="Claude Sonnet 5.5">Claude Sonnet 5.5</option>
                    <option value="Claude Opus 5.5">Claude Opus 5.5</option>
                    <option value="Orchestrator (Carbon)">Orchestrator (Carbon)</option>
                    <option value="Orchestrator (Neon)">Orchestrator (Neon)</option>
                    <option value="GPT-OSS 120B">GPT-OSS 120B</option>
                  </select>
                </label>
                <label className="text-xs font-medium text-slate-300">
                  Reasoning Effort
                  <select
                    value={effort}
                    onChange={(e) => setEffort(e.target.value as 'low' | 'medium' | 'high')}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
                  >
                    <option value="low">Low (Hemat Limit)</option>
                    <option value="medium">Medium (Seimbang)</option>
                    <option value="high">High (Kompleks / 3D Coding)</option>
                  </select>
                </label>
              </div>

              <label className="block text-xs font-medium text-slate-300">
                Custom Jobdesk (`AGENTS.md`)
                <textarea
                  rows={8}
                  value={agentsMd}
                  onChange={(e) => setAgentsMd(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-100"
                />
              </label>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-medium text-amber-300">
                    Standar Konsisten (`SKILL.md` — kunci setelah video pertama cocok)
                  </span>
                  <button
                    type="button"
                    onClick={() => setSkillMd(DEFAULT_SKILL_TEMPLATES[worker.id])}
                    className="flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-400/10 px-2 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-400/20"
                  >
                    <Sparkles className="h-3 w-3" />
                    Isi Template SKILL.md
                  </button>
                </div>
                <textarea
                  rows={7}
                  value={skillMd}
                  onChange={(e) => setSkillMd(e.target.value)}
                  placeholder="Kosongkan dulu atau isi setelah video pertama disetujui..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-100"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-emerald-400">{saveNotice}</span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveConfig}
                  className="flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {saving ? 'Menyimpan...' : 'Simpan Konfigurasi Worker'}
                </button>
              </div>
            </div>
          )}

          {tab === 'files' && (
            <div className="space-y-2">
              {artifacts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-slate-400">
                  Belum ada file output di workspace worker ini.
                </div>
              ) : (
                artifacts.map((file) => (
                  <div
                    key={file.name}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-3 text-xs"
                  >
                    <span className="font-mono font-semibold text-slate-100">{file.name}</span>
                    <span className="text-slate-400">{(file.size / 1024).toFixed(1)} KB</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
};
