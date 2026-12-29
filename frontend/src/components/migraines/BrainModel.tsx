import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  MathUtils,
  Spherical,
  Vector3
} from "three";
import type { DirectionalLight } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import brainUrl from "@/assets/brain/brain.bin?url";
import type { HeadacheRegion } from "./headacheRegions";

/** Region ids stored in brain.bin; 0 is the unlabelled inner surface. */
const MESH_REGIONS: (HeadacheRegion | null)[] = [
  null,
  "frontal",
  "parietal",
  "temporal",
  "occipital",
  "vertex"
];

/** Slightly different tints, so the areas can be told apart before a tap. */
const BASE_COLORS: Record<HeadacheRegion, string> = {
  frontal: "#e3bdb3",
  parietal: "#d9c3a5",
  temporal: "#c9b5cf",
  occipital: "#b3c4cf",
  vertex: "#c3cfb0",
  orbital: "#d8c8b8",
  retro_orbital: "#c98f86"
};
const NEUTRAL_COLOR = "#d5c5bd";
const SELECTED_COLOR = "#e5262b";

/** Where to look from, in brain axes: x right, y front, z up. */
const VIEW_DIRECTIONS: Record<HeadacheRegion, [number, number, number]> = {
  frontal: [-0.6, 1, 0.5],
  parietal: [-0.8, -0.6, 0.7],
  temporal: [-1, 0.1, 0],
  occipital: [-0.5, -1, 0.15],
  vertex: [-0.35, 0.3, 1],
  orbital: [-0.45, 1, -0.05],
  retro_orbital: [-1, 0.35, -0.15]
};
/** In three.js axes, see toSpherical. */
const INITIAL_CAMERA = new Vector3(-0.9, 0.45, -0.9).setLength(400);

/** A press that travels further than this (px) is a rotation, not a tap. */
const TAP_TOLERANCE = 8;

interface BrainMesh {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint16Array;
  regions: Uint8Array;
  shading: Uint8Array;
}

export interface RegionFocus {
  regions: HeadacheRegion[];
}

export interface BrainModelProps {
  selected: HeadacheRegion[];
  hovered?: HeadacheRegion | null;
  /** Highlight only this half of the head. Both halves when omitted. */
  side?: "left" | "right";
  /** Pass a new object to turn the model towards the given regions. */
  focus: RegionFocus | null;
  /** Leave out for a read-only model that lets the page scroll over it. */
  onToggle?: (region: HeadacheRegion) => void;
  onHover?: (region: HeadacheRegion | null) => void;
}

function parseBrain(buffer: ArrayBuffer): BrainMesh {
  const [vertexCount, indexCount] = new Uint32Array(buffer, 0, 2);
  let offset = 8;
  const packed = new Int16Array(buffer, offset, vertexCount * 3);
  offset += packed.byteLength;
  const indices = new Uint16Array(buffer, offset, indexCount);
  offset += indices.byteLength;
  const regions = new Uint8Array(buffer, offset, vertexCount);
  offset += regions.byteLength;
  const shading = new Uint8Array(buffer, offset, vertexCount);

  const positions = Float32Array.from(packed, (v) => v / 100);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute("normal").array as Float32Array;

  return { positions, normals, indices, regions, shading };
}

/** Brain axes to three.js axes, where y is up and the face looks along -z. */
function toSpherical([x, y, z]: [number, number, number]) {
  return new Spherical().setFromVector3(new Vector3(x, z, -y)).makeSafe();
}

/** The average view of the regions, from the side that is highlighted. */
function viewOf(regions: HeadacheRegion[], side?: "left" | "right") {
  const sum = new Vector3();
  for (const region of regions) {
    sum.add(new Vector3(...VIEW_DIRECTIONS[region]).normalize());
  }
  return toSpherical([side === "right" ? -sum.x : sum.x, sum.y, sum.z]);
}

function regionColor(
  region: HeadacheRegion,
  selected: HeadacheRegion[],
  hovered?: HeadacheRegion | null
) {
  const isSelected = selected.includes(region);
  const color = new Color(isSelected ? SELECTED_COLOR : BASE_COLORS[region]);
  if (hovered === region) {
    color.lerp(new Color(isSelected ? "#000000" : SELECTED_COLOR), 0.2);
  }
  return color;
}

function CameraRig({
  focus,
  side,
  readOnly
}: Pick<BrainModelProps, "focus" | "side"> & { readOnly: boolean }) {
  const camera = useThree((state) => state.camera);
  const domElement = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);
  const lightRef = useRef<DirectionalLight>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const targetRef = useRef<Spherical | null>(null);

  useEffect(() => {
    const controls = new OrbitControls(camera, domElement);
    controls.enablePan = false;
    controls.minDistance = 260;
    controls.maxDistance = 520;
    controls.rotateSpeed = 0.8;
    if (readOnly) {
      // Leave the wheel and vertical swipes to the surrounding scroll area.
      controls.enableZoom = false;
      controls.domElement!.style.touchAction = "pan-y";
    }
    const stopTurning = () => {
      targetRef.current = null;
    };
    const redraw = () => invalidate();
    controls.addEventListener("start", stopTurning);
    controls.addEventListener("change", redraw);
    controlsRef.current = controls;
    return () => {
      controls.dispose();
      controlsRef.current = null;
    };
  }, [camera, domElement, invalidate, readOnly]);

  useEffect(() => {
    if (!focus?.regions.length) return;
    targetRef.current = viewOf(focus.regions, side);
    invalidate();
  }, [focus, side, invalidate]);

  useFrame((state, delta) => {
    const target = targetRef.current;
    if (target) {
      const current = new Spherical().setFromVector3(state.camera.position);
      const turn =
        MathUtils.euclideanModulo(
          target.theta - current.theta + Math.PI,
          Math.PI * 2
        ) - Math.PI;
      const tilt = target.phi - current.phi;
      const isDone =
        Math.abs(turn) + Math.abs(tilt) < 0.005 ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      // The first frame after an idle period reports a very long delta.
      const step = isDone ? 1 : 1 - Math.exp(-7 * Math.min(delta, 0.05));
      current.theta += turn * step;
      current.phi += tilt * step;
      state.camera.position.setFromSpherical(current);
      controlsRef.current?.update();
      if (isDone) targetRef.current = null;
      else state.invalidate();
    }
    // Keep the light next to the viewer so that no side is ever dark.
    lightRef.current?.position
      .set(-120, 160, 0)
      .applyQuaternion(state.camera.quaternion)
      .add(state.camera.position);
  });

  return <directionalLight ref={lightRef} intensity={2.4} />;
}

function Cortex({
  mesh,
  selected,
  hovered,
  side,
  onToggle,
  onHover
}: Omit<BrainModelProps, "focus"> & { mesh: BrainMesh }) {
  const colors = useMemo(() => {
    const buildPalette = (active: HeadacheRegion[]) =>
      MESH_REGIONS.map((region) =>
        region ? regionColor(region, active, hovered) : new Color(NEUTRAL_COLOR)
      );
    const left = buildPalette(side === "right" ? [] : selected);
    const right = buildPalette(side === "left" ? [] : selected);
    const result = new Float32Array(mesh.regions.length * 3);
    mesh.regions.forEach((id, i) => {
      const shade = MathUtils.clamp(
        0.82 + (mesh.shading[i] - 128) / 260,
        0.4,
        1
      );
      const { r, g, b } = (mesh.positions[i * 3] < 0 ? left : right)[id];
      result.set([r * shade, g * shade, b * shade], i * 3);
    });
    return result;
  }, [mesh, selected, hovered, side]);

  function regionAt(event: ThreeEvent<PointerEvent | MouseEvent>) {
    return event.face ? MESH_REGIONS[mesh.regions[event.face.a]] : null;
  }

  const handlers = onToggle && {
    onClick: (event: ThreeEvent<MouseEvent>) => {
      event.stopPropagation();
      const region = regionAt(event);
      if (region && event.delta <= TAP_TOLERANCE) onToggle(region);
    },
    onPointerMove: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      if (event.pointerType === "mouse") onHover?.(regionAt(event));
    },
    onPointerOut: () => onHover?.(null)
  };

  return (
    <mesh {...handlers}>
      <bufferGeometry>
        <bufferAttribute attach="index" args={[mesh.indices, 1]} />
        <bufferAttribute
          attach="attributes-position"
          args={[mesh.positions, 3]}
        />
        <bufferAttribute attach="attributes-normal" args={[mesh.normals, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <meshStandardMaterial vertexColors roughness={0.65} />
    </mesh>
  );
}

function Eye({
  x,
  selected: selectedRegions,
  hovered,
  side,
  onToggle,
  onHover
}: Omit<BrainModelProps, "focus"> & { x: number }) {
  const isActive = !side || side === (x < 0 ? "left" : "right");
  const selected = isActive ? selectedRegions : [];

  function handlers(region: HeadacheRegion) {
    if (!onToggle) return undefined;
    return {
      onClick: (event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        if (event.delta <= TAP_TOLERANCE) onToggle(region);
      },
      onPointerMove: (event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        if (event.pointerType === "mouse") onHover?.(region);
      },
      onPointerOut: () => onHover?.(null)
    };
  }
  const orbital = regionColor("orbital", selected, hovered);
  const retroOrbital = regionColor("retro_orbital", selected, hovered);
  const eyeball = new Color("#f6f1ec").lerp(
    orbital,
    selected.includes("orbital") ? 0.45 : 0
  );

  return (
    <group position={[x, 57, -29]}>
      <group {...handlers("orbital")}>
        <mesh>
          <sphereGeometry args={[13, 32, 24]} />
          <meshStandardMaterial color={eyeball} roughness={0.3} />
        </mesh>
        <mesh position={[0, 7.2, 0]}>
          <sphereGeometry args={[6.6, 24, 16]} />
          <meshStandardMaterial color="#4a6b82" roughness={0.3} />
        </mesh>
        <mesh position={[0, 11.2, 0]}>
          <sphereGeometry args={[3.2, 16, 12]} />
          <meshStandardMaterial color="#14181c" roughness={0.2} />
        </mesh>
        <mesh position={[0, 3, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[14.5, 3, 16, 40]} />
          <meshStandardMaterial color={orbital} roughness={0.6} />
        </mesh>
      </group>
      <mesh
        position={[-x * 0.12, -22, 0]}
        rotation={[Math.PI, 0, -Math.sign(x) * 0.2]}
        {...handlers("retro_orbital")}
      >
        <cylinderGeometry args={[4, 12, 32, 24]} />
        <meshStandardMaterial color={retroOrbital} roughness={0.6} />
      </mesh>
    </group>
  );
}

export default function BrainModel({ focus, ...props }: BrainModelProps) {
  const [mesh, setMesh] = useState<BrainMesh | null>(null);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(brainUrl, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Failed to load the brain model");
        return response.arrayBuffer();
      })
      .then((buffer) => setMesh(parseBrain(buffer)))
      .catch((err: Error) => {
        if (!controller.signal.aborted) setError(err);
      });
    return () => controller.abort();
  }, []);

  // Handled by the error boundary around this component.
  if (error) throw error;
  if (!mesh) return null;

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: INITIAL_CAMERA, fov: 29, near: 50, far: 1000 }}
      aria-hidden
    >
      <hemisphereLight args={["#ffffff", "#8d8088", 1.6]} />
      <CameraRig focus={focus} side={props.side} readOnly={!props.onToggle} />
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <group position={[0, 12, -10]}>
          <Cortex mesh={mesh} {...props} />
          <Eye x={-31} {...props} />
          <Eye x={31} {...props} />
        </group>
      </group>
    </Canvas>
  );
}
