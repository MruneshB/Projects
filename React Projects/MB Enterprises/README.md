# M B Enterprises: garment job work website

**Live website:** https://mb-enterprises.pages.dev/

A one-page business website for M B Enterprises, a garment job-work (CMT, cut-make-trim) unit in Wadala East, Mumbai. Clients supply the fabric; the unit cuts, stitches, finishes, tags and packs.

**This is a real business site, not a demo.** The details on the page belong to the business.

## The business problem

A job-work unit does not sell garments to the public. It sells its stitching capacity to brands, boutiques and exporters, and most such units can only be found through directory listings or word of mouth. A buyer who hears the name has nowhere to check what the unit makes, which fabrics it handles, what machines it has, or how to reach it.

## The solution

One page that answers a buyer's questions in the order they ask them, and ends in a way to send an enquiry:

- **What the unit does:** services from pattern making to tagging and packaging.
- **What it makes:** the garments and fabrics it handles regularly.
- **Whether it is equipped:** machinery, floor area and years in business.
- **How an order runs:** four steps from enquiry to finished goods.
- **How to get in touch:** phone, WhatsApp, email, a map link and a short enquiry form.

## How the website works

- **One page, no logins.** The menu links scroll to sections of the same page.
- **Three languages.** The switch in the header changes the whole page between English, Hindi and Marathi without reloading. The choice is remembered in the visitor's own browser.
- **Enquiry form.** Filling in the form and pressing send opens WhatsApp with the message already written, in the language the visitor chose. The owner receives it as a normal WhatsApp message.
- **Nothing is stored.** There is no database, no server-side code and no visitor tracking. The form does not send data to the website.
- **Works on phones.** The layout adapts to phone, tablet and desktop widths, and the menu collapses into a button on smaller screens.

## How it is built

**Plain HTML, CSS and JavaScript. No React, no framework and no build step.** It sits in the `React Projects` folder so that a future React version can be built alongside it.

| Part | What is used |
|------|--------------|
| Structure | One HTML file, [`site/index.html`](./site/index.html) |
| Styling | CSS written inside the same file, using CSS variables, grid and flexbox |
| Behaviour | A small amount of plain JavaScript inside the same file: the mobile menu, the language switch and the WhatsApp form |
| Icons | Inline SVG, so there are no image files to load |
| Font | Poppins from Google Fonts, which covers both Latin and Devanagari script |
| Libraries | None |

### How the language switch works

The page is written in English. A list named `T`, near the bottom of the file, maps each English sentence to its Hindi and Marathi versions. When the page loads, the script records every piece of text on it. Choosing a language replaces each piece with its entry from the list; choosing English puts the original back.

If English text on the page is edited, the matching key in `T` must be updated too. Otherwise that line stays in English in all three languages.

## Hosting

The site is hosted on Cloudflare Pages (free plan), connected to this repository.

- Branch: `main`
- Build command: none
- Output directory: `React Projects/MB Enterprises/site`

Every push to `main` publishes the new version automatically. The same folder is also served by GitHub Pages as part of this repository.

## Run it locally

Open `site/index.html` in a browser. No installation is needed.

## To do

- Add photos of the unit, machines and finished garments.
- Confirm the minimum order quantity and timelines shown on the page with the owner.
