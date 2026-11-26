import React from 'react';
import { Html } from '@react-three/drei';
import type { EpisodeRecord, WorkerProfile } from '../../shared/types';
import { WorkerAvatar3D } from './WorkerAvatar3D';

interface Floor1Dollhouse3DProps {
  workers: WorkerProfile[];
  selectedWorkerId: string | null;
  pendingApprovalEpisode: EpisodeRecord | null;
  onSelectWorker: (worker: WorkerProfile) => void;
  onOpenBossApproval: () => void;
}

export const Floor1Dollhouse3D: React.FC<Floor1Dollhouse3DProps> = ({
  workers,
  selectedWorkerId,
  pendingApprovalEpisode,
  onSelectWorker,
  onOpenBossApproval,
}) => {
  return (
    <group position={[0, -0.4, 0]}>
      {/* Isometric Cutaway Warm Oak Floor */}
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <boxGeometry args={[13.6, 0.2, 10.6]} />
        <meshStandardMaterial color="#C89D6C" roughness={0.72} />
      </mesh>
      {/* Crisp Architectural Cut Base Rim */}
      <mesh position={[0, -0.24, 0]}>
        <boxGeometry args={[13.9, 0.12, 10.9]} />
        <meshStandardMaterial color="#0F172A" />
      </mesh>

      {/* Back & Left Architectural Cut Walls (Dollhouse style, white cut tops) */}
      <group position={[0, 1.65, -5.2]}>
        <mesh receiveShadow>
          <boxGeometry args={[13.6, 3.3, 0.22]} />
          <meshStandardMaterial color="#131C3A" roughness={0.65} />
        </mesh>
        <mesh position={[0, 1.68, 0]}>
          <boxGeometry args={[13.65, 0.08, 0.26]} />
          <meshBasicMaterial color="#F8FAFC" />
        </mesh>
        {/* Glowing Wall Sign */}
        <Html position={[0, 0.55, 0.2]} center distanceFactor={14} transform>
          <div className="pointer-events-none select-none rounded-xl border-2 border-amber-400 bg-amber-400 px-5 py-1.5 text-center shadow-[0_0_30px_rgba(250,204,21,0.45)]">
            <span className="text-sm font-black tracking-[0.2em] text-slate-950">
              STUDIO KANTOR AI • LANTAI 1
            </span>
          </div>
        </Html>
        {/* Panoramic Window Panels */}
        {[-4.2, 4.2].map((wx) => (
          <mesh key={wx} position={[wx, 0.1, 0.12]}>
            <planeGeometry args={[2.6, 1.6]} />
            <meshBasicMaterial color="#1D4ED8" transparent opacity={0.35} />
          </mesh>
        ))}
      </group>

      {/* Left Wall + Bookshelf */}
      <group position={[-6.7, 1.65, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[0.22, 3.3, 10.6]} />
          <meshStandardMaterial color="#162142" roughness={0.65} />
        </mesh>
        <mesh position={[0, 1.68, 0]}>
          <boxGeometry args={[0.26, 0.08, 10.65]} />
          <meshBasicMaterial color="#F8FAFC" />
        </mesh>
        {/* Bookshelf */}
        <mesh position={[0.42, -0.35, -1.8]} castShadow>
          <boxGeometry args={[0.55, 2.3, 2.0]} />
          <meshStandardMaterial color="#78350F" />
        </mesh>
        {[-0.9, -0.3, 0.3].map((sy, i) => (
          <mesh key={i} position={[0.55, sy, -1.8]}>
            <boxGeometry args={[0.35, 0.24, 1.6]} />
            <meshStandardMaterial color={i === 1 ? '#FACC15' : '#38BDF8'} />
          </mesh>
        ))}
      </group>

      {/* Cozy Lounge Rug & Sofa on Left-Front Corner */}
      <group position={[-5.2, 0.02, 3.5]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[2.8, 2.2]} />
          <meshStandardMaterial color="#4C1D95" roughness={0.9} />
        </mesh>
        <mesh position={[-0.6, 0.35, 0]} castShadow>
          <boxGeometry args={[0.85, 0.45, 1.8]} />
          <meshStandardMaterial color="#E2E8F0" />
        </mesh>
        <mesh position={[-0.95, 0.68, 0]} castShadow>
          <boxGeometry args={[0.22, 0.5, 1.8]} />
          <meshStandardMaterial color="#CBD5E1" />
        </mesh>
      </group>

      {/* Potted Plants */}
      {[
        [-6.0, 0, -4.5],
        [6.0, 0, -4.5],
        [6.0, 0, 4.4],
      ].map(([px, py, pz], idx) => (
        <group key={idx} position={[px, py, pz]}>
          <mesh position={[0, 0.26, 0]} castShadow>
            <cylinderGeometry args={[0.26, 0.2, 0.52, 12]} />
            <meshStandardMaterial color="#EA580C" />
          </mesh>
          <mesh position={[0, 0.72, 0]} castShadow>
            <dodecahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color="#22C55E" />
          </mesh>
        </group>
      ))}

      {/* Golden Data Loop Floor Ring connecting all 5 workers */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, -0.3]}>
        <ringGeometry args={[3.1, 3.25, 48]} />
        <meshBasicMaterial color="#FACC15" transparent opacity={0.55} />
      </mesh>

      {/* Center-Front Boss / Review Desk (Meja Bos) */}
      <group
        position={[0, 0, 3.3]}
        onClick={(e) => {
          e.stopPropagation();
          onOpenBossApproval();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.4, 0.1, 1.05]} />
          <meshStandardMaterial color="#1E293B" metalness={0.3} roughness={0.4} />
        </mesh>
        <mesh position={[-0.95, 0.35, 0]}>
          <boxGeometry args={[0.12, 0.7, 0.9]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        <mesh position={[0.95, 0.35, 0]}>
          <boxGeometry args={[0.12, 0.7, 0.9]} />
          <meshStandardMaterial color="#0F172A" />
        </mesh>
        {/* Review Tablet / Monitor */}
        <mesh position={[0, 0.96, -0.15]} rotation={[-0.3, 0, 0]}>
          <boxGeometry args={[0.72, 0.44, 0.05]} />
          <meshStandardMaterial
            color={pendingApprovalEpisode ? '#10B981' : '#334155'}
            emissive={pendingApprovalEpisode ? '#10B981' : '#000000'}
            emissiveIntensity={pendingApprovalEpisode ? 0.9 : 0}
          />
        </mesh>
        <Html position={[0, 1.65, 0]} center distanceFactor={13}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenBossApproval();
            }}
            className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs font-bold shadow-xl backdrop-blur transition ${
              pendingApprovalEpisode
                ? 'animate-pulse border-emerald-300 bg-emerald-400 text-slate-950'
                : 'border-slate-600 bg-slate-950/90 text-slate-200 hover:border-amber-400'
            }`}
          >
            {pendingApprovalEpisode ? '🎬 Meja Bos: Video Siap! Klik Setujui' : '👑 Meja Bos • Kontrol & Review'}
          </button>
        </Html>
      </group>

      {/* 5 Interactive AI Workers */}
      {workers.map((worker) => (
        <WorkerAvatar3D
          key={worker.id}
          worker={worker}
          isSelected={selectedWorkerId === worker.id}
          onSelect={onSelectWorker}
        />
      ))}
    </group>
  );
};
