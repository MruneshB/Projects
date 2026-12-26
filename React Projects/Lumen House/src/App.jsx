import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { useEffect, useRef, useState } from 'react'
import { LEVELS, STOPS, VILLA } from './data.js'
import Stage from './Stage.jsx'

gsap.registerPlugin(ScrollTrigger)

const today = () => new Date().toISOString().slice(0, 10)

/**
 * Turns the scroll position into a "section number" such as 1.4 (40% of the way from
 * section 1 to section 2). The pictures follow this number.
 */
function sectionProgress(sections) {
  const vh = window.innerHeight
  const mid = window.scrollY + vh / 2
  let previousEnd = null
  for (let i = 0; i < sections.length; i++) {
    const top = sections[i].offsetTop
    const start = top + vh / 2
    const end = Math.max(start, top + sections[i].offsetHeight - vh / 2)
    if (mid < start) return previousEnd === null ? 0 : i - 1 + (mid - previousEnd) / (start - previousEnd)
    if (mid <= end) return i
    previousEnd = end
  }
  return sections.length - 1
}

function BookingDialog({ dialog, onClose }) {
  const [sent, setSent] = useState(null)

  const submit = (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSent({ name: form.get('name'), date: form.get('date'), time: form.get('time') })
  }

  return (
    <dialog
      ref={dialog}
      className="booking"
      aria-labelledby="booking-title"
      onClose={() => {
        setSent(null)
        onClose()
      }}
    >
      <h2 id="booking-title">Book a visit</h2>
      {sent ? (
        <div role="status">
          <p>
            Thanks, {sent.name}. You picked {sent.date}, {sent.time.toLowerCase()}.
          </p>
          <p className="small">This is a demo, so nothing was sent or saved.</p>
          <button type="button" className="button" onClick={() => dialog.current.close()}>
            Close
          </button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <label>
            Your name
            <input name="name" type="text" required autoComplete="name" />
          </label>
          <label>
            Date
            <input name="date" type="date" required min={today()} />
          </label>
          <label>
            Time
            <select name="time" defaultValue="Morning">
              <option>Morning</option>
              <option>Afternoon</option>
              <option>Evening</option>
            </select>
          </label>
          <label>
            Most interested in
            <select name="interest" defaultValue={STOPS[0].title}>
              {STOPS.map((stop) => (
                <option key={stop.id}>{stop.title}</option>
              ))}
            </select>
          </label>
          <div className="actions">
            <button type="submit" className="button">
              Request visit
            </button>
            <button type="button" className="button button-quiet" onClick={() => dialog.current.close()}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </dialog>
  )
}

function Hotspots({ stop, spots }) {
  const [open, setOpen] = useState(null)
  // Close any open note when the tour moves to another stop.
  const [shownFor, setShownFor] = useState(stop)
  if (shownFor !== stop) {
    setShownFor(stop)
    setOpen(null)
  }
  if (stop < 0 || !spots) return null
  const { id, hotspots } = STOPS[stop]

  return Object.entries(hotspots).map(([key, spot]) => {
    const [x, y] = spots[id]?.[key] ?? [-1, -1]
    return (
      <div key={`${id}-${key}`} className={`hotspot${open === key ? ' is-open' : ''}`} data-x={x} data-y={y}>
        <button
          type="button"
          aria-expanded={open === key}
          aria-label={`${spot.title}: show details`}
          onClick={() => setOpen(open === key ? null : key)}
        >
          <span aria-hidden="true">+</span>
        </button>
        {open === key && (
          <p role="status">
            <strong>{spot.title}</strong>
            {spot.text}
          </p>
        )}
      </div>
    )
  })
}

export default function App() {
  const scroll = useRef({ section: 0 })
  const night = useRef(0)
  const page = useRef(null)
  const dialog = useRef(null)
  const smooth = useRef(null)
  const hotspotLayer = useRef(null)
  const [nightValue, setNightValue] = useState(0)
  const [spots, setSpots] = useState(null)
  // "stop" is the nearest section (0 = outside); "arrived" is true once the pictures have settled on it.
  const [tour, setTour] = useState({ stop: 0, arrived: true })

  useEffect(() => {
    let current = true
    fetch('./views/hotspots.json')
      .then((response) => response.json())
      .then((data) => current && setSpots(data))
      .catch(() => {}) // without the file the tour still works, just without hotspots
    return () => {
      current = false
    }
  }, [])

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const sections = [...page.current.querySelectorAll('[data-section]')]

    // Smooth scrolling, driven by GSAP's clock so both stay in step.
    let lenis
    const tick = (time) => lenis.raf(time * 1000)
    if (!reduceMotion) {
      lenis = new Lenis()
      smooth.current = lenis
      lenis.on('scroll', ScrollTrigger.update)
      gsap.ticker.add(tick)
      gsap.ticker.lagSmoothing(0)
    }

    const updateSection = () => {
      const section = sectionProgress(sections)
      scroll.current.section = section
      const stop = Math.round(section)
      const arrived = Math.abs(section - stop) < 0.22
      setTour((now) => (now.stop === stop && now.arrived === arrived ? now : { stop, arrived }))
    }
    gsap.ticker.add(updateSection)

    const context = gsap.context(() => {
      if (reduceMotion) return
      gsap.utils.toArray('[data-reveal]').forEach((element) => {
        gsap.from(element.children, {
          y: 30,
          opacity: 0,
          duration: 0.7,
          stagger: 0.07,
          ease: 'power3.out',
          clearProps: 'transform,opacity', // leave no inline styles behind
          scrollTrigger: { trigger: element, start: 'top 80%' },
        })
      })
    }, page)

    return () => {
      context.revert()
      gsap.ticker.remove(updateSection)
      gsap.ticker.remove(tick)
      lenis?.destroy()
      smooth.current = null
    }
  }, [])

  const goTo = (id) => {
    const element = document.getElementById(id)
    if (smooth.current) smooth.current.scrollTo(element, { duration: 1.6 })
    else element.scrollIntoView()
  }

  const openBooking = () => {
    smooth.current?.stop() // the page stays still while the dialog is open
    dialog.current.showModal()
  }

  const setNight = (value) => {
    night.current = value / 100
    setNightValue(value)
  }

  const currentLevel = tour.stop > 0 ? STOPS[tour.stop - 1].level : null

  return (
    <div ref={page}>
      <div className="stage">
        <Stage scroll={scroll} night={night} layer={hotspotLayer} />
      </div>

      <header className="topbar">
        <a
          className="brand"
          href="#top"
          onClick={(event) => {
            event.preventDefault()
            goTo('top')
          }}
        >
          {VILLA.name}
        </a>
        <span className="demo-tag">Demo</span>
        <label className="daynight">
          <span className="sr-only">Time of day, from afternoon to night</span>
          <span aria-hidden="true">☀</span>
          <input type="range" min="0" max="100" value={nightValue} onChange={(event) => setNight(Number(event.target.value))} />
          <span aria-hidden="true">☾</span>
        </label>
        <button type="button" className="button button-small" onClick={openBooking}>
          Book a visit
        </button>
      </header>

      <nav className="lift" aria-label="Floors">
        {LEVELS.map((level) => (
          <button
            key={level.key}
            type="button"
            className={currentLevel === level.key ? 'is-current' : ''}
            aria-current={currentLevel === level.key ? 'true' : undefined}
            aria-label={`Go to ${level.name}`}
            onClick={() => goTo(STOPS.find((stop) => stop.level === level.key).id)}
          >
            {level.label}
          </button>
        ))}
      </nav>

      <main>
        <section id="top" className="panel" data-section>
          <div className="card" data-reveal>
            <p className="eyebrow">{VILLA.place} · 3D tour</p>
            <h1>{VILLA.name}</h1>
            <p className="lede">Scroll to cross the garden, walk in through the glass doors and look around both floors.</p>
            <div className="actions">
              <button type="button" className="button" onClick={() => goTo(STOPS[0].id)}>
                Start the tour
              </button>
              <button type="button" className="button button-quiet" onClick={openBooking}>
                Book a visit
              </button>
            </div>
            <p className="small">Try the ☀ ☾ slider at the top to change the time of day.</p>
          </div>
        </section>

        {STOPS.map((stop, index) => (
          <section key={stop.id} id={stop.id} className="panel" data-section>
            <div className="card" data-reveal>
              <p className="eyebrow">{LEVELS.find((level) => level.key === stop.level).name}</p>
              <h2>{stop.title}</h2>
              <p>{stop.text}</p>
              <ul className="facts">
                {stop.facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
              <p className="small">Tap a + in the picture for details.</p>
              {index === STOPS.length - 1 && (
                <button type="button" className="button" onClick={openBooking}>
                  Book a visit
                </button>
              )}
            </div>
          </section>
        ))}
      </main>

      {/* Hotspots sit in their own layer above the cards; the stage keeps them pinned to the picture. */}
      <div ref={hotspotLayer} className="hotspot-layer">
        <Hotspots stop={tour.arrived ? tour.stop - 1 : -1} spots={spots} />
      </div>

      <footer>
        <p>{VILLA.name} is a made-up villa. Modelled and rendered in Blender by Mrunesh Babar as a 3D web demo.</p>
      </footer>

      <BookingDialog dialog={dialog} onClose={() => smooth.current?.start()} />
    </div>
  )
}
