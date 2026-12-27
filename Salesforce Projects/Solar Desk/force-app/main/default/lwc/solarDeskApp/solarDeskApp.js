import { LightningElement, api } from 'lwc';

const TABS = [
    { id: 'quote', label: 'Quote builder', cloud: 'Sales Cloud' },
    { id: 'installations', label: 'Installations', cloud: 'Sales to Service hand-over' },
    { id: 'cases', label: 'Cases', cloud: 'Service Cloud' },
    { id: 'agent', label: 'Assistant', cloud: 'Agentforce' },
];

// The page that holds the four screens. On Salesforce the same job is done by
// a Lightning app with one tab per component; this shell exists so the screens
// can sit together on one static page.
export default class SolarDeskApp extends LightningElement {
    active = 'quote';

    // Lets the host page open a given tab, for links such as #cases.
    @api
    get activeTab() {
        return this.active;
    }
    set activeTab(value) {
        if (TABS.some((tab) => tab.id === value)) this.active = value;
    }
    newInstallationId = '';

    get tabs() {
        return TABS.map((tab) => {
            const on = tab.id === this.active;
            return {
                ...tab,
                selected: on ? 'true' : 'false',
                tabindex: on ? '0' : '-1',
                className: on ? 'slds-tabs_default__item slds-is-active' : 'slds-tabs_default__item',
            };
        });
    }
    get cloud() {
        return TABS.find((tab) => tab.id === this.active).cloud;
    }
    get showQuote() {
        return this.active === 'quote';
    }
    get showInstallations() {
        return this.active === 'installations';
    }
    get showCases() {
        return this.active === 'cases';
    }
    get showAgent() {
        return this.active === 'agent';
    }

    show(id) {
        this.active = id;
        this.dispatchEvent(new CustomEvent('tabchange', { detail: { tab: id } }));
    }

    handleTab(event) {
        event.preventDefault();
        this.show(event.currentTarget.dataset.id);
    }

    // A won quote creates an installation: go and show it.
    handleQuoteWon(event) {
        this.newInstallationId = event.detail.installationId;
        this.show('installations');
    }
}
