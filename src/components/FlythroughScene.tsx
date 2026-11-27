import { Canvas, useFrame } from "@react-three/fiber";
import { useScroll } from "motion/react";
import { useMemo, useRef } from "react";
import * as THREE from "three";

function FlightWorld({ tint }: { tint: string }) {
  const world = useRef<THREE.Group>(null);
  const { scrollYProgress } = useScroll();
  const points = useMemo(() => {
    const values = new Float32Array(360 * 3);
    for (let i = 0; i < 360; i += 1) {
      const band = i % 3;
      const angle = (i * 2.399) % (Math.PI * 2);
      const radius = 3.5 + (i % 17) * 0.25;
      values[i * 3] = Math.cos(angle) * radius;
      values[i * 3 + 1] = Math.sin(angle) * radius;
      values[i * 3 + 2] = -((i * 13) % 72) + band * 0.5;
    }
    return values;
  }, []);

  useFrame((state, delta) => {
    const progress = scrollYProgress.get();
    const camera = state.camera;
    const targetZ = 8 - progress * 62;
    camera.position.z = THREE.MathUtils.damp(camera.position.z, targetZ, 3.2, delta);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, Math.sin(progress * Math.PI * 3) * 0.6, 2, delta);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, Math.sin(progress * Math.PI * 2) * 0.45, 2, delta);
    camera.lookAt(Math.sin(progress * Math.PI * 3) * 0.12, 0, targetZ - 10);
    if (world.current) world.current.rotation.z = Math.sin(progress * Math.PI * 2) * 0.035;
  });

  const positions = [0, -9, -18, -27, -36, -45, -54, -63];
  return (
    <group ref={world}>
      <fog attach="fog" args={["#080b0e", 18, 74]} />
      <ambientLight intensity={0.85} />
      <pointLight position={[0, 0, 5]} intensity={10} distance={24} color={tint} />
      <pointLight position={[4, -2, -22]} intensity={5} distance={20} color="#68d8ce" />
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={360} array={points} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial size={0.035} color="#d4e6e5" transparent opacity={0.56} sizeAttenuation depthWrite={false} />
      </points>
      {positions.map((z, index) => (
        <group key={z} position={[0, 0, z]} rotation={[0, 0, index % 2 ? 0.08 : -0.08]}>
          <mesh>
            <torusGeometry args={[3.6 - (index % 3) * 0.18, 0.012, 6, 96]} />
            <meshBasicMaterial color={tint} transparent opacity={0.3 - index * 0.018} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[2.72, 0.008, 6, 96]} />
            <meshBasicMaterial color="#b8cfce" transparent opacity={0.12} />
          </mesh>
          <mesh position={[0, 0, 0.06]}>
            <icosahedronGeometry args={[0.18 + (index % 2) * 0.1, 1]} />
            <meshBasicMaterial color={tint} wireframe transparent opacity={0.72} />
          </mesh>
          <mesh position={[3.15, 0.4, 0]}>
            <sphereGeometry args={[0.045, 10, 10]} />
            <meshBasicMaterial color="#f7f4ed" />
          </mesh>
          <mesh position={[-3.1, -0.8, -0.4]}>
            <sphereGeometry args={[0.025, 8, 8]} />
            <meshBasicMaterial color="#8be2d7" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function FlythroughScene({ tint }: { tint: string }) {
  return (
    <Canvas camera={{ position: [0, 0, 8], fov: 58 }} dpr={[1, 1.25]} gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}>
      <FlightWorld tint={tint} />
    </Canvas>
  );
}
