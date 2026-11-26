import { Router } from 'express';
import {
  deleteEpisode,
  deleteFailedEpisodes,
  getEpisode,
  getSettings,
  getWorker,
  listEpisodes,
  listWorkers,
  updateSettings,
  updateWorkerState,
} from './db.js';
import type { AgyOrchestrator } from './agy-orchestrator.js';
import type { EpisodeAnalytics, WorkerId, WsServerMessage } from '../shared/types.js';
import {
  getWorkerAgentsMdPath,
  getWorkerSkillMdPath,
  listWorkerArtifacts,
  readWorkerFileSafe,
  writeWorkerFileSafe,
} from './workspace-init.js';

export function createApiRouter(
  orchestrator: AgyOrchestrator,
  broadcast: (msg: WsServerMessage) => void,
): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'kantor-ai-3d',
      cli: orchestrator.getCliStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/system/status', (_req, res) => {
    res.json({
      cli: orchestrator.getCliStatus(),
      settings: getSettings(),
    });
  });

  router.get('/settings', (_req, res) => {
    res.json(getSettings());
  });

  router.put('/settings', (req, res) => {
    const next = updateSettings(req.body || {});
    res.json(next);
  });

  router.get('/workers', (_req, res) => {
    res.json(listWorkers());
  });

  router.get('/workers/:id', (req, res) => {
    const workerId = req.params.id as WorkerId;
    const worker = getWorker(workerId);
    if (!worker) return res.status(404).json({ error: 'Worker not found' });
    res.json({
      worker,
      agentsMd: readWorkerFileSafe(getWorkerAgentsMdPath(workerId)),
      skillMd: readWorkerFileSafe(getWorkerSkillMdPath(workerId)),
      artifacts: listWorkerArtifacts(workerId),
    });
  });

  router.put('/workers/:id', (req, res) => {
    const workerId = req.params.id as WorkerId;
    const worker = getWorker(workerId);
    if (!worker) return res.status(404).json({ error: 'Worker not found' });

    const { name, roleTitle, roleShort, model, effort, agentsMd, skillMd } = req.body || {};
    const updated = updateWorkerState(workerId, {
      ...(name ? { name } : {}),
      ...(roleTitle ? { roleTitle } : {}),
      ...(roleShort ? { roleShort } : {}),
      ...(model ? { model } : {}),
      ...(effort ? { effort } : {}),
    });

    if (typeof agentsMd === 'string') {
      writeWorkerFileSafe(getWorkerAgentsMdPath(workerId), agentsMd);
    }
    if (typeof skillMd === 'string') {
      writeWorkerFileSafe(getWorkerSkillMdPath(workerId), skillMd);
    }

    if (updated) {
      broadcast({ type: 'worker:update', worker: updated });
    }
    res.json({
      worker: updated,
      agentsMd: readWorkerFileSafe(getWorkerAgentsMdPath(workerId)),
      skillMd: readWorkerFileSafe(getWorkerSkillMdPath(workerId)),
    });
  });

  router.put('/workers/:id/skill', (req, res) => {
    const workerId = req.params.id as WorkerId;
    const worker = getWorker(workerId);
    if (!worker) return res.status(404).json({ error: 'Worker not found' });
    const { content } = req.body || {};
    if (typeof content !== 'string') {
      return res.status(400).json({ error: 'content string is required' });
    }
    writeWorkerFileSafe(getWorkerSkillMdPath(workerId), content);
    res.json({ ok: true, path: getWorkerSkillMdPath(workerId) });
  });

  router.get('/episodes', (_req, res) => {
    res.json(listEpisodes());
  });

  router.get('/episodes/:id', (req, res) => {
    const ep = getEpisode(req.params.id);
    if (!ep) return res.status(404).json({ error: 'Episode not found' });
    res.json(ep);
  });

  router.delete('/episodes/:id', (req, res) => {
    const deleted = deleteEpisode(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Episode not found' });
    broadcast({ type: 'snapshot', workers: listWorkers(), episodes: listEpisodes(), settings: getSettings() });
    res.json({ ok: true, id: req.params.id });
  });

  router.delete('/episodes', (req, res) => {
    if (req.query.stage === 'failed') {
      const deletedCount = deleteFailedEpisodes();
      broadcast({ type: 'snapshot', workers: listWorkers(), episodes: listEpisodes(), settings: getSettings() });
      return res.json({ ok: true, deletedCount });
    }
    return res.status(400).json({ error: 'Pass ?stage=failed to bulk delete failed episodes' });
  });

  router.post('/episodes', (req, res) => {
    const { title, topicPrompt, voiceActor } = req.body || {};
    if (!topicPrompt || typeof topicPrompt !== 'string') {
      return res.status(400).json({ error: 'topicPrompt is required' });
    }
    const episodeId = orchestrator.startNewEpisodePipeline({ title, topicPrompt, voiceActor });
    res.status(201).json(getEpisode(episodeId));
  });

  router.post('/episodes/demo-3d', async (_req, res) => {
    const episodeId = await orchestrator.renderShowcaseDemoEpisode();
    res.status(201).json(getEpisode(episodeId));
  });

  router.post('/episodes/:id/approve', async (req, res) => {
    const updated = await orchestrator.approveAndPublish(req.params.id);
    if (!updated) return res.status(404).json({ error: 'Episode not found' });
    res.json(updated);
  });

  router.post('/episodes/:id/revise', async (req, res) => {
    const { notes } = req.body || {};
    const ep = getEpisode(req.params.id);
    if (!ep) return res.status(404).json({ error: 'Episode not found' });
    void orchestrator.requestRevision(req.params.id, String(notes || 'Perbaiki pacing & visual 3D'));
    res.json({ ok: true, episodeId: req.params.id });
  });

  router.post('/episodes/:id/analytics', async (req, res) => {
    const body = (req.body || {}) as Partial<EpisodeAnalytics>;
    const analytics: EpisodeAnalytics = {
      views: Number(body.views || 0),
      likes: Number(body.likes || 0),
      comments: Number(body.comments || 0),
      shares: Number(body.shares || 0),
      avgRetentionPct: Number(body.avgRetentionPct || 0),
      topCommentPattern: String(body.topCommentPattern || 'Penonton minta Part 2'),
      nextIdeaRecommendation: String(body.nextIdeaRecommendation || ''),
      recordedAt: new Date().toISOString(),
    };
    const updated = await orchestrator.recordAnalyticsAndFeedback(req.params.id, analytics);
    if (!updated) return res.status(404).json({ error: 'Episode not found' });
    res.json(updated);
  });

  router.post('/webhooks/analytics', async (req, res) => {
    const { episodeId, ...metrics } = req.body || {};
    if (!episodeId) return res.status(400).json({ error: 'episodeId is required' });
    const updated = await orchestrator.recordAnalyticsAndFeedback(String(episodeId), {
      views: Number(metrics.views || 0),
      likes: Number(metrics.likes || 0),
      comments: Number(metrics.comments || 0),
      shares: Number(metrics.shares || 0),
      avgRetentionPct: Number(metrics.avgRetentionPct || 0),
      topCommentPattern: String(metrics.topCommentPattern || ''),
      nextIdeaRecommendation: String(metrics.nextIdeaRecommendation || ''),
      recordedAt: new Date().toISOString(),
    });
    if (!updated) return res.status(404).json({ error: 'Episode not found' });
    res.json({ ok: true, episode: updated });
  });

  return router;
}
