# Sales Cloud guide for Solar Desk

How Solar Desk uses Sales Cloud to take a homeowner from first enquiry to a won deal.

Back to the [project README](../README.md) · Guides: [Sales Cloud](sales-cloud-guide.md) · [Service Cloud](service-cloud-guide.md) · [Lightning Web Components](lwc-guide.md) · [Agentforce](agentforce-guide.md)

> **Status.** This guide describes the Salesforce design. The Lightning Web Components are built and run in the [live demo](https://mruneshb.github.io/Projects/Salesforce%20Projects/Solar%20Desk/demo/). The configuration described here has not been built in an org.

## What Sales Cloud does here

Sales Cloud is the part of Salesforce that manages selling: who enquired, what they were offered, and whether they bought. In Solar Desk it covers everything up to the moment a quote is accepted.

```
Lead ──convert──► Account + Contact + Opportunity ──► Quote ──accepted──► Closed Won
```

## The objects

| Object | In this project | Custom fields |
| --- | --- | --- |
| Lead | A homeowner who asked about rooftop solar | `Monthly_Bill__c`, `Roof_Type__c` |
| Account, Contact | The household and the person, created when the lead is converted | |
| Opportunity | One possible installation for that household | `Monthly_Bill__c`, `Roof_Type__c` |
| Product, Price Book | The catalogue: panels, inverters, batteries | `Watts__c`, `Price_Per_kW__c`, `Battery_kWh__c` |
| Quote, Quote Line Item | One priced configuration of the system | `System_kW__c`, `Subsidy__c`, `Net_Price__c` |

Quotes are a Sales Cloud feature that has to be switched on once, in Setup under Quote Settings.

## The process, step by step

### 1. Capture and assign the lead

Leads arrive from a web form or are typed in by a rep. A **lead assignment rule** gives each lead to the rep for its city, so nobody has to hand them out.

### 2. Qualify and convert

After the site survey the rep **converts** the lead. Salesforce creates the account, contact and opportunity in one step. Field mapping copies the monthly bill and roof type from the lead to the opportunity, so nothing is typed twice.

### 3. Work the opportunity

| Stage | Meaning |
| --- | --- |
| Site Survey Done | The roof has been measured |
| Proposal | A quote is with the customer |
| Negotiation | The customer has asked for changes |
| Closed Won | A quote was accepted |
| Closed Lost | The customer said no |

Stages are a picklist tied to a **sales process**. Each stage carries a probability, which is what makes the pipeline forecast work.

### 4. Build the quote

This is the [Quote builder screen](https://mruneshb.github.io/Projects/Salesforce%20Projects/Solar%20Desk/demo/#quote). The rep chooses the system size, panels, inverter and battery, and the component prices it as they go:

| Line | How it is worked out |
| --- | --- |
| Panels, inverter | Price per kW from the price book, times the system size |
| Mounting | A rate per kW that depends on the roof type |
| Battery | A fixed price per battery |
| Labour, tax | A share of the lines above |
| Subsidy | A sample rule by system size |
| Payback | Net price divided by the yearly saving on the bill |

The rates in the demo are sample assumptions. In an org they would live in the price book and in custom metadata, so an admin can change them without a deployment.

### 5. Win the deal

When the customer accepts, the rep marks the quote as won. A record-triggered flow then:

1. sets the opportunity to Closed Won,
2. creates the `Installation__c` record at the first stage,
3. links it to the account.

That is the hand-over to delivery. See the [Service Cloud guide](service-cloud-guide.md).

## Rules that protect the data

| Rule | Tool |
| --- | --- |
| A battery needs a hybrid inverter | Validation rule on Quote |
| System size must be more than zero | Validation rule on Quote |
| A quote cannot be changed after it is accepted | Validation rule on Quote |
| Only one accepted quote per opportunity | Flow check before the status changes |

The quote builder shows the first rule in the browser as well, so the rep sees the problem before saving. The validation rule is still needed, because records can also be changed by imports and integrations.

## What sales managers see

- **Pipeline by stage:** open opportunities and their value.
- **Quotes waiting for an answer:** presented quotes older than a week.
- **Win rate by rep and by city.**
- **Average system size and net price.**

These are standard reports on Opportunity and Quote, placed on one dashboard.

## Setup checklist

1. Enable Quotes in Setup.
2. Create the custom fields listed above.
3. Add the products and a price book.
4. Create the sales process and opportunity stages.
5. Map the lead fields to the opportunity fields.
6. Create the lead assignment rule.
7. Add the validation rules and the quote-accepted flow.
8. Put the Quote builder component on a Lightning app page.
