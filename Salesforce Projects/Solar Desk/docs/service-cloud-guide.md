# Service Cloud guide for Solar Desk

How Solar Desk uses Service Cloud to deliver the installation and support the customer afterwards.

Back to the [project README](../README.md) · Guides: [Sales Cloud](sales-cloud-guide.md) · [Service Cloud](service-cloud-guide.md) · [Lightning Web Components](lwc-guide.md) · [Agentforce](agentforce-guide.md)

> **Status.** This guide describes the Salesforce design. The Lightning Web Components are built and run in the [live demo](https://mruneshb.github.io/Projects/Salesforce%20Projects/Solar%20Desk/demo/). The configuration described here has not been built in an org.

## What Service Cloud does here

Service Cloud is the part of Salesforce that manages support: what the customer asked for, who is dealing with it, and whether it was answered in time. In Solar Desk it starts when a deal is won.

```
Closed Won ──► Installation (5 stages) ──► Live ──► Warranty ──► Cases
```

## The objects

| Object | In this project | Key fields |
| --- | --- | --- |
| `Installation__c` (custom) | The delivery of one won deal | Account, `Stage__c`, `Crew__c`, `Scheduled_Date__c`, `Go_Live_Date__c` |
| Entitlement | The workmanship warranty | Account, start date, end date |
| Case | A fault, a request or a question | Priority, Status, `Installation__c`, Entitlement |
| Case Comment | The history of a case | |
| Knowledge article | Answers to common questions | |

## Installations

An installation moves through five stages:

| Stage | Done when |
| --- | --- |
| Site Survey | The roof and wiring have been checked |
| Permit & Net Metering | The utility has approved the connection |
| Installation | Panels and inverter are fitted |
| Inspection | The system has passed its checks |
| Live | The system is generating |

The [Installations screen](https://mruneshb.github.io/Projects/Salesforce%20Projects/Solar%20Desk/demo/#installations) shows every installation on a path and lets the team complete a stage in one click. In an org the same stages can be guided by a **Path** on the record page, with a checklist for each stage.

When an installation reaches Live, a record-triggered flow stamps the go-live date and creates the entitlement.

## Warranty as an entitlement

An entitlement answers one question: is this customer entitled to support right now? Here it is a five-year workmanship warranty that starts on the go-live date.

Because the warranty is a record and not a note, every case can show it. The [Cases screen](https://mruneshb.github.io/Projects/Salesforce%20Projects/Solar%20Desk/demo/#cases) shows "Covered by warranty until…" or the reason it is not covered.

## Cases and response targets

Each case has a response target set by its priority:

| Priority | Respond within | Example |
| --- | --- | --- |
| High | 8 hours | The system has stopped generating |
| Medium | 24 hours | A visit needs rescheduling |
| Low | 72 hours | A cleaning request |

In Service Cloud this is an **entitlement process** with a **milestone**:

1. When a case is created, the entitlement process attaches and the milestone clock starts.
2. A **warning action** fires before the target, for example when a quarter of the time is left. It notifies the service lead.
3. A **violation action** fires if the target is missed. It raises the priority and reassigns the case.
4. Completing the first response stops the clock.

The Cases screen shows the same clock as three states: due, due soon and overdue.

## Getting a case to the right person

| Need | Tool |
| --- | --- |
| Create cases from email or a web form | Email-to-Case, Web-to-Case |
| Send a case to the right team | Case assignment rules, with a queue per city |
| Push work to whoever is free | Omni-Channel routing |
| Give agents one working screen | A Lightning console app |
| Reuse answers | Knowledge articles linked to cases |

## What service managers see

- **Open cases by priority and age.**
- **Milestones met and missed, by week.**
- **Cases per installation,** to spot a faulty batch or crew.
- **Installations by stage,** and how long each stage takes.

## Setup checklist

1. Create the `Installation__c` object, its fields and the stage picklist.
2. Enable Entitlement Management in Setup.
3. Create the milestone and the entitlement process with its warning and violation actions.
4. Create the go-live flow that makes the entitlement.
5. Add the `Installation__c` lookup to Case.
6. Create queues and case assignment rules.
7. Put the Installations and Cases components on a Lightning app page.
