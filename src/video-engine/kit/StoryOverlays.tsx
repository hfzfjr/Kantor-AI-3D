import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { SceneTimelineItem } from '../../shared/types';

export interface StoryOverlaysProps {
  eyebrow: string;
  title: string;
  scenes: SceneTimelineItem[];
  fps?: number;
  introCardFrames?: number;
}

export const StoryOverlays: React.FC<StoryOverlaysProps> = ({
  eyebrow,
  title,
  scenes,
  fps: fpsProp,
  introCardFrames = 24,
}) => {
  const frame = useCurrentFrame();
  const { fps: videoFps } = useVideoConfig();
  const fps = fpsProp || videoFps || 30;
  const currentMs = (frame / fps) * 1000;

  // Flatten all words across scenes with frame-converted bounds
  const allWords = scenes.flatMap((s) => s.words || []);
  const activeIdx = allWords.findIndex((w) => currentMs >= w.startMs && currentMs <= w.endMs);
  const resolvedIdx =
    activeIdx >= 0
      ? activeIdx
      : allWords.findIndex((w) => w.startMs > currentMs) - 1;

  const chunkStart = resolvedIdx >= 0 ? Math.floor(resolvedIdx / 3) * 3 : 0;
  const activeChunk = resolvedIdx >= 0 ? allWords.slice(chunkStart, chunkStart + 3) : [];

  const introOpacity =
    frame < introCardFrames
      ? interpolate(frame, [introCardFrames - 6, introCardFrames], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 0;

  const badgeScale = spring({ frame, fps, config: { damping: 14, stiffness: 180 } });

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', fontFamily: 'Inter, system-ui, sans-serif' }}>
      {/* Top-left persistent title card */}
      <div
        style={{
          position: 'absolute',
          top: 86,
          left: 52,
          right: 52,
          transform: `scale(${badgeScale})`,
          transformOrigin: 'top left',
        }}
      >
        <div
          style={{
            display: 'inline-block',
            background: 'rgba(5, 10, 24, 0.8)',
            border: '2px solid rgba(250, 204, 21, 0.58)',
            borderRadius: 16,
            padding: '14px 22px',
            boxShadow: '0 12px 30px rgba(0,0,0,0.45)',
          }}
        >
          <div
            style={{
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: '0.14em',
              color: '#E2E8F0',
              textTransform: 'uppercase',
            }}
          >
            {eyebrow}
          </div>
          <div
            style={{
              fontSize: 42,
              fontWeight: 900,
              lineHeight: 1.06,
              color: '#FACC15',
              textTransform: 'uppercase',
              textShadow: '0 4px 0 #09090B',
              marginTop: 4,
            }}
          >
            {title}
          </div>
        </div>
      </div>

      {/* Opening Dramatic Hook Card */}
      {introOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            backgroundColor: '#04060D',
            opacity: introOpacity,
            justifyContent: 'center',
            alignItems: 'center',
            padding: 72,
          }}
        >
          <div
            style={{
              border: '3px solid #FACC15',
              borderRadius: 28,
              padding: '38px 44px',
              textAlign: 'center',
              background: 'rgba(15, 23, 42, 0.92)',
            }}
          >
            <div style={{ color: '#FACC15', fontSize: 28, fontWeight: 800, letterSpacing: '0.18em' }}>
              {eyebrow}
            </div>
            <div
              style={{
                color: '#FFFFFF',
                fontSize: 64,
                fontWeight: 900,
                lineHeight: 1.08,
                marginTop: 18,
                textTransform: 'uppercase',
              }}
            >
              {title}
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* Lower-third dynamic 1-3 word captions */}
      {activeChunk.length > 0 && (
        <div
          style={{
            position: 'absolute',
            left: 48,
            right: 48,
            bottom: 240,
            display: 'flex',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: 14,
          }}
        >
          {activeChunk.map((item, idx) => {
            const isSpeakingNow = currentMs >= item.startMs && currentMs <= item.endMs;
            return (
              <span
                key={`${item.word}-${idx}`}
                style={{
                  fontSize: 60,
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  padding: isSpeakingNow ? '6px 18px' : '6px 10px',
                  borderRadius: 16,
                  backgroundColor: isSpeakingNow ? '#FACC15' : 'transparent',
                  color: isSpeakingNow ? '#050A18' : '#FFFFFF',
                  WebkitTextStroke: isSpeakingNow ? '0px' : '4px #050A18',
                  paintOrder: 'stroke fill',
                  textShadow: isSpeakingNow ? 'none' : '0 6px 14px rgba(0,0,0,0.9)',
                  transform: isSpeakingNow ? 'scale(1.08)' : 'scale(1)',
                }}
              >
                {item.word}
              </span>
            );
          })}
        </div>
      )}
    </AbsoluteFill>
  );
};
