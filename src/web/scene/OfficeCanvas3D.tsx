import React, { useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { WorkerProfile } from '../../shared/types';
import { BuildingExterior3D } from './BuildingExterior3D';
import { Floor1Dollhouse3D } from './Floor1Dollhouse3D';

export type CameraMode = 'exterior' | 'floor1';

interface CameraFlightProps {
  mode: CameraMode;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}

const CameraFlightController: React.FC<CameraFlightProps> = ({ mode, controlsRef }) => {
  const { camera } = useThree();
  const isAnimating = useRef(false);
  const desiredPos = useRef(new THREE.Vector3(14.5, 6.2, 16.5));
  const desiredTarget = useRef(new THREE.Vector3(0, 1.2, 0));

  useEffect(() => {
    if (mode === 'exterior') {
      desiredPos.current.set(14.5, 6.2, 16.5);
      desiredTarget.current.set(0, 1.2, 0);
    } else {
      desiredPos.current.set(0, 11.2, 12.2);
      desiredTarget.current.set(0, 0.3, 0);
    }
    isAnimating.current = true;
  }, [mode]);

  useFrame((_, delta) => {
    if (!isAnimating.current) return;
    const step = Math.min(1, delta * 3.8);
    camera.position.lerp(desiredPos.current, step);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(desiredTarget.current, step);
      controlsRef.current.update();
    }
    if (camera.position.distanceTo(desiredPos.current) < 0.08) {
      isAnimating.current = false;
    }
  });

  return null;
};

interface OfficeCanvas3DProps {
  mode: CameraMode;
  workers: WorkerProfile[];
  selectedWorkerId: string | null;
  waitingApprovalCount: number;
  onEnterFloor1: () => void;
  onSelectWorker: (worker: WorkerProfile) => void;
  onOpenEpisodes: () => void;
}

export const OfficeCanvas3D: React.FC<OfficeCanvas3DProps> = ({
  mode,
  workers,
  selectedWorkerId,
  waitingApprovalCount,
  onEnterFloor1,
  onSelectWorker,
  onOpenEpisodes,
}) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [14.5, 6.2, 16.5], fov: 44, near: 0.1, far: 120 }}
      className="h-full w-full"
    >
      <color attach="background" args={['#050A18']} />
      <fog attach="fog" args={['#050A18', 24, 64]} />

      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#93C5FD', '#090D16', 0.6]} />
      <directionalLight
        position={[14, 22, 12]}
        intensity={1.5}
        color="#FFF7ED"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />

      <CameraFlightController mode={mode} controlsRef={controlsRef} />
      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.08}
        minDistance={6}
        maxDistance={32}
        maxPolarAngle={Math.PI / 2 - 0.06}
      />

      {mode === 'exterior' ? (
        <BuildingExterior3D
          onEnterFloor1={onEnterFloor1}
          onSelectComingSoonFloor={() => {}}
        />
      ) : (
        <Floor1Dollhouse3D
          workers={workers}
          selectedWorkerId={selectedWorkerId}
          pendingApprovalEpisode={waitingApprovalCount > 0 ? ({ id: 'pending' } as never) : null}
          onSelectWorker={onSelectWorker}
          onOpenBossApproval={onOpenEpisodes}
        />
      )}
    </Canvas>
  );
};
