# Keyline K60: 3D keyboard store

**Live demo:** https://mruneshb.github.io/Projects/React%20Projects/Keyline%20K60/demo/

A scroll-animated product page for a mechanical keyboard. The keyboard is a real 3D model, rendered live in the browser, that turns, comes apart into its layers and goes back together as you scroll.

Keyline is a made-up brand. Nothing can be bought.

## What it shows

- **Scroll-driven 3D:** the model moves to a new position and angle for every section of the page.
- **Exploded view:** keycaps, switches, plate, circuit board and case separate while each one is explained. Inside are 61 individual switches with stems and pins, a plate with a cut-out for each one, and a circuit board with pads, diodes, LEDs and a USB-C socket.
- **Live colour picker:** change the case, keycap and accent colours on the model.
- **Model built in code:** a Blender Python script generates the keyboard, so it can be rebuilt or changed at any time.
- **Phone layout:** the keyboard keeps the top of the screen and the text moves below it.
- **Reduced motion:** smooth scrolling and text animations switch off when the system asks for less motion.

## Built with

| Part | Tool |
|------|------|
| Page | React 19, Vite |
| 3D | Three.js with React Three Fiber and Drei |
| Scroll animation | GSAP ScrollTrigger, Lenis smooth scrolling |
| Model | Blender 5.3 (Python script), exported as GLB |

## Run it

Needs Node.js 20 or newer.

```
npm install
npm run dev
```

`npm run build` writes the finished site to `dist/`.

## Rebuild the model

Needs Blender 4.2 or newer.

```
blender --background --python blender/build_keyboard.py -- public/keyboard.glb
```

The layout table at the top of the script sets the key widths. The model is about 216 KB (76 KB compressed). It is exported without normals; the site computes them when it loads.

## How it works

| File | Job |
|------|-----|
| `blender/build_keyboard.py` | Generates the model with one named object per layer |
| `src/App.jsx` | Page sections, scroll tracking, colour picker, demo cart |
| `src/Scene.jsx` | 3D canvas, lighting, the pose for each section, the exploded view |
| `src/data.js` | Product text, layers, colour options, specifications |
| `src/styles.css` | Layout and styling |

The page keeps one number, the "section position" (for example 1.4 means 40% of the way from section 1 to section 2). Every frame, the scene blends between the two nearest poses and eases the model towards the result. The exploded view uses its own progress value from a ScrollTrigger on the tall "layers" section.

## Limits

- Tested in a Chromium browser at desktop (1280 × 800) and phone (375 × 812) sizes. Other browsers and real phones have not been tried.
- The JavaScript bundle is about 1.4 MB (406 KB compressed), most of it Three.js.
- The cart is a counter only. There is no checkout.
- There is no fallback for browsers without WebGL.
