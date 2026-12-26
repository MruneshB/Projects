# Lumen House: 3D building tour

Scroll through the front door of a four-floor building, ride up the glass atrium one floor at a time, and finish on the roof terrace. Built with React and Three.js; the building is modelled in Blender by a Python script.

Lumen House is a made-up building. This is a demo: the booking form sends nothing and saves nothing.

## What it shows

- **Scroll-driven camera:** the scroll position moves the camera along a route: up the path, through the door, into the lobby, then up through the café, the studio, the apartment and out onto the roof.
- **Day and night:** a slider in the top bar fades the scene from noon to night. The sky, sunlight, room lamps and window glow all follow one number.
- **Room hotspots:** each stop has two + buttons placed in the 3D room. They open a short note and are ordinary buttons, so they work with a keyboard.
- **Lift buttons:** a column of floor buttons (G, 1, 2, 3, R) shows where you are and jumps to any floor.
- **Booking dialog:** a "Book a visit" form in a native dialog, with a confirmation message.
- **Phone layout:** on tall screens the text card moves to the bottom, the lens widens and the picture shifts up.
- **Reduced motion:** smooth scrolling and entrance animations are turned off when the visitor's device asks for less motion.

## Tools

| Tool | Used for |
| --- | --- |
| React 19, Vite | The page and the build |
| Three.js, React Three Fiber, drei | The 3D scene, model loading, hotspots |
| GSAP ScrollTrigger, Lenis | Entrance animations, smooth scrolling |
| Blender 5 (Python) | Generating the building model |

All of them are free and open source. No AI-generated images or video are used.

## Run it

```
npm install
npm run dev
```

`npm run build` makes the production site in `dist`, and `npm run lint` checks the code.

## Rebuild the model

The model is not drawn by hand. `blender/build_building.py` places every wall, desk and plant, so the building can be changed by editing numbers:

```
blender --background --python blender/build_building.py -- public/building.glb
```

The model is about 92 KB and 5,700 triangles. It is exported without normals; the site computes them when it loads.

## Files

| File | What it holds |
| --- | --- |
| `src/data.js` | The floors, their text and hotspots, and the camera route |
| `src/Scene.jsx` | The 3D scene: model, camera, lights, day and night, hotspots |
| `src/App.jsx` | The page: cards, top bar, lift buttons, booking dialog, scroll tracking |
| `src/styles.css` | All styling |
| `blender/build_building.py` | The script that generates `public/building.glb` |

## Limits

- Checked in one Chromium browser at desktop and phone sizes. Not checked in Safari or Firefox, or on a real phone.
- There are no shadows or textures, to keep the site light on basic graphics chips. Surfaces are flat colours.
- The camera passes through the glass of the atrium on its way to the roof.
