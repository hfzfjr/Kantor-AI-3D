import React from 'react';
import { BarChart3, Camera, FileText, Lightbulb, RefreshCw, Send } from 'lucide-react';
import type { WorkerId, WorkerProfile } from '../../shared/types';

interface GoldenLoopWidgetProps {
  workers: WorkerProfile[];
  onSelectWorker: (worker: WorkerProfile) => void;
}

const LOOP_ITEMS: Array<{
  id: WorkerId;
  label: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { id: '01-ide', label: 'Ide', Icon: Lightbulb },
  { id: '02-naskah', label: 'Naskah', Icon: FileText },
  { id: '03-video', label: 'Video', Icon: Camera },
  { id: '04-posting', label: 'Posting', Icon: Send },
  { id: '05-analisa', label: 'Analisa', Icon: BarChart3 },
];

export const GoldenLoopWidget: React.FC<GoldenLoopWidgetProps> = ({ workers, onSelectWorker }) => {
  return (
    <div className="pointer-events-auto rounded-2xl border border-slate-700/80 bg-[#0A0F24]/90 p-3 shadow-2xl backdrop-blur">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-amber-400">
          Siklus Golden Loop
        </span>
        <span className="flex items-center gap-1 text-[10px] text-slate-400">
          <RefreshCw className="h-3 w-3 text-amber-400" />
          Bahan ide berikutnya
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        {LOOP_ITEMS.map(({ id, label, Icon }, idx) => {
          const worker = workers.find((w) => w.id === id);
          const isBusy = worker?.status === 'thinking' || worker?.status === 'working';
          const isWaiting = worker?.status === 'waiting_approval';
          const isDone = worker?.status === 'done';

          return (
            <React.Fragment key={id}>
              <button
                type="button"
                onClick={() => worker && onSelectWorker(worker)}
                className={`group flex flex-col items-center gap-1 rounded-xl border px-2.5 py-1.5 transition ${
                  isBusy
                    ? 'border-amber-400 bg-amber-400/20 text-amber-200 shadow-[0_0_16px_rgba(250,204,21,0.3)]'
                    : isWaiting
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : isDone
                        ? 'border-emerald-500/50 bg-slate-900/90 text-emerald-300'
                        : 'border-slate-700/80 bg-slate-900/80 text-slate-300 hover:border-amber-400/60 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="text-[11px] font-bold">{label}</span>
              </button>
              {idx < LOOP_ITEMS.length - 1 && (
                <span className="text-xs font-bold text-amber-400/70">→</span>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
