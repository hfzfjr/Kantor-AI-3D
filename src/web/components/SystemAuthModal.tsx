import React, { useEffect, useRef, useState } from 'react';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import { KeyRound, RefreshCw, ShieldCheck, X } from 'lucide-react';
import type { AgyCliStatus } from '../../shared/types';

interface SystemAuthModalProps {
  open: boolean;
  onClose: () => void;
  sendWs: (msg: Record<string, unknown>) => void;
  subscribePty: (sessionId: string, onChunk: (chunk: string, isHistory: boolean) => void) => () => void;
}

export const SystemAuthModal: React.FC<SystemAuthModalProps> = ({
  open,
  onClose,
  sendWs,
  subscribePty,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const termContainerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<AgyCliStatus | null>(null);

  const refreshStatus = () => {
    fetch('/api/system/status')
      .then((r) => r.json())
      .then((d) => setStatus(d.cli || null))
      .catch(() => {});
  };

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open) {
      if (!dlg.open) dlg.showModal();
      refreshStatus();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open || !termContainerRef.current) return;
    const term = new Terminal({
      cursorBlink: true,
      fontSize: 12.5,
      fontFamily: 'JetBrains Mono, Consolas, monospace',
      theme: { background: '#050816', foreground: '#E2E8F0', cursor: '#FACC15' },
      convertEol: true,
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(termContainerRef.current);
    fitAddon.fit();

    const unsub = subscribePty('system-auth', (chunk, isHistory) => {
      if (isHistory) term.clear();
      term.write(chunk);
    });

    sendWs({ type: 'pty:attach', sessionId: 'system-auth' });
    sendWs({ type: 'pty:resize', sessionId: 'system-auth', cols: term.cols, rows: term.rows });

    const disp = term.onData((data) => {
      sendWs({ type: 'pty:input', sessionId: 'system-auth', data });
    });

    return () => {
      disp.dispose();
      unsub();
      term.dispose();
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="AppModal"
      aria-labelledby="system-auth-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={onClose}
    >
      <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-400 text-slate-950">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 id="system-auth-title" className="text-base font-bold text-white">
              System Auth Terminal (`agy auth login`)
            </h1>
            <p className="text-xs text-slate-400">
              Login 1x akun Google AI Pro di dalam container Coolify ini — sesi tersimpan di persistent volume `~/.gemini`.
            </p>
          </div>
        </div>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          aria-label="Tutup modal autentikasi"
          className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:border-amber-400 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5 font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              agy CLI: {status?.installed ? status.version || 'Terpasang' : 'Belum terpasang'}
            </span>
            <span className={status?.authenticatedHint ? 'text-emerald-300' : 'text-amber-300'}>
              Sesi `~/.gemini`: {status?.authenticatedHint ? 'Terdeteksi' : 'Belum login'}
            </span>
            <span className="text-slate-400">PTY: {status?.ptyEngine || '-'}</span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => sendWs({ type: 'pty:input', sessionId: 'system-auth', data: 'agy auth login\r' })}
              className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              Jalankan `agy auth login`
            </button>
            <button
              type="button"
              onClick={refreshStatus}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 hover:border-sky-400"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>

        <div
          ref={termContainerRef}
          className="h-[360px] overflow-hidden rounded-xl border border-slate-800 bg-[#050816] p-2"
        />
      </div>
    </dialog>
  );
};
