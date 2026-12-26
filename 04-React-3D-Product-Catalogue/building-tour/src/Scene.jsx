import { Html, useGLTF } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Color, MathUtils, Vector3 } from 'three'
import { CAMERA_PATH, FLOOR_HEIGHT, FLOORS } from './data.js'

const MODEL_URL = `${import.meta.env.BASE_URL}building.glb`
const { lerp, smoothstep, damp } = MathUtils

const SKY_DAY = new Color('#bcd8ee')
const SKY_NIGHT = new Color('#0a1020')
const SUN_DAY = new Color('#fff3df')
const SUN_NIGHT = new Color('#7f9bd6')

/** Finds where the camera should be for a scroll position, by blending two stops of the path. */
function cameraAt(section, position, target) {
  let i = 0
  while (i < CAMERA_PATH.length - 2 && section > CAMERA_PATH[i + 1].at) i++
  const from = CAMERA_PATH[i]
  const to = CAMERA_PATH[i + 1]
  const t = smoothstep(section, from.at, to.at)
  position.fromArray(from.position).lerp(_v.fromArray(to.position), t)
  target.fromArray(from.target).lerp(_v.fromArray(to.target), t)
  return lerp(from.fov, to.fov, t)
}
const _v = new Vector3()

function Building() {
  const { scene } = useGLTF(MODEL_URL)

  // The file carries no normals (that keeps it small), so they are worked out once here.
  // Un-sharing the corners first gives every face its own crisp, flat normal.
  useLayoutEffect(() => {
    scene.traverse((node) => {
      if (!node.isMesh || node.geometry.userData.prepared) return
      node.geometry = node.geometry.toNonIndexed()
      node.geometry.computeVertexNormals()
      node.geometry.userData.prepared = true
      const material = node.material
      if (material.name === 'GlassMat') {
        Object.assign(material, { transparent: true, opacity: 0.16, depthWrite: false })
        node.renderOrder = 1 // drawn after the rooms, so they show through it
      }
      if (material.name === 'LampMat' || material.name === 'WindowMat') {
        material.emissive = new Color(material.name === 'LampMat' ? '#ffd9a0' : '#ffc46b')
      }
    })
  }, [scene])

  return <primitive object={scene} />
}

function Rig({ scroll, night }) {
  const { scene } = useGLTF(MODEL_URL)
  const materials = useRef({}) // the materials that change between day and night
  const sun = useRef(null)
  const sky = useRef(null)
  const lamps = useRef([])
  const state = useRef({ night: night.current, position: new Vector3(), target: new Vector3(), look: new Vector3(), pointer: [0, 0], width: 0, height: 0 })

  useEffect(() => {
    scene.traverse((node) => {
      if (node.isMesh) materials.current[node.material.name] = node.material
    })
  }, [scene])

  useEffect(() => {
    const onMove = (event) => {
      state.current.pointer = [event.clientX / window.innerWidth - 0.5, event.clientY / window.innerHeight - 0.5]
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  useFrame(({ camera, scene: world, size }, delta) => {
    const s = state.current
    const first = s.position.lengthSq() === 0

    // The picture is shifted away from the text card: to the right on wide screens (card on
    // the left), upwards on tall screens (card at the bottom).
    const wide = size.width > size.height
    if (s.width !== size.width || s.height !== size.height) {
      s.width = size.width
      s.height = size.height
      if (wide) camera.setViewOffset(size.width, size.height, -size.width * 0.14, 0, size.width, size.height)
      else camera.setViewOffset(size.width, size.height, 0, size.height * 0.17, size.width, size.height)
    }

    // Camera: follow the path, with a little drift from the pointer.
    const fov = cameraAt(scroll.current.section, s.position, s.target)
    s.position.x += s.pointer[0] * 0.5
    s.position.y -= s.pointer[1] * 0.25
    const ease = first ? 1 : 1 - Math.exp(-delta * 5)
    camera.position.lerp(s.position, ease)
    s.look.lerp(s.target, ease)
    camera.lookAt(s.look)
    // Tall screens get a wider lens, so a whole room still fits.
    camera.fov = lerp(camera.fov, wide ? fov : Math.min(fov * 1.35, 88), ease)
    camera.updateProjectionMatrix()

    // Day and night: one number, from 0 (noon) to 1 (night), drives every light.
    s.night = first ? night.current : damp(s.night, night.current, 4, delta)
    const n = s.night
    world.background.copy(SKY_DAY).lerp(SKY_NIGHT, n)
    world.fog.color.copy(world.background)
    sky.current.intensity = lerp(1.5, 0.12, n)
    sun.current.intensity = lerp(2.6, 0.25, n)
    sun.current.color.copy(SUN_DAY).lerp(SUN_NIGHT, n)
    for (const lamp of lamps.current) lamp.intensity = lerp(8, 34, n)
    const { LampMat, WindowMat, GlassMat } = materials.current
    if (LampMat) LampMat.emissiveIntensity = lerp(0.5, 3, n)
    if (WindowMat) WindowMat.emissiveIntensity = lerp(0, 1.4, n)
    if (GlassMat) GlassMat.opacity = lerp(0.16, 0.08, n)
  })

  return (
    <>
      <color attach="background" args={['#bcd8ee']} />
      <fog attach="fog" args={['#bcd8ee', 45, 120]} />
      <hemisphereLight ref={sky} args={['#ffffff', '#8a9a7c', 1.5]} />
      <directionalLight ref={sun} position={[14, 22, 16]} intensity={2.6} />
      {FLOORS.slice(0, 4).map((floor, index) => (
        <pointLight
          key={floor.id}
          ref={(light) => (lamps.current[index] = light)}
          position={[0, index * FLOOR_HEIGHT + 2.0, 0.5]}
          color="#ffd9a0"
          distance={11}
          decay={1.6}
        />
      ))}
    </>
  )
}

function Hotspots({ floor, layer }) {
  const [open, setOpen] = useState(null)
  // Close any open note when the tour moves to another floor.
  const [shownFor, setShownFor] = useState(floor)
  if (shownFor !== floor) {
    setShownFor(floor)
    setOpen(null)
  }
  if (floor < 0) return null

  return FLOORS[floor].hotspots.map((spot) => (
    <Html key={spot.title} position={spot.at} center zIndexRange={[5, 0]} portal={layer}>
      <div className={`hotspot${open === spot.title ? ' is-open' : ''}`}>
        <button
          type="button"
          aria-expanded={open === spot.title}
          aria-label={`${spot.title}: show details`}
          onClick={() => setOpen(open === spot.title ? null : spot.title)}
        >
          <span aria-hidden="true">+</span>
        </button>
        {open === spot.title && (
          <p role="status">
            <strong>{spot.title}</strong>
            {spot.text}
          </p>
        )}
      </div>
    </Html>
  ))
}

export default function Scene({ scroll, night, floor, layer }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: CAMERA_PATH[0].position, fov: 52, near: 0.2, far: 200 }}>
      <Rig scroll={scroll} night={night} />
      <Building />
      <Hotspots floor={floor} layer={layer} />
    </Canvas>
  )
}

useGLTF.preload(MODEL_URL)
