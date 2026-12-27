# Lightning Web Components guide for Solar Desk

How the screens are built, with the patterns each component shows.

Back to the [project README](../README.md) · Guides: [Sales Cloud](sales-cloud-guide.md) · [Service Cloud](service-cloud-guide.md) · [Lightning Web Components](lwc-guide.md) · [Agentforce](agentforce-guide.md)

> **Status.** These components are built. The [live demo](https://mruneshb.github.io/Projects/Salesforce%20Projects/Solar%20Desk/demo/) compiles the folders in `force-app/main/default/lwc` with the open-source LWC compiler and runs them on sample data.

## What a Lightning Web Component is

A Lightning Web Component is a custom HTML element for Salesforce pages. Each one is a folder:

| File | Purpose |
| --- | --- |
| `name.html` | The template: what is drawn |
| `name.js` | The class: state and behaviour |
| `name.css` | Styles that apply only inside this component |
| `name.js-meta.xml` | Where the component may be placed in Salesforce |

## The components

```
solarDeskApp                 page with four tabs
├── quoteBuilder             Sales Cloud
├── installationTracker      hand-over to delivery
│   └── stagePath            reusable path of stages
├── caseTimeline             Service Cloud
└── agentPanel               demo stand-in for the agent

solarPricing, solarFormat    shared modules, no screen
```

## Patterns used

### Calling Apex

A component imports an Apex method by name and calls it like any async function.

```js
import advanceStage from '@salesforce/apex/InstallationController.advanceStage';

async handleAdvance(event) {
    this.busyId = event.currentTarget.dataset.id;
    try {
        const updated = await advanceStage({ installationId: this.busyId });
        this.installations = this.installations.map((i) => (i.id === updated.id ? updated : i));
    } catch (error) {
        this.toast('Stage not changed', errorMessage(error), 'error');
    } finally {
        this.busyId = '';
    }
}
```

Every call follows the same shape: mark the row busy, try, show the error if it fails, always clear the busy mark. The button is disabled while busy, so a double click cannot run the action twice.

The components call Apex **imperatively** because each call follows a user action or needs a reload afterwards. For read-only data that should refresh by itself, the `@wire` decorator is the better choice.

### Reactive state and getters

A class field is reactive: assigning a new value redraws the template. Templates cannot contain logic, so anything derived is a getter.

```js
get saveDisabled() {
    return this.busy || Boolean(this.configError);
}
```

```html
<button disabled={saveDisabled} onclick={handleSave}>Save quote</button>
```

Arrays are replaced, not changed in place (`this.quotes = [saved, ...this.quotes]`), so the framework always sees the change.

### Parent to child with `@api`

`stagePath` knows nothing about installations. Its parent passes in what to show:

```html
<c-stage-path stages={card.stages} current-index={card.stageIndex}></c-stage-path>
```

```js
export default class StagePath extends LightningElement {
    @api stages = [];
    @api currentIndex = 0;
}
```

That makes it reusable for any staged process, such as an opportunity or a case.

### Child to parent with events

A child never calls its parent. It announces what happened:

```js
this.dispatchEvent(new CustomEvent('quotewon', { detail: { installationId: installation.id } }));
```

```html
<c-quote-builder onquotewon={handleQuoteWon}></c-quote-builder>
```

The page reacts by opening the Installations tab and highlighting the new record. The quote builder does not know the tab exists.

### Shared modules

A folder with only a `.js` file is a service module. `solarPricing` holds the pricing rules and `solarFormat` holds money, date and error formatting. Any component imports them:

```js
import { priceQuote, recommendedKw } from 'c/solarPricing';
```

Pricing in one module means the rule can be unit-tested without drawing anything.

### Lists and conditions in templates

```html
<template lwc:if={hasQuotes}>
    <template for:each={quoteRows} for:item="quote">
        <tr key={quote.id}>…</tr>
    </template>
</template>
<template lwc:else>
    <p>No quotes yet.</p>
</template>
```

Every repeated element needs a stable `key`, so only the changed rows are redrawn.

### Lifecycle and cleanup

`caseTimeline` updates its response clocks every 30 seconds. The timer starts in `connectedCallback` and is cleared in `disconnectedCallback`, so it stops when the user leaves the screen.

### Toasts

```js
this.dispatchEvent(new ShowToastEvent({ title: 'Quote saved', message, variant: 'success' }));
```

### Styling

The markup uses Salesforce Lightning Design System classes (`slds-card`, `slds-button_brand`, `slds-badge`), so the screens match the rest of Salesforce. Component CSS adds only layout, and switches to one column on narrow screens.

### Accessibility

- Buttons are real `<button>` elements, so they work from the keyboard.
- Form fields have labels.
- State is not shown by colour alone: clocks say "Overdue by 5 h", stages have assistive text.
- The chat log is a live region, so a screen reader announces new replies.

## Placing a component in Salesforce

The `js-meta.xml` file decides where the App Builder offers the component:

```xml
<isExposed>true</isExposed>
<targets>
    <target>lightning__AppPage</target>
    <target>lightning__HomePage</target>
</targets>
```

`quoteBuilder`, `installationTracker` and `caseTimeline` are exposed. `solarDeskApp` and `agentPanel` exist for the demo and are not.

## How the demo runs the same code

| The component imports | On Salesforce | In the demo |
| --- | --- | --- |
| `@salesforce/apex/…` | An Apex method | A function in `demo-src/mocks/server.js` |
| `lightning/platformShowToastEvent` | The platform's toast | `demo-src/mocks/toast.js` |
| `c/…` | Another component in the org | The same folder |

The swap is made by `rollup.config.js` at build time. No component contains a demo-only branch.

One difference to know: the components use plain HTML elements with design-system classes instead of base components such as `lightning-button` and `lightning-combobox`. Base components are part of the Salesforce platform and are not available to the open-source compiler. In an org-only build they would be the first choice.

## Testing

The components have been tested by hand in the browser, at desktop and phone width. There are no automated tests yet. The next step would be Jest tests with `@salesforce/sfdx-lwc-jest`, starting with the pricing module and the battery and inverter rule.
