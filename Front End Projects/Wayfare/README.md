# Wayfare: travel booking demo

**Live demo:** https://mruneshb.github.io/Projects/Front%20End%20Projects/Wayfare/

**Status:** Built

A travel booking website built with plain HTML, CSS and JavaScript. No frameworks, no libraries and no build step.

Wayfare is a demo. No real bookings are made, prices are illustrative and nothing typed into the forms leaves the browser.

## Features

- **Search and filter:** text search, region chips, landscape, a nightly budget slider and sorting. Results update as you type.
- **Destination details:** a pop-up with a three-view carousel (buttons, dots, arrow keys and swipe) and the current weather at the destination.
- **Trip planner:** add stops, set the nights for each and reorder them. Dates and totals update, and the trip is saved in the browser.
- **Booking form:** three steps with inline validation, a review screen and a downloadable itinerary.
- **Currency switcher:** prices convert using live exchange rates, with built-in rates as a fallback.
- **Light and dark themes:** follows the system setting and remembers a manual choice.
- **Responsive and accessible:** mobile-first layout, keyboard support, visible focus, screen reader labels and reduced-motion support.

## How it is built

| File | Purpose |
|------|---------|
| `index.html` | Semantic page structure, native `<dialog>` pop-ups and a `<template>` for destination cards |
| `css/styles.css` | Custom properties for theming, Grid and Flexbox layouts, animations |
| `js/data.js` | The twelve destinations |
| `js/scenes.js` | Draws every destination picture as SVG in code, so the site has no image files |
| `js/app.js` | Filtering, the planner, the carousel, the booking form and the data requests |

## Run it

Open `index.html` in a browser. Weather and exchange rates need an internet connection.

## Data sources

- Weather: [Open-Meteo](https://open-meteo.com/)
- Exchange rates: [Frankfurter](https://frankfurter.dev/)
