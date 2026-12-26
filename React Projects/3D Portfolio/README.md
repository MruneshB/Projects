# 3D scroll-animated portfolio

**Live demo:** https://mruneshb.github.io/Projects/React%20Projects/3D%20Portfolio/demo/

A one-page portfolio for Mrunesh Babar with a live 3D background. A glowing shape travels
across the page as you scroll, changing size, colour and wobble for each section. In the
skills section a ring of skill labels circles it.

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
