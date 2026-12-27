# Wayfare: travel booking demo

**Live demo:** https://mruneshb.github.io/Projects/Front%20End%20Projects/Wayfare/

**Status:** Built

A travel booking website built with plain HTML, CSS and JavaScript. No frameworks, no libraries and no build step.

Wayfare is a demo. No real bookings are made, prices are illustrative and nothing typed into the forms leaves the browser.

## The business problem

A small travel agency's website is often a brochure: a list of places and a phone number. A visitor cannot compare destinations, see a price in their own currency, or put a multi-stop trip together, so they leave or call with questions the site could have answered. Each enquiry then costs staff time before anyone knows whether the trip fits the budget.

## The solution

Wayfare takes a visitor from browsing to a complete booking request on one page:

| The visitor needs to | Wayfare gives them |
|---|---|
| Narrow twelve destinations to a few | Search, region, landscape and budget filters that update as they type |
| Know what a trip costs | A planner with dates and a running total, in their own currency |
| Judge a destination | Pictures and the current weather there |
| Ask for the booking | A three-step form that checks every field, then a downloadable itinerary |

For the agency this means enquiries that arrive complete, with stops, nights, dates and budget already decided. The site is plain files with no server, so it can be hosted for free and loads quickly on a phone.

## How it works

1. `js/data.js` holds the destinations. `js/app.js` draws a card for each from an HTML `<template>`.
2. Every filter change updates one filter state, and the list is redrawn from it.
3. The trip planner keeps its stops in the browser's local storage, so a trip survives a reload. Dates and totals are recalculated from the stops each time.
4. Weather and exchange rates come from two public services. If one cannot be reached, the page falls back to built-in values and carries on.
5. The booking form validates one step at a time and only moves on when the step is correct.

## Features

- **Search and filter:** text search, region chips, landscape, a nightly budget slider and sorting. Results update as you type.
- **Destination details:** a pop-up with a three-view carousel (buttons, dots, arrow keys and swipe) and the current weather at the destination.
- **Trip planner:** add stops, set the nights for each and reorder them. Dates and totals update, and the trip is saved in the browser.
- **Booking form:** three steps with inline validation, a review screen and a downloadable itinerary.
- **Currency switcher:** prices convert using live exchange rates, with built-in rates as a fallback.
- **Light and dark themes:** follows the system setting and remembers a manual choice.
- **Responsive and accessible:** mobile-first layout, keyboard support, visible focus, screen reader labels and reduced-motion support.

## Files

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
