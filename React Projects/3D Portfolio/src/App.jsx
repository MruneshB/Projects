import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { Suspense, useEffect, useRef, useState } from 'react'
import { ABOUT, AT_WORK, CERTIFICATIONS, EDUCATION, EXPERIENCE, PROFILE, PROJECTS, SECTIONS, SKILLS } from './data.js'
import Scene from './Scene.jsx'

gsap.registerPlugin(ScrollTrigger)

/**
 * Turns the scroll position into a "section number" such as 1.4 (40% of the way from
 * section 1 to section 2). The 3D scene follows this number.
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

/** A heading whose words slide up one after another when it scrolls into view. */
function Split({ as: Tag = 'h2', text, className = '' }) {
  return (
    <Tag className={`split ${className}`} aria-label={text} data-split>
      {text.split(' ').map((word, i) => (
        <span key={`${word}-${i}`} className="split-word" aria-hidden="true">
          <span>{word}</span>
        </span>
      ))}
    </Tag>
  )
}

/** A card with a soft light that follows the pointer; with "tilt" it also leans towards it. */
function GlowCard({ as: Tag = 'div', tilt = false, className = '', children, ...rest }) {
  const move = (event) => {
    const card = event.currentTarget
    const box = card.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width
    const y = (event.clientY - box.top) / box.height
    card.style.setProperty('--mx', `${x * 100}%`)
    card.style.setProperty('--my', `${y * 100}%`)
    if (tilt && event.pointerType === 'mouse') {
      card.style.setProperty('--ry', `${(x - 0.5) * 10}deg`)
      card.style.setProperty('--rx', `${(0.5 - y) * 10}deg`)
    }
  }
  const leave = (event) => {
    event.currentTarget.style.setProperty('--rx', '0deg')
    event.currentTarget.style.setProperty('--ry', '0deg')
  }
  return (
    <Tag className={`glow-card ${className}`} onPointerMove={move} onPointerLeave={leave} {...rest}>
      {children}
    </Tag>
  )
}

export default function App() {
  const scroll = useRef({ section: 0 })
  const page = useRef(null)
  const bar = useRef(null)
  const smooth = useRef(null)
  const [current, setCurrent] = useState(0)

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

    const update = () => {
      const section = sectionProgress(sections)
      scroll.current.section = section
      const nearest = Math.round(section)
      setCurrent((now) => (now === nearest ? now : nearest))
      const room = document.documentElement.scrollHeight - window.innerHeight
      bar.current.style.transform = `scaleX(${room > 0 ? Math.min(window.scrollY / room, 1) : 0})`
    }
    gsap.ticker.add(update)

    const context = gsap.context(() => {
      if (reduceMotion) return
      gsap.utils.toArray('[data-split]').forEach((heading) => {
        gsap.from(heading.querySelectorAll('.split-word > span'), {
          yPercent: 115,
          duration: 0.8,
          stagger: 0.06,
          ease: 'power4.out',
          clearProps: 'transform',
          scrollTrigger: { trigger: heading, start: 'top 88%' },
        })
      })
      gsap.utils.toArray('[data-reveal]').forEach((element) => {
        gsap.from(element.children, {
          y: 34,
          opacity: 0,
          duration: 0.7,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity', // leave no inline styles behind
          scrollTrigger: { trigger: element, start: 'top 85%' },
        })
      })
    }, page)

    return () => {
      context.revert()
      gsap.ticker.remove(update)
      gsap.ticker.remove(tick)
      lenis?.destroy()
      smooth.current = null
    }
  }, [])

  const goTo = (event, id) => {
    event.preventDefault()
    const element = document.getElementById(id)
    if (smooth.current) smooth.current.scrollTo(element, { duration: 1.4 })
    else element.scrollIntoView()
    element.focus({ preventScroll: true })
  }

  return (
    <div ref={page}>
      <div className="stage" aria-hidden="true">
        <Suspense fallback={null}>
          <Scene scroll={scroll} />
        </Suspense>
      </div>
      <div ref={bar} className="progress" aria-hidden="true" />

      <header className="topbar">
        <a className="brand" href="#top" onClick={(event) => goTo(event, 'top')} aria-label="Mrunesh Babar, back to top">
          MB<span>.</span>
        </a>
        <nav aria-label="Sections">
          {SECTIONS.slice(1).map((section, i) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className={current === i + 1 ? 'is-current' : ''}
              aria-current={current === i + 1 ? 'true' : undefined}
              onClick={(event) => goTo(event, section.id)}
            >
              {section.label}
            </a>
          ))}
        </nav>
      </header>

      <main>
        <section id="top" className="panel hero" data-section tabIndex={-1}>
          <div data-reveal>
            <p className="eyebrow">{PROFILE.role}</p>
            <Split as="h1" text={PROFILE.name} />
            <p className="tagline">{PROFILE.tagline}</p>
            <p className="lede">{PROFILE.intro}</p>
            <div className="actions">
              <a className="button" href="#projects" onClick={(event) => goTo(event, 'projects')}>
                See my projects
              </a>
              <a className="button button-quiet" href={PROFILE.github} target="_blank" rel="noreferrer">
                GitHub ↗
              </a>
            </div>
          </div>
          <p className="scroll-hint" aria-hidden="true">
            Scroll ↓
          </p>
        </section>

        <section id="about" className="panel panel-right" data-section tabIndex={-1}>
          <div className="column">
            <p className="eyebrow">01 · About</p>
            <Split text="Understand the process, then build the tool." />
            <div data-reveal>
              {ABOUT.text.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              <ul className="chips">
                {ABOUT.focus.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="experience" className="panel" data-section tabIndex={-1}>
          <div className="column">
            <p className="eyebrow">02 · Experience</p>
            <Split text="Where I have worked." />
            <ol className="timeline" data-reveal>
              {EXPERIENCE.map((job) => (
                <li key={job.place}>
                  <GlowCard>
                    <p className="dates">{job.dates}</p>
                    <h3>
                      {job.role} <span>· {job.place}</span>
                    </h3>
                    <ul>
                      {job.points.map((point) => (
                        <li key={point}>{point}</li>
                      ))}
                    </ul>
                  </GlowCard>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="skills" className="panel" data-section tabIndex={-1}>
          <div className="column">
            <p className="eyebrow">03 · Skills</p>
            <Split text="The tools I reach for." />
            <div data-reveal>
              {SKILLS.map((set) => (
                <div key={set.group} className="skill-set">
                  <h3>{set.group}</h3>
                  <ul className="chips">
                    {set.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="projects" className="panel panel-right panel-wide" data-section tabIndex={-1}>
          <div className="column">
            <p className="eyebrow">04 · Projects</p>
            <Split text="Things I have built." />
            <ul className="projects" data-reveal>
              {PROJECTS.map((project) => (
                <li key={project.title}>
                  <GlowCard as="a" tilt className="project" href={project.link} target="_blank" rel="noreferrer">
                    <p className="kind">{project.kind}</p>
                    <h3>
                      {project.title} <span aria-hidden="true">↗</span>
                    </h3>
                    <p>{project.text}</p>
                    <p className="tags">{project.tags.join(' · ')}</p>
                  </GlowCard>
                </li>
              ))}
            </ul>
            <h3 className="subhead">At work</h3>
            <ul className="at-work" data-reveal>
              {AT_WORK.map((item) => (
                <li key={item.title}>
                  <strong>{item.title}</strong>
                  {item.text}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="credentials" className="panel" data-section tabIndex={-1}>
          <div className="column">
            <p className="eyebrow">05 · Credentials</p>
            <Split text="Certified and still learning." />
            <ul className="certs" data-reveal>
              {CERTIFICATIONS.map((item) => (
                <li key={item.name}>
                  <span>{item.name}</span>
                  <span className="detail">{item.detail}</span>
                </li>
              ))}
            </ul>
            <GlowCard className="education">
              <p className="dates">{EDUCATION.dates}</p>
              <h3>{EDUCATION.degree}</h3>
              <p>{EDUCATION.place}</p>
            </GlowCard>
          </div>
        </section>

        <section id="contact" className="panel contact" data-section tabIndex={-1}>
          <div data-reveal>
            <p className="eyebrow">Have a project or opportunity?</p>
            <Split text="Let’s connect." className="big" />
            <a className="mail" href={`mailto:${PROFILE.email}`}>
              {PROFILE.email}
            </a>
            <div className="actions">
              <a className="button" href={PROFILE.linkedin} target="_blank" rel="noreferrer">
                LinkedIn ↗
              </a>
              <a className="button button-quiet" href={PROFILE.github} target="_blank" rel="noreferrer">
                GitHub ↗
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <p>© 2026 {PROFILE.name} · Built with React, Three.js and GSAP</p>
      </footer>
    </div>
  )
}
