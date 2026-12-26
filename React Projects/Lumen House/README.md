# Lumen House: scroll-in villa tour

**Live demo:** https://mruneshb.github.io/Projects/React%20Projects/Lumen%20House/demo/

A scroll-driven tour of a two-storey villa. You cross the garden, walk in through the glass
doors and look around both floors, by day or by night.

**This is a demo.** Lumen House is a made-up villa, and the booking form does not send or save anything.

## How it is made

The villa is modelled in Blender by a Python script, then **ray-traced with Cycles**: real sun
and sky, soft shadows, reflections in the glass, grass blades and leaves. The website does not
draw 3D itself. It plays the rendered pictures as you scroll, which is why it looks like a
render and still runs on any laptop or phone.

- **Fly-in:** 24 frames from the garden to the front door, blended as you scroll.
- **Rooms:** one picture per stop, pushed in slowly and cross-faded to the next.
- **Day and night:** every picture is rendered twice. The slider blends the two sets.
- **Hotspots:** the script works out where each point of interest falls in its picture, so the
  + buttons stay pinned to the right object.

## What you can do

- Scroll through seven stops: garden, living room, kitchen, hall and stairs, bedroom, roof terrace, pool.
- Jump between levels with the lift buttons (1, G, P).
- Slide from afternoon to night.
- Tap the + hotspots for details.
- Fill in the "Book a visit" form (demo only).

## Tools

| Part | Tool |
| --- | --- |
| Model, materials, lighting | Blender 5.3 (Python, Cycles) |
| Page | React 19, Vite 8 |
| Scroll | Lenis, GSAP ScrollTrigger |
| Picture playback | Plain `<canvas>` |

## Run it

```bash
npm install
npm run dev
```

## Rebuild the pictures

All geometry, materials and lights come from `blender/build_villa.py`. Rendering the full set
(60 pictures) takes about an hour on a laptop processor.

```bash
blender --background --python blender/build_villa.py -- site public/views 0 72 1600
```

Quick test stills at low quality:

```bash
blender --background --python blender/build_villa.py -- still renders hero,living 32 800 day,night
```

## Files

| File | What it holds |
| --- | --- |
| `blender/build_villa.py` | The whole villa: walls, glass, furniture, garden, lights, cameras |
| `public/views/day`, `public/views/night` | Rendered pictures |
| `public/views/hotspots.json` | Where each hotspot sits in its picture |
| `src/data.js` | Text for every stop and hotspot |
| `src/Stage.jsx` | Plays and blends the pictures on a canvas |
| `src/App.jsx` | Page layout, scrolling, lift buttons, booking form |

## Limits

- You follow a fixed route. You cannot look around freely, because the views are pre-rendered.
- Between rooms the pictures cross-fade; only the fly-in is a true camera move.
- The pictures total about 9 MB, loaded up front (night pictures load when you first use the slider).
