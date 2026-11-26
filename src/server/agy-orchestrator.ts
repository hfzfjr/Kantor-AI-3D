import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createEpisode,
  DATA_DIR,
  EPISODES_DIR,
  getEpisode,
  getSettings,
  getWorker,
  listWorkers,
  RENDERS_DIR,
  updateEpisode,
  updateWorkerState,
  WORKSPACES_DIR,
} from './db.js';
import type { PtyManager } from './pty-manager.js';
import type { AgyCliStatus, EpisodeAnalytics, EpisodeRecord, StoryScript, WorkerId, WsServerMessage } from '../shared/types.js';
import { getWorkerAgentsMdPath, getWorkerSkillMdPath, readWorkerFileSafe } from './workspace-init.js';

type BroadcastFn = (msg: WsServerMessage) => void;

interface QueuedTask {
  episodeId: string;
  workerId: WorkerId;
  prompt: string;
  extraDirs?: string[];
  resolve: (resultText: string) => void;
  reject: (err: Error) => void;
}

export class AgyOrchestrator {
  private queue: QueuedTask[] = [];
  private activeCount = 0;

  constructor(
    private readonly pty: PtyManager,
    private readonly broadcast: BroadcastFn,
  ) {}

  public getAgyBinary(): string {
    if (os.platform() === 'win32') {
      const localExe = path.join(os.homedir(), 'AppData', 'Local', 'agy', 'bin', 'agy.exe');
      if (fs.existsSync(localExe)) return localExe;
      return 'agy.cmd';
    }
    const linuxBin = path.join(os.homedir(), '.local', 'bin', 'agy');
    if (fs.existsSync(linuxBin)) return linuxBin;
    return 'agy';
  }

  public getCliStatus(): AgyCliStatus {
    const bin = this.getAgyBinary();
    let installed = false;
    let version: string | null = null;
    try {
      const out = execSync(`"${bin}" --version`, { timeout: 5000, stdio: ['ignore', 'pipe', 'pipe'] })
        .toString('utf8')
        .trim();
      installed = true;
      version = out || 'installed';
    } catch {
      installed = false;
    }

    const geminiDir = path.join(os.homedir(), '.gemini');
    const geminiDirExists = fs.existsSync(geminiDir);
    let authenticatedHint = false;
    if (geminiDirExists) {
      try {
        const files = fs.readdirSync(geminiDir);
        authenticatedHint = files.length > 0;
      } catch {
        authenticatedHint = false;
      }
    }

    return {
      installed,
      version,
      authenticatedHint,
      ptyEngine: this.pty.engineName,
      geminiDirExists,
    };
  }

  private emitWorker(workerId: WorkerId): void {
    const w = getWorker(workerId);
    if (w) this.broadcast({ type: 'worker:update', worker: w });
  }

  private emitEpisode(episodeId: string): void {
    const ep = getEpisode(episodeId);
    if (ep) this.broadcast({ type: 'episode:update', episode: ep });
  }

  private logPipeline(
    episodeId: string,
    workerId: WorkerId,
    message: string,
    level: 'info' | 'tool' | 'thought' | 'error' = 'info',
  ): void {
    const color =
      level === 'error'
        ? '\x1b[31m'
        : level === 'tool'
          ? '\x1b[36m'
          : level === 'thought'
            ? '\x1b[90m'
            : '\x1b[32m';
    this.pty.appendSystemLog(workerId, `${color}[${episodeId}] ${message}\x1b[0m\n`);
    this.broadcast({ type: 'pipeline:log', episodeId, workerId, message, level });
  }

  public enqueueWorkerTask(
    episodeId: string,
    workerId: WorkerId,
    prompt: string,
    extraDirs: string[] = [],
  ): Promise<string> {
    updateWorkerState(workerId, {
      status: 'queued',
      speechBubble: 'Menunggu giliran antrean...',
      currentEpisodeId: episodeId,
    });
    this.emitWorker(workerId);

    return new Promise((resolve, reject) => {
      this.queue.push({ episodeId, workerId, prompt, extraDirs, resolve, reject });
      this.drainQueue();
    });
  }

  private drainQueue(): void {
    const maxConcurrent = Math.max(1, Math.min(2, getSettings().maxConcurrentAgy || 1));
    while (this.activeCount < maxConcurrent && this.queue.length > 0) {
      const task = this.queue.shift()!;
      this.activeCount += 1;
      void this.executeAgyTask(task).finally(() => {
        this.activeCount = Math.max(0, this.activeCount - 1);
        this.drainQueue();
      });
    }
  }

  private executeAgyTask(task: QueuedTask): Promise<void> {
    return new Promise((done) => {
      const worker = getWorker(task.workerId);
      const workspaceDir = worker?.workspacePath || path.join(WORKSPACES_DIR, task.workerId);
      fs.mkdirSync(workspaceDir, { recursive: true });

      const agentsMd = readWorkerFileSafe(getWorkerAgentsMdPath(task.workerId));
      const skillMd = readWorkerFileSafe(getWorkerSkillMdPath(task.workerId));

      const fullPrompt = [
        `=== INSTRUKSI JOBDESK (${task.workerId}) ===`,
        agentsMd,
        skillMd ? `=== STANDAR SKILL.md TERKUNCI ===\n${skillMd}` : '',
        `=== TUGAS EPISODE ${task.episodeId} ===`,
        task.prompt,
      ]
        .filter(Boolean)
        .join('\n\n');

      updateWorkerState(task.workerId, {
        status: 'thinking',
        speechBubble: 'Sedang menyusun rencana...',
        activeTool: null,
        currentEpisodeId: task.episodeId,
      });
      this.emitWorker(task.workerId);
      this.logPipeline(task.episodeId, task.workerId, `Memulai agy CLI untuk ${worker?.name || task.workerId}...`);

      const sessionMarker = path.join(workspaceDir, '.agy_session_started');
      const hasPreviousSession = fs.existsSync(sessionMarker);

      const bin = this.getAgyBinary();

      const resolveAgyModel = (rawModel?: string, rawEffort?: string): string | undefined => {
        const m = (rawModel || '').trim();
        if (!m) return undefined;
        if (m.endsWith(')') || /^gpt-oss/i.test(m)) return m;
        const eff = (rawEffort || 'medium').toLowerCase();
        const effLabel = eff === 'high' ? 'High' : eff === 'low' ? 'Low' : 'Medium';
        return `${m} (${effLabel})`;
      };

      const runAttempt = (includeModel: boolean) => {
        const args = ['-p', fullPrompt, '--output-format', 'stream-json', '--dangerously-skip-permissions'];
        if (hasPreviousSession) {
          args.push('--continue');
        }
        const resolvedModel = includeModel ? resolveAgyModel(worker?.model, worker?.effort) : undefined;
        if (resolvedModel) {
          args.push('--model', resolvedModel);
        }
        for (const dir of task.extraDirs || []) {
          args.push('--add-dir', dir);
        }

        const child = spawn(bin, args, {
          cwd: workspaceDir,
          env: {
            ...process.env,
            PATH: `${os.homedir()}/.local/bin:${process.env.PATH || ''}`,
          },
          shell: os.platform() === 'win32',
          stdio: ['ignore', 'pipe', 'pipe'],
        });

        let stdoutBuffer = '';
        let stderrBuffer = '';
        let finalResult = '';

        const handleLine = (line: string) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        try {
          const ev = JSON.parse(trimmed) as Record<string, unknown>;
          const type = String(ev.type || ev.event || '');

          if (type.includes('thought') || ev.thought) {
            const txt = String(ev.text || ev.thought || ev.delta || '').slice(0, 120);
            updateWorkerState(task.workerId, {
              status: 'thinking',
              speechBubble: txt ? `${txt.slice(0, 48)}...` : 'Sedang berpikir...',
            });
            this.emitWorker(task.workerId);
            if (txt) this.logPipeline(task.episodeId, task.workerId, `[Thought] ${txt}`, 'thought');
          } else if (type.includes('tool') || ev.tool_name || ev.name) {
            const toolName = String(ev.tool_name || ev.name || 'tool');
            updateWorkerState(task.workerId, {
              status: 'working',
              activeTool: toolName,
              speechBubble: `Menjalankan ${toolName}`,
            });
            this.emitWorker(task.workerId);
            this.logPipeline(task.episodeId, task.workerId, `[Tool] ${toolName}`, 'tool');
          } else if (ev.result || type === 'result') {
            finalResult += String(ev.result || ev.text || '');
          } else if (ev.text || ev.delta || ev.content) {
            const chunk = String(ev.text || ev.delta || ev.content);
            finalResult += chunk;
            updateWorkerState(task.workerId, {
              status: 'working',
              speechBubble: 'Menulis output...',
            });
            this.emitWorker(task.workerId);
          }
        } catch {
          finalResult += `${trimmed}\n`;
          this.pty.appendSystemLog(task.workerId, `${trimmed}\n`);
        }
      };

      child.stdout.on('data', (chunk: Buffer) => {
        stdoutBuffer += chunk.toString('utf8');
        const lines = stdoutBuffer.split(/\r?\n/);
        stdoutBuffer = lines.pop() || '';
        for (const line of lines) handleLine(line);
      });

      child.stderr.on('data', (chunk: Buffer) => {
        const text = chunk.toString('utf8');
        stderrBuffer += text;
        this.pty.appendSystemLog(task.workerId, `\x1b[33m${text}\x1b[0m`);
      });

      child.on('error', (err) => {
        updateWorkerState(task.workerId, {
          status: 'error',
          speechBubble: 'Gagal memanggil agy CLI',
          activeTool: null,
        });
        this.emitWorker(task.workerId);
        this.logPipeline(task.episodeId, task.workerId, `Error spawn agy: ${err.message}`, 'error');
        task.reject(err);
        done();
      });

        child.on('close', (code) => {
          if (stdoutBuffer.trim()) handleLine(stdoutBuffer);
          if (code === 0) {
            fs.writeFileSync(sessionMarker, new Date().toISOString(), 'utf8');
            updateWorkerState(task.workerId, {
              status: 'done',
              speechBubble: 'Tugas selesai!',
              activeTool: null,
            });
            this.emitWorker(task.workerId);
            this.logPipeline(task.episodeId, task.workerId, 'Selesai (exit 0).');
            task.resolve(finalResult.trim());
            done();
            return;
          }

          if (includeModel && /invalid model selection/i.test(stderrBuffer)) {
            this.logPipeline(
              task.episodeId,
              task.workerId,
              `Model "${resolvedModel}" tidak dikenali agy CLI, mengulang dengan model default CLI...`,
            );
            runAttempt(false);
            return;
          }

          const msg = stderrBuffer.trim() || `agy exited with code ${code}`;
          updateWorkerState(task.workerId, {
            status: 'error',
            speechBubble: 'Terjadi error di terminal',
            activeTool: null,
          });
          this.emitWorker(task.workerId);
          this.logPipeline(task.episodeId, task.workerId, `Gagal (code ${code}): ${msg.slice(0, 300)}`, 'error');
          task.reject(new Error(msg));
          done();
        });
      };

      runAttempt(true);
    });
  }

  public startNewEpisodePipeline(input: { title?: string; topicPrompt: string; voiceActor?: string }): string {
    const episodeId = `ep-${Date.now().toString(36)}`;
    const settings = getSettings();
    const episodeDir = path.join(EPISODES_DIR, episodeId);
    fs.mkdirSync(episodeDir, { recursive: true });

    const episode = createEpisode({
      id: episodeId,
      title: input.title?.trim() || 'Produksi Video 3D Baru',
      topicPrompt: input.topicPrompt.trim(),
      voiceActor: input.voiceActor || settings.defaultVoice,
    });
    this.emitEpisode(episode.id);

    void this.runPipelineFromIde(episode.id);
    return episode.id;
  }

  public async runPipelineFromIde(episodeId: string): Promise<void> {
    const ep = getEpisode(episodeId);
    if (!ep) return;
    const episodeDir = path.join(EPISODES_DIR, episodeId);
    fs.mkdirSync(episodeDir, { recursive: true });

    try {
      updateEpisode(episodeId, { stage: 'ideation', activeWorkerId: '01-ide', errorMessage: null });
      this.emitEpisode(episodeId);

      const ideWorkspace = path.join(WORKSPACES_DIR, '01-ide');
      const ideaFile = path.join(ideWorkspace, 'idea_brief.json');
      await this.enqueueWorkerTask(
        episodeId,
        '01-ide',
        [
          `Topik / arahan dari Bos: "${ep.topicPrompt}".`,
          `Periksa apakah ada \`analytics_feedback.json\` di folder kerjamu sebagai bahan pembelajaran.`,
          `Buat 1 konsep cerita pendek 3D yang di luar nalar, bikin penasaran di 3 detik pertama, dan simpan hasilnya ke file \`idea_brief.json\` di folder kerjamu.`,
        ].join('\n'),
        [episodeDir],
      );

      const ideaBrief = this.readJsonIfExists<Record<string, unknown>>(ideaFile) || {
        rawSummary: 'Ide dibuat oleh Sari',
      };
      const selectedConcept = (ideaBrief.selectedConcept || {}) as Record<string, unknown>;
      const derivedTitle = String(selectedConcept.hookTitle || ep.title);

      fs.writeFileSync(path.join(episodeDir, 'idea_brief.json'), JSON.stringify(ideaBrief, null, 2), 'utf8');
      updateEpisode(episodeId, { title: derivedTitle, ideaBrief });
      this.emitEpisode(episodeId);

      await this.runStageNaskah(episodeId);
    } catch (err) {
      updateEpisode(episodeId, {
        stage: 'failed',
        errorMessage: (err as Error).message,
      });
      this.emitEpisode(episodeId);
    }
  }

  public async runStageNaskah(episodeId: string): Promise<void> {
    const ep = getEpisode(episodeId);
    if (!ep) return;
    const episodeDir = path.join(EPISODES_DIR, episodeId);
    const naskahWorkspace = path.join(WORKSPACES_DIR, '02-naskah');
    const storyScriptPath = path.join(episodeDir, 'story_script.json');
    const wsScriptPath = path.join(naskahWorkspace, 'story_script.json');

    updateEpisode(episodeId, { stage: 'scripting', activeWorkerId: '02-naskah', errorMessage: null });
    this.emitEpisode(episodeId);

    const revisionHint = ep.revisionNotes ? `\nCATATAN REVISI BOS: ${ep.revisionNotes}\n` : '';
    await this.enqueueWorkerTask(
      episodeId,
      '02-naskah',
      [
        `Buat naskah storytelling cepat (35-55 detik) berdasarkan konsep berikut:`,
        JSON.stringify(ep.ideaBrief || { topic: ep.topicPrompt }, null, 2),
        revisionHint,
        `Voice actor target: ${ep.voiceActor}.`,
        `Simpan JSON valid sesuai tipe StoryScript ke \`${storyScriptPath}\` dan juga salin ke \`${wsScriptPath}\`.`,
      ].join('\n\n'),
      [episodeDir],
    );

    const storyScript =
      this.readJsonIfExists<StoryScript>(storyScriptPath) ||
      this.readJsonIfExists<StoryScript>(wsScriptPath);

    if (storyScript) {
      fs.writeFileSync(storyScriptPath, JSON.stringify(storyScript, null, 2), 'utf8');
      updateEpisode(episodeId, { storyScript, title: storyScript.hookTitle || ep.title });
      this.emitEpisode(episodeId);
    }

    await this.runStageVideo(episodeId);
  }

  public async runStageVideo(episodeId: string): Promise<void> {
    const ep = getEpisode(episodeId);
    if (!ep) return;
    const repoRoot = process.cwd();
    const episodeDir = path.join(EPISODES_DIR, episodeId);
    const customScenePath = path.join(episodeDir, 'CustomEpisode3D.tsx');
    const storyScriptPath = path.join(episodeDir, 'story_script.json');

    updateEpisode(episodeId, { stage: 'video_generating', activeWorkerId: '03-video', errorMessage: null });
    this.emitEpisode(episodeId);

    const revisionHint = ep.revisionNotes ? `\nCATATAN REVISI VIDEO DARI BOS: ${ep.revisionNotes}\n` : '';

    await this.enqueueWorkerTask(
      episodeId,
      '03-video',
      [
        `Episode ID: ${episodeId}`,
        `Folder episode: ${episodeDir}`,
        `Repo root (tempat src/video-engine/kit dan scripts/): ${repoRoot}`,
        `File naskah: ${storyScriptPath}`,
        revisionHint,
        `TUGAS WAJIB:`,
        `1. Jalankan: python3 "${path.join(repoRoot, 'scripts', 'tts_narrator.py')}" --script "${storyScriptPath}" --out-dir "${episodeDir}" --voice "${ep.voiceActor}"`,
        `2. Baca hasil \`${path.join(episodeDir, 'timeline.json')}\` untuk melihat durasi total frame (fps=30) dan timing tiap scene & kata.`,
        `3. Tulis file komponen 3D KUSTOM KHUSUS EPISODE INI di \`${customScenePath}\` yang mengekspor default React component \`CustomEpisode3D\`.`,
        `   - DILARANG hanya copy-paste template generik! Buat dunia 3D, objek/prop 3D unik, pencahayaan, koreografi kamera \`CameraRig3D\`, karakter \`StylizedCharacter3D\`, dan elemen \`ProceduralWorld3D\` + \`StoryOverlays\` yang benar-benar memvisualisasikan cerita di naskah ini.`,
        `   - Gunakan import relatif atau alias ke \`${path.join(repoRoot, 'src', 'video-engine', 'kit')}\`.`,
        `4. Render video MP4 1080x1920 dengan menjalankan:`,
        `   npx tsx "${path.join(repoRoot, 'scripts', 'render_episode.ts')}" --episode-dir "${episodeDir}" --out-dir "${RENDERS_DIR}" --episode-id "${episodeId}"`,
      ].join('\n'),
      [repoRoot, episodeDir, RENDERS_DIR],
    );

    const expectedMp4 = path.join(RENDERS_DIR, `${episodeId}.mp4`);
    const expectedThumb = path.join(RENDERS_DIR, `${episodeId}.png`);

    if (!fs.existsSync(expectedMp4)) {
      throw new Error(`Worker 03-video selesai tetapi file render ${expectedMp4} belum ditemukan.`);
    }

    updateEpisode(episodeId, {
      stage: 'waiting_approval',
      activeWorkerId: '04-posting',
      customScenePath,
      videoUrl: `/media/renders/${episodeId}.mp4`,
      thumbnailUrl: fs.existsSync(expectedThumb) ? `/media/renders/${episodeId}.png` : null,
    });
    updateWorkerState('04-posting', {
      status: 'waiting_approval',
      speechBubble: 'Video siap! Menunggu persetujuan Bos...',
      currentEpisodeId: episodeId,
    });
    this.emitWorker('04-posting');
    this.emitEpisode(episodeId);
  }

  public async renderShowcaseDemoEpisode(): Promise<string> {
    const episodeId = `demo-${Date.now().toString(36)}`;
    const repoRoot = process.cwd();
    const episodeDir = path.join(EPISODES_DIR, episodeId);
    fs.mkdirSync(episodeDir, { recursive: true });

    const sampleScript: StoryScript = {
      episodeId,
      hookTitle: 'BAYANGANNYA KABUR SENDIRI?!',
      topEyebrow: 'KOTA BAYANGAN HIDUP',
      voice: 'id-ID-ArdiNeural',
      worldPremise: 'Di kota ini, setiap bayangan manusia bisa kabur jika pemiliknya tidak pernah tersenyum selama tujuh hari.',
      twistSummary: 'Ternyata bayangannya bukan kabur karena benci, melainkan pergi mencarikan senyuman untuk pemiliknya.',
      cliffhangerCta: 'Mau lanjut part 2 saat kota tanpa bayangan runtuh?',
      scenes: [
        {
          sceneId: 's1',
          durationHintSec: 3.5,
          narration: 'Di kota ini, bayangan manusia bisa kabur kalau pemiliknya lupa tersenyum.',
          highlightWords: ['BAYANGAN', 'KABUR'],
          visualSummary: 'Establishing shot jalanan kota senja 3D dengan lampu jalan menyala.',
          environmentType: 'suburban-twilight',
          cameraNote: 'Wide dolly orbit',
          mood: 'mysterious',
          sfxCue: 'boom',
        },
        {
          sceneId: 's2',
          durationHintSec: 3.5,
          narration: 'Raka kaget setengah mati saat menoleh ke aspal dan bayangannya melompat pergi.',
          highlightWords: ['KAGET', 'MELOMPAT'],
          visualSummary: 'Raka menatap aspal panik melihat siluet bayangan hitam berlari.',
          environmentType: 'suburban-twilight',
          cameraNote: 'Low angle shock zoom',
          mood: 'shocked',
          sfxCue: 'whoosh',
        },
        {
          sceneId: 's3',
          durationHintSec: 4.0,
          narration: 'Bayangan itu berlari menembus gerbang portal bercahaya biru di ujung gang.',
          highlightWords: ['PORTAL', 'BIRU'],
          visualSummary: 'Portal energi 3D berputar di tengah gang kota.',
          environmentType: 'portal-alley',
          cameraNote: 'Dynamic tracking shot',
          mood: 'tense',
          sfxCue: 'whoosh',
        },
        {
          sceneId: 's4',
          durationHintSec: 4.5,
          narration: 'Tapi saat Raka mengejarnya, bayangan itu ternyata membawa pulang satu kotak penuh tawa.',
          highlightWords: ['KOTAK', 'TAWA'],
          visualSummary: 'Twist hangat di alun-alun bercahaya emas.',
          environmentType: 'golden-plaza',
          cameraNote: 'Hero reveal orbit',
          mood: 'heartwarming',
          sfxCue: 'chime',
        },
      ],
    };

    const ep = createEpisode({
      id: episodeId,
      title: sampleScript.hookTitle,
      topicPrompt: sampleScript.worldPremise,
      voiceActor: sampleScript.voice,
    });
    updateEpisode(ep.id, {
      stage: 'video_generating',
      activeWorkerId: '03-video',
      storyScript: sampleScript,
    });
    updateWorkerState('03-video', {
      status: 'working',
      speechBubble: 'Merender Demo 3D Episode...',
      activeTool: 'remotion-three',
      currentEpisodeId: episodeId,
    });
    this.emitWorker('03-video');
    this.emitEpisode(episodeId);

    const scriptPath = path.join(episodeDir, 'story_script.json');
    fs.writeFileSync(scriptPath, JSON.stringify(sampleScript, null, 2), 'utf8');

    const showcaseSrc = path.join(repoRoot, 'src', 'video-engine', 'showcase', 'SampleShadowCity3D.tsx');
    const customScenePath = path.join(episodeDir, 'CustomEpisode3D.tsx');
    const rawCode = fs.readFileSync(showcaseSrc, 'utf8').replace(
      /from ['"]\.\.\/kit([^'"]*)['"]/g,
      `from '${path.join(repoRoot, 'src', 'video-engine', 'kit').replace(/\\/g, '/')}$1'`,
    );
    fs.writeFileSync(customScenePath, rawCode, 'utf8');

    void (async () => {
      try {
        const pythonCmd = os.platform() === 'win32' ? 'python' : 'python3';
        await this.runLocalCommand(
          episodeId,
          '03-video',
          pythonCmd,
          [path.join(repoRoot, 'scripts', 'tts_narrator.py'), '--script', scriptPath, '--out-dir', episodeDir, '--voice', sampleScript.voice],
          repoRoot,
        );
        await this.runLocalCommand(
          episodeId,
          '03-video',
          os.platform() === 'win32' ? 'npx.cmd' : 'npx',
          ['tsx', path.join(repoRoot, 'scripts', 'render_episode.ts'), '--episode-dir', episodeDir, '--out-dir', RENDERS_DIR, '--episode-id', episodeId],
          repoRoot,
        );

        updateWorkerState('03-video', { status: 'done', speechBubble: 'Demo 3D siap ditonton!', activeTool: null });
        updateWorkerState('04-posting', { status: 'waiting_approval', speechBubble: 'Menunggu approval Bos!', currentEpisodeId: episodeId });
        updateEpisode(episodeId, {
          stage: 'waiting_approval',
          activeWorkerId: '04-posting',
          customScenePath,
          videoUrl: `/media/renders/${episodeId}.mp4`,
          thumbnailUrl: fs.existsSync(path.join(RENDERS_DIR, `${episodeId}.png`)) ? `/media/renders/${episodeId}.png` : null,
        });
        this.emitWorker('03-video');
        this.emitWorker('04-posting');
        this.emitEpisode(episodeId);
      } catch (err) {
        updateWorkerState('03-video', { status: 'error', speechBubble: 'Render demo gagal', activeTool: null });
        updateEpisode(episodeId, { stage: 'failed', errorMessage: (err as Error).message });
        this.emitWorker('03-video');
        this.emitEpisode(episodeId);
      }
    })();

    return episodeId;
  }

  private runLocalCommand(
    episodeId: string,
    workerId: WorkerId,
    cmd: string,
    args: string[],
    cwd: string,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      this.logPipeline(episodeId, workerId, `$ ${cmd} ${args.join(' ')}`, 'tool');
      const child = spawn(cmd, args, {
        cwd,
        shell: os.platform() === 'win32',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let errOut = '';
      child.stdout.on('data', (b: Buffer) => this.pty.appendSystemLog(workerId, b.toString('utf8')));
      child.stderr.on('data', (b: Buffer) => {
        const s = b.toString('utf8');
        errOut += s;
        this.pty.appendSystemLog(workerId, s);
      });
      child.on('error', reject);
      child.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(errOut.slice(-500) || `Command ${cmd} exited with ${code}`));
      });
    });
  }

  public async approveAndPublish(episodeId: string): Promise<EpisodeRecord | null> {
    const ep = getEpisode(episodeId);
    if (!ep) return null;

    updateEpisode(episodeId, { stage: 'publishing', activeWorkerId: '04-posting', errorMessage: null });
    this.emitEpisode(episodeId);

    const settings = getSettings();
    const postingWorkspace = path.join(WORKSPACES_DIR, '04-posting');
    const bundlePath = path.join(postingWorkspace, 'publish_bundle.json');

    const fallbackBundle = {
      episodeId,
      title: ep.title,
      videoUrl: `${settings.publicBaseUrl.replace(/\/$/, '')}${ep.videoUrl || ''}`,
      thumbnailUrl: ep.thumbnailUrl ? `${settings.publicBaseUrl.replace(/\/$/, '')}${ep.thumbnailUrl}` : null,
      youtube: {
        title: `${ep.title} #Shorts`,
        description: `${ep.storyScript?.worldPremise || ep.topicPrompt}\n\n${ep.storyScript?.cliffhangerCta || 'Lanjut part 2? Tulis di komentar!'} #shorts #animasi3d #cerita`,
      },
      instagram: {
        caption: `${ep.title}\n\n${ep.storyScript?.cliffhangerCta || 'Menurutmu gimana endingnya?'}\n#reels #animasi3d #ceritaunik #shortsindonesia`,
      },
      tiktok: {
        caption: `${ep.title} — ${ep.storyScript?.cliffhangerCta || 'Lanjut part 2?'} #fyp #animasi3d #cerita`,
      },
    };

    try {
      if (this.getCliStatus().authenticatedHint) {
        await this.enqueueWorkerTask(
          episodeId,
          '04-posting',
          `Siapkan caption & hashtag optimal untuk YouTube Shorts, Instagram Reels, dan TikTok untuk episode "${ep.title}" (${ep.topicPrompt}) dan simpan ke \`${bundlePath}\`.`,
        );
      }
    } catch {
      // Fallback safely
    }

    const bundle = this.readJsonIfExists<Record<string, unknown>>(bundlePath) || fallbackBundle;
    let receipt: Record<string, unknown> = {
      dispatchedAt: new Date().toISOString(),
      mode: settings.n8nPublishWebhookUrl ? 'n8n-webhook' : 'local-ready',
      platforms: ['youtube_shorts', 'instagram_reels', 'tiktok'],
    };

    if (settings.n8nPublishWebhookUrl) {
      try {
        const res = await fetch(settings.n8nPublishWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...fallbackBundle, ...bundle }),
        });
        receipt = {
          ...receipt,
          httpStatus: res.status,
          ok: res.ok,
          responseBody: await res.text(),
        };
      } catch (err) {
        receipt = { ...receipt, ok: false, error: (err as Error).message };
      }
    }

    updateWorkerState('04-posting', { status: 'done', speechBubble: 'Terposting ke 3 platform!', activeTool: null });
    this.emitWorker('04-posting');

    const updated = updateEpisode(episodeId, {
      stage: 'published',
      publishBundle: bundle,
      publishReceipt: receipt,
    });
    this.emitEpisode(episodeId);
    return updated;
  }

  public async requestRevision(episodeId: string, notes: string): Promise<void> {
    updateEpisode(episodeId, {
      stage: 'revision_requested',
      revisionNotes: notes,
    });
    this.emitEpisode(episodeId);
    await this.runStageNaskah(episodeId);
  }

  public async recordAnalyticsAndFeedback(episodeId: string, analytics: EpisodeAnalytics): Promise<EpisodeRecord | null> {
    const ep = getEpisode(episodeId);
    if (!ep) return null;

    updateWorkerState('05-analisa', {
      status: 'working',
      speechBubble: 'Menganalisa retensi & komentar...',
      currentEpisodeId: episodeId,
    });
    this.emitWorker('05-analisa');

    const feedbackPath = path.join(WORKSPACES_DIR, '01-ide', 'analytics_feedback.json');
    const feedbackPayload = {
      sourceEpisodeId: episodeId,
      title: ep.title,
      metrics: analytics,
      nextIdeaRecommendation:
        analytics.nextIdeaRecommendation ||
        (analytics.avgRetentionPct >= 70
          ? 'Pertahankan hook di luar nalar 3 detik pertama + pertajam cliffhanger Part 2.'
          : 'Percepat cut visual di 3 detik pertama dan buat konflik muncul lebih awal.'),
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(feedbackPath, JSON.stringify(feedbackPayload, null, 2), 'utf8');

    updateWorkerState('05-analisa', {
      status: 'done',
      speechBubble: 'Bahan ide baru dikirim ke Sari!',
      activeTool: null,
    });
    this.emitWorker('05-analisa');

    const updated = updateEpisode(episodeId, {
      stage: 'completed',
      activeWorkerId: '05-analisa',
      analytics,
    });
    this.emitEpisode(episodeId);
    return updated;
  }

  private readJsonIfExists<T>(filePath: string): T | null {
    if (!fs.existsSync(filePath)) return null;
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
    } catch {
      return null;
    }
  }
}

export { listWorkers, DATA_DIR };
