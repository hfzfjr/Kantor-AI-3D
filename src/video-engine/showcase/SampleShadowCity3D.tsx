import React from 'react';
import { Audio, staticFile, useCurrentFrame } from 'remotion';
import type { EpisodeTimeline } from '../../shared/types';
import {
  CameraRig3D,
  FloatingPortal3D,
  StoryOverlays,
  StylizedCharacter3D,
  SuburbanStreet3D,
  ToonWorldCanvas,
  type CameraShot,
} from '../kit';

export const SampleShadowCity3D: React.FC<{ timeline: EpisodeTimeline }> = ({ timeline }) => {
  const frame = useCurrentFrame();
  const total = timeline.totalDurationFrames || 450;
  const scenes = timeline.scenes || [];

  const s1End = scenes[0]?.endFrame || Math.floor(total * 0.18);
  const s2End = scenes[1]?.endFrame || Math.floor(total * 0.36);
  const s3End = scenes[2]?.endFrame || Math.floor(total * 0.54);
  const s4End = scenes[3]?.endFrame || Math.floor(total * 0.72);
  const s5End = scenes[4]?.endFrame || Math.floor(total * 0.86);

  const shots: CameraShot[] = [
    { startFrame: 0, endFrame: s1End, fromPos: [6.5, 4.8, 12], toPos: [2.2, 2.8, 7.2], fromLookAt: [0, 1.4, 0], fov: 48 },
    { startFrame: s1End, endFrame: s2End, fromPos: [-2.4, 1.6, 4.6], toPos: [-1.7, 2.1, 3.2], fromLookAt: [0, 1.6, 0], fov: 42, shake: 0.04, dutchTilt: -0.05 },
    { startFrame: s2End, endFrame: s3End, fromPos: [1.8, 2.2, 5.0], toPos: [0.6, 2.5, -2.8], fromLookAt: [0, 1.6, -7.5], fov: 50 },
    { startFrame: s3End, endFrame: s4End, fromPos: [-2.8, 1.4, -3.5], toPos: [2.4, 2.2, -5.5], fromLookAt: [0, 1.8, -9.2], fov: 48 },
    { startFrame: s4End, endFrame: s5End, fromPos: [3.2, 2.1, -4.5], toPos: [-2.2, 2.4, -4.8], fromLookAt: [0, 1.5, -7.2], fov: 44 },
    { startFrame: s5End, endFrame: total, fromPos: [-1.4, 1.8, -4.2], toPos: [0.4, 1.9, -6.2], fromLookAt: [0.3, 1.7, -8.5], fov: 38, shake: 0.03 },
  ];

  const shadowZ =
    frame < s1End
      ? 0.5
      : frame < s4End
        ? -((frame - s1End) / Math.max(1, s4End - s1End)) * 8.2
        : -7.5;

  const isClimax = frame >= s4End && frame < s5End;
  const isTwist = frame >= s5End;
  const rakaZ = frame >= s4End ? -6.2 : frame >= s2End ? -2.8 : 0.2;

  return (
    <div style={{ width: 1080, height: 1920, position: 'relative', backgroundColor: '#050A18' }}>
      {timeline.audioFile ? <Audio src={staticFile(timeline.audioFile)} /> : null}
      <ToonWorldCanvas
        skyTopColor={isClimax ? '#431407' : isTwist ? '#1E0618' : '#090D24'}
        skyBottomColor={isClimax ? '#F59E0B' : isTwist ? '#9F1239' : '#312E81'}
        fogColor={isClimax ? '#78350F' : isTwist ? '#4C0519' : '#1E1B4B'}
      >
        <CameraRig3D shots={shots} />
        <SuburbanStreet3D groundColor={isClimax ? '#3F2E1E' : '#1E293B'} />

        {/* Protagonist Riko */}
        <StylizedCharacter3D
          position={[-0.6, 0, rakaZ]}
          rotationY={isClimax || isTwist ? 0.3 : Math.PI}
          shirtColor="#FACC15"
          pantsColor="#1D4ED8"
          expression={isTwist ? 'scared' : isClimax ? 'happy' : frame >= s1End ? 'shocked' : 'suspicious'}
          action={isClimax ? 'kneel' : frame >= s2End && frame < s4End ? 'run' : frame >= s1End && frame < s2End ? 'hands_on_head' : 'idle'}
          talking
        />

        {/* Runaway Shadow #1 */}
        <StylizedCharacter3D
          position={[0.7, 0, shadowZ]}
          rotationY={isClimax || isTwist ? 0 : Math.PI}
          isShadowSilhouette
          expression={isTwist ? 'angry' : 'smug'}
          action={frame >= s1End && frame < s4End ? 'run' : 'idle'}
        />

        {/* Twist Second Shadow with Horns */}
        {isTwist && (
          <StylizedCharacter3D
            position={[1.4, 0, -8.3]}
            rotationY={-0.25}
            scale={1.25}
            isShadowSilhouette
            accessory="monster_horns"
            expression="angry"
            action="talk_gesture"
          />
        )}

        <FloatingPortal3D position={[0, 1.8, -9.2]} color={isTwist ? '#FB7185' : isClimax ? '#FACC15' : '#38BDF8'} />
      </ToonWorldCanvas>

      <StoryOverlays eyebrow={timeline.eyebrow} title={timeline.title} scenes={timeline.scenes} fps={timeline.fps} />
    </div>
  );
};

export default SampleShadowCity3D;
