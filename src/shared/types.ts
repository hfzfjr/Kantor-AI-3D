export type WorkerId = '01-ide' | '02-naskah' | '03-video' | '04-posting' | '05-analisa';

export type WorkerStatus =
  | 'idle'
  | 'queued'
  | 'thinking'
  | 'working'
  | 'waiting_approval'
  | 'done'
  | 'error';

export type EpisodeStage =
  | 'created'
  | 'ideation'
  | 'scripting'
  | 'video_generating'
  | 'waiting_approval'
  | 'revision_requested'
  | 'publishing'
  | 'published'
  | 'analyzing'
  | 'completed'
  | 'failed';

export interface WorkerProfile {
  id: WorkerId;
  code: string;
  name: string;
  roleTitle: string;
  roleShort: string;
  stageLabel: 'Ide' | 'Naskah' | 'Video' | 'Posting' | 'Analisa';
  accentColor: string;
  shirtColor: string;
  deskPosition: [number, number, number];
  deskRotationY: number;
  model: string;
  effort: 'low' | 'medium' | 'high';
  status: WorkerStatus;
  speechBubble: string | null;
  activeTool: string | null;
  currentEpisodeId: string | null;
  workspacePath: string;
  updatedAt: string;
}

export interface EpisodeAnalytics {
  views: number;
  likes: number;
  comments: number;
  shares: number;
  avgRetentionPct: number;
  topCommentPattern: string;
  nextIdeaRecommendation: string;
  recordedAt: string;
}

export interface WordTimelineItem {
  word: string;
  startMs: number;
  endMs: number;
  highlight?: boolean;
}

export interface SceneTimelineItem {
  sceneId: string;
  startFrame: number;
  endFrame: number;
  words: WordTimelineItem[];
}

export interface EpisodeTimeline {
  episodeId: string;
  title: string;
  eyebrow: string;
  fps: number;
  width: number;
  height: number;
  totalDurationFrames: number;
  audioFile: string | null;
  scenes: SceneTimelineItem[];
}

export interface EpisodeRecord {
  id: string;
  title: string;
  topicPrompt: string;
  voiceActor: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface StorySceneBeat {
  sceneId: string;
  durationHintSec: number;
  narration: string;
  highlightWords: string[];
  visualSummary: string;
  environmentType: string;
  cameraNote: string;
  mood: string;
  sfxCue: 'none' | 'whoosh' | 'boom' | 'chime';
}

export interface StoryScript {
  episodeId: string;
  hookTitle: string;
  topEyebrow: string;
  voice: string;
  worldPremise: string;
  twistSummary: string;
  cliffhangerCta: string;
  scenes: StorySceneBeat[];
}

export interface AppSettings {
  n8nPublishWebhookUrl: string;
  n8nAnalyticsWebhookUrl: string;
  maxConcurrentAgy: number;
  defaultModel: string;
  defaultVoice: string;
  publicBaseUrl: string;
}

export interface AgyCliStatus {
  installed: boolean;
  version: string | null;
  authenticatedHint: boolean;
  ptyEngine: 'node-pty' | 'spawn-fallback';
  geminiDirExists: boolean;
}

export type WsServerMessage =
  | { type: 'snapshot'; workers: WorkerProfile[]; episodes: EpisodeRecord[]; settings: AppSettings }
  | { type: 'worker:update'; worker: WorkerProfile }
  | { type: 'episode:update'; episode: EpisodeRecord }
  | { type: 'pty:history'; sessionId: string; data: string }
  | { type: 'pty:data'; sessionId: string; data: string }
  | { type: 'pty:exit'; sessionId: string; code: number }
  | { type: 'pipeline:log'; episodeId: string; workerId: WorkerId; message: string; level: 'info' | 'tool' | 'thought' | 'error' };

export type WsClientMessage =
  | { type: 'pty:attach'; sessionId: string }
  | { type: 'pty:input'; sessionId: string; data: string }
  | { type: 'pty:resize'; sessionId: string; cols: number; rows: number };
