import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { Suspense, useEffect, useRef, useState } from 'react'
import { BUILDING, FLOORS } from './data.js'
import Scene from './Scene.jsx'

gsap.registerPlugin(ScrollTrigger)

const today = () => new Date().toISOString().slice(0, 10)

/**
 * Turns the scroll position into a "section number" such as 1.4 (40% of the way from
 * section 1 to section 2). The 3D camera follows this number along its route.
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
            <select name="interest" defaultValue={FLOORS[3].title}>
              {FLOORS.map((floor) => (
                <option key={floor.id}>{floor.title}</option>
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

export default function App() {
  const scroll = useRef({ section: 0 })
  const night = useRef(0)
  const page = useRef(null)
  const dialog = useRef(null)
  const smooth = useRef(null)
  const hotspotLayer = useRef(null)
  const [nightValue, setNightValue] = useState(0)
  // "stop" is the nearest section (0 = outside); "arrived" is true once the camera is close to it.
  const [tour, setTour] = useState({ stop: 0, arrived: true })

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
      setTour((current) => (current.stop === stop && current.arrived === arrived ? current : { stop, arrived }))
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

  return (
    <div ref={page} className={nightValue > 50 ? 'is-night' : ''}>
      <div className="stage">
        <Suspense fallback={<p className="loading">Loading the building…</p>}>
          <Scene scroll={scroll} night={night} floor={tour.arrived ? tour.stop - 1 : -1} layer={hotspotLayer} />
        </Suspense>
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
          {BUILDING.name}
        </a>
        <span className="demo-tag">Demo</span>
        <label className="daynight">
          <span className="sr-only">Time of day, from noon to night</span>
          <span aria-hidden="true">☀</span>
          <input type="range" min="0" max="100" value={nightValue} onChange={(event) => setNight(Number(event.target.value))} />
          <span aria-hidden="true">☾</span>
        </label>
        <button type="button" className="button button-small" onClick={openBooking}>
          Book a visit
        </button>
      </header>

      <nav className="lift" aria-label="Floors">
        {[...FLOORS].reverse().map((floor) => {
          const index = FLOORS.indexOf(floor) + 1
          return (
            <button
              key={floor.id}
              type="button"
              className={tour.stop === index ? 'is-current' : ''}
              aria-current={tour.stop === index ? 'true' : undefined}
              aria-label={`Go to ${floor.level}: ${floor.title}`}
              onClick={() => goTo(floor.id)}
            >
              {floor.lift}
            </button>
          )
        })}
      </nav>

      <main>
        <section id="top" className="panel" data-section>
          <div className="card" data-reveal>
            <p className="eyebrow">{BUILDING.place} · 3D tour</p>
            <h1>{BUILDING.name}</h1>
            <p className="lede">Scroll to walk through the front door, then ride up through four floors to the roof.</p>
            <div className="actions">
              <button type="button" className="button" onClick={() => goTo(FLOORS[0].id)}>
                Start the tour
              </button>
              <button type="button" className="button button-quiet" onClick={openBooking}>
                Book a visit
              </button>
            </div>
            <p className="small">Try the ☀ ☾ slider at the top to change the time of day.</p>
          </div>
        </section>

        {FLOORS.map((floor, index) => (
          <section key={floor.id} id={floor.id} className="panel" data-section>
            <div className="card" data-reveal>
              <p className="eyebrow">{floor.level}</p>
              <h2>{floor.title}</h2>
              <p>{floor.text}</p>
              <ul className="facts">
                {floor.facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
              <p className="small">Tap a + in the room for details.</p>
              {index === FLOORS.length - 1 && (
                <button type="button" className="button" onClick={openBooking}>
                  Book a visit
                </button>
              )}
            </div>
          </section>
        ))}
      </main>

      {/* The 3D hotspots are drawn into this layer, so their notes sit above the cards. */}
      <div ref={hotspotLayer} className="hotspot-layer" />

      <footer>
        <p>
          {BUILDING.name} is a made-up building. Built by Mrunesh Babar as a 3D web demo.
        </p>
      </footer>

      <BookingDialog dialog={dialog} onClose={() => smooth.current?.start()} />
    </div>
  )
}
