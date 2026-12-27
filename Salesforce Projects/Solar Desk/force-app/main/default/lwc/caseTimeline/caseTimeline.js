import { LightningElement } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getCases from '@salesforce/apex/CaseController.getCases';
import addComment from '@salesforce/apex/CaseController.addComment';
import resolveCase from '@salesforce/apex/CaseController.resolveCase';
import { dateTime, shortDate, duration, errorMessage } from 'c/solarFormat';

const PRIORITY_CLASS = { High: 'slds-badge slds-theme_error', Medium: 'slds-badge slds-theme_warning', Low: 'slds-badge' };

// Service Cloud: the support queue with a response clock on every case, the
// customer's warranty position, and the full history of each case.
export default class CaseTimeline extends LightningElement {
    loaded = false;
    busy = false;
    cases = [];
    selectedId = '';
    draft = '';
    now = Date.now();
    timer;

    connectedCallback() {
        this.load();
        // Keep the response clocks moving while the component is on screen.
        // eslint-disable-next-line @lwc/lwc/no-async-operation
        this.timer = setInterval(() => {
            this.now = Date.now();
        }, 30000);
    }

    disconnectedCallback() {
        clearInterval(this.timer);
    }

    async load() {
        try {
            this.cases = await getCases();
            if (!this.cases.some((c) => c.id === this.selectedId) && this.cases.length) this.selectedId = this.cases[0].id;
        } catch (error) {
            this.toast('Could not load cases', errorMessage(error), 'error');
        } finally {
            this.loaded = true;
        }
    }

    sla(record) {
        if (record.status === 'Resolved') return { text: 'Resolved', className: 'sla sla_done' };
        const left = new Date(record.slaDueAt).getTime() - this.now;
        if (left < 0) return { text: `Overdue by ${duration(left)}`, className: 'sla sla_late' };
        const total = record.slaHours * 60 * 60 * 1000;
        return { text: `Due in ${duration(left)}`, className: left < total * 0.25 ? 'sla sla_soon' : 'sla sla_ok' };
    }

    get rows() {
        return this.cases.map((c) => {
            const sla = this.sla(c);
            const selected = c.id === this.selectedId;
            return {
                id: c.id,
                subject: c.subject,
                sub: `${c.number} · ${c.customerName}`,
                priority: c.priority,
                priorityClass: PRIORITY_CLASS[c.priority],
                slaText: sla.text,
                slaClass: sla.className,
                current: selected ? 'true' : 'false',
                className: selected ? 'row row_on' : 'row',
            };
        });
    }

    get selected() {
        const c = this.cases.find((x) => x.id === this.selectedId);
        if (!c) return null;
        const sla = this.sla(c);
        return {
            ...c,
            sub: `Case ${c.number} · ${c.customerName}, ${c.city} · ${c.status}`,
            slaText: sla.text,
            slaClass: sla.className,
            target: `${c.slaHours} h response target for ${c.priority.toLowerCase()} priority`,
            warrantyText: c.warranty.covered ? `Covered by warranty until ${shortDate(c.warranty.until)}` : c.warranty.reason,
            warrantyClass: c.warranty.covered ? 'cover cover_yes' : 'cover cover_no',
            isOpen: c.status !== 'Resolved',
            events: c.events.map((e, index) => ({
                key: `${c.id}-${index}`,
                who: e.who,
                kind: e.kind,
                text: e.text,
                at: dateTime(e.at),
                className: `event event_${e.kind.toLowerCase()}`,
            })),
        };
    }

    get commentDisabled() {
        return this.busy || !this.draft.trim();
    }

    handleSelect(event) {
        this.selectedId = event.currentTarget.dataset.id;
        this.clearDraft();
    }
    clearDraft() {
        this.draft = '';
        const box = this.template.querySelector('textarea');
        if (box) box.value = '';
    }
    handleDraft(event) {
        this.draft = event.target.value;
    }

    async handleComment() {
        await this.change(() => addComment({ caseId: this.selectedId, text: this.draft }), 'Comment added');
        this.clearDraft();
    }
    async handleResolve() {
        await this.change(() => resolveCase({ caseId: this.selectedId }), 'Case resolved');
    }

    async change(call, title) {
        this.busy = true;
        try {
            const updated = await call();
            this.cases = this.cases.map((c) => (c.id === updated.id ? updated : c));
            this.toast(title, `Case ${updated.number} was updated.`, 'success');
        } catch (error) {
            this.toast('Case not updated', errorMessage(error), 'error');
        } finally {
            this.busy = false;
        }
    }

    toast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }
}
