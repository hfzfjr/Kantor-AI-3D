import React from 'react';
import { useCurrentFrame } from 'remotion';

export const ToonTree: React.FC<{ position: [number, number, number]; scale?: number; leafColor?: string }> = ({
  position,
  scale = 1,
  leafColor = '#22C55E',
}) => (
  <group position={position} scale={scale}>
    <mesh position={[0, 0.9, 0]} castShadow>
      <cylinderGeometry args={[0.16, 0.22, 1.8, 10]} />
      <meshToonMaterial color="#78350F" />
    </mesh>
    <mesh position={[0, 2.2, 0]} castShadow>
      <dodecahedronGeometry args={[0.95, 0]} />
      <meshToonMaterial color={leafColor} />
    </mesh>
    <mesh position={[0.45, 1.9, 0.2]} castShadow>
      <dodecahedronGeometry args={[0.65, 0]} />
      <meshToonMaterial color={leafColor} />
    </mesh>
  </group>
);

export const ToonHouse: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  wallColor?: string;
  roofColor?: string;
  windowLit?: boolean;
}> = ({ position, rotationY = 0, wallColor = '#E2E8F0', roofColor = '#EA580C', windowLit = true }) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
      <boxGeometry args={[3.2, 2.8, 3.0]} />
      <meshToonMaterial color={wallColor} />
    </mesh>
    <mesh position={[0, 3.45, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
      <coneGeometry args={[2.55, 1.4, 4]} />
      <meshToonMaterial color={roofColor} />
    </mesh>
    <mesh position={[0, 0.9, 1.52]}>
      <boxGeometry args={[0.75, 1.6, 0.08]} />
      <meshToonMaterial color="#451A03" />
    </mesh>
    <mesh position={[-0.95, 1.55, 1.52]}>
      <boxGeometry args={[0.65, 0.65, 0.08]} />
      <meshBasicMaterial color={windowLit ? '#FDE047' : '#334155'} />
    </mesh>
    <mesh position={[0.95, 1.55, 1.52]}>
      <boxGeometry args={[0.65, 0.65, 0.08]} />
      <meshBasicMaterial color={windowLit ? '#FDE047' : '#334155'} />
    </mesh>
  </group>
);

export const StreetLamp3D: React.FC<{ position: [number, number, number]; glowColor?: string }> = ({
  position,
  glowColor = '#FDE047',
}) => (
  <group position={position}>
    <mesh position={[0, 2.1, 0]} castShadow>
      <cylinderGeometry args={[0.07, 0.1, 4.2, 8]} />
      <meshToonMaterial color="#334155" />
    </mesh>
    <mesh position={[0, 4.3, 0]}>
      <sphereGeometry args={[0.24, 12, 12]} />
      <meshBasicMaterial color={glowColor} />
    </mesh>
    <pointLight position={[0, 4.1, 0]} color={glowColor} intensity={5} distance={10} />
  </group>
);

export const FloatingPortal3D: React.FC<{
  position: [number, number, number];
  rotationY?: number;
  color?: string;
  scale?: number;
}> = ({ position, rotationY = 0, color = '#38BDF8', scale = 1 }) => {
  const frame = useCurrentFrame();
  const spin = frame * 0.08;
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh rotation={[0, 0, spin]}>
        <torusGeometry args={[1.6, 0.16, 12, 32]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh>
        <circleGeometry args={[1.45, 28]} />
        <meshBasicMaterial color="#0EA5E9" transparent opacity={0.42} side={2} />
      </mesh>
      <pointLight position={[0, 0, 0.6]} color={color} intensity={8} distance={12} />
    </group>
  );
};

export const SuburbanStreet3D: React.FC<{ groundColor?: string; roadColor?: string }> = ({
  groundColor = '#1E293B',
  roadColor = '#0F172A',
}) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
      <planeGeometry args={[80, 80]} />
      <meshToonMaterial color={groundColor} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0, 0]} receiveShadow>
      <planeGeometry args={[5.5, 60]} />
      <meshToonMaterial color={roadColor} />
    </mesh>
    {[-16, -8, 0, 8, 16].map((z) => (
      <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, z]}>
        <planeGeometry args={[0.25, 2.8]} />
        <meshBasicMaterial color="#FACC15" />
      </mesh>
    ))}
    <ToonHouse position={[-6.5, 0, -4]} rotationY={Math.PI / 2} wallColor="#CBD5E1" roofColor="#EA580C" />
    <ToonHouse position={[-6.5, 0, 6]} rotationY={Math.PI / 2} wallColor="#FDE68A" roofColor="#B91C1C" />
    <ToonHouse position={[6.5, 0, -6]} rotationY={-Math.PI / 2} wallColor="#E2E8F0" roofColor="#0284C7" />
    <ToonHouse position={[6.5, 0, 5]} rotationY={-Math.PI / 2} wallColor="#FED7AA" roofColor="#C2410C" />
    <StreetLamp3D position={[-3.3, 0, -2]} />
    <StreetLamp3D position={[3.3, 0, 4]} />
    <ToonTree position={[-4.2, 0, 1]} />
    <ToonTree position={[4.5, 0, -1]} />
  </group>
);
