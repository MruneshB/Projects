import { MeshDistortMaterial } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { SKILLS } from './data.js'

/**
 * One pose per page section, in scroll order. The glowing shape glides from pose to pose:
 * where it sits, how big it is, how much it wobbles, its colour, and whether the ring of
 * skill labels around it is showing.
 */
const POSES = [
  { at: [2.5, 0, 0], size: 1.45, wobble: 0.38, colour: '#7c6cff', ring: 0 }, // home
  { at: [-2.9, 0.1, 0], size: 1.15, wobble: 0.22, colour: '#4cc9ff', ring: 0 }, // about
  { at: [3.1, 0.2, -1], size: 0.9, wobble: 0.15, colour: '#7cf5c4', ring: 0 }, // experience
  { at: [2.3, 0, 0], size: 0.72, wobble: 0.3, colour: '#ffd36b', ring: 1 }, // skills
  { at: [-3.6, 0.4, -1.5], size: 1.0, wobble: 0.5, colour: '#ff7ab8', ring: 0 }, // projects
  { at: [3.0, -0.1, 0], size: 1.1, wobble: 0.12, colour: '#4cc9ff', ring: 0 }, // credentials
  { at: [0, 0.3, -2], size: 2.1, wobble: 0.45, colour: '#7c6cff', ring: 0 }, // contact
]
const COLOURS = POSES.map((pose) => new THREE.Color(pose.colour))
const ORBIT = SKILLS[0].items

/** A small repeatable random-number maker, so the star field is the same on every visit. */
function seeded(seed) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

/** Draws a word on a rounded pill and returns it as a texture for a 3D label. */
function labelTexture(text) {
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 112
  const context = canvas.getContext('2d')
  context.fillStyle = 'rgba(14, 16, 30, 0.82)'
  context.strokeStyle = 'rgba(255, 255, 255, 0.35)'
  context.lineWidth = 3
  context.beginPath()
  context.roundRect(6, 6, 308, 100, 50)
  context.fill()
  context.stroke()
  context.fillStyle = '#ffffff'
  context.font = '600 44px "Segoe UI", system-ui, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, 160, 58)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function World({ scroll }) {
  const core = useRef(null)
  const material = useRef(null)
  const shell = useRef(null)
  const ring = useRef(null)
  const stars = useRef(null)
  const glow = useRef(null)
  const now = useRef({ ring: 0, colour: new THREE.Color(POSES[0].colour) })

  const starPositions = useMemo(() => {
    const random = seeded(11)
    const positions = new Float32Array(1400 * 3)
    for (let i = 0; i < 1400; i++) {
      // Points scattered in a thick shell around the scene.
      const radius = 5 + random() * 13
      const angle = random() * Math.PI * 2
      const height = (random() - 0.5) * 2
      const flat = Math.sqrt(1 - height * height)
      positions.set([Math.cos(angle) * flat * radius, height * radius * 0.7, Math.sin(angle) * flat * radius - 4], i * 3)
    }
    return positions
  }, [])

  const labels = useMemo(() => ORBIT.map((text) => labelTexture(text)), [])

  useFrame((state, delta) => {
    const last = POSES.length - 1
    const section = THREE.MathUtils.clamp(scroll.current.section, 0, last)
    const index = Math.min(Math.floor(section), last - 1)
    const mix = THREE.MathUtils.smootherstep(section - index, 0, 1)
    const a = POSES[index]
    const b = POSES[index + 1]
    const blend = (key) => THREE.MathUtils.lerp(a[key], b[key], mix)
    const time = state.clock.elapsedTime

    // On tall screens the shape sits near the top, above the text, and is smaller.
    const tall = state.size.width < state.size.height
    const x = THREE.MathUtils.lerp(a.at[0], b.at[0], mix) * (tall ? 0.18 : 1)
    const y = THREE.MathUtils.lerp(a.at[1], b.at[1], mix) + (tall ? 1.9 : 0)
    const z = THREE.MathUtils.lerp(a.at[2], b.at[2], mix)
    const size = blend('size') * (tall ? 0.6 : 1)

    const group = core.current
    group.position.x = THREE.MathUtils.damp(group.position.x, x, 4, delta)
    group.position.y = THREE.MathUtils.damp(group.position.y, y + Math.sin(time * 0.8) * 0.08, 4, delta)
    group.position.z = THREE.MathUtils.damp(group.position.z, z, 4, delta)
    group.scale.setScalar(THREE.MathUtils.damp(group.scale.x, size, 4, delta))
    group.rotation.y = time * 0.25 + section * 1.2
    group.rotation.x = Math.sin(time * 0.3) * 0.2 + section * 0.4

    const live = now.current
    live.colour.lerpColors(COLOURS[index], COLOURS[index + 1], mix)
    material.current.color.copy(live.colour)
    material.current.emissive.copy(live.colour).multiplyScalar(0.25)
    material.current.distort = THREE.MathUtils.damp(material.current.distort, blend('wobble'), 3, delta)
    shell.current.material.color.copy(live.colour)
    shell.current.rotation.y = -time * 0.15
    shell.current.rotation.z = time * 0.1
    glow.current.color.copy(live.colour)
    glow.current.position.copy(group.position)

    // The ring of skill labels fades in for the skills section and circles the shape.
    live.ring = THREE.MathUtils.damp(live.ring, blend('ring'), 4, delta)
    ring.current.position.copy(group.position)
    ring.current.visible = live.ring > 0.01
    ring.current.children.forEach((sprite, i) => {
      const inner = i % 2 === 0
      const radius = (inner ? 1.55 : 2.15) * (tall ? 0.5 : 1) * (0.6 + 0.4 * live.ring)
      const angle = (i / ORBIT.length) * Math.PI * 2 + time * (inner ? 0.28 : -0.2)
      sprite.position.set(Math.cos(angle) * radius, Math.sin(angle * 2 + i) * 0.35 + (inner ? 0.25 : -0.25), Math.sin(angle) * radius)
      sprite.material.opacity = live.ring
      sprite.scale.setScalar(tall ? 0.6 : 1).multiply(SPRITE_SHAPE)
    })

    stars.current.rotation.y = time * 0.012 + section * 0.22
    stars.current.rotation.x = section * 0.05

    // The camera drifts a little with the pointer, so the scene feels alive.
    const camera = state.camera
    camera.position.x = THREE.MathUtils.damp(camera.position.x, state.pointer.x * 0.35, 3, delta)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, state.pointer.y * 0.25, 3, delta)
    camera.lookAt(0, 0, 0)
  })

  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 5, 6]} intensity={2.2} />
      <directionalLight position={[-6, -3, 2]} intensity={0.9} color="#4cc9ff" />
      <pointLight ref={glow} intensity={14} distance={9} />

      <group ref={core} position={POSES[0].at}>
        <mesh>
          <icosahedronGeometry args={[1, 18]} />
          <MeshDistortMaterial ref={material} speed={1.6} distort={POSES[0].wobble} roughness={0.18} metalness={0.55} />
        </mesh>
        <mesh ref={shell} scale={1.55}>
          <icosahedronGeometry args={[1, 1]} />
          <meshBasicMaterial wireframe transparent opacity={0.22} />
        </mesh>
      </group>

      <group ref={ring} visible={false}>
        {labels.map((texture, i) => (
          <sprite key={ORBIT[i]}>
            <spriteMaterial map={texture} transparent opacity={0} depthWrite={false} />
          </sprite>
        ))}
      </group>

      <points ref={stars}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[starPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.045} sizeAttenuation transparent opacity={0.75} color="#c9d2ff" depthWrite={false} />
      </points>
    </>
  )
}

const SPRITE_SHAPE = new THREE.Vector3(0.92, 0.32, 1)

/** The fixed 3D background. "scroll" holds the current section number (see App.jsx). */
export default function Scene({ scroll }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 7.5], fov: 42, near: 0.1, far: 60 }} gl={{ antialias: true }}>
      <World scroll={scroll} />
    </Canvas>
  )
}
