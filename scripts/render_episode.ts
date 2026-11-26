import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 ? process.argv[idx + 1] : undefined;
}

async function main() {
  const episodeDir = path.resolve(parseArg('--episode-dir') || '');
  const outDir = path.resolve(parseArg('--out-dir') || path.join(process.cwd(), 'data', 'renders'));
  const episodeId = parseArg('--episode-id') || path.basename(episodeDir);

  if (!episodeDir || !fs.existsSync(episodeDir)) {
    throw new Error(`Invalid --episode-dir: ${episodeDir}`);
  }

  fs.mkdirSync(outDir, { recursive: true });
  const customScene = path.join(episodeDir, 'CustomEpisode3D.tsx');
  if (!fs.existsSync(customScene)) {
    throw new Error(`Missing CustomEpisode3D.tsx in ${episodeDir}`);
  }

  const timelinePath = path.join(episodeDir, 'timeline.json');
  const timeline = fs.existsSync(timelinePath)
    ? JSON.parse(fs.readFileSync(timelinePath, 'utf8'))
    : {
        episodeId,
        title: 'EPISODE BARU',
        eyebrow: 'CERITA 3D',
        fps: 30,
        width: 1080,
        height: 1920,
        totalDurationFrames: 300,
        audioFile: null,
        scenes: [],
      };

  const tempEntry = path.join(episodeDir, '_remotion_entry.tsx');
  fs.writeFileSync(
    tempEntry,
    `import React from 'react';
import { Composition, registerRoot } from 'remotion';
import CustomEpisode3D from './CustomEpisode3D';

export const EpisodeRoot: React.FC = () => (
  <Composition
    id="Episode3D"
    component={CustomEpisode3D as unknown as React.FC<Record<string, unknown>>}
    durationInFrames={${Number(timeline.totalDurationFrames || 300)}}
    fps={${Number(timeline.fps || 30)}}
    width={1080}
    height={1920}
    defaultProps={{ timeline: ${JSON.stringify(timeline)} }}
  />
);

registerRoot(EpisodeRoot);
`,
    'utf8',
  );

  const publicDir = path.join(episodeDir, '_public');
  fs.mkdirSync(publicDir, { recursive: true });
  const narrationSrc = path.join(episodeDir, 'narration.mp3');
  if (fs.existsSync(narrationSrc)) {
    fs.copyFileSync(narrationSrc, path.join(publicDir, 'narration.mp3'));
  }

  console.log(`[render_episode] Bundling bespoke 3D scene for ${episodeId}...`);
  const serveUrl = await bundle({
    entryPoint: tempEntry,
    publicDir,
  });

  const browserExecutable = process.env.CHROMIUM_PATH || process.env.PUPPETEER_EXECUTABLE_PATH || undefined;
  const chromiumOptions = {
    gl: 'swangle' as const,
    enableMultiProcessOnLinux: true,
    ...(os.platform() === 'linux' ? { headless: true } : {}),
  };

  const composition = await selectComposition({
    serveUrl,
    id: 'Episode3D',
    inputProps: { timeline },
    browserExecutable,
    chromiumOptions,
  });

  const mp4Out = path.join(outDir, `${episodeId}.mp4`);
  const thumbOut = path.join(outDir, `${episodeId}.png`);

  console.log(`[render_episode] Rendering ${composition.durationInFrames} frames -> ${mp4Out}`);
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    outputLocation: mp4Out,
    inputProps: { timeline },
    browserExecutable,
    chromiumOptions,
  });

  await renderStill({
    composition,
    serveUrl,
    frame: Math.min(35, Math.max(0, composition.durationInFrames - 1)),
    output: thumbOut,
    inputProps: { timeline },
    browserExecutable,
    chromiumOptions,
  });

  console.log(JSON.stringify({ ok: true, mp4Out, thumbOut }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
