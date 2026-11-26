import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AppSettings,
  EpisodeAnalytics,
  EpisodeRecord,
  EpisodeStage,
  StoryScript,
  WorkerId,
  WorkerProfile,
  WorkerStatus,
} from '../shared/types.js';

export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
export const WORKSPACES_DIR = path.join(DATA_DIR, 'workspaces');
export const EPISODES_DIR = path.join(DATA_DIR, 'episodes');
export const RENDERS_DIR = path.join(DATA_DIR, 'renders');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(WORKSPACES_DIR, { recursive: true });
fs.mkdirSync(EPISODES_DIR, { recursive: true });
fs.mkdirSync(RENDERS_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'kantor.db'));
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS workers (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    role_title TEXT NOT NULL,
    role_short TEXT NOT NULL,
    stage_label TEXT NOT NULL,
    accent_color TEXT NOT NULL,
    shirt_color TEXT NOT NULL,
    desk_position_json TEXT NOT NULL,
    desk_rotation_y REAL NOT NULL,
    model TEXT NOT NULL,
    effort TEXT NOT NULL,
    status TEXT NOT NULL,
    speech_bubble TEXT,
    active_tool TEXT,
    current_episode_id TEXT,
    workspace_path TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS episodes (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    topic_prompt TEXT NOT NULL,
    voice_actor TEXT NOT NULL,
    stage TEXT NOT NULL,
    active_worker_id TEXT,
    idea_brief_json TEXT,
    story_script_json TEXT,
    video_url TEXT,
    thumbnail_url TEXT,
    custom_scene_path TEXT,
    publish_bundle_json TEXT,
    publish_receipt_json TEXT,
    analytics_json TEXT,
    revision_notes TEXT,
    error_message TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

const DEFAULT_WORKERS: Array<Omit<WorkerProfile, 'status' | 'speechBubble' | 'activeTool' | 'currentEpisodeId' | 'updatedAt'>> = [
  {
    id: '01-ide',
    code: 'W1',
    name: 'Sari',
    roleTitle: 'Karyawan Riset & Ide',
    roleShort: 'Cari Ide',
    stageLabel: 'Ide',
    accentColor: '#FACC15',
    shirtColor: '#F59E0B',
    deskPosition: [-4.2, 0, -2.5],
    deskRotationY: 0.25,
    model: 'Gemini 4 Carbon',
    effort: 'medium',
    workspacePath: path.join(WORKSPACES_DIR, '01-ide'),
  },
  {
    id: '02-naskah',
    code: 'W2',
    name: 'Bima',
    roleTitle: 'Penulis Naskah & Hook',
    roleShort: 'Naskah',
    stageLabel: 'Naskah',
    accentColor: '#38BDF8',
    shirtColor: '#0284C7',
    deskPosition: [0, 0, -3.0],
    deskRotationY: 0,
    model: 'Gemini 4 Carbon',
    effort: 'medium',
    workspacePath: path.join(WORKSPACES_DIR, '02-naskah'),
  },
  {
    id: '03-video',
    code: 'W3',
    name: 'Dimas',
    roleTitle: '3D World & Video Animator',
    roleShort: 'Video 3D',
    stageLabel: 'Video',
    accentColor: '#A855F7',
    shirtColor: '#7C3AED',
    deskPosition: [4.2, 0, -2.5],
    deskRotationY: -0.25,
    model: 'Gemini 4 Carbon',
    effort: 'high',
    workspacePath: path.join(WORKSPACES_DIR, '03-video'),
  },
  {
    id: '04-posting',
    code: 'W4',
    name: 'Tio',
    roleTitle: 'Publisher YT, IG & TikTok',
    roleShort: 'Posting',
    stageLabel: 'Posting',
    accentColor: '#34D399',
    shirtColor: '#059669',
    deskPosition: [3.6, 0, 2.0],
    deskRotationY: -2.6,
    model: 'Gemini 4 Hydrogen',
    effort: 'low',
    workspacePath: path.join(WORKSPACES_DIR, '04-posting'),
  },
  {
    id: '05-analisa',
    code: 'W5',
    name: 'Laras',
    roleTitle: 'Analis Retensi & Data',
    roleShort: 'Analisa',
    stageLabel: 'Analisa',
    accentColor: '#FB7185',
    shirtColor: '#E11D48',
    deskPosition: [-3.6, 0, 2.0],
    deskRotationY: 2.6,
    model: 'Gemini 4 Hydrogen',
    effort: 'medium',
    workspacePath: path.join(WORKSPACES_DIR, '05-analisa'),
  },
];

const insertWorkerStmt = db.prepare(`
  INSERT OR IGNORE INTO workers (
    id, code, name, role_title, role_short, stage_label, accent_color, shirt_color,
    desk_position_json, desk_rotation_y, model, effort, status, speech_bubble,
    active_tool, current_episode_id, workspace_path, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const nowIso = () => new Date().toISOString();

for (const w of DEFAULT_WORKERS) {
  insertWorkerStmt.run(
    w.id,
    w.code,
    w.name,
    w.roleTitle,
    w.roleShort,
    w.stageLabel,
    w.accentColor,
    w.shirtColor,
    JSON.stringify(w.deskPosition),
    w.deskRotationY,
    w.model,
    w.effort,
    'idle',
    null,
    null,
    null,
    w.workspacePath,
    nowIso(),
  );
}

db.prepare(`
  UPDATE workers
  SET status = 'idle', speech_bubble = NULL, active_tool = NULL, updated_at = ?
  WHERE status IN ('thinking', 'working', 'queued')
`).run(nowIso());

const DEFAULT_SETTINGS: AppSettings = {
  n8nPublishWebhookUrl: process.env.N8N_PUBLISH_WEBHOOK_URL || '',
  n8nAnalyticsWebhookUrl: process.env.N8N_ANALYTICS_WEBHOOK_URL || '',
  maxConcurrentAgy: Number(process.env.MAX_CONCURRENT_AGY || 1),
  defaultModel: process.env.DEFAULT_AGY_MODEL || 'Gemini 4 Carbon',
  defaultVoice: process.env.DEFAULT_TTS_VOICE || 'id-ID-ArdiNeural',
  publicBaseUrl: process.env.PUBLIC_BASE_URL || 'https://office.hafizfajar.com',
};

const insertSettingStmt = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
  insertSettingStmt.run(key, JSON.stringify(value));
}

function parseJson<T>(raw: unknown): T | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function mapWorker(row: Record<string, unknown>): WorkerProfile {
  return {
    id: row.id as WorkerId,
    code: String(row.code),
    name: String(row.name),
    roleTitle: String(row.role_title),
    roleShort: String(row.role_short),
    stageLabel: row.stage_label as WorkerProfile['stageLabel'],
    accentColor: String(row.accent_color),
    shirtColor: String(row.shirt_color),
    deskPosition: parseJson<[number, number, number]>(row.desk_position_json) || [0, 0, 0],
    deskRotationY: Number(row.desk_rotation_y),
    model: String(row.model),
    effort: (row.effort as WorkerProfile['effort']) || 'medium',
    status: row.status as WorkerStatus,
    speechBubble: row.speech_bubble ? String(row.speech_bubble) : null,
    activeTool: row.active_tool ? String(row.active_tool) : null,
    currentEpisodeId: row.current_episode_id ? String(row.current_episode_id) : null,
    workspacePath: String(row.workspace_path),
    updatedAt: String(row.updated_at),
  };
}

function mapEpisode(row: Record<string, unknown>): EpisodeRecord {
  return {
    id: String(row.id),
    title: String(row.title),
    topicPrompt: String(row.topic_prompt),
    voiceActor: String(row.voice_actor),
    stage: row.stage as EpisodeStage,
    activeWorkerId: row.active_worker_id ? (String(row.active_worker_id) as WorkerId) : null,
    ideaBrief: parseJson<Record<string, unknown>>(row.idea_brief_json),
    storyScript: parseJson<StoryScript>(row.story_script_json),
    videoUrl: row.video_url ? String(row.video_url) : null,
    thumbnailUrl: row.thumbnail_url ? String(row.thumbnail_url) : null,
    customScenePath: row.custom_scene_path ? String(row.custom_scene_path) : null,
    publishBundle: parseJson<Record<string, unknown>>(row.publish_bundle_json),
    publishReceipt: parseJson<Record<string, unknown>>(row.publish_receipt_json),
    analytics: parseJson<EpisodeAnalytics>(row.analytics_json),
    revisionNotes: row.revision_notes ? String(row.revision_notes) : null,
    errorMessage: row.error_message ? String(row.error_message) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function listWorkers(): WorkerProfile[] {
  const rows = db.prepare('SELECT * FROM workers ORDER BY id ASC').all();
  return rows.map(mapWorker);
}

export function getWorker(id: WorkerId): WorkerProfile | null {
  const row = db.prepare('SELECT * FROM workers WHERE id = ?').get(id);
  return row ? mapWorker(row) : null;
}

export function updateWorkerState(
  id: WorkerId,
  patch: Partial<Pick<WorkerProfile, 'status' | 'speechBubble' | 'activeTool' | 'currentEpisodeId' | 'model' | 'effort' | 'name' | 'roleTitle' | 'roleShort'>>,
): WorkerProfile | null {
  const current = getWorker(id);
  if (!current) return null;
  const updated: WorkerProfile = {
    ...current,
    ...patch,
    updatedAt: nowIso(),
  };
  db.prepare(`
    UPDATE workers
    SET name = ?, role_title = ?, role_short = ?, model = ?, effort = ?,
        status = ?, speech_bubble = ?, active_tool = ?, current_episode_id = ?, updated_at = ?
    WHERE id = ?
  `).run(
    updated.name,
    updated.roleTitle,
    updated.roleShort,
    updated.model,
    updated.effort,
    updated.status,
    updated.speechBubble ?? null,
    updated.activeTool ?? null,
    updated.currentEpisodeId ?? null,
    updated.updatedAt,
    id,
  );
  return updated;
}

export function listEpisodes(): EpisodeRecord[] {
  const rows = db.prepare('SELECT * FROM episodes ORDER BY created_at DESC').all();
  return rows.map(mapEpisode);
}

export function getEpisode(id: string): EpisodeRecord | null {
  const row = db.prepare('SELECT * FROM episodes WHERE id = ?').get(id);
  return row ? mapEpisode(row) : null;
}

export function createEpisode(input: {
  id: string;
  title: string;
  topicPrompt: string;
  voiceActor: string;
}): EpisodeRecord {
  const ts = nowIso();
  db.prepare(`
    INSERT INTO episodes (
      id, title, topic_prompt, voice_actor, stage, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 'created', ?, ?)
  `).run(input.id, input.title, input.topicPrompt, input.voiceActor, ts, ts);
  return getEpisode(input.id)!;
}

export function updateEpisode(
  id: string,
  patch: Partial<{
    title: string;
    stage: EpisodeStage;
    activeWorkerId: WorkerId | null;
    ideaBrief: Record<string, unknown> | null;
    storyScript: StoryScript | null;
    videoUrl: string | null;
    thumbnailUrl: string | null;
    customScenePath: string | null;
    publishBundle: Record<string, unknown> | null;
    publishReceipt: Record<string, unknown> | null;
    analytics: EpisodeAnalytics | null;
    revisionNotes: string | null;
    errorMessage: string | null;
  }>,
): EpisodeRecord | null {
  const current = getEpisode(id);
  if (!current) return null;
  const merged = { ...current, ...patch, updatedAt: nowIso() };
  db.prepare(`
    UPDATE episodes
    SET title = ?, stage = ?, active_worker_id = ?,
        idea_brief_json = ?, story_script_json = ?,
        video_url = ?, thumbnail_url = ?, custom_scene_path = ?,
        publish_bundle_json = ?, publish_receipt_json = ?, analytics_json = ?,
        revision_notes = ?, error_message = ?, updated_at = ?
    WHERE id = ?
  `).run(
    merged.title,
    merged.stage,
    merged.activeWorkerId ?? null,
    merged.ideaBrief ? JSON.stringify(merged.ideaBrief) : null,
    merged.storyScript ? JSON.stringify(merged.storyScript) : null,
    merged.videoUrl ?? null,
    merged.thumbnailUrl ?? null,
    merged.customScenePath ?? null,
    merged.publishBundle ? JSON.stringify(merged.publishBundle) : null,
    merged.publishReceipt ? JSON.stringify(merged.publishReceipt) : null,
    merged.analytics ? JSON.stringify(merged.analytics) : null,
    merged.revisionNotes ?? null,
    merged.errorMessage ?? null,
    merged.updatedAt,
    id,
  );
  return merged;
}

export function deleteEpisode(id: string): boolean {
  db.prepare('DELETE FROM pipeline_logs WHERE episode_id = ?').run(id);
  const res = db.prepare('DELETE FROM episodes WHERE id = ?').run(id);
  const epDir = path.join(EPISODES_DIR, id);
  if (fs.existsSync(epDir)) {
    fs.rmSync(epDir, { recursive: true, force: true });
  }
  return Number(res.changes || 0) > 0;
}

export function deleteFailedEpisodes(): number {
  const rows = db.prepare("SELECT id FROM episodes WHERE stage = 'failed'").all() as Array<{ id: string }>;
  let count = 0;
  for (const row of rows) {
    if (deleteEpisode(String(row.id))) count++;
  }
  return count;
}

export function getSettings(): AppSettings {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const out = { ...DEFAULT_SETTINGS } as Record<string, unknown>;
  for (const row of rows) {
    const parsed = parseJson<unknown>(row.value);
    if (parsed !== null) {
      out[String(row.key)] = parsed;
    }
  }
  return out as unknown as AppSettings;
}

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  const current = getSettings();
  const next = { ...current, ...patch };
  const upsert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(next)) {
    upsert.run(k, JSON.stringify(v));
  }
  return next;
}
