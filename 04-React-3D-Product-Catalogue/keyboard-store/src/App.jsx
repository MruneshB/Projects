import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { Suspense, useEffect, useRef, useState } from 'react'
import { LAYERS, OPTIONS, PRODUCT, SPECS } from './data.js'
import Scene from './Scene.jsx'

gsap.registerPlugin(ScrollTrigger)

const rupees = (amount) => `₹${amount.toLocaleString('en-IN')}`

/**
 * Turns the scroll position into a "section number" such as 1.4 (40% of the way from
 * section 1 to section 2). A section taller than the screen holds its number while
 * the reader scrolls through it.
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

function Swatches({ label, group, value, onChange }) {
  return (
    <fieldset className="swatches">
      <legend>
        {label}: <strong>{OPTIONS[group].find((o) => o.colour === value).name}</strong>
      </legend>
      {OPTIONS[group].map((option) => (
        <button
          key={option.name}
          type="button"
          className="swatch"
          style={{ '--swatch': option.colour }}
          aria-label={option.name}
          aria-pressed={option.colour === value}
          onClick={() => onChange(option.colour)}
        />
      ))}
    </fieldset>
  )
}

export default function App() {
  const scroll = useRef({ section: 0, explode: 0 })
  const page = useRef(null)
  const [activeLayer, setActiveLayer] = useState(-1)
  const [colours, setColours] = useState({
    case: OPTIONS.case[0].colour,
    keycaps: OPTIONS.keycaps[0].colour,
    accent: OPTIONS.accent[0].colour,
  })
  const [cart, setCart] = useState(0)

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const sections = [...page.current.querySelectorAll('[data-section]')]

    // Smooth scrolling, driven by GSAP's clock so both stay in step.
    let lenis
    const tick = (time) => lenis.raf(time * 1000)
    if (!reduceMotion) {
      lenis = new Lenis()
      lenis.on('scroll', ScrollTrigger.update)
      gsap.ticker.add(tick)
      gsap.ticker.lagSmoothing(0)
    }

    const updateSection = () => {
      scroll.current.section = sectionProgress(sections)
    }
    gsap.ticker.add(updateSection)

    const context = gsap.context(() => {
      // The exploded view: parts move apart, hold while each layer is explained, then close.
      ScrollTrigger.create({
        trigger: '#layers',
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: ({ progress }) => {
          const open = gsap.utils.clamp(0, 1, progress / 0.15)
          const close = gsap.utils.clamp(0, 1, (1 - progress) / 0.12)
          scroll.current.explode = Math.min(open, close)
          const step = Math.floor(((progress - 0.15) / 0.73) * LAYERS.length)
          setActiveLayer(progress < 0.15 || progress > 0.88 ? -1 : gsap.utils.clamp(0, LAYERS.length - 1, step))
        },
        onLeave: () => setActiveLayer(-1),
        onLeaveBack: () => setActiveLayer(-1),
      })

      if (!reduceMotion) {
        gsap.utils.toArray('[data-reveal]').forEach((element) => {
          gsap.from(element.children, {
            y: 40,
            opacity: 0,
            duration: 0.8,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'transform,opacity', // leave no inline styles behind
            scrollTrigger: { trigger: element, start: 'top 75%' },
          })
        })
      }
    }, page)

    return () => {
      context.revert()
      gsap.ticker.remove(updateSection)
      gsap.ticker.remove(tick)
      lenis?.destroy()
    }
  }, [])

  const setColour = (group) => (colour) => setColours((current) => ({ ...current, [group]: colour }))

  return (
    <div ref={page}>
      <div className="stage" aria-hidden="true">
        <Suspense fallback={null}>
          <Scene scroll={scroll} colours={colours} />
        </Suspense>
      </div>

      <header className="topbar">
        <a className="brand" href="#top">
          Keyline
        </a>
        <span className="demo-tag">Demo store</span>
        <a className="cart" href="#buy">
          Cart <span className="cart-count">{cart}</span>
        </a>
      </header>

      <main>
        <section id="top" className="panel panel-left" data-section>
          <div className="copy" data-reveal>
            <p className="eyebrow">Mechanical keyboard</p>
            <h1>{PRODUCT.name}</h1>
            <p className="lede">Sixty percent of the size. All of the feel. Scroll to take it apart.</p>
            <a className="button" href="#buy">
              Buy for {rupees(PRODUCT.price)}
            </a>
          </div>
          <p className="scroll-hint" aria-hidden="true">
            Scroll ↓
          </p>
        </section>

        <section id="layers" className="layers" data-section>
          <div className="layers-pin">
            <div className="copy">
              <p className="eyebrow">Inside</p>
              <h2>Five layers, one feel</h2>
              <ol className="layer-list">
                {LAYERS.map((layer, index) => (
                  <li key={layer.part} className={index === activeLayer ? 'is-active' : ''}>
                    <h3>{layer.title}</h3>
                    <p>{layer.text}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section id="configure" className="panel panel-right" data-section>
          <div className="copy" data-reveal>
            <p className="eyebrow">Configure</p>
            <h2>Make it yours</h2>
            <p>Pick the colours. The keyboard updates as you choose.</p>
            <Swatches label="Case" group="case" value={colours.case} onChange={setColour('case')} />
            <Swatches label="Keycaps" group="keycaps" value={colours.keycaps} onChange={setColour('keycaps')} />
            <Swatches label="Accent keys" group="accent" value={colours.accent} onChange={setColour('accent')} />
          </div>
        </section>

        <section id="specs" className="panel panel-left" data-section>
          <div className="copy" data-reveal>
            <p className="eyebrow">Specifications</p>
            <h2>The details</h2>
            <dl className="specs">
              {SPECS.map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="buy" className="panel panel-bottom" data-section>
          <div className="copy" data-reveal>
            <h2>
              {PRODUCT.name} <span className="price">{rupees(PRODUCT.price)}</span>
            </h2>
            <button className="button" type="button" onClick={() => setCart((count) => count + 1)}>
              Add to cart
            </button>
            <p className="note" role="status">
              {cart > 0 ? `${cart} in cart. This is a demo, so nothing is charged or shipped.` : 'Free shipping across India.'}
            </p>
          </div>
        </section>
      </main>

      <footer className="footer">Keyline is a made-up brand. Built by Mrunesh Babar as a 3D web demo.</footer>
    </div>
  )
}
