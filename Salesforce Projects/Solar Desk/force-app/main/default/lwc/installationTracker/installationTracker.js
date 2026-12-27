import { LightningElement, api } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getInstallations from '@salesforce/apex/InstallationController.getInstallations';
import advanceStage from '@salesforce/apex/InstallationController.advanceStage';
import { shortDate, errorMessage } from 'c/solarFormat';

// The hand-over from sales to delivery: every won quote becomes an installation
// that moves through five stages. Going live starts the warranty.
export default class InstallationTracker extends LightningElement {
    // Set by the page after a deal is won, to point at the new installation.
    @api highlightId;

    loaded = false;
    busyId = '';
    installations = [];

    connectedCallback() {
        this.load();
    }

    async load() {
        try {
            this.installations = await getInstallations();
        } catch (error) {
            this.toast('Could not load installations', errorMessage(error), 'error');
        } finally {
            this.loaded = true;
        }
    }

    get stats() {
        const live = this.installations.filter((i) => i.stage === 'Live');
        const open = this.installations.length - live.length;
        const kw = this.installations.reduce((sum, i) => sum + i.systemKw, 0);
        return [
            { label: 'In progress', value: String(open) },
            { label: 'Live', value: String(live.length) },
            { label: 'Capacity', value: `${kw} kW` },
        ];
    }

    get cards() {
        return this.installations.map((i) => {
            const live = i.stage === 'Live';
            const next = live ? '' : i.stages[i.stageIndex + 1];
            return {
                id: i.id,
                heading: `${i.customerName} · ${i.systemKw} kW`,
                place: i.city,
                crew: i.crew,
                stages: i.stages,
                stageIndex: i.stageIndex,
                live,
                isNew: i.id === this.highlightId,
                className: i.id === this.highlightId ? 'slds-card slds-card_boundary card card_new' : 'slds-card slds-card_boundary card',
                dateLabel: live ? 'Live since' : 'Installation date',
                date: shortDate(live ? i.goLiveDate : i.scheduledDate),
                warranty: live ? `Warranty until ${shortDate(i.warranty.until)}` : '',
                buttonLabel: next === 'Live' ? 'Complete inspection and go live' : `Complete ${i.stage.toLowerCase()}`,
                busy: this.busyId === i.id,
            };
        });
    }

    async handleAdvance(event) {
        const installationId = event.currentTarget.dataset.id;
        this.busyId = installationId;
        try {
            const updated = await advanceStage({ installationId });
            this.installations = this.installations.map((i) => (i.id === updated.id ? updated : i));
            const message = updated.stage === 'Live' ? `${updated.customerName}'s system is live. The warranty has started.` : `${updated.customerName} moved to ${updated.stage}.`;
            this.toast('Stage completed', message, 'success');
        } catch (error) {
            this.toast('Stage not changed', errorMessage(error), 'error');
        } finally {
            this.busyId = '';
        }
    }

    toast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }
}
