import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import type { WorkerId } from '../shared/types.js';
import { DATA_DIR, WORKSPACES_DIR } from './db.js';

const require = createRequire(import.meta.url);

interface IPtyLike {
  write(data: string): void;
  resize(cols: number, rows: number): void;
  kill(signal?: string): void;
  onData(listener: (data: string) => void): void;
  onExit(listener: (ev: { exitCode: number }) => void): void;
}

interface NodePtyModule {
  spawn(
    file: string,
    args: string[],
    options: {
      name?: string;
      cols?: number;
      rows?: number;
      cwd?: string;
      env?: Record<string, string | undefined>;
    },
  ): IPtyLike;
}

let nodePty: NodePtyModule | null = null;
try {
  nodePty = require('node-pty') as NodePtyModule;
} catch {
  nodePty = null;
}

export type PtySessionId = WorkerId | 'system-auth';

interface ManagedSession {
  id: PtySessionId;
  cwd: string;
  history: string;
  pty: IPtyLike | null;
  fallbackProc: ChildProcessWithoutNullStreams | null;
}

export class PtyManager {
  private sessions = new Map<PtySessionId, ManagedSession>();
  private listeners = new Set<(sessionId: PtySessionId, data: string) => void>();
  private exitListeners = new Set<(sessionId: PtySessionId, code: number) => void>();
  private readonly maxHistoryChars = 180_000;

  public get engineName(): 'node-pty' | 'spawn-fallback' {
    return nodePty ? 'node-pty' : 'spawn-fallback';
  }

  public onData(cb: (sessionId: PtySessionId, data: string) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public onExit(cb: (sessionId: PtySessionId, code: number) => void): () => void {
    this.exitListeners.add(cb);
    return () => this.exitListeners.delete(cb);
  }

  public ensureAllSessions(): void {
    const ids: PtySessionId[] = ['01-ide', '02-naskah', '03-video', '04-posting', '05-analisa', 'system-auth'];
    for (const id of ids) {
      this.ensureSession(id);
    }
  }

  public getHistory(sessionId: PtySessionId): string {
    return this.ensureSession(sessionId).history;
  }

  public writeInput(sessionId: PtySessionId, data: string): void {
    const session = this.ensureSession(sessionId);
    if (session.pty) {
      session.pty.write(data);
    } else if (session.fallbackProc && !session.fallbackProc.killed) {
      session.fallbackProc.stdin.write(data);
    }
  }

  public resize(sessionId: PtySessionId, cols: number, rows: number): void {
    const session = this.sessions.get(sessionId);
    if (session?.pty && cols > 0 && rows > 0) {
      try {
        session.pty.resize(cols, rows);
      } catch {
        // ignore invalid resize
      }
    }
  }

  public appendSystemLog(sessionId: PtySessionId, text: string): void {
    const normalized = text.replace(/\r?\n/g, '\r\n');
    this.pushOutput(sessionId, normalized);
  }

  private resolveCwd(sessionId: PtySessionId): string {
    if (sessionId === 'system-auth') {
      return DATA_DIR;
    }
    return path.join(WORKSPACES_DIR, sessionId);
  }

  private ensureSession(sessionId: PtySessionId): ManagedSession {
    const existing = this.sessions.get(sessionId);
    if (existing && (existing.pty || (existing.fallbackProc && !existing.fallbackProc.killed))) {
      return existing;
    }

    const cwd = this.resolveCwd(sessionId);
    const session: ManagedSession = {
      id: sessionId,
      cwd,
      history: existing?.history || '',
      pty: null,
      fallbackProc: null,
    };

    const isWin = os.platform() === 'win32';
    const shell = isWin ? 'powershell.exe' : process.env.SHELL || '/bin/bash';
    const shellArgs = isWin ? ['-NoLogo'] : ['-l'];
    const env: Record<string, string | undefined> = {
      ...process.env,
      TERM: 'xterm-256color',
      COLORTERM: 'truecolor',
      PATH: `${process.env.HOME || '/root'}/.local/bin:${process.env.PATH || ''}`,
    };

    if (nodePty) {
      try {
        const pty = nodePty.spawn(shell, shellArgs, {
          name: 'xterm-256color',
          cols: 110,
          rows: 30,
          cwd,
          env,
        });
        session.pty = pty;
        pty.onData((chunk) => this.pushOutput(sessionId, chunk));
        pty.onExit(({ exitCode }) => {
          session.pty = null;
          this.pushOutput(sessionId, `\r\n\x1b[33m[Terminal exited with code ${exitCode}. Respawning...]\x1b[0m\r\n`);
          for (const cb of this.exitListeners) cb(sessionId, exitCode);
        });
      } catch (err) {
        this.spawnFallback(session, shell, isWin ? ['-NoLogo', '-NoExit'] : ['-i'], cwd, env);
        this.pushOutput(sessionId, `\r\n\x1b[33m[PTY fallback active: ${(err as Error).message}]\x1b[0m\r\n`);
      }
    } else {
      this.spawnFallback(session, shell, isWin ? ['-NoLogo', '-NoExit'] : ['-i'], cwd, env);
    }

    this.sessions.set(sessionId, session);
    const banner =
      sessionId === 'system-auth'
        ? `\r\n\x1b[1;36m=== KANTOR AI 3D — SYSTEM & AGY AUTH TERMINAL ===\x1b[0m\r\nKetik \x1b[1;33magy auth login\x1b[0m atau \x1b[1;33magy --version\x1b[0m untuk cek login.\r\n\r\n`
        : `\r\n\x1b[1;35m=== WORKER TERMINAL [${sessionId}] ===\x1b[0m\r\nWorkspace: ${cwd}\r\n\r\n`;
    this.pushOutput(sessionId, banner);
    return session;
  }

  private spawnFallback(
    session: ManagedSession,
    shell: string,
    args: string[],
    cwd: string,
    env: Record<string, string | undefined>,
  ): void {
    const proc = spawn(shell, args, { cwd, env, stdio: 'pipe' });
    session.fallbackProc = proc;
    proc.stdout.on('data', (buf: Buffer) => this.pushOutput(session.id, buf.toString('utf8').replace(/\r?\n/g, '\r\n')));
    proc.stderr.on('data', (buf: Buffer) => this.pushOutput(session.id, buf.toString('utf8').replace(/\r?\n/g, '\r\n')));
    proc.on('exit', (code) => {
      session.fallbackProc = null;
      const exitCode = code ?? 0;
      for (const cb of this.exitListeners) cb(session.id, exitCode);
    });
  }

  private pushOutput(sessionId: PtySessionId, data: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.history += data;
      if (session.history.length > this.maxHistoryChars) {
        session.history = session.history.slice(-this.maxHistoryChars);
      }
    }
    for (const cb of this.listeners) {
      cb(sessionId, data);
    }
  }
}
