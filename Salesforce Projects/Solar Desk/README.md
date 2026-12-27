# Solar Desk

A Salesforce design for a rooftop solar installer. Sales Cloud wins the deal, Service Cloud looks after the system, Lightning Web Components are the screens, and an Agentforce agent answers customers.

**[Open the live demo](https://mruneshb.github.io/Projects/Salesforce%20Projects/Solar%20Desk/demo/)** · **[Read the guide](https://mruneshb.github.io/Projects/Salesforce%20Projects/Solar%20Desk/demo/guide.html)**

![Quote builder](docs/quote-builder.png)

## What is built, and what is described

| Part | Status |
| --- | --- |
| Lightning Web Components | Built. The live demo runs the same component folders a Salesforce org would receive. |
| Objects, Apex, flows, service setup | Described in the [guide](https://mruneshb.github.io/Projects/Salesforce%20Projects/Solar%20Desk/demo/guide.html). Not built. |
| Agentforce agent | Described in the guide. The demo has a stand-in that uses keyword rules, not a language model. |

Nothing has been deployed to a Salesforce org. Every person and figure in the demo is invented, and the tariff, tax and subsidy rates are sample assumptions.

## The journey

`Lead → Opportunity → Quote → Installation → Warranty → Case`

One customer record travels from first enquiry to after-sales support. Try it in the demo:

1. **Quote builder.** Pick an opportunity, change the system size, panels, inverter and battery, and watch the price and payback change. Save the quote, then mark it as won.
2. **Installations.** The won quote is now an installation at the first stage. Complete stages until it goes live, which starts the warranty.
3. **Cases.** Open a case, read its history, add a comment or resolve it. Each case has a response clock set by its priority.
4. **Assistant.** Ask where an installation stands, check a warranty, or book a service visit. A booked visit appears in the Cases queue.

| Installations | Cases | Assistant |
| --- | --- | --- |
| ![Installations](docs/installations.png) | ![Cases](docs/cases.png) | ![Assistant](docs/assistant.png) |

## Components

| Component | Cloud | What it does | Apex it calls |
| --- | --- | --- | --- |
| `quoteBuilder` | Sales | Configure and price a system, save a quote, win the deal | `QuoteController` |
| `installationTracker` | Sales to Service | Installations by stage, complete a stage | `InstallationController` |
| `stagePath` | | Child component: a read-only path of stages | |
| `caseTimeline` | Service | Queue, response clock, warranty position, history | `CaseController` |
| `agentPanel` | Agentforce | Demo stand-in for the agent and its three actions | `AgentActions` |
| `solarDeskApp` | | Demo page that holds the four screens in tabs | |
| `solarPricing`, `solarFormat` | | Shared modules: pricing rules and formatting | |

What the components show:

- Imperative Apex calls with loading, error and success states
- Parent to child data with `@api`, child to parent with custom events
- Shared service modules imported across components
- Derived state in getters, with no logic in templates
- Lightning Design System markup, responsive down to phone width
- Cleanup of timers in `disconnectedCallback`

## How the demo runs without Salesforce

The open-source LWC compiler builds `force-app/main/default/lwc` into a static page. Two things a browser does not have are swapped at build time in [rollup.config.js](rollup.config.js):

| Import in the components | In the demo |
| --- | --- |
| `@salesforce/apex/<Class>.<method>` | [demo-src/mocks/server.js](demo-src/mocks/server.js): sample records in memory |
| `lightning/platformShowToastEvent` | [demo-src/mocks/toast.js](demo-src/mocks/toast.js): the page shows the toast |

The component code has no demo-only branches. Reloading the page resets the data.

## Run it

```
npm install
npm run build
```

Then serve the `demo` folder with any static file server. `npm run watch` rebuilds on every change.

To use the components in an org, the objects, Apex classes and flows in the guide have to be created first, with the method names the components import.

## Folders

```
force-app/main/default/lwc/   the Lightning Web Components
demo-src/                     demo page, guide, and the stand-ins for Apex and toasts
demo/                         the built static site (served by GitHub Pages)
docs/                         screenshots
```

## Credits

The demo bundles the Salesforce Lightning Design System stylesheet (BSD-3-Clause) and is built with the open-source Lightning Web Components compiler (MIT).
