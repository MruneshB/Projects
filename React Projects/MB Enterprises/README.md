# M B Enterprises: garment job work website

A one-page business website for M B Enterprises, a garment job-work (CMT, cut-make-trim) unit in Wadala East, Mumbai. Clients supply the fabric; the unit cuts, stitches, finishes, tags and packs.

**This is a real business site, not a demo.** The details on the page belong to the business.

## What the page has

- Services, garments and fabrics handled, machinery, a four-step process and an About section.
- A language switch: English, Hindi and Marathi. The choice is remembered in the visitor's browser.
- Contact by phone, WhatsApp, email and a map link.
- A short enquiry form that opens WhatsApp with the message already written. Nothing is sent to or stored on a server.

## How it is built

Plain HTML, CSS and JavaScript in a single file, [`site/index.html`](./site/index.html). There is no build step and no backend, so it can be hosted on any static host.

- **Translations** live in one list (`T`) near the bottom of the file, keyed by the English text. If the English text on the page changes, update the matching key, otherwise that line stays in English.
- **Hosting:** deploy the `site` folder as it is (build command: none).

## To do

- Add photos of the unit, machines and finished garments.
- Confirm the minimum order quantity and timelines shown on the page with the owner.
