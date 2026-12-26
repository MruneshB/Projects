import { useEffect, useRef, useState } from 'react'
import { FLY_FRAMES, STOPS } from './data.js'

const FOLDER = './views'
const FLY_END = 0.82 // share of the first scroll section spent flying to the door
const flyName = (i) => `fly-${String(i).padStart(2, '0')}`
const ALL_NAMES = [...Array.from({ length: FLY_FRAMES }, (_, i) => flyName(i)), ...STOPS.map((stop) => stop.id)]

const clamp = (value, low, high) => Math.min(Math.max(value, low), high)
const smooth = (value) => {
  const t = clamp(value, 0, 1)
  return t * t * (3 - 2 * t)
}
/** Each room picture is pushed in slowly while you scroll past it, like a camera moving forward. */
const zoomFor = (distance) => 1.03 + 0.09 * Math.max(distance, -1 / 3)
const loaded = (image) => image && image.complete && image.naturalWidth > 0

/**
 * Which pictures to show for a scroll position, bottom layer first. "section" is 0 on the
 * opening screen, 1 at the first stop, 2 at the second and so on.
 */
function layersAt(section) {
  const last = STOPS.length
  const s = clamp(section, 0, last)
  if (s < 1) {
    const frame = Math.min(s / FLY_END, 1) * (FLY_FRAMES - 1)
    const index = Math.floor(frame)
    const layers = [{ name: flyName(index), zoom: 1, alpha: 1 }]
    if (frame - index > 0.001) layers.push({ name: flyName(index + 1), zoom: 1, alpha: frame - index })
    const arriving = smooth((s - FLY_END) / (1 - FLY_END))
    if (arriving > 0) layers.push({ name: STOPS[0].id, zoom: zoomFor(s - 1), alpha: arriving })
    return layers
  }
  const stop = Math.min(Math.floor(s), last)
  const past = s - stop
  const layers = [{ name: STOPS[stop - 1].id, zoom: zoomFor(past), alpha: 1 }]
  const fade = smooth((past - 0.3) / 0.4)
  if (stop < last && fade > 0) layers.push({ name: STOPS[stop].id, zoom: zoomFor(past - 1), alpha: fade })
  return layers
}

/** Draws a picture so that it covers a w x h area, centred, like CSS "object-fit: cover". */
function paint(context, image, w, h, zoom, alpha) {
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight) * zoom
  const dw = image.naturalWidth * scale
  const dh = image.naturalHeight * scale
  context.globalAlpha = alpha
  context.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh)
}

/**
 * The fixed picture behind the page. It plays the Blender renders as you scroll, blends the
 * day and night sets, and keeps the hotspot buttons (children of "layer") pinned to their spots.
 */
export default function Stage({ scroll, night, layer }) {
  const canvas = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const context = canvas.current.getContext('2d')
    const buffer = document.createElement('canvas')
    const bufferContext = buffer.getContext('2d')
    const images = { day: {}, night: {} }
    let dirty = true
    let frame = 0
    let drawn = { section: -1, night: -1 }
    let area = { w: 1, h: 1, ratio: 1 } // the part of the screen the picture covers, in CSS pixels

    const load = (mode) => {
      for (const name of ALL_NAMES) {
        const image = new Image()
        image.decoding = 'async'
        image.onload = () => {
          dirty = true
          if (mode === 'day' && name === flyName(0)) setReady(true)
        }
        image.src = `${FOLDER}/${mode}/${name}.jpg`
        images[mode][name] = image
      }
    }
    load('day')
    let nightRequested = false

    const resize = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
      // On tall screens the picture takes the top of the screen and the text sits below it.
      area = { w, h: w < h ? Math.round(h * 0.62) : h, ratio }
      canvas.current.width = Math.round(w * ratio)
      canvas.current.height = Math.round(area.h * ratio)
      canvas.current.style.height = `${area.h}px`
      buffer.width = canvas.current.width
      buffer.height = canvas.current.height
      dirty = true
    }
    resize()
    window.addEventListener('resize', resize)

    const placeHotspots = (section) => {
      if (!layer.current) return
      const stop = Math.round(section)
      const zoom = zoomFor(section - stop)
      const scale = Math.max(area.w / 16, area.h / 9) * zoom
      for (const element of layer.current.children) {
        const x = area.w / 2 + (Number(element.dataset.x) - 0.5) * 16 * scale
        const y = area.h / 2 + (Number(element.dataset.y) - 0.5) * 9 * scale
        const inside = x > 24 && x < area.w - 24 && y > 70 && y < area.h - 24
        element.style.left = `${x}px`
        element.style.top = `${y}px`
        element.style.visibility = inside ? 'visible' : 'hidden'
      }
    }

    const tick = () => {
      frame = requestAnimationFrame(tick)
      const section = scroll.current.section
      const dark = night.current
      if (dark > 0 && !nightRequested) {
        nightRequested = true
        load('night') // the night pictures are only fetched once someone asks for them
      }
      placeHotspots(section)
      if (!dirty && section === drawn.section && dark === drawn.night) return
      dirty = false
      drawn = { section, night: dark }
      const { width, height } = canvas.current
      for (const { name, zoom, alpha } of layersAt(section)) {
        if (!loaded(images.day[name])) continue
        paint(bufferContext, images.day[name], width, height, zoom, 1)
        if (dark > 0.01 && loaded(images.night[name])) paint(bufferContext, images.night[name], width, height, zoom, dark)
        context.globalAlpha = alpha
        context.drawImage(buffer, 0, 0)
      }
    }
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [scroll, night, layer])

  return (
    <>
      <canvas ref={canvas} role="img" aria-label="Rendered views of the villa, changing as you scroll" />
      {!ready && <p className="loading">Loading the villa…</p>}
    </>
  )
}
