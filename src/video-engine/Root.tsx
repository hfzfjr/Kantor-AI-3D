import React from 'react';
import { Composition, registerRoot } from 'remotion';
import type { EpisodeTimeline } from '../shared/types';
import { SampleShadowCity3D } from './showcase/SampleShadowCity3D';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="Episode3D"
      component={SampleShadowCity3D as unknown as React.FC<Record<string, unknown>>}
      durationInFrames={450}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{
        timeline: {
          episodeId: 'demo',
          title: 'Bayangan yang Kabur',
          eyebrow: 'DI KOTA INI',
          fps: 30,
          width: 1080,
          height: 1920,
          totalDurationFrames: 450,
          audioFile: null,
          scenes: [],
        } satisfies EpisodeTimeline,
      }}
    />
  );
};

registerRoot(RemotionRoot);
