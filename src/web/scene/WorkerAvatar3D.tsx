import React, { useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { WorkerProfile } from '../../shared/types';

interface WorkerAvatar3DProps {
  worker: WorkerProfile;
  isSelected: boolean;
  onSelect: (worker: WorkerProfile) => void;
}

const STATUS_BADGE: Record<WorkerProfile['status'], { label: string; dot: string }> = {
  idle: { label: 'Siaga', dot: '#94A3B8' },
  queued: { label: 'Antre', dot: '#FBBF24' },
  thinking: { label: 'Berpikir', dot: '#38BDF8' },
  working: { label: 'Bekerja', dot: '#A855F7' },
  waiting_approval: { label: 'Minta Acc Bos', dot: '#10B981' },
  done: { label: 'Selesai', dot: '#22C55E' },
  error: { label: 'Error', dot: '#EF4444' },
};

export const WorkerAvatar3D: React.FC<WorkerAvatar3DProps> = ({ worker, isSelected, onSelect }) => {
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (headRef.current) {
      if (worker.status === 'thinking') {
        headRef.current.rotation.z = Math.sin(t * 2.5) * 0.12;
        headRef.current.position.y = 1.48 + Math.sin(t * 2) * 0.02;
      } else if (worker.status === 'working') {
        headRef.current.rotation.z = 0;
        headRef.current.rotation.x = 0.14 + Math.sin(t * 7) * 0.04;
        headRef.current.position.y = 1.46;
      } else if (worker.status === 'done' || worker.status === 'waiting_approval') {
        headRef.current.rotation.z = 0;
        headRef.current.position.y = 1.48 + Math.abs(Math.sin(t * 5)) * 0.05;
      } else {
        headRef.current.rotation.z = 0;
        headRef.current.rotation.x = 0;
        headRef.current.position.y = 1.48 + Math.sin(t * 1.5) * 0.015;
      }
    }

    if (leftArmRef.current && rightArmRef.current) {
      if (worker.status === 'working') {
        leftArmRef.current.rotation.x = -0.9 + Math.sin(t * 16) * 0.18;
        rightArmRef.current.rotation.x = -0.9 + Math.cos(t * 16) * 0.18;
      } else if (worker.status === 'waiting_approval') {
        leftArmRef.current.rotation.x = -2.4 + Math.sin(t * 6) * 0.25;
        rightArmRef.current.rotation.x = -0.5;
      } else {
        leftArmRef.current.rotation.x = -0.65;
        rightArmRef.current.rotation.x = -0.65;
      }
    }

    if (haloRef.current) {
      haloRef.current.rotation.z = t * 1.6;
      const pulse = 1 + Math.sin(t * 4) * 0.08;
      haloRef.current.scale.set(pulse, pulse, 1);
    }
  });

  const badge = STATUS_BADGE[worker.status];
  const isBusy = worker.status === 'thinking' || worker.status === 'working';

  return (
    <group
      position={worker.deskPosition}
      rotation={[0, worker.deskRotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(worker);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Selection / Active Floor Ring */}
      <mesh ref={haloRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0.15]}>
        <ringGeometry args={[1.08, 1.22, 32]} />
        <meshBasicMaterial
          color={
            worker.status === 'error'
              ? '#EF4444'
              : isSelected || hovered || isBusy
                ? worker.accentColor
                : '#334155'
          }
          transparent
          opacity={isSelected || hovered || isBusy ? 0.95 : 0.45}
        />
      </mesh>

      {/* Wooden Desk */}
      <mesh position={[0, 0.72, -0.45]} castShadow receiveShadow>
        <boxGeometry args={[1.95, 0.08, 0.95]} />
        <meshStandardMaterial color="#8B5A2B" roughness={0.6} />
      </mesh>
      {[
        [-0.86, 0.35, -0.82],
        [0.86, 0.35, -0.82],
        [-0.86, 0.35, -0.08],
        [0.86, 0.35, -0.08],
      ].map(([lx, ly, lz], idx) => (
        <mesh key={idx} position={[lx, ly, lz]} castShadow>
          <boxGeometry args={[0.07, 0.7, 0.07]} />
          <meshStandardMaterial color="#1E293B" />
        </mesh>
      ))}

      {/* Dual Monitor Rig */}
      <mesh position={[0, 0.9, -0.7]} castShadow>
        <boxGeometry args={[0.14, 0.32, 0.1]} />
        <meshStandardMaterial color="#0F172A" />
      </mesh>
      <mesh position={[-0.36, 1.12, -0.68]} rotation={[0, 0.16, 0]} castShadow>
        <boxGeometry args={[0.68, 0.42, 0.04]} />
        <meshStandardMaterial color="#0F172A" />
      </mesh>
      <mesh position={[-0.36, 1.12, -0.655]} rotation={[0, 0.16, 0]}>
        <planeGeometry args={[0.62, 0.36]} />
        <meshBasicMaterial color={isBusy ? worker.accentColor : '#1E3A8A'} />
      </mesh>
      <mesh position={[0.36, 1.12, -0.68]} rotation={[0, -0.16, 0]} castShadow>
        <boxGeometry args={[0.68, 0.42, 0.04]} />
        <meshStandardMaterial color="#0F172A" />
      </mesh>
      <mesh position={[0.36, 1.12, -0.655]} rotation={[0, -0.16, 0]}>
        <planeGeometry args={[0.62, 0.36]} />
        <meshBasicMaterial color={isBusy ? '#38BDF8' : '#0F172A'} />
      </mesh>

      {/* Keyboard & Coffee Mug */}
      <mesh position={[0, 0.77, -0.25]}>
        <boxGeometry args={[0.5, 0.025, 0.18]} />
        <meshStandardMaterial color="#334155" />
      </mesh>
      <mesh position={[0.68, 0.81, -0.22]} castShadow>
        <cylinderGeometry args={[0.055, 0.05, 0.11, 12]} />
        <meshStandardMaterial color={worker.accentColor} />
      </mesh>

      {/* Office Chair */}
      <mesh position={[0, 0.45, 0.42]} castShadow>
        <boxGeometry args={[0.56, 0.08, 0.52]} />
        <meshStandardMaterial color="#1E293B" />
      </mesh>
      <mesh position={[0, 0.78, 0.65]} castShadow>
        <boxGeometry args={[0.52, 0.6, 0.08]} />
        <meshStandardMaterial color="#334155" />
      </mesh>

      {/* Stylized Worker Character sitting at Desk */}
      <group position={[0, 0.05, 0.38]}>
        {/* Torso */}
        <mesh position={[0, 0.96, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.22, 0.52, 14]} />
          <meshStandardMaterial color={worker.shirtColor} roughness={0.5} />
        </mesh>

        {/* Left & Right Arms */}
        <mesh ref={leftArmRef} position={[-0.25, 1.05, -0.08]} rotation={[-0.7, 0, 0]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 0.44, 8]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        <mesh ref={rightArmRef} position={[0.25, 1.05, -0.08]} rotation={[-0.7, 0, 0]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 0.44, 8]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>

        {/* Head */}
        <group ref={headRef} position={[0, 1.48, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.25, 18, 18]} />
            <meshStandardMaterial color="#FDE6C4" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.1, -0.02]} castShadow>
            <sphereGeometry args={[0.26, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color="#0F172A" />
          </mesh>
          <mesh position={[-0.08, 0.02, -0.22]}>
            <sphereGeometry args={[0.032, 8, 8]} />
            <meshBasicMaterial color="#0F172A" />
          </mesh>
          <mesh position={[0.08, 0.02, -0.22]}>
            <sphereGeometry args={[0.032, 8, 8]} />
            <meshBasicMaterial color="#0F172A" />
          </mesh>
        </group>
      </group>

      {/* Floating Pill Nameplate + Status + Speech Bubble */}
      <Html position={[0, 2.35, 0.2]} center distanceFactor={13} zIndexRange={[10, 0]}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(worker);
          }}
          className="group flex flex-col items-center gap-1 text-left focus:outline-none"
        >
          {worker.speechBubble && (
            <div className="max-w-[190px] rounded-xl border border-amber-300/60 bg-slate-950/95 px-2.5 py-1 text-[11px] font-medium text-amber-200 shadow-lg">
              {worker.speechBubble}
            </div>
          )}
          <div
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold shadow-xl backdrop-blur transition ${
              isSelected || hovered
                ? 'border-amber-400 bg-slate-900 text-white scale-105'
                : 'border-slate-700/90 bg-slate-950/90 text-slate-100'
            }`}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: badge.dot }} />
            <span>{worker.name}</span>
            <span
              className="rounded-full px-1.5 py-0.5 text-[10px] font-bold text-slate-950"
              style={{ backgroundColor: worker.accentColor }}
            >
              {worker.roleShort}
            </span>
          </div>
        </button>
      </Html>
    </group>
  );
};
