import React, { useState } from 'react';
import { Html } from '@react-three/drei';

interface BuildingExterior3DProps {
  onEnterFloor1: () => void;
  onSelectComingSoonFloor: (floor: 2 | 3) => void;
}

export const BuildingExterior3D: React.FC<BuildingExterior3DProps> = ({
  onEnterFloor1,
  onSelectComingSoonFloor,
}) => {
  const [hoveredFloor, setHoveredFloor] = useState<1 | 2 | 3 | null>(null);

  return (
    <group position={[0, -3.5, 0]}>
      {/* Night Plaza Ground + Subtle Reflection Rim */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
        <circleGeometry args={[28, 48]} />
        <meshStandardMaterial color="#070D1F" roughness={0.45} metalness={0.35} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <ringGeometry args={[6.4, 6.65, 48]} />
        <meshBasicMaterial color="#1E3A8A" transparent opacity={0.6} />
      </mesh>

      {/* Entrance Podium */}
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[9.4, 0.36, 7.6]} />
        <meshStandardMaterial color="#111936" roughness={0.5} />
      </mesh>

      {/* ================= FLOOR 1: ACTIVE SHORT-FORM VIDEO STUDIO ================= */}
      <group
        position={[0, 1.85, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onEnterFloor1();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredFloor(1);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHoveredFloor(null);
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Floor 1 Structural Slab & Core */}
        <mesh position={[0, -1.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[8.6, 0.24, 6.8]} />
          <meshStandardMaterial color="#1E293B" />
        </mesh>
        <mesh position={[0, 1.42, 0]} castShadow>
          <boxGeometry args={[8.7, 0.24, 6.9]} />
          <meshStandardMaterial color="#334155" />
        </mesh>

        {/* Warm Lit Interior Miniature Silhouettes */}
        <mesh position={[0, -0.1, 0]}>
          <boxGeometry args={[7.7, 2.5, 5.9]} />
          <meshStandardMaterial
            color={hoveredFloor === 1 ? '#F59E0B' : '#B45309'}
            emissive={hoveredFloor === 1 ? '#FACC15' : '#92400E'}
            emissiveIntensity={hoveredFloor === 1 ? 0.95 : 0.45}
            roughness={0.4}
          />
        </mesh>

        {/* Glass Facade Curtain Wall */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[8.4, 2.75, 6.6]} />
          <meshPhysicalMaterial
            color={hoveredFloor === 1 ? '#FEF08A' : '#93C5FD'}
            transparent
            opacity={0.32}
            roughness={0.12}
            metalness={0.25}
          />
        </mesh>

        {/* Balcony Trim */}
        <mesh position={[0, -1.1, 3.45]}>
          <boxGeometry args={[8.4, 0.45, 0.14]} />
          <meshStandardMaterial color="#FACC15" emissive="#F59E0B" emissiveIntensity={hoveredFloor === 1 ? 0.8 : 0.25} />
        </mesh>

        <pointLight position={[0, 0.4, 3.8]} color="#FDE047" intensity={hoveredFloor === 1 ? 14 : 6} distance={14} />

        <Html position={[4.9, 0.2, 1.6]} center distanceFactor={16}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEnterFloor1();
            }}
            className={`whitespace-nowrap rounded-2xl border px-3.5 py-2 text-left shadow-2xl backdrop-blur transition ${
              hoveredFloor === 1
                ? 'border-amber-300 bg-amber-400 text-slate-950 scale-105'
                : 'border-amber-400/50 bg-slate-950/90 text-slate-100'
            }`}
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-80">
              Lantai 1 • Aktif (5 AI Worker)
            </div>
            <div className="text-xs font-extrabold">Studio Video Shorts 3D → Klik Masuk</div>
          </button>
        </Html>
      </group>

      {/* ================= FLOOR 2: COMING SOON ================= */}
      <group
        position={[0, 4.95, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectComingSoonFloor(2);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredFloor(2);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHoveredFloor(null);
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh position={[0, 1.42, 0]} castShadow>
          <boxGeometry args={[8.4, 0.24, 6.6]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <mesh position={[0, -0.05, 0]}>
          <boxGeometry args={[7.4, 2.5, 5.6]} />
          <meshStandardMaterial
            color="#0F172A"
            emissive="#1E3A8A"
            emissiveIntensity={hoveredFloor === 2 ? 0.9 : 0.3}
          />
        </mesh>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[8.1, 2.7, 6.3]} />
          <meshPhysicalMaterial
            color={hoveredFloor === 2 ? '#38BDF8' : '#1E293B'}
            transparent
            opacity={0.42}
            roughness={0.18}
          />
        </mesh>

        <Html position={[0, 0.05, 3.25]} center distanceFactor={14} transform>
          <div className="pointer-events-none select-none rounded-xl border border-sky-400/50 bg-slate-950/85 px-5 py-2 text-center shadow-lg">
            <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-sky-300">Lantai 2</div>
            <div className="text-lg font-black tracking-widest text-white">COMING SOON</div>
          </div>
        </Html>

        <Html position={[-4.9, 0.2, 1.2]} center distanceFactor={16}>
          <div className="rounded-xl border border-sky-500/40 bg-slate-950/90 px-3 py-1.5 text-left text-xs text-sky-200 shadow-xl backdrop-blur">
            <div className="font-bold">Lantai 2 • Coming Soon</div>
            <div className="text-[11px] text-slate-400">Divisi AI Project Berikutnya</div>
          </div>
        </Html>
      </group>

      {/* ================= FLOOR 3: COMING SOON ================= */}
      <group
        position={[0, 8.0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectComingSoonFloor(3);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredFloor(3);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHoveredFloor(null);
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh position={[0, 1.42, 0]} castShadow>
          <boxGeometry args={[8.1, 0.28, 6.3]} />
          <meshStandardMaterial color="#475569" />
        </mesh>
        <mesh position={[0, -0.05, 0]}>
          <boxGeometry args={[7.1, 2.45, 5.3]} />
          <meshStandardMaterial
            color="#0F172A"
            emissive="#4C1D95"
            emissiveIntensity={hoveredFloor === 3 ? 0.9 : 0.3}
          />
        </mesh>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[7.8, 2.65, 6.0]} />
          <meshPhysicalMaterial
            color={hoveredFloor === 3 ? '#A855F7' : '#1E293B'}
            transparent
            opacity={0.42}
            roughness={0.18}
          />
        </mesh>

        {/* Rooftop Crown & Antenna */}
        <mesh position={[0, 1.75, 0]} castShadow>
          <boxGeometry args={[5.2, 0.4, 4.0]} />
          <meshStandardMaterial color="#1E293B" />
        </mesh>
        <mesh position={[2.2, 2.6, -1.2]}>
          <cylinderGeometry args={[0.05, 0.08, 1.8, 8]} />
          <meshStandardMaterial color="#94A3B8" />
        </mesh>
        <mesh position={[2.2, 3.55, -1.2]}>
          <sphereGeometry args={[0.12, 10, 10]} />
          <meshBasicMaterial color="#F43F5E" />
        </mesh>

        <Html position={[0, 0.05, 3.1]} center distanceFactor={14} transform>
          <div className="pointer-events-none select-none rounded-xl border border-purple-400/50 bg-slate-950/85 px-5 py-2 text-center shadow-lg">
            <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-purple-300">Lantai 3</div>
            <div className="text-lg font-black tracking-widest text-white">COMING SOON</div>
          </div>
        </Html>

        <Html position={[4.9, 0.2, 1.2]} center distanceFactor={16}>
          <div className="rounded-xl border border-purple-500/40 bg-slate-950/90 px-3 py-1.5 text-left text-xs text-purple-200 shadow-xl backdrop-blur">
            <div className="font-bold">Lantai 3 • Coming Soon</div>
            <div className="text-[11px] text-slate-400">Autonomous AI Lab</div>
          </div>
        </Html>
      </group>
    </group>
  );
};
