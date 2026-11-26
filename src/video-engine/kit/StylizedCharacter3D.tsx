import React from 'react';
import { useCurrentFrame } from 'remotion';

export type CharacterExpression = 'neutral' | 'shocked' | 'happy' | 'scared' | 'angry' | 'smug' | 'suspicious';
export type CharacterAction = 'idle' | 'walk' | 'run' | 'talk_gesture' | 'point' | 'hands_on_head' | 'kneel' | 'pet';
export type CharacterAccessory = 'none' | 'crown' | 'caping' | 'hoodie' | 'guard_helmet' | 'monster_horns';

export interface StylizedCharacter3DProps {
  position?: [number, number, number];
  rotationY?: number;
  scale?: number;
  skinColor?: string;
  shirtColor?: string;
  pantsColor?: string;
  hairColor?: string;
  outlineColor?: string;
  isShadowSilhouette?: boolean;
  expression?: CharacterExpression;
  action?: CharacterAction;
  accessory?: CharacterAccessory;
  talking?: boolean;
}

export const StylizedCharacter3D: React.FC<StylizedCharacter3DProps> = ({
  position = [0, 0, 0],
  rotationY = 0,
  scale = 1,
  skinColor = '#FDE6C4',
  shirtColor = '#FACC15',
  pantsColor = '#1D4ED8',
  hairColor = '#18181B',
  outlineColor = '#09090B',
  isShadowSilhouette = false,
  expression = 'neutral',
  action = 'idle',
  accessory = 'none',
  talking = false,
}) => {
  const frame = useCurrentFrame();

  const bodySkin = isShadowSilhouette ? '#050508' : skinColor;
  const bodyShirt = isShadowSilhouette ? '#09090F' : shirtColor;
  const bodyPants = isShadowSilhouette ? '#050508' : pantsColor;
  const bodyHair = isShadowSilhouette ? '#020205' : hairColor;

  const walkFreq = action === 'run' ? 0.55 : action === 'walk' ? 0.28 : 0.08;
  const swingAmp = action === 'run' ? 0.85 : action === 'walk' ? 0.48 : 0.04;
  const legSwing = Math.sin(frame * walkFreq) * swingAmp;
  const bobY =
    action === 'run'
      ? Math.abs(Math.sin(frame * walkFreq)) * 0.14
      : action === 'walk'
        ? Math.abs(Math.sin(frame * walkFreq)) * 0.06
        : Math.sin(frame * 0.1) * 0.02;

  const kneelOffsetY = action === 'kneel' ? -0.35 : 0;
  const mouthOpen = talking ? 0.04 + Math.abs(Math.sin(frame * 0.7)) * 0.08 : expression === 'shocked' ? 0.11 : 0.02;

  const leftArmRotX =
    action === 'hands_on_head'
      ? -2.5
      : action === 'point'
        ? -1.45
        : action === 'talk_gesture'
          ? -0.7 + Math.sin(frame * 0.35) * 0.35
          : action === 'pet'
            ? -1.1 + Math.sin(frame * 0.3) * 0.2
            : -legSwing * 0.8;

  const rightArmRotX =
    action === 'hands_on_head'
      ? -2.5
      : action === 'talk_gesture'
        ? -0.6 + Math.cos(frame * 0.35) * 0.35
        : legSwing * 0.8;

  const eyeScaleY = expression === 'shocked' || expression === 'scared' ? 1.45 : expression === 'suspicious' ? 0.45 : 1;
  const eyeColor = isShadowSilhouette ? '#38BDF8' : '#09090B';

  return (
    <group position={[position[0], position[1] + bobY + kneelOffsetY, position[2]]} rotation={[0, rotationY, 0]} scale={scale}>
      {/* Legs (stick-limbed toon style inspired by Reference 3 + 3D depth) */}
      <group position={[-0.16, 0.75, 0]} rotation={[action === 'kneel' ? 1.2 : legSwing, 0, 0]}>
        <mesh position={[0, -0.34, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.7, 10]} />
          <meshToonMaterial color={bodyPants} />
        </mesh>
        <mesh position={[0, -0.7, 0.06]} castShadow>
          <boxGeometry args={[0.16, 0.1, 0.26]} />
          <meshToonMaterial color={isShadowSilhouette ? '#020205' : '#F8FAFC'} />
        </mesh>
      </group>

      <group position={[0.16, 0.75, 0]} rotation={[action === 'kneel' ? -0.4 : -legSwing, 0, 0]}>
        <mesh position={[0, -0.34, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.7, 10]} />
          <meshToonMaterial color={bodyPants} />
        </mesh>
        <mesh position={[0, -0.7, 0.06]} castShadow>
          <boxGeometry args={[0.16, 0.1, 0.26]} />
          <meshToonMaterial color={isShadowSilhouette ? '#020205' : '#F8FAFC'} />
        </mesh>
      </group>

      {/* Shorts / Hip */}
      <mesh position={[0, 0.84, 0]} castShadow>
        <cylinderGeometry args={[0.25, 0.27, 0.24, 14]} />
        <meshToonMaterial color={bodyPants} />
      </mesh>

      {/* Torso */}
      <mesh position={[0, 1.24, 0]} castShadow>
        <cylinderGeometry args={[0.26, 0.24, 0.62, 16]} />
        <meshToonMaterial color={bodyShirt} />
      </mesh>
      {/* Toon Outline Shell */}
      <mesh position={[0, 1.24, 0]} scale={[1.06, 1.04, 1.06]}>
        <cylinderGeometry args={[0.26, 0.24, 0.62, 16]} />
        <meshBasicMaterial color={outlineColor} side={1} />
      </mesh>

      {/* Arms */}
      <group position={[-0.32, 1.46, 0]} rotation={[leftArmRotX, 0, action === 'hands_on_head' ? -0.35 : -0.18]}>
        <mesh position={[0, -0.26, 0]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 0.56, 10]} />
          <meshToonMaterial color={outlineColor} />
        </mesh>
        <mesh position={[0, -0.55, 0]}>
          <sphereGeometry args={[0.08, 12, 12]} />
          <meshToonMaterial color={bodySkin} />
        </mesh>
      </group>

      <group position={[0.32, 1.46, 0]} rotation={[rightArmRotX, 0, action === 'hands_on_head' ? 0.35 : 0.18]}>
        <mesh position={[0, -0.26, 0]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 0.56, 10]} />
          <meshToonMaterial color={outlineColor} />
        </mesh>
        <mesh position={[0, -0.55, 0]}>
          <sphereGeometry args={[0.08, 12, 12]} />
          <meshToonMaterial color={bodySkin} />
        </mesh>
      </group>

      {/* Head */}
      <group position={[0, 1.88, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.35, 22, 22]} />
          <meshToonMaterial color={bodySkin} />
        </mesh>
        <mesh scale={1.06}>
          <sphereGeometry args={[0.35, 22, 22]} />
          <meshBasicMaterial color={outlineColor} side={1} />
        </mesh>

        {/* Hair Swoop */}
        <mesh position={[0, 0.16, -0.02]} castShadow>
          <sphereGeometry args={[0.34, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshToonMaterial color={bodyHair} />
        </mesh>

        {/* Eyes */}
        <mesh position={[-0.12, 0.04, 0.31]} scale={[1, eyeScaleY, 1]}>
          <sphereGeometry args={[0.055, 10, 10]} />
          <meshBasicMaterial color={eyeColor} />
        </mesh>
        <mesh position={[0.12, 0.04, 0.31]} scale={[1, eyeScaleY, 1]}>
          <sphereGeometry args={[0.055, 10, 10]} />
          <meshBasicMaterial color={eyeColor} />
        </mesh>

        {/* Eyebrows */}
        <mesh
          position={[-0.12, 0.13, 0.32]}
          rotation={[0, 0, expression === 'angry' ? -0.35 : expression === 'scared' ? 0.3 : 0]}
        >
          <boxGeometry args={[0.12, 0.028, 0.02]} />
          <meshBasicMaterial color={outlineColor} />
        </mesh>
        <mesh
          position={[0.12, 0.13, 0.32]}
          rotation={[0, 0, expression === 'angry' ? 0.35 : expression === 'scared' ? -0.3 : 0]}
        >
          <boxGeometry args={[0.12, 0.028, 0.02]} />
          <meshBasicMaterial color={outlineColor} />
        </mesh>

        {/* Mouth */}
        <mesh position={[0, -0.12, 0.32]}>
          <boxGeometry args={[expression === 'happy' ? 0.16 : 0.11, mouthOpen, 0.03]} />
          <meshBasicMaterial color={isShadowSilhouette ? '#38BDF8' : '#7F1D1D'} />
        </mesh>

        {/* Accessories */}
        {accessory === 'crown' && (
          <mesh position={[0, 0.42, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.16, 0.16, 6]} />
            <meshToonMaterial color="#FACC15" />
          </mesh>
        )}
        {accessory === 'caping' && (
          <mesh position={[0, 0.38, 0]} castShadow>
            <coneGeometry args={[0.5, 0.26, 16]} />
            <meshToonMaterial color="#D97706" />
          </mesh>
        )}
        {accessory === 'monster_horns' && (
          <>
            <mesh position={[-0.22, 0.36, 0]} rotation={[0, 0, 0.45]}>
              <coneGeometry args={[0.07, 0.28, 10]} />
              <meshToonMaterial color="#EF4444" />
            </mesh>
            <mesh position={[0.22, 0.36, 0]} rotation={[0, 0, -0.45]}>
              <coneGeometry args={[0.07, 0.28, 10]} />
              <meshToonMaterial color="#EF4444" />
            </mesh>
          </>
        )}
      </group>
    </group>
  );
};
