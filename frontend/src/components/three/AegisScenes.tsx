import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Line, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { useTheme } from '../../contexts/ThemeContext';
import type { GraphEdge, GraphNode } from '../../types';

function useMotionAndGpuGuard() {
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let webglOk = true;
    try {
      const canvas = document.createElement('canvas');
      webglOk = Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
    } catch {
      webglOk = false;
    }
    setAllowed(webglOk && !mq.matches);
    const onChange = () => setAllowed(webglOk && !mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return allowed;
}

class CanvasErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function SceneFallback({ label }: { label: string }) {
  return (
    <div className="w-full h-full flex items-center justify-center rounded-2xl glass-panel p-6 text-center">
      <div>
        <div className="text-xs font-mono uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
          3D Viewport Standby
        </div>
        <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
          {label} (reduced-motion or WebGL unavailable)
        </div>
      </div>
    </div>
  );
}

/* 1. AEGIS SPHERE — Layered orbital geometry + interactive drag/scroll */
function AegisSphereMesh({ primary, secondary }: { primary: string; secondary: string }) {
  const outerRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (outerRef.current) {
      outerRef.current.rotation.y = t * 0.16;
      outerRef.current.rotation.x = Math.sin(t * 0.12) * 0.15;
    }
    if (innerRef.current) {
      innerRef.current.rotation.y = -t * 0.24;
      innerRef.current.rotation.z = t * 0.1;
    }
    if (ring1Ref.current) ring1Ref.current.rotation.z = t * 0.28;
    if (ring2Ref.current) ring2Ref.current.rotation.x = -t * 0.22;
  });

  return (
    <Float speed={1.4} rotationIntensity={0.2} floatIntensity={0.35}>
      <group>
        <mesh ref={innerRef}>
          <icosahedronGeometry args={[1.15, 2]} />
          <meshPhysicalMaterial
            color={secondary}
            metalness={0.75}
            roughness={0.22}
            clearcoat={1}
            clearcoatRoughness={0.1}
          />
        </mesh>
        <mesh ref={outerRef}>
          <icosahedronGeometry args={[1.55, 2]} />
          <meshStandardMaterial color={primary} wireframe transparent opacity={0.42} />
        </mesh>
        <mesh ref={ring1Ref} rotation={[Math.PI / 3, 0.2, 0]}>
          <torusGeometry args={[2.05, 0.018, 16, 120]} />
          <meshStandardMaterial color={primary} emissive={primary} emissiveIntensity={0.6} />
        </mesh>
        <mesh ref={ring2Ref} rotation={[-Math.PI / 4, 0.5, 0]}>
          <torusGeometry args={[2.35, 0.012, 16, 120]} />
          <meshStandardMaterial color={secondary} transparent opacity={0.55} />
        </mesh>
        <Sparkles count={70} scale={5.5} size={2.2} speed={0.35} color={primary} />
      </group>
    </Float>
  );
}

export function AegisSphereScene({ className = 'w-full h-full', interactive = true }: { className?: string; interactive?: boolean }) {
  const { themeMeta } = useTheme();
  const allowed = useMotionAndGpuGuard();
  if (!allowed) return <SceneFallback label="Aegis Sphere" />;

  return (
    <div className={className}>
      <CanvasErrorBoundary fallback={<SceneFallback label="Aegis Sphere" />}>
        <Canvas camera={{ position: [0, 0, 5.4], fov: 44 }} dpr={[1, 1.75]}>
          <ambientLight intensity={0.45} />
          <directionalLight position={[5, 5, 5]} intensity={1.4} color={themeMeta.threePrimary} />
          <pointLight position={[-4, -3, 2]} intensity={1.1} color={themeMeta.threeSecondary} />
          <AegisSphereMesh primary={themeMeta.threePrimary} secondary={themeMeta.threeSecondary} />
          {interactive && <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.45} />}
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}

/* 2. AEGIS SHIELD — Sculpted metallic + glass shield */
function AegisShieldMesh({ primary, secondary }: { primary: string; secondary: string }) {
  const groupRef = useRef<THREE.Group>(null);
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 1.65);
    s.bezierCurveTo(0.85, 1.55, 1.3, 1.25, 1.35, 0.75);
    s.bezierCurveTo(1.38, -0.25, 0.85, -1.05, 0, -1.65);
    s.bezierCurveTo(-0.85, -1.05, -1.38, -0.25, -1.35, 0.75);
    s.bezierCurveTo(-1.3, 1.25, -0.85, 1.55, 0, 1.65);
    return s;
  }, []);

  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.5) * 0.35;
    }
  });

  return (
    <Float speed={1.6} rotationIntensity={0.25} floatIntensity={0.4}>
      <group ref={groupRef}>
        <mesh position={[0, 0, -0.1]}>
          <extrudeGeometry args={[shape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 4 }]} />
          <meshPhysicalMaterial
            color={secondary}
            metalness={0.85}
            roughness={0.18}
            clearcoat={1}
            transparent
            opacity={0.9}
          />
        </mesh>
        <mesh position={[0, 0, 0.18]} scale={0.78}>
          <extrudeGeometry args={[shape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 }]} />
          <meshPhysicalMaterial
            color={primary}
            roughness={0.1}
            metalness={0.2}
            transmission={0.65}
            thickness={0.5}
          />
        </mesh>
        <Sparkles count={45} scale={4.2} size={2} speed={0.3} color={primary} />
      </group>
    </Float>
  );
}

export function AegisShieldScene({ className = 'w-full h-full' }: { className?: string }) {
  const { themeMeta } = useTheme();
  const allowed = useMotionAndGpuGuard();
  if (!allowed) return <SceneFallback label="Aegis Shield" />;

  return (
    <div className={className}>
      <CanvasErrorBoundary fallback={<SceneFallback label="Aegis Shield" />}>
        <Canvas camera={{ position: [0, 0, 4.6], fov: 44 }} dpr={[1, 1.75]}>
          <ambientLight intensity={0.55} />
          <directionalLight position={[4, 5, 5]} intensity={1.6} color={themeMeta.threePrimary} />
          <pointLight position={[-4, -2, 3]} intensity={1.1} color={themeMeta.threeSecondary} />
          <AegisShieldMesh primary={themeMeta.threePrimary} secondary={themeMeta.threeSecondary} />
          <OrbitControls enableZoom={false} enablePan={false} />
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}

/* 3. INTELLIGENCE NETWORK — Real 3D graph nodes & edges */
function NetworkGraphMesh({
  nodes,
  edges,
  primary,
  secondary,
}: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  primary: string;
  secondary: string;
}) {
  const groupRef = useRef<THREE.Group>(null);

  const layout = useMemo(() => {
    const pos = new Map<string, [number, number, number]>();
    const total = Math.max(nodes.length, 1);
    nodes.slice(0, 60).forEach((n, idx) => {
      const phi = Math.acos(1 - (2 * (idx + 0.5)) / total);
      const theta = Math.PI * (1 + Math.sqrt(5)) * idx;
      const r = 1.65 + (n.type === 'Corridor' ? -0.45 : (idx % 3) * 0.28);
      pos.set(n.id, [
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi),
      ]);
    });
    return pos;
  }, [nodes]);

  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = clock.getElapsedTime() * 0.1;
    }
  });

  const riskColor = (cat: string) => {
    if (cat === 'High') return '#fb7185';
    if (cat === 'Elevated') return '#f59e0b';
    if (cat === 'Low') return '#34d399';
    return primary;
  };

  return (
    <group ref={groupRef}>
      {edges.slice(0, 90).map((e, i) => {
        const a = layout.get(e.source);
        const b = layout.get(e.target);
        if (!a || !b) return null;
        return (
          <Line
            key={`${e.source}-${e.target}-${i}`}
            points={[a, b]}
            color={secondary}
            transparent
            opacity={0.38}
            lineWidth={1}
          />
        );
      })}
      {nodes.slice(0, 60).map((n) => {
        const p = layout.get(n.id);
        if (!p) return null;
        const size = n.type === 'Corridor' ? 0.13 : n.type === 'ListingCluster' ? 0.1 : 0.075;
        return (
          <mesh key={n.id} position={p}>
            <sphereGeometry args={[size, 16, 16]} />
            <meshStandardMaterial
              color={riskColor(n.risk_category)}
              emissive={riskColor(n.risk_category)}
              emissiveIntensity={0.65}
            />
          </mesh>
        );
      })}
      <Sparkles count={50} scale={5} size={1.8} speed={0.25} color={primary} />
    </group>
  );
}

export function IntelligenceNetworkScene({
  nodes = [],
  edges = [],
  className = 'w-full h-full',
}: {
  nodes?: GraphNode[];
  edges?: GraphEdge[];
  className?: string;
}) {
  const { themeMeta } = useTheme();
  const allowed = useMotionAndGpuGuard();
  if (!allowed) return <SceneFallback label="3D Entity Network" />;

  return (
    <div className={className}>
      <CanvasErrorBoundary fallback={<SceneFallback label="3D Entity Network" />}>
        <Canvas camera={{ position: [0, 0, 5.2], fov: 46 }} dpr={[1, 1.75]}>
          <ambientLight intensity={0.5} />
          <pointLight position={[5, 5, 5]} intensity={1.4} color={themeMeta.threePrimary} />
          <NetworkGraphMesh
            nodes={nodes}
            edges={edges}
            primary={themeMeta.threePrimary}
            secondary={themeMeta.threeSecondary}
          />
          <OrbitControls enablePan={false} autoRotate autoRotateSpeed={0.35} />
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}

/* 4. GLOBAL INTELLIGENCE ENVIRONMENT — Globe + corridor arcs */
function latLonToVec3(lat: number, lon: number, r: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta)
  );
}

function GlobalCorridorMesh({ primary, secondary }: { primary: string; secondary: string }) {
  const globeRef = useRef<THREE.Group>(null);

  const arcs = useMemo(() => {
    const lahore: [number, number] = [31.52, 74.35];
    const destinations: [number, number][] = [
      [25.2, 55.27], // Dubai (PK-GULF)
      [24.71, 46.67], // Riyadh (PK-GULF)
      [41.9, 12.49], // Europe Corridor (PK-EU)
      [13.75, 100.5], // SEA Corridor (PK-SEA)
      [24.86, 67.0], // Karachi (PK-DOMESTIC)
    ];
    return destinations.map((dest) => {
      const start = latLonToVec3(lahore[0], lahore[1], 1.68);
      const end = latLonToVec3(dest[0], dest[1], 1.68);
      const mid = start.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(2.3);
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      return curve.getPoints(36).map((p) => [p.x, p.y, p.z] as [number, number, number]);
    });
  }, []);

  useFrame(({ clock }) => {
    if (globeRef.current) {
      globeRef.current.rotation.y = clock.getElapsedTime() * 0.14 - 1.4;
    }
  });

  return (
    <group ref={globeRef}>
      <mesh>
        <sphereGeometry args={[1.65, 36, 36]} />
        <meshPhysicalMaterial
          color={secondary}
          metalness={0.55}
          roughness={0.4}
          transparent
          opacity={0.35}
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[1.67, 24, 24]} />
        <meshBasicMaterial color={primary} wireframe transparent opacity={0.2} />
      </mesh>
      {arcs.map((pts, idx) => (
        <Line key={idx} points={pts} color={primary} lineWidth={1.8} transparent opacity={0.88} />
      ))}
      <Sparkles count={80} scale={5.4} size={2} speed={0.25} color={primary} />
    </group>
  );
}

export function GlobalIntelligenceScene({ className = 'w-full h-full' }: { className?: string }) {
  const { themeMeta } = useTheme();
  const allowed = useMotionAndGpuGuard();
  if (!allowed) return <SceneFallback label="Global Corridor Environment" />;

  return (
    <div className={className}>
      <CanvasErrorBoundary fallback={<SceneFallback label="Global Corridor Environment" />}>
        <Canvas camera={{ position: [0, 0.4, 4.9], fov: 44 }} dpr={[1, 1.75]}>
          <ambientLight intensity={0.55} />
          <directionalLight position={[5, 4, 4]} intensity={1.5} color={themeMeta.threePrimary} />
          <GlobalCorridorMesh primary={themeMeta.threePrimary} secondary={themeMeta.threeSecondary} />
          <OrbitControls enableZoom={false} enablePan={false} />
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}

/* 5. LAOCOÖN LIQUID-METAL HOMAGE — Sculptural bronze-sapphire serpent torsion + molten forge sparks */
const LIQUID_METAL_VERT = `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec2 vUv;
  uniform float uTime;
  void main() {
    vUv = uv;
    float wave = sin(position.y * 3.0 + uTime * 1.1) * 0.025 + cos(position.x * 2.5 - uTime * 0.9) * 0.02;
    vec3 displaced = position + normal * wave;
    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPos.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const LIQUID_METAL_FRAG = `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uBronze;
  uniform vec3 uSapphire;
  uniform vec3 uRim;
  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - max(dot(normalize(vNormal), viewDir), 0.0), 2.6);
    float breath = 0.5 + 0.5 * sin(uTime * 0.55 + vWorldPos.y * 1.3 + vUv.x * 2.0);
    vec3 base = mix(uBronze, uSapphire, smoothstep(0.18, 0.85, breath));
    float specular = pow(max(dot(reflect(-normalize(vec3(2.5, 4.0, 3.0)), normalize(vNormal)), viewDir), 0.0), 18.0);
    vec3 color = base * (0.48 + 0.52 * max(dot(normalize(vNormal), normalize(vec3(0.5, 0.8, 0.6))), 0.0));
    color += uRim * fresnel * 0.95 + vec3(1.0, 0.86, 0.62) * specular * 0.55;
    gl_FragColor = vec4(color, 0.96);
  }
`;

function MoltenForgeSparks({ count = 140 }: { count?: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        angle: (i / count) * Math.PI * 2 + (i % 7) * 0.3,
        radius: 1.15 + ((i * 19) % 100) / 70,
        speed: 0.35 + ((i * 13) % 100) / 140,
        phase: ((i * 31) % 100) / 20,
        scale: 0.014 + ((i * 7) % 10) * 0.0022,
      })),
    [count]
  );

  useFrame(({ clock }) => {
    const inst = meshRef.current;
    if (!inst) return;
    const t = clock.getElapsedTime();
    seeds.forEach((s, i) => {
      const y = ((t * s.speed + s.phase) % 3.8) - 1.9;
      const swirl = s.angle + t * 0.28 + y * 0.45;
      dummy.position.set(Math.cos(swirl) * s.radius, y, Math.sin(swirl) * s.radius);
      const pulse = s.scale * (0.7 + 0.5 * Math.sin(t * 4.0 + i));
      dummy.scale.setScalar(pulse);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#f5b041" emissive="#e67e22" emissiveIntensity={1.8} roughness={0.2} />
    </instancedMesh>
  );
}

function LaocoonSculptureGroup({ scrollSync = true }: { scrollSync?: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const rimLightRef = useRef<THREE.PointLight>(null);

  const shaderMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: LIQUID_METAL_VERT,
        fragmentShader: LIQUID_METAL_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uBronze: { value: new THREE.Color('#c27d38') },
          uSapphire: { value: new THREE.Color('#134b8a') },
          uRim: { value: new THREE.Color('#5eead4') },
        },
        transparent: true,
      }),
    []
  );

  const serpentGeo1 = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const t = (i / 48) * Math.PI * 3.2;
      pts.push(new THREE.Vector3(Math.cos(t) * (0.85 + 0.22 * Math.sin(t * 1.5)), (i / 48) * 2.8 - 1.4, Math.sin(t) * (0.85 + 0.22 * Math.cos(t))));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.085, 16, false);
  }, []);

  const serpentGeo2 = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const t = (i / 48) * Math.PI * 2.8 + Math.PI;
      pts.push(new THREE.Vector3(Math.cos(t) * (1.05 - 0.15 * Math.cos(t)), (i / 48) * 2.5 - 1.25, Math.sin(t) * (1.05 - 0.15 * Math.sin(t))));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.068, 16, false);
  }, []);

  useFrame(({ clock, pointer }) => {
    const t = clock.getElapsedTime();
    shaderMat.uniforms.uTime.value = t;
    const scrollProgress = scrollSync && typeof window !== 'undefined' ? window.scrollY * 0.0022 : 0;
    if (groupRef.current) {
      groupRef.current.rotation.y = t * 0.18 + scrollProgress;
      groupRef.current.rotation.x = Math.sin(t * 0.25) * 0.08;
    }
    if (rimLightRef.current) {
      rimLightRef.current.position.set(pointer.x * 4.2, pointer.y * 3.2 + 0.6, 2.8);
    }
  });

  return (
    <>
      <pointLight ref={rimLightRef} intensity={2.6} distance={9} color="#38bdf8" />
      <group ref={groupRef}>
        {/* Central sculptural triad */}
        <mesh position={[0, 0.05, 0]} material={shaderMat}>
          <torusKnotGeometry args={[0.56, 0.17, 140, 24, 2, 3]} />
        </mesh>
        <mesh position={[-0.65, -0.35, 0.18]} rotation={[0.15, 0.2, 0.28]} material={shaderMat}>
          <cylinderGeometry args={[0.14, 0.22, 1.35, 24]} />
        </mesh>
        <mesh position={[0.68, -0.3, -0.15]} rotation={[-0.12, -0.25, -0.24]} material={shaderMat}>
          <cylinderGeometry args={[0.13, 0.2, 1.25, 24]} />
        </mesh>
        {/* Intertwined serpentine torsions */}
        <mesh geometry={serpentGeo1} material={shaderMat} />
        <mesh geometry={serpentGeo2} material={shaderMat} />
        <MoltenForgeSparks count={140} />
      </group>
    </>
  );
}

export function LaocoonLiquidMetalScene({
  className = 'w-full h-full',
  scrollSync = true,
}: {
  className?: string;
  scrollSync?: boolean;
}) {
  const allowed = useMotionAndGpuGuard();
  if (!allowed) return <SceneFallback label="Laocoön Liquid-Metal Homage" />;

  return (
    <div className={className}>
      <CanvasErrorBoundary fallback={<SceneFallback label="Laocoön Liquid-Metal Homage" />}>
        <Canvas camera={{ position: [0, 0.15, 4.4], fov: 44 }} dpr={[1, 1.75]}>
          <ambientLight intensity={0.4} />
          <directionalLight position={[4, 5, 4]} intensity={1.5} color="#e2a85c" />
          <directionalLight position={[-4, -3, 3]} intensity={1.1} color="#1d4ed8" />
          <LaocoonSculptureGroup scrollSync={scrollSync} />
          <OrbitControls enableZoom={false} enablePan={false} />
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}
