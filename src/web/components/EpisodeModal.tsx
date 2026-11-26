import React, { useEffect, useRef, useState } from 'react';
import { BarChart3, CheckCircle2, Film, Play, RotateCcw, Send, Settings, Sparkles, Trash2, X } from 'lucide-react';
import type { AppSettings, EpisodeRecord } from '../../shared/types';

interface EpisodeModalProps {
  open: boolean;
  onClose: () => void;
  episodes: EpisodeRecord[];
  settings: AppSettings;
  onSettingsUpdated: (next: AppSettings) => void;
}

export const EpisodeModal: React.FC<EpisodeModalProps> = ({
  open,
  onClose,
  episodes,
  settings,
  onSettingsUpdated,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [topicPrompt, setTopicPrompt] = useState(
    'Di kota ini setiap mimpi yang kamu ceritakan ke orang lain akan menjadi nyata besok pagi, tapi...',
  );
  const [voiceActor, setVoiceActor] = useState(settings.defaultVoice || 'id-ID-ArdiNeural');
  const [revisionNotes, setRevisionNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const [n8nUrl, setN8nUrl] = useState(settings.n8nPublishWebhookUrl || '');
  const [maxConcurrent, setMaxConcurrent] = useState(settings.maxConcurrentAgy || 1);

  const [views, setViews] = useState(12500);
  const [retention, setRetention] = useState(78);
  const [commentPattern, setCommentPattern] = useState('Banyak yang komen minta Part 2 & suka twist di akhir');

  useEffect(() => {
    setN8nUrl(settings.n8nPublishWebhookUrl || '');
    setMaxConcurrent(settings.maxConcurrentAgy || 1);
  }, [settings]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open]);

  // Light-dismiss fallback for browsers without <dialog closedby="any">
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg || 'closedBy' in HTMLDialogElement.prototype) return;
    const outside = (e: PointerEvent) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) onClose();
    };
    dlg.addEventListener('pointerdown', onDown);
    dlg.addEventListener('pointerup', onUp);
    return () => {
      dlg.removeEventListener('pointerdown', onDown);
      dlg.removeEventListener('pointerup', onUp);
    };
  }, [onClose]);

  const activeEpisode =
    episodes.find((e) => e.id === selectedId) ||
    episodes.find((e) => e.stage === 'waiting_approval') ||
    episodes[0] ||
    null;

  const startPipeline = async () => {
    if (!topicPrompt.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/episodes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topicPrompt, voiceActor }),
      });
      const created = (await res.json()) as EpisodeRecord;
      if (created?.id) setSelectedId(created.id);
    } finally {
      setBusy(false);
    }
  };

  const runDemo3D = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/episodes/demo-3d', { method: 'POST' });
      const created = (await res.json()) as EpisodeRecord;
      if (created?.id) setSelectedId(created.id);
    } finally {
      setBusy(false);
    }
  };

  const approveEpisode = async (id: string) => {
    setBusy(true);
    try {
      await fetch(`/api/episodes/${id}/approve`, { method: 'POST' });
    } finally {
      setBusy(false);
    }
  };

  const reviseEpisode = async (id: string) => {
    setBusy(true);
    try {
      await fetch(`/api/episodes/${id}/revise`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: revisionNotes || 'Percepat cut adegan 3D & pertajam hook awal.' }),
      });
      setRevisionNotes('');
    } finally {
      setBusy(false);
    }
  };

  const submitAnalytics = async (id: string) => {
    setBusy(true);
    try {
      await fetch(`/api/episodes/${id}/analytics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          views,
          likes: Math.round(views * 0.08),
          comments: Math.round(views * 0.012),
          shares: Math.round(views * 0.015),
          avgRetentionPct: retention,
          topCommentPattern: commentPattern,
        }),
      });
    } finally {
      setBusy(false);
    }
  };

  const saveSettings = async () => {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        n8nPublishWebhookUrl: n8nUrl,
        maxConcurrentAgy: Number(maxConcurrent),
      }),
    });
    if (res.ok) {
      onSettingsUpdated(await res.json());
      setShowSettings(false);
    }
  };

  const failedCount = episodes.filter((e) => e.stage === 'failed').length;

  const handleDeleteEpisode = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setBusy(true);
    try {
      await fetch(`/api/episodes/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (selectedId === id) {
        setSelectedId(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleClearFailed = async () => {
    if (failedCount === 0) return;
    setBusy(true);
    try {
      await fetch('/api/episodes?stage=failed', { method: 'DELETE' });
      if (activeEpisode?.stage === 'failed') {
        setSelectedId(null);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="AppModal"
      aria-labelledby="episode-modal-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={onClose}
    >
      {/* Modal Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-slate-950">
            <Film className="h-5 w-5" />
          </div>
          <div>
            <h1 id="episode-modal-title" className="text-base font-bold text-white">
              Meja Bos • Studio Produksi & Approval Video 3D
            </h1>
            <p className="text-xs text-slate-400">
              Mulai produksi otomatis, preview render 9:16, klik Setuju untuk posting via n8n, & tutup loop Analisa.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400"
          >
            <Settings className="h-3.5 w-3.5" />
            n8n & Kuota
          </button>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Tutup studio"
            className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:border-amber-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-6 lg:grid-cols-12">
        {/* Left column: Launch + Episode List */}
        <div className="space-y-4 lg:col-span-5">
          {showSettings && (
            <div className="space-y-3 rounded-2xl border border-sky-500/40 bg-sky-950/20 p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
                Pengaturan Webhook n8n & Antrean `agy`
              </div>
              <label className="block text-xs text-slate-300">
                n8n Publish Webhook URL
                <input
                  value={n8nUrl}
                  onChange={(e) => setN8nUrl(e.target.value)}
                  placeholder="https://n8n.hafizfajar.com/webhook/publish-short"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Maksimal Worker `agy` Jalan Bersamaan (Hemat Kuota)
                <select
                  value={maxConcurrent}
                  onChange={(e) => setMaxConcurrent(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value={1}>1 Worker (Paling Aman untuk Google AI Pro)</option>
                  <option value={2}>2 Worker Paralel</option>
                </select>
              </label>
              <button
                type="button"
                onClick={saveSettings}
                className="rounded-lg bg-sky-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-300"
              >
                Simpan Pengaturan
              </button>
            </div>
          )}

          {/* New Production Form */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
              1. Mulai Produksi Episode 3D Baru
            </div>
            <textarea
              rows={3}
              value={topicPrompt}
              onChange={(e) => setTopicPrompt(e.target.value)}
              placeholder="Masukkan arahan premis cerita di luar nalar..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs text-white"
            />
            <div className="flex items-center gap-2">
              <select
                value={voiceActor}
                onChange={(e) => setVoiceActor(e.target.value)}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                <option value="id-ID-ArdiNeural">Suara: Ardi (Storyteller Pria ID)</option>
                <option value="id-ID-GadisNeural">Suara: Gadis (Storyteller Wanita ID)</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={startPipeline}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Jalankan Tim AI (`agy`)
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={runDemo3D}
                className="flex items-center gap-1.5 rounded-xl border border-purple-400/60 bg-purple-500/20 px-3 py-2.5 text-xs font-bold text-purple-200 hover:bg-purple-500/30 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Render Demo 3D
              </button>
            </div>
          </div>

          {/* Episode List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Daftar Episode ({episodes.length})
              </div>
              {failedCount > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleClearFailed}
                  className="flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2 py-1 text-[10px] font-semibold text-rose-300 hover:bg-rose-500/25 disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" />
                  Hapus Gagal ({failedCount})
                </button>
              )}
            </div>
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {episodes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
                  Belum ada episode. Klik &ldquo;Render Demo 3D&rdquo; atau &ldquo;Jalankan Tim AI&rdquo;.
                </div>
              ) : (
                episodes.map((ep) => (
                  <div
                    key={ep.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(ep.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(ep.id);
                      }
                    }}
                    className={`w-full cursor-pointer rounded-xl border p-3 text-left transition ${
                      activeEpisode?.id === ep.id
                        ? 'border-amber-400 bg-slate-900'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-white">{ep.title}</span>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                          {ep.stage}
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => handleDeleteEpisode(ep.id, e)}
                          title="Hapus episode"
                          aria-label={`Hapus ${ep.title}`}
                          className="rounded-md p-1 text-slate-500 transition hover:bg-rose-500/20 hover:text-rose-300 disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-slate-400">{ep.topicPrompt}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right column: Vertical 9:16 Video Preview & Approval Gate */}
        <div className="space-y-4 lg:col-span-7">
          {activeEpisode ? (
            <div className="grid grid-cols-1 gap-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 md:grid-cols-12">
              {/* Vertical 9:16 Phone Mockup (Reference 1 "Video siap. Setujui?") */}
              <div className="flex flex-col items-center md:col-span-5">
                <div className="aspect-[9/16] w-full max-w-[230px] overflow-hidden rounded-[24px] border-4 border-slate-700 bg-slate-950 shadow-2xl">
                  {activeEpisode.videoUrl ? (
                    <video
                      key={activeEpisode.videoUrl}
                      src={activeEpisode.videoUrl}
                      controls
                      playsInline
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center overflow-y-auto p-4 text-center">
                      <Film className="mb-2 h-8 w-8 shrink-0 animate-pulse text-amber-400" />
                      <div className="text-xs font-bold text-white">Tahap: {activeEpisode.stage}</div>
                      <div className="mt-1 break-words text-[11px] text-slate-400">
                        {activeEpisode.errorMessage
                          ? activeEpisode.errorMessage
                          : `Worker aktif: ${activeEpisode.activeWorkerId || '-'}`}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Approval, Revision, & Analytics Feedback */}
              <div className="flex flex-col justify-between space-y-4 md:col-span-7">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    ID: {activeEpisode.id} • Stage: {activeEpisode.stage}
                  </div>
                  <h2 className="mt-1 text-lg font-extrabold text-white">{activeEpisode.title}</h2>
                  {activeEpisode.storyScript && (
                    <p className="mt-1 text-xs text-slate-300">
                      Premis: {activeEpisode.storyScript.worldPremise}
                    </p>
                  )}
                  {activeEpisode.customScenePath && (
                    <p className="mt-1 font-mono text-[11px] text-purple-300">
                      3D Scene Kustom: {activeEpisode.customScenePath}
                    </p>
                  )}
                </div>

                {/* Human Approval Gate */}
                <div className="space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-3">
                  <div className="text-xs font-bold text-emerald-300">Video siap. Setujui untuk tayang?</div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy || !activeEpisode.videoUrl}
                      onClick={() => approveEpisode(activeEpisode.id)}
                      className="flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300 disabled:opacity-40"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Setuju & Posting (n8n)
                    </button>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <input
                      value={revisionNotes}
                      onChange={(e) => setRevisionNotes(e.target.value)}
                      placeholder="Catatan revisi jika kurang pas..."
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => reviseEpisode(activeEpisode.id)}
                      className="flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/20"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Revisi
                    </button>
                  </div>
                </div>

                {/* Step 5 Analytics Feedback Loop */}
                <div className="space-y-2 rounded-xl border border-rose-500/30 bg-rose-950/15 p-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-rose-300">
                    <BarChart3 className="h-3.5 w-3.5" />
                    Kirim Data Analisa ke Laras (Bahan Ide Berikutnya)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={views}
                      onChange={(e) => setViews(Number(e.target.value))}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                      aria-label="Views"
                    />
                    <input
                      type="number"
                      value={retention}
                      onChange={(e) => setRetention(Number(e.target.value))}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                      aria-label="Retensi persen"
                    />
                  </div>
                  <input
                    value={commentPattern}
                    onChange={(e) => setCommentPattern(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                    placeholder="Pola komentar audiens..."
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => submitAnalytics(activeEpisode.id)}
                    className="flex items-center gap-1.5 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-400"
                  >
                    <Send className="h-3 w-3" />
                    Update Feedback ke Worker Ide
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-[360px] items-center justify-center rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-500">
              Pilih atau mulai episode baru di panel sebelah kiri untuk preview 3D & persetujuan.
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
};
