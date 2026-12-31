"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { CHAPTER_LOOKS, lookForLeg, type ChapterLook } from "@/lib/chapters";
import { professionalJourney } from "@/lib/archive";
import { journeyState } from "@/lib/journey-state";

const STRIP = 24;

function terrainHeight(x: number, z: number, leg: number) {
  const ridge = 0.35 + leg * 0.18;
  return (
    Math.sin(x * 0.11 + leg) * 0.55 * ridge +
    Math.cos(z * 0.09) * 0.42 * ridge +
    Math.sin((x + z) * 0.04) * 0.7 * ridge
  );
}

function makeGridTexture(ground: string, grid: string, repeatX = 18, repeatY = 22) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = grid;
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 4;
  return texture;
}

function makeSignTexture(label: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#1f3a2c";
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = "#f3e6c4";
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.fillStyle = "#f3e6c4";
  ctx.font = "700 54px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label.toUpperCase().slice(0, 16), 256, 84);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function useRoadCurve(leg: number, span = 92, origin = -36) {
  return useMemo(() => {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 64; i += 1) {
      const t = i / 64;
      const z = origin + t * span;
      const x = Math.sin(t * Math.PI * 2.4 + leg) * 10 + Math.sin(t * 8) * 1.6;
      const y = terrainHeight(x, z, leg) + 0.18;
      points.push(new THREE.Vector3(x, y, z));
    }
    return new THREE.CatmullRomCurve3(points);
  }, [leg, origin, span]);
}

function useYearCurve() {
  return useMemo(() => {
    const points: THREE.Vector3[] = [];
    const start = -2.5 * STRIP;
    const span = 5 * STRIP;
    for (let i = 0; i <= 96; i += 1) {
      const t = i / 96;
      const z = start + t * span;
      const leg = Math.min(5, Math.floor(t * 5) + 1);
      const x = Math.sin(t * Math.PI * 3.2) * 11 + Math.sin(t * 9) * 1.4;
      const y = terrainHeight(x, z, leg) + 0.18;
      points.push(new THREE.Vector3(x, y, z));
    }
    return new THREE.CatmullRomCurve3(points);
  }, []);
}

function Terrain({
  mobile,
  look,
  depth = 110,
  leg,
  offsetZ = 0,
}: {
  mobile: boolean;
  look: ChapterLook;
  depth?: number;
  leg: number;
  offsetZ?: number;
}) {
  const geometry = useMemo(() => {
    const segments = mobile ? 28 : 48;
    const geo = new THREE.PlaneGeometry(86, depth, segments, Math.max(12, Math.round(segments * (depth / 110))));
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i) + offsetZ, leg));
    }
    geo.computeVertexNormals();
    return geo;
  }, [depth, leg, mobile, offsetZ]);

  const texture = useMemo(
    () => makeGridTexture(look.ground, look.grid, 18, Math.max(6, Math.round(22 * (depth / 110)))),
    [depth, look.grid, look.ground],
  );

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial
        map={texture ?? undefined}
        color={texture ? "#ffffff" : look.ground}
        roughness={0.92}
        metalness={0.02}
      />
    </mesh>
  );
}

function Road({ curve, color }: { curve: THREE.CatmullRomCurve3; color: string }) {
  const geometry = useMemo(
    () => new THREE.TubeGeometry(curve, 220, 0.34, 8, false),
    [curve],
  );
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={color} roughness={0.55} />
    </mesh>
  );
}

function Tree({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.08, 0.12, 0.9, 6]} />
        <meshStandardMaterial color="#5a4632" />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <coneGeometry args={[0.55, 1.2, 7]} />
        <meshStandardMaterial color="#2f5a38" />
      </mesh>
    </group>
  );
}

function Building({
  position,
  color,
  scale = 1,
}: {
  position: [number, number, number];
  color: string;
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.7, 0]}>
        <boxGeometry args={[1.4, 1.4, 1.2]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, 1.5, 0]}>
        <boxGeometry args={[1.55, 0.18, 1.35]} />
        <meshStandardMaterial color="#efe2c0" />
      </mesh>
    </group>
  );
}

function Landmark({
  kind,
  position,
}: {
  kind: number;
  position: THREE.Vector3;
}) {
  const x = position.x + 2.6;
  const z = position.z;
  const y = position.y;
  if (kind === 0) {
    return (
      <group position={[x, y, z]}>
        <mesh position={[0, 0.9, 0]}>
          <boxGeometry args={[1.1, 1.8, 1.1]} />
          <meshStandardMaterial color="#d8c39a" />
        </mesh>
        <mesh position={[0, 2.05, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.9, 8]} />
          <meshStandardMaterial color="#3b3126" />
        </mesh>
      </group>
    );
  }
  if (kind === 1) {
    return (
      <group position={[x, y, z]}>
        <mesh position={[0, 2.1, 0]}>
          <cylinderGeometry args={[0.08, 0.14, 4.2, 8]} />
          <meshStandardMaterial color="#2f3b44" />
        </mesh>
        <mesh position={[0, 4.3, 0]}>
          <sphereGeometry args={[0.26, 12, 12]} />
          <meshStandardMaterial color="#f0c93a" emissive="#c9841d" emissiveIntensity={0.45} />
        </mesh>
      </group>
    );
  }
  if (kind === 2) {
    return (
      <group position={[x, y, z]}>
        <mesh position={[-0.7, 1.4, 0]}>
          <boxGeometry args={[0.28, 2.8, 0.28]} />
          <meshStandardMaterial color="#6d6256" />
        </mesh>
        <mesh position={[0.7, 1.4, 0]}>
          <boxGeometry args={[0.28, 2.8, 0.28]} />
          <meshStandardMaterial color="#6d6256" />
        </mesh>
        <mesh position={[0, 2.9, 0]}>
          <boxGeometry args={[1.9, 0.28, 0.32]} />
          <meshStandardMaterial color="#c45c2a" />
        </mesh>
      </group>
    );
  }
  if (kind === 3) {
    return (
      <group position={[x, y, z]}>
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[1.1, 1.25, 1.1, 6]} />
          <meshStandardMaterial color="#8a7a62" />
        </mesh>
        <mesh position={[0, 1.25, 0]}>
          <boxGeometry args={[1.4, 0.16, 1.4]} />
          <meshStandardMaterial color="#f0c93a" />
        </mesh>
      </group>
    );
  }
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 1.3, 0]}>
        <cylinderGeometry args={[0.95, 1.15, 2.4, 10]} />
        <meshStandardMaterial color="#d9e2e8" />
      </mesh>
      <mesh position={[0, 2.7, 0]}>
        <sphereGeometry args={[1.02, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#9eb4c4" />
      </mesh>
    </group>
  );
}

function Sign({
  label,
  position,
}: {
  label: string;
  position: THREE.Vector3;
}) {
  const texture = useMemo(() => makeSignTexture(label), [label]);
  const face = useRef<THREE.Mesh>(null);
  const world = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    if (!face.current) return;
    face.current.getWorldPosition(world);
    face.current.lookAt(camera.position.x, world.y, camera.position.z);
  });
  return (
    <group position={[position.x - 2.8, position.y, position.z]}>
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 1.7, 6]} />
        <meshStandardMaterial color="#3b3126" />
      </mesh>
      <mesh ref={face} position={[0, 1.7, 0]}>
        <planeGeometry args={[2.4, 0.76]} />
        <meshStandardMaterial
          map={texture ?? undefined}
          color={texture ? "#ffffff" : "#1f3a2c"}
        />
      </mesh>
    </group>
  );
}

function Scatter({ curve, mobile, leg }: { curve: THREE.CatmullRomCurve3; mobile: boolean; leg: number }) {
  const items = useMemo(() => {
    const count = mobile ? 10 : 18;
    return Array.from({ length: count }, (_, i) => {
      const t = (i + 0.35) / count;
      const point = curve.getPointAt(t);
      const side = i % 2 === 0 ? 1 : -1;
      return {
        tree: [point.x + side * (3.4 + (i % 3)), point.y, point.z] as [number, number, number],
        building:
          i % 4 === 0
            ? ([point.x + side * 5.2, point.y, point.z + 0.8] as [number, number, number])
            : null,
      };
    });
  }, [curve, mobile]);

  const buildingColor = lookForLeg(leg).stampTone;

  return (
    <group>
      {items.map((item, index) => (
        <group key={`${leg}-${index}`}>
          <Tree position={item.tree} />
          {item.building ? (
            <Building position={item.building} color={buildingColor} scale={0.85} />
          ) : null}
        </group>
      ))}
    </group>
  );
}

function Markers({ curve, leg }: { curve: THREE.CatmullRomCurve3; leg: number }) {
  const chapter = professionalJourney.legs[leg - 1];
  const stops = chapter?.stops.slice(0, 5) ?? [];
  return (
    <group>
      {stops.map((stop, index) => {
        const point = curve.getPointAt((index + 0.6) / (stops.length + 0.4));
        return (
          <group key={stop.title}>
            <Landmark kind={leg - 1} position={point} />
            <Sign label={stop.title} position={point} />
          </group>
        );
      })}
    </group>
  );
}

function Van() {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!ref.current) return;
    const bob = journeyState.reducedMotion ? 0 : Math.sin(performance.now() * 0.008) * 0.03;
    ref.current.position.y = bob;
  });
  return (
    <group ref={ref} scale={1.55}>
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[0.92, 0.52, 1.85]} />
        <meshStandardMaterial color="#f0c93a" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.78, -0.28]}>
        <boxGeometry args={[0.86, 0.38, 0.9]} />
        <meshStandardMaterial color="#f6e7a8" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.74, 0.22]}>
        <boxGeometry args={[0.78, 0.28, 0.08]} />
        <meshStandardMaterial color="#1c2430" />
      </mesh>
      {[
        [-0.42, 0.18, 0.58],
        [0.42, 0.18, 0.58],
        [-0.42, 0.18, -0.58],
        [0.42, 0.18, -0.58],
      ].map((wheel) => (
        <mesh key={wheel.join("-")} position={wheel as [number, number, number]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.18, 0.18, 0.16, 12]} />
          <meshStandardMaterial color="#1b140e" />
        </mesh>
      ))}
    </group>
  );
}

function Traveler({ curve }: { curve: THREE.CatmullRomCurve3 }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!ref.current) return;
    const overview = journeyState.scene === "overview";
    const driving = journeyState.scene === "drive";
    const t = THREE.MathUtils.clamp(
      overview ? journeyState.progress || 0.04 : driving ? journeyState.localProgress : 0.08,
      0.02,
      0.98,
    );
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    ref.current.position.set(point.x, point.y + 0.12, point.z);
    ref.current.lookAt(point.clone().add(tangent));
    ref.current.visible = journeyState.scene !== "chapter";
  });
  return (
    <group ref={ref}>
      <Van />
    </group>
  );
}

function Rig({ curve, overview }: { curve: THREE.CatmullRomCurve3; overview: boolean }) {
  const { camera } = useThree();
  const look = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    if (overview || journeyState.scene === "overview" || journeyState.scene === "hero") {
      const yaw = journeyState.overviewYaw + journeyState.pointerX * 0.25;
      camera.position.lerp(
        new THREE.Vector3(Math.sin(yaw) * 54, 46 + journeyState.pointerY * 3, Math.cos(yaw) * 54),
        0.06,
      );
      look.lerp(new THREE.Vector3(0, 0.2, 0), 0.08);
      camera.lookAt(look);
      return;
    }

    const drive = journeyState.scene === "drive";
    const t = THREE.MathUtils.clamp(
      drive ? journeyState.localProgress : 0.12,
      0.02,
      0.98,
    );
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).clone();
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    const height = drive ? 2.85 : 6.2;
    const back = drive ? 7.6 : 12;
    camera.position.lerp(
      point
        .clone()
        .add(tangent.clone().multiplyScalar(-back))
        .add(side.multiplyScalar(drive ? 1.35 : 4.8))
        .add(new THREE.Vector3(0, height, 0)),
      0.08,
    );
    look.lerp(
      point.clone().add(tangent.multiplyScalar(drive ? 6.4 : 8)).add(new THREE.Vector3(0, 0.55, 0)),
      0.1,
    );
    camera.lookAt(look);
  });
  return null;
}

function ChapterScene({ mobile, leg }: { mobile: boolean; leg: number }) {
  const look = lookForLeg(leg);
  const curve = useRoadCurve(leg);
  return (
    <>
      <color attach="background" args={[look.sky]} />
      <fog attach="fog" args={[look.fog, 42, 120]} />
      <hemisphereLight args={["#f4e2b8", "#6d5a3c", 1.05]} />
      <directionalLight position={[18, 28, 8]} intensity={1.35} color="#ffe2b0" />
      <Terrain mobile={mobile} look={look} leg={leg} />
      <Road curve={curve} color={look.road} />
      <Scatter curve={curve} mobile={mobile} leg={leg} />
      <Markers curve={curve} leg={leg} />
      <Traveler curve={curve} />
      <Rig curve={curve} overview={false} />
    </>
  );
}

function OverviewWorld({ mobile }: { mobile: boolean }) {
  const curve = useYearCurve();
  return (
    <>
      <color attach="background" args={["#d7c39a"]} />
      <fog attach="fog" args={["#e4d2a8", 48, 140]} />
      <hemisphereLight args={["#f4e2b8", "#6d5a3c", 1.05]} />
      <directionalLight position={[18, 32, 10]} intensity={1.4} color="#ffe2b0" />
      {CHAPTER_LOOKS.map((look, index) => {
        const z = (index - 2) * STRIP;
        return (
          <group key={look.id} position={[0, 0, z]}>
            <Terrain
              mobile={mobile}
              look={look}
              depth={STRIP + 0.4}
              leg={look.index}
              offsetZ={z}
            />
          </group>
        );
      })}
      <Road curve={curve} color="#c45c2a" />
      <Scatter curve={curve} mobile={mobile} leg={1} />
      {professionalJourney.legs.map((leg, index) => {
        const point = curve.getPointAt((index + 0.5) / 5);
        return (
          <group key={leg.id}>
            <Landmark kind={index} position={point} />
            <Sign label={CHAPTER_LOOKS[index].nickname} position={point} />
          </group>
        );
      })}
      <Traveler curve={curve} />
      <Rig curve={curve} overview />
    </>
  );
}

export default function JourneyCanvas({
  mobile,
  leg,
  overview,
}: {
  mobile: boolean;
  leg: number;
  overview: boolean;
}) {
  return (
    <div className="canvas-layer" aria-hidden="true">
      <Canvas
        dpr={mobile ? [1, 1.2] : [1, 1.6]}
        camera={{ position: [28, 36, 28], fov: 40 }}
        gl={{
          antialias: !mobile,
          powerPreference: "high-performance",
          failIfMajorPerformanceCaveat: false,
        }}
        onCreated={({ gl }) => {
          gl.setClearColor("#d7c39a");
        }}
      >
        {overview ? <OverviewWorld mobile={mobile} /> : <ChapterScene mobile={mobile} leg={leg} />}
      </Canvas>
    </div>
  );
}
