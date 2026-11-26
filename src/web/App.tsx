import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, Film, KeyRound, Layers, Lock } from 'lucide-react';
import type {
  AppSettings,
  EpisodeRecord,
  WorkerId,
  WorkerProfile,
  WsServerMessage,
} from '../shared/types';
import { EpisodeModal } from './components/EpisodeModal';
import { GoldenLoopWidget } from './components/GoldenLoopWidget';
import { SystemAuthModal } from './components/SystemAuthModal';
import { WorkerDrawer } from './components/WorkerDrawer';
import { OfficeCanvas3D, type CameraMode } from './scene/OfficeCanvas3D';

const DEFAULT_SETTINGS: AppSettings = {
  n8nPublishWebhookUrl: '',
  n8nAnalyticsWebhookUrl: '',
  maxConcurrentAgy: 1,
  defaultModel: 'Gemini 4 Carbon',
  defaultVoice: 'id-ID-ArdiNeural',
  publicBaseUrl: 'https://office.hafizfajar.com',
};

export const App: React.FC = () => {
  const [cameraMode, setCameraMode] = useState<CameraMode>('exterior');
  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [episodes, setEpisodes] = useState<EpisodeRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const [selectedWorkerId, setSelectedWorkerId] = useState<WorkerId | null>(null);
  const [episodeModalOpen, setEpisodeModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [comingSoonToast, setComingSoonToast] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const ptySubscribersRef = useRef(
    new Map<string, Set<(chunk: string, isHistory: boolean) => void>>(),
  );

  useEffect(() => {
    fetch('/api/workers')
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setWorkers(d))
      .catch(() => {});
    fetch('/api/episodes')
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setEpisodes(d))
      .catch(() => {});
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => d && setSettings(d))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let closed = false;
    let timer: number | undefined;

    const connect = () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => {
        setWsConnected(false);
        if (!closed) {
          timer = window.setTimeout(connect, 2500);
        }
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as WsServerMessage;
          if (msg.type === 'snapshot') {
            setWorkers(msg.workers);
            setEpisodes(msg.episodes);
            setSettings(msg.settings);
          } else if (msg.type === 'worker:update') {
            setWorkers((prev) => {
              const exists = prev.some((w) => w.id === msg.worker.id);
              return exists
                ? prev.map((w) => (w.id === msg.worker.id ? msg.worker : w))
                : [...prev, msg.worker];
            });
          } else if (msg.type === 'episode:update') {
            setEpisodes((prev) => {
              const exists = prev.some((e) => e.id === msg.episode.id);
              return exists
                ? prev.map((e) => (e.id === msg.episode.id ? msg.episode : e))
                : [msg.episode, ...prev];
            });
          } else if (msg.type === 'pty:history' || msg.type === 'pty:data') {
            const subs = ptySubscribersRef.current.get(msg.sessionId);
            if (subs) {
              for (const cb of subs) cb(msg.data, msg.type === 'pty:history');
            }
          }
        } catch {
          // Ignore invalid WS messages
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (timer) window.clearTimeout(timer);
      wsRef.current?.close();
    };
  }, []);

  const sendWs = useCallback((msg: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const subscribePty = useCallback(
    (sessionId: string, onChunk: (chunk: string, isHistory: boolean) => void) => {
      let set = ptySubscribersRef.current.get(sessionId);
      if (!set) {
        set = new Set();
        ptySubscribersRef.current.set(sessionId, set);
      }
      set.add(onChunk);
      return () => {
        set?.delete(onChunk);
      };
    },
    [],
  );

  const selectedWorker = workers.find((w) => w.id === selectedWorkerId) || null;
  const waitingApprovalCount = episodes.filter((e) => e.stage === 'waiting_approval').length;

  const notifyComingSoon = (floorNum: 2 | 3) => {
    setComingSoonToast(`Lantai ${floorNum} masih berstatus COMING SOON untuk tim AI project mendatang.`);
    window.setTimeout(() => setComingSoonToast(null), 3200);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#050A18]">
      {/* Fullscreen 3D Canvas */}
      <OfficeCanvas3D
        mode={cameraMode}
        workers={workers}
        selectedWorkerId={selectedWorkerId}
        waitingApprovalCount={waitingApprovalCount}
        onEnterFloor1={() => setCameraMode('floor1')}
        onSelectWorker={(w) => {
          setCameraMode('floor1');
          setSelectedWorkerId(w.id);
        }}
        onOpenEpisodes={() => setEpisodeModalOpen(true)}
      />

      {/* Top HUD Bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-4 p-4 md:p-5">
        {/* Floor Switcher */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-slate-700/80 bg-[#0A0F24]/90 p-2 shadow-2xl backdrop-blur">
          <button
            type="button"
            onClick={() => setCameraMode('exterior')}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              cameraMode === 'exterior'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            Gedung 3 Lantai
          </button>
          <button
            type="button"
            onClick={() => setCameraMode('floor1')}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              cameraMode === 'floor1'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Lt 1: Studio Video
          </button>
          <button
            type="button"
            onClick={() => notifyComingSoon(2)}
            className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-xs font-semibold text-slate-400 hover:border-sky-500/50"
          >
            <Lock className="h-3 w-3 text-sky-400" />
            Lt 2: Coming Soon
          </button>
          <button
            type="button"
            onClick={() => notifyComingSoon(3)}
            className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-xs font-semibold text-slate-400 hover:border-indigo-500/50"
          >
            <Lock className="h-3 w-3 text-indigo-400" />
            Lt 3: Coming Soon
          </button>
        </div>

        {/* Right Quick Actions */}
        <div className="pointer-events-auto flex items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur ${
              wsConnected
                ? 'border-emerald-500/50 bg-emerald-950/70 text-emerald-300'
                : 'border-rose-500/50 bg-rose-950/70 text-rose-300'
            }`}
          >
            {wsConnected ? '● Live Sync' : '○ Reconnecting'}
          </span>

          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0A0F24]/90 px-3 py-2 text-xs font-bold text-sky-300 shadow-lg backdrop-blur hover:border-sky-400"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Auth `agy`
          </button>

          <button
            type="button"
            onClick={() => setEpisodeModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 shadow-xl hover:bg-amber-300"
          >
            <Film className="h-4 w-4" />
            Studio Video {waitingApprovalCount > 0 ? `(${waitingApprovalCount} ACC)` : ''}
          </button>
        </div>
      </header>

      {/* Toast for Coming Soon Floors */}
      {comingSoonToast && (
        <div className="pointer-events-none absolute left-1/2 top-20 z-30 -translate-x-1/2 rounded-full border border-sky-400/60 bg-slate-950/95 px-4 py-2 text-xs font-semibold text-sky-200 shadow-2xl">
          {comingSoonToast}
        </div>
      )}

      {/* Bottom HUD: Golden 5-Role Loop + Quick Worker Pills */}
      <footer className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-end justify-between gap-3 p-4 md:p-5">
        <GoldenLoopWidget
          workers={workers}
          onSelectWorker={(w) => {
            setCameraMode('floor1');
            setSelectedWorkerId(w.id);
          }}
        />

        <div className="pointer-events-auto rounded-2xl border border-slate-700/80 bg-[#0A0F24]/90 px-3.5 py-2.5 text-[11px] text-slate-300 shadow-xl backdrop-blur">
          Klik <strong className="text-amber-300">Lantai 1</strong> atau klik meja worker untuk buka{' '}
          <strong className="text-white">Live Terminal & Jobdesk</strong>.
        </div>
      </footer>

      {/* Slide-in Worker Drawer (Live xterm.js + Custom Jobdesk + SKILL.md) */}
      <WorkerDrawer
        worker={selectedWorker}
        onClose={() => setSelectedWorkerId(null)}
        sendWs={sendWs}
        subscribePty={subscribePty}
      />

      {/* Episode Studio & Human Approval Modal */}
      <EpisodeModal
        open={episodeModalOpen}
        onClose={() => setEpisodeModalOpen(false)}
        episodes={episodes}
        settings={settings}
        onSettingsUpdated={setSettings}
      />

      {/* System `agy auth login` Terminal Modal */}
      <SystemAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        sendWs={sendWs}
        subscribePty={subscribePty}
      />
    </div>
  );
};
