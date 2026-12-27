# Agentforce guide for Solar Desk

The design of the customer-facing agent: what it may talk about, what it can do, and how it is kept safe.

Back to the [project README](../README.md) · Guides: [Sales Cloud](sales-cloud-guide.md) · [Service Cloud](service-cloud-guide.md) · [Lightning Web Components](lwc-guide.md) · [Agentforce](agentforce-guide.md)

> **Status.** The agent is a design. It has not been built in an org. The [Assistant tab](https://mruneshb.github.io/Projects/Salesforce%20Projects/Solar%20Desk/demo/#agent) of the live demo is a stand-in that picks actions with keyword rules and has no language model, so the three actions can be tried in a browser.

## What Agentforce does here

Agentforce is Salesforce's platform for AI agents that work with an org's own data. An agent reads a message, decides what the person wants, runs an action, and writes the reply from the result.

Solar Desk has one agent, for customers on the support portal. It removes the three most common reasons to call:

| The customer asks | Today | With the agent |
| --- | --- | --- |
| "Where is my installation?" | A call, and an agent looks it up | Answered at once |
| "Am I still under warranty?" | A call | Answered at once |
| "My inverter is not working" | A call, then a case is typed in | A visit is booked and the case is created |

## How an agent is put together

| Part | What it is | In Solar Desk |
| --- | --- | --- |
| **Agent** | The assistant, with a role and a channel | Service agent on the customer portal |
| **Topic** | A job the agent can do, with its own instructions | Installation status, Warranty, Service visit |
| **Action** | Something the agent can run: Apex, a flow or a prompt template | Three actions, below |
| **Reasoning engine** | Chooses the topic and the actions, then writes the reply | Provided by Salesforce |
| **Trust layer** | Masks sensitive data and keeps a record of what was sent | Provided by Salesforce |

## Topics

Each topic has a description that tells the reasoning engine when to use it, a scope, and instructions.

### Installation status

- **Use when** the customer asks where their installation stands, when the crew is coming, or what happens next.
- **Instructions:** Call Get Installation Status. State the current stage, the crew and the installation date exactly as returned. Say what the next stage is. Do not estimate a completion date.

### Warranty

- **Use when** the customer asks whether they are covered.
- **Instructions:** Call Check Warranty. If covered, give the end date. If not, give the reason returned by the action.

### Service visit

- **Use when** the customer reports a fault or asks for a technician.
- **Instructions:** Call Check Warranty first. Tell the customer whether the visit is covered or chargeable. Ask for a clear yes. Only then call Book Service Visit, and give the case number and the visit date.

## Actions

| Action | Built with | Input | Output | Changes data |
| --- | --- | --- | --- | --- |
| Get Installation Status | Invocable Apex | none | Stage, crew, dates, next stage | No |
| Check Warranty | Invocable Apex | none | Covered or not, end date, reason | No |
| Book Service Visit | Flow | Reason | Case number, visit date | Yes: creates a case |

An Apex action is a method marked `@InvocableMethod`, with a label and description the reasoning engine can read:

```apex
public with sharing class CheckWarrantyAction {
    @InvocableMethod(label='Check Warranty'
                     description='Says whether the signed-in customer is covered by warranty, and until when.')
    public static List<Result> run() { … }
}
```

The description matters as much as the code: it is what the agent uses to decide whether the action fits the question.

Notice that no action takes a customer id as input. Each one finds the customer from the signed-in portal user. A customer cannot ask about someone else's system by typing a different name.

## Guardrails

| Risk | Guardrail |
| --- | --- |
| The agent invents a date or a warranty position | Instructions: answer only from what an action returns |
| The agent books a visit nobody asked for | The booking action runs only after an explicit yes |
| One customer sees another's data | Actions use the session's user, and Apex runs `with sharing` |
| A surprise charge | The agent must say "covered" or "chargeable" before booking |
| Questions outside its job | Anything else becomes a case for the service team |

## A conversation, step by step

1. **Customer:** "My inverter is not working."
2. The reasoning engine picks the **Service visit** topic.
3. It runs **Check Warranty**. Result: covered until 12 Dec 2030.
4. **Agent:** "I can book a technician visit in two days. It is covered by your warranty. Shall I book it?"
5. **Customer:** "Yes please."
6. It runs **Book Service Visit**. Result: case number and visit date.
7. **Agent:** "Booked. A technician will visit on 29 Dec. Your case number is 00001104."

The new case appears in the service team's queue with the response clock already running. You can follow the same steps in the demo's Assistant tab, then open the Cases tab to see the case.

## How it would be built

1. Enable Einstein and Agentforce in Setup.
2. Write and test the two Apex actions and the booking flow.
3. Create the agent in Agentforce Builder, then add the three topics with their instructions.
4. Attach the actions to the topics.
5. Try each topic in the builder's preview and read the plan the agent made, not only the reply.
6. Give the agent's user a permission set with access to only the objects it needs.
7. Add the agent to the customer portal.

## Testing the agent

An agent does not behave the same way every time, so it needs more than one try per case:

- **Each topic,** phrased several ways, including short and misspelled messages.
- **Refusals:** a question outside the three topics, and a request about another customer.
- **The confirmation step:** "maybe", "not now" and silence must not book a visit.
- **Edge data:** a customer whose system is not live yet, and one whose warranty has ended.

The demo's stand-in handles the last three groups the same way the design requires: it refuses to book without a yes, and it tells a customer whose system is not live that there is nothing to service yet.

## What the demo does not show

- A language model understanding free text. The stand-in matches keywords.
- Salesforce's reasoning engine, trust layer and conversation logs.
- Hand-over to a human agent through Omni-Channel.

Agentforce changes quickly. Menu names and setup steps should be checked against Salesforce's current documentation before building.
