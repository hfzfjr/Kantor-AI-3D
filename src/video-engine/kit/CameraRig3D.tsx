import React from 'react';
import { useThree } from '@react-three/fiber';
import { Easing, interpolate, useCurrentFrame } from 'remotion';
import * as THREE from 'three';

export interface CameraShot {
  startFrame: number;
  endFrame: number;
  fromPos: [number, number, number];
  toPos: [number, number, number];
  fromLookAt: [number, number, number];
  toLookAt?: [number, number, number];
  fov?: number;
  shake?: number;
  dutchTilt?: number;
}

export const CameraRig3D: React.FC<{ shots: CameraShot[] }> = ({ shots }) => {
  const frame = useCurrentFrame();
  const { camera } = useThree();

  const active =
    shots.find((s) => frame >= s.startFrame && frame < s.endFrame) ||
    shots[shots.length - 1];

  if (active) {
    const duration = Math.max(1, active.endFrame - active.startFrame);
    const t = interpolate(frame - active.startFrame, [0, duration], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.inOut(Easing.cubic),
    });

    const shakeAmt = active.shake || 0;
    const sx = shakeAmt * Math.sin(frame * 1.9);
    const sy = shakeAmt * Math.cos(frame * 2.3);

    const px = THREE.MathUtils.lerp(active.fromPos[0], active.toPos[0], t) + sx;
    const py = THREE.MathUtils.lerp(active.fromPos[1], active.toPos[1], t) + sy;
    const pz = THREE.MathUtils.lerp(active.fromPos[2], active.toPos[2], t);

    const targetEnd = active.toLookAt || active.fromLookAt;
    const lx = THREE.MathUtils.lerp(active.fromLookAt[0], targetEnd[0], t);
    const ly = THREE.MathUtils.lerp(active.fromLookAt[1], targetEnd[1], t);
    const lz = THREE.MathUtils.lerp(active.fromLookAt[2], targetEnd[2], t);

    camera.position.set(px, py, pz);
    camera.lookAt(lx, ly, lz);

    if (active.dutchTilt) {
      camera.rotateZ(active.dutchTilt);
    }
    if (camera instanceof THREE.PerspectiveCamera && active.fov && camera.fov !== active.fov) {
      camera.fov = active.fov;
      camera.updateProjectionMatrix();
    }
  }

  return null;
};
