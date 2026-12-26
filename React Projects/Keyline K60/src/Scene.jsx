import { Environment, Lightformer, useGLTF } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { LAYERS } from './data.js'

const MODEL_URL = `${import.meta.env.BASE_URL}keyboard.glb`

// Where the keyboard sits for each page section, in page order.
// x and y are fractions of the visible width and height; rot is in radians.
const POSES = [
  { x: 0.2, y: -0.05, rot: [0.95, -0.45, 0.05], scale: 1.0 }, // hero
  { x: 0.2, y: -0.02, rot: [0.5, 0.62, 0.0], scale: 0.85 }, // layers
  { x: -0.22, y: 0.0, rot: [1.25, 0.0, 0.0], scale: 0.95 }, // configurator
  { x: 0.22, y: 0.0, rot: [0.3, -2.5, 0.0], scale: 0.9 }, // specs
  { x: 0.0, y: 0.18, rot: [0.8, 0.5, 0.0], scale: 0.8 }, // buy
]

// On narrow screens the keyboard stays in the upper half and the text sits below it.
const NARROW_POSE = { x: 0, y: 0.2 }

const LIFT = Object.fromEntries(LAYERS.map((layer) => [layer.part, layer.lift]))
LIFT.KeycapsAccent = LIFT.Keycaps + 0.5

const lerp = THREE.MathUtils.lerp

function Keyboard({ scroll, colours }) {
  const group = useRef()
  const { scene } = useGLTF(MODEL_URL)
  const { viewport } = useThree()

  // The file carries no normals (that keeps it small), so they are worked out once here.
  // Un-sharing the corners first gives every face its own crisp, flat normal.
  useLayoutEffect(() => {
    scene.traverse((node) => {
      if (!node.isMesh || node.geometry.userData.prepared) return
      node.geometry = node.geometry.toNonIndexed()
      node.geometry.computeVertexNormals()
      node.geometry.userData.prepared = true
    })
  }, [scene])

  // The colour picker recolours materials by the names they were given in Blender.
  useEffect(() => {
    const chosen = { CaseMat: colours.case, KeycapMat: colours.keycaps, AccentMat: colours.accent }
    scene.traverse((node) => {
      if (node.isMesh && chosen[node.material.name]) node.material.color.set(chosen[node.material.name])
    })
  }, [scene, colours])

  useFrame((state, delta) => {
    const { section, explode } = scroll.current
    const from = POSES[Math.floor(section)] ?? POSES[POSES.length - 1]
    const to = POSES[Math.min(Math.floor(section) + 1, POSES.length - 1)]
    const t = THREE.MathUtils.smoothstep(section - Math.floor(section), 0, 1)
    const narrow = viewport.width < viewport.height
    const ease = 1 - Math.exp(-delta * 6) // frame-rate independent smoothing
    const g = group.current

    const x = narrow ? NARROW_POSE.x : lerp(from.x, to.x, t)
    const y = narrow ? NARROW_POSE.y : lerp(from.y, to.y, t)
    // 15 key units should fill about half the width on desktop and most of it on a phone.
    const fit = (viewport.width * (narrow ? 0.85 : 0.5)) / 15.5
    const scale = fit * lerp(from.scale, to.scale, t)

    g.position.x = lerp(g.position.x, x * viewport.width, ease)
    g.position.y = lerp(g.position.y, y * viewport.height, ease)
    g.scale.setScalar(lerp(g.scale.x, scale, ease))
    g.rotation.x = lerp(g.rotation.x, lerp(from.rot[0], to.rot[0], t), ease)
    g.rotation.y = lerp(g.rotation.y, lerp(from.rot[1], to.rot[1], t) + Math.sin(state.clock.elapsedTime * 0.5) * 0.04, ease)
    g.rotation.z = lerp(g.rotation.z, lerp(from.rot[2], to.rot[2], t), ease)

    // g.children[0] is the loaded model; its children are the layers. A layer with several
    // materials is a group of meshes, so layers are moved as whole objects.
    for (const layer of g.children[0].children) {
      layer.position.y = lerp(layer.position.y, (LIFT[layer.name] ?? 0) * explode, ease)
    }
  })

  return (
    <group ref={group} scale={0.001}>
      {/* The model's origin is at the bottom of the case; shift it so it turns about its middle. */}
      <primitive object={scene} position={[0, -0.7, 0]} />
    </group>
  )
}

export default function Scene({ scroll, colours }) {
  return (
    <Canvas className="scene" dpr={[1, 1.5]} camera={{ position: [0, 0, 10], fov: 35 }} gl={{ antialias: true }}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 8, 6]} intensity={2.2} />
      <directionalLight position={[-6, 2, -4]} intensity={0.8} color="#ff9a5c" />
      {/* Studio lighting built in code, so no image files are downloaded. */}
      <Environment resolution={128}>
        <Lightformer form="rect" intensity={3} position={[0, 6, 2]} scale={[10, 4, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.5} position={[-6, 1, 3]} scale={[3, 6, 1]} rotation-y={Math.PI / 3} />
        <Lightformer form="rect" intensity={1.2} position={[6, 1, 3]} scale={[3, 6, 1]} rotation-y={-Math.PI / 3} color="#ffd2b0" />
      </Environment>
      <Keyboard scroll={scroll} colours={colours} />
    </Canvas>
  )
}

useGLTF.preload(MODEL_URL)
