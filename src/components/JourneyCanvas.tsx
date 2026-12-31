"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { journeyState } from "@/lib/journey-state";

function terrainHeight(x: number, z: number) {
  const t = THREE.MathUtils.clamp((z + 40) / 160, 0, 1);
  const desert =
    Math.sin(x * 0.08) * 1.4 +
    Math.cos(z * 0.06) * 1.1 +
    Math.sin((x + z) * 0.03) * 2.2;
  const mountain =
    Math.pow(Math.abs(Math.sin(x * 0.045)), 1.4) * 16 +
    Math.pow(Math.abs(Math.cos(z * 0.03)), 1.2) * 10 +
    Math.sin(x * 0.12 + z * 0.05) * 2.4;
  return THREE.MathUtils.lerp(desert, mountain, t * t);
}

function Terrain({ segments }: { segments: number }) {
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(180, 220, segments, segments);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = [];
    const sand = new THREE.Color("#d7b277");
    const scrub = new THREE.Color("#8d9a55");
    const rock = new THREE.Color("#7d7468");
    const snow = new THREE.Color("#e7eef2");
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = terrainHeight(x, z);
      pos.setY(i, y);
      const t = THREE.MathUtils.clamp((z + 40) / 160, 0, 1);
      const color = sand.clone().lerp(scrub, Math.min(1, t * 1.4));
      if (t > 0.55) color.lerp(rock, (t - 0.55) / 0.45);
      if (y > 12) color.lerp(snow, Math.min(1, (y - 12) / 10));
      colors.push(color.r, color.g, color.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, [segments]);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.92} metalness={0.02} />
    </mesh>
  );
}

function useRoadCurve() {
  return useMemo(() => {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i += 1) {
      const t = i / 48;
      const z = -30 + t * 150;
      const x = Math.sin(t * Math.PI * 3.2) * 16 + Math.sin(t * 9) * 3;
      const y = terrainHeight(x, z) + 0.35;
      points.push(new THREE.Vector3(x, y, z));
    }
    return new THREE.CatmullRomCurve3(points);
  }, []);
}

function Road({ curve }: { curve: THREE.CatmullRomCurve3 }) {
  const geometry = useMemo(
    () => new THREE.TubeGeometry(curve, 180, 0.55, 8, false),
    [curve],
  );
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color="#2c261f" roughness={0.7} />
    </mesh>
  );
}

function Landmark({
  kind,
  position,
}: {
  kind: number;
  position: THREE.Vector3;
}) {
  if (kind === 0) {
    return (
      <group position={position}>
        <mesh position={[2.2, 1.1, 0]}>
          <boxGeometry args={[1.4, 2.2, 1.4]} />
          <meshStandardMaterial color="#c4a574" />
        </mesh>
        <mesh position={[2.2, 2.4, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 1.2, 8]} />
          <meshStandardMaterial color="#3b3126" />
        </mesh>
      </group>
    );
  }
  if (kind === 1) {
    return (
      <group position={position}>
        <mesh position={[2.4, 2.2, 0]}>
          <cylinderGeometry args={[0.1, 0.16, 4.4, 8]} />
          <meshStandardMaterial color="#2f3b44" />
        </mesh>
        <mesh position={[2.4, 4.5, 0]}>
          <sphereGeometry args={[0.28, 12, 12]} />
          <meshStandardMaterial color="#e0b03a" emissive="#c9841d" emissiveIntensity={0.4} />
        </mesh>
      </group>
    );
  }
  if (kind === 2) {
    return (
      <group position={position}>
        <mesh position={[1.6, 1.6, 0]}>
          <boxGeometry args={[0.35, 3.2, 0.35]} />
          <meshStandardMaterial color="#6d6256" />
        </mesh>
        <mesh position={[3.2, 1.6, 0]}>
          <boxGeometry args={[0.35, 3.2, 0.35]} />
          <meshStandardMaterial color="#6d6256" />
        </mesh>
        <mesh position={[2.4, 3.3, 0]}>
          <boxGeometry args={[2.1, 0.35, 0.4]} />
          <meshStandardMaterial color="#b5522a" />
        </mesh>
      </group>
    );
  }
  if (kind === 3) {
    return (
      <group position={position}>
        <mesh position={[2.3, 0.7, 0]}>
          <cylinderGeometry args={[1.3, 1.5, 1.2, 6]} />
          <meshStandardMaterial color="#8a7a62" />
        </mesh>
        <mesh position={[2.3, 1.6, 0]}>
          <boxGeometry args={[1.6, 0.2, 1.6]} />
          <meshStandardMaterial color="#e0b03a" />
        </mesh>
      </group>
    );
  }
  return (
    <group position={position}>
      <mesh position={[2.4, 1.5, 0]}>
        <cylinderGeometry args={[1.1, 1.3, 2.8, 10]} />
        <meshStandardMaterial color="#d9e2e8" />
      </mesh>
      <mesh position={[2.4, 3.2, 0]}>
        <sphereGeometry args={[1.15, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#9eb4c4" />
      </mesh>
    </group>
  );
}

function Markers({ curve }: { curve: THREE.CatmullRomCurve3 }) {
  const markers = useMemo(() => {
    return Array.from({ length: 5 }, (_, i) => ({
      point: curve.getPointAt((i + 0.5) / 5),
      kind: i,
    }));
  }, [curve]);

  return (
    <group>
      {markers.map((marker) => (
        <Landmark key={marker.kind} kind={marker.kind} position={marker.point} />
      ))}
    </group>
  );
}

function Traveler({ curve }: { curve: THREE.CatmullRomCurve3 }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!ref.current) return;
    const t = THREE.MathUtils.clamp(journeyState.progress, 0.001, 0.999);
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    ref.current.position.copy(point);
    ref.current.lookAt(point.clone().add(tangent));
  });
  return (
    <group ref={ref}>
      <mesh position={[0, 0.55, 0]}>
        <sphereGeometry args={[0.38, 16, 16]} />
        <meshStandardMaterial
          color="#f3d27a"
          emissive="#c9841d"
          emissiveIntensity={0.45}
        />
      </mesh>
    </group>
  );
}

function Rig({ curve }: { curve: THREE.CatmullRomCurve3 }) {
  const { camera } = useThree();
  const look = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const t = THREE.MathUtils.clamp(journeyState.progress, 0.001, 0.999);
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    const height = 7.5 + t * 5;
    camera.position.lerp(
      point
        .clone()
        .add(side.multiplyScalar(8.5))
        .add(new THREE.Vector3(0, height, -10)),
      0.08,
    );
    look.lerp(point.clone().add(new THREE.Vector3(0, 1.2, 0)), 0.1);
    camera.lookAt(look);
  });
  return null;
}

function Scene({ mobile }: { mobile: boolean }) {
  const curve = useRoadCurve();
  return (
    <>
      <color attach="background" args={["#c9d7e4"]} />
      <fog attach="fog" args={["#d5c4a1", 28, 120]} />
      <hemisphereLight args={["#f4e2b8", "#6d5a3c", 1.05]} />
      <directionalLight position={[30, 40, 10]} intensity={1.35} color="#ffe2b0" />
      <Terrain segments={mobile ? 36 : 72} />
      <Road curve={curve} />
      <Markers curve={curve} />
      <Traveler curve={curve} />
      <Rig curve={curve} />
    </>
  );
}

export default function JourneyCanvas({ mobile }: { mobile: boolean }) {
  return (
    <div className="canvas-layer" aria-hidden="true">
      <Canvas
        dpr={mobile ? [1, 1.25] : [1, 1.6]}
        camera={{ position: [12, 10, -36], fov: 48 }}
        gl={{ antialias: !mobile, powerPreference: "high-performance", failIfMajorPerformanceCaveat: false }}
        onCreated={({ gl }) => {
          gl.setClearColor("#c9d7e4");
        }}
      >
        <Scene mobile={mobile} />
      </Canvas>
    </div>
  );
}
