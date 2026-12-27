# 3D scroll-animated portfolio

**Live demo:** https://mruneshb.github.io/Projects/React%20Projects/3D%20Portfolio/demo/

A one-page portfolio for Mrunesh Babar with a live 3D background. A glowing shape travels
across the page as you scroll, changing size, colour and wobble for each section. In the
skills section a ring of skill labels circles it.

## The business problem

A developer's portfolio usually reads like a list, and a visitor decides within seconds whether to keep reading. A front-end developer also has to show the skill, not only state it. Heavy 3D pages can do that, but they load slowly and often break on phones.

## The solution

The page is the proof of the skill it describes:

- **It holds attention.** A 3D shape travels with the reader and changes for each section, so scrolling feels like progress.
- **It stays light.** Everything in the scene is generated in code. There are no model or image files to download.
- **It works for everyone.** There is a phone layout, and motion switches off for people who ask their device for less of it.

## How it works

1. A fixed 3D canvas sits behind the page content.
2. Each section has a pose for the shape: position, size, colour and wobble.
3. GSAP ScrollTrigger reports how far the reader has scrolled, and the shape is blended between the two nearest poses.
4. Lenis smooths the scrolling so the motion follows the reader's hand.

## What it shows

- **3D that follows the scroll:** one pose per section, blended smoothly between them.
- **Skill orbit:** twelve labels drawn on the fly and set circling the shape.
- **Text motion:** headings slide up word by word, cards fade in as they arrive.
- **Pointer effects:** cards have a soft light that follows the pointer; project cards tilt towards it.
- **Phone layout:** the shape moves to the top and the text sits beneath it.
- **Reduced motion:** smooth scrolling and entrance animations switch off if the device asks for less motion.

## Tools

| Part | Tool |
| --- | --- |
| Page | React 19, Vite 8 |
| 3D | Three.js with React Three Fiber and Drei |
| Scroll and motion | Lenis, GSAP ScrollTrigger |

Everything in the 3D scene is generated in code. There are no model or image files to download.

## Run it

```bash
npm install
npm run dev
```

## Files

| File | What it holds |
| --- | --- |
| `src/data.js` | All the text: profile, experience, skills, projects, certifications |
| `src/Scene.jsx` | The 3D background and its pose for each section |
| `src/App.jsx` | Page layout, scrolling and animations |
| `src/styles.css` | Styling |

## Limits

- The 3D scene needs WebGL. Without it the text still reads, on a plain dark background.
- Checked in a Chromium browser at desktop and phone sizes only.
