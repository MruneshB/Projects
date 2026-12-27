import { LightningElement } from 'lwc';
import getCustomers from '@salesforce/apex/AgentActions.getCustomers';
import getInstallationStatus from '@salesforce/apex/AgentActions.getInstallationStatus';
import checkWarranty from '@salesforce/apex/AgentActions.checkWarranty';
import bookServiceVisit from '@salesforce/apex/AgentActions.bookServiceVisit';
import { shortDate, errorMessage } from 'c/solarFormat';

// A stand-in for the customer-facing Agentforce agent. On the platform the
// agent's reasoning engine reads the customer's message, picks a topic and
// calls one of three actions. Here simple keyword rules pick the action, so
// the three actions, and the confirm-before-booking step, can be tried in a
// browser. The replies are built from what the action returns, never invented.
const INTENTS = [
    { action: 'Book Service Visit', words: ['book', 'visit', 'technician', 'engineer', 'repair', 'fix', 'not working', 'broken', 'fault', 'clean'] },
    { action: 'Check Warranty', words: ['warranty', 'covered', 'cover', 'guarantee'] },
    { action: 'Get Installation Status', words: ['where', 'status', 'when', 'installation', 'install', 'progress', 'stage', 'date'] },
];
const YES = ['yes', 'yeah', 'ok', 'okay', 'sure', 'confirm', 'go ahead', 'please do'];
const NO = ['no', 'cancel', 'not now', 'stop'];

let nextKey = 0;

export default class AgentPanel extends LightningElement {
    customers = [];
    customerId = '';
    messages = [];
    draft = '';
    thinking = false;
    pendingVisit = null; // reason waiting for the customer's yes

    suggestions = ['Where is my installation?', 'Am I covered by warranty?', 'My inverter is not working'];

    async connectedCallback() {
        try {
            this.customers = await getCustomers();
            this.customerId = this.customers[0].id;
            this.greet();
        } catch (error) {
            this.say(errorMessage(error));
        }
    }

    get customer() {
        return this.customers.find((c) => c.id === this.customerId);
    }
    get customerOptions() {
        return this.customers.map((c) => ({ value: c.id, label: `${c.name}, ${c.city}`, selected: c.id === this.customerId }));
    }
    get sendDisabled() {
        return this.thinking || !this.draft.trim();
    }

    greet() {
        this.pendingVisit = null;
        this.messages = [];
        this.say(`Hello ${this.customer.name.split(' ')[0]}. I can tell you where your installation stands, check your warranty, or book a service visit.`);
    }

    say(text, action) {
        this.messages = [...this.messages, { key: ++nextKey, text, action, fromAgent: true, className: 'bubble bubble_agent' }];
        this.scrollDown();
    }
    hear(text) {
        this.messages = [...this.messages, { key: ++nextKey, text, fromAgent: false, className: 'bubble bubble_user' }];
        this.scrollDown();
    }
    scrollDown() {
        // Wait for the new message to render, then keep it in view.
        Promise.resolve().then(() => {
            const log = this.template.querySelector('.log');
            if (log) log.scrollTop = log.scrollHeight;
        });
    }

    handleCustomer(event) {
        this.customerId = event.target.value;
        this.greet();
    }
    handleDraft(event) {
        this.draft = event.target.value;
    }
    handleKey(event) {
        if (event.key === 'Enter' && !this.sendDisabled) this.handleSend();
    }
    handleSuggestion(event) {
        if (!this.thinking) this.ask(event.currentTarget.dataset.text);
    }
    handleSend() {
        const text = this.draft.trim();
        this.draft = '';
        this.ask(text);
    }

    async ask(text) {
        this.hear(text);
        this.thinking = true;
        try {
            await this.respond(text.toLowerCase());
        } catch (error) {
            this.say(`I could not complete that: ${errorMessage(error)}`);
        } finally {
            this.thinking = false;
        }
    }

    async respond(text) {
        const has = (words) => words.some((w) => text.includes(w));

        // A booking changes data, so it only runs after an explicit yes.
        if (this.pendingVisit) {
            const reason = this.pendingVisit;
            if (has(YES)) {
                this.pendingVisit = null;
                const booked = await bookServiceVisit({ customerId: this.customerId, reason });
                const cover = booked.warranty.covered ? 'The visit is covered by your warranty.' : 'The visit is chargeable, because the system is outside warranty.';
                this.say(`Booked. A technician will visit on ${shortDate(booked.visitDate)}. Your case number is ${booked.number}. ${cover}`, 'Book Service Visit');
                return;
            }
            if (has(NO)) {
                this.pendingVisit = null;
                this.say('No problem, nothing was booked.');
                return;
            }
            this.say('Please answer yes to book the visit, or no to cancel.');
            return;
        }

        const intent = INTENTS.find((i) => has(i.words));
        if (!intent) {
            this.say('I can help with three things: the status of your installation, your warranty, or booking a service visit. Anything else I pass to the service team.');
            return;
        }

        if (intent.action === 'Get Installation Status') {
            const i = await getInstallationStatus({ customerId: this.customerId });
            if (i.stage === 'Live') {
                this.say(`Your ${i.systemKw} kW system has been live since ${shortDate(i.goLiveDate)}.`, intent.action);
            } else {
                const next = i.stages[i.stageIndex + 1];
                this.say(`Your ${i.systemKw} kW installation is at the "${i.stage}" stage, with ${i.crew}. The installation date is ${shortDate(i.scheduledDate)}. Next comes ${next.toLowerCase()}.`, intent.action);
            }
            return;
        }

        if (intent.action === 'Check Warranty') {
            const w = await checkWarranty({ customerId: this.customerId });
            this.say(w.covered ? `Yes. Your system is covered by the workmanship warranty until ${shortDate(w.until)}.` : w.reason, intent.action);
            return;
        }

        // Book Service Visit: check first, then ask before acting.
        const w = await checkWarranty({ customerId: this.customerId });
        if (!w.until) {
            this.say('Your system is not live yet, so there is nothing to service. I can tell you where the installation stands instead.', 'Check Warranty');
            return;
        }
        this.pendingVisit = text.includes('clean') ? 'Panel cleaning' : 'System fault reported by customer';
        const cover = w.covered ? 'It is covered by your warranty.' : 'It would be chargeable, because the warranty has ended.';
        this.say(`I can book a technician visit in two days. ${cover} Shall I book it?`, 'Check Warranty');
    }
}
