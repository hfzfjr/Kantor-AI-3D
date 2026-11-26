import React, { useMemo } from 'react';
import { ThreeCanvas } from '@remotion/three';
import * as THREE from 'three';

export interface ToonWorldCanvasProps {
  skyTopColor?: string;
  skyBottomColor?: string;
  fogColor?: string;
  fogNear?: number;
  fogFar?: number;
  sunPosition?: [number, number, number];
  sunColor?: string;
  sunIntensity?: number;
  ambientIntensity?: number;
  children: React.ReactNode;
}

export const ToonWorldCanvas: React.FC<ToonWorldCanvasProps> = ({
  skyTopColor = '#0f172a',
  skyBottomColor = '#312e81',
  fogColor = '#1e1b4b',
  fogNear = 18,
  fogFar = 65,
  sunPosition = [10, 18, 12],
  sunColor = '#fff7ed',
  sunIntensity = 1.65,
  ambientIntensity = 0.72,
  children,
}) => {
  const skyTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, skyTopColor);
      grad.addColorStop(1, skyBottomColor);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 4, 256);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [skyTopColor, skyBottomColor]);

  return (
    <ThreeCanvas
      width={1080}
      height={1920}
      shadows
      dpr={1}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      camera={{ fov: 46, near: 0.1, far: 160, position: [0, 3.2, 10] }}
      style={{ width: 1080, height: 1920 }}
    >
      <primitive object={skyTexture} attach="background" />
      <fog attach="fog" args={[fogColor, fogNear, fogFar]} />
      <hemisphereLight args={[skyBottomColor, '#090d16', ambientIntensity]} />
      <directionalLight
        position={sunPosition}
        intensity={sunIntensity}
        color={sunColor}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-8, 6, -10]} intensity={0.45} color="#93c5fd" />
      {children}
    </ThreeCanvas>
  );
};
