import { LightningElement } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getOpportunities from '@salesforce/apex/QuoteController.getOpportunities';
import getCatalog from '@salesforce/apex/QuoteController.getCatalog';
import getQuotes from '@salesforce/apex/QuoteController.getQuotes';
import saveQuote from '@salesforce/apex/QuoteController.saveQuote';
import markQuoteWon from '@salesforce/apex/QuoteController.markQuoteWon';
import { priceQuote, recommendedKw, ASSUMPTIONS } from 'c/solarPricing';
import { money, shortDate, errorMessage } from 'c/solarFormat';

// Sales Cloud: a rep picks an open opportunity, configures a rooftop system and
// sees the price, subsidy and payback change as they go. Saving creates a quote;
// marking it won creates the installation that the service team then tracks.
export default class QuoteBuilder extends LightningElement {
    loaded = false;
    busy = false;
    opportunities = [];
    catalog;
    quotes = [];

    opportunityId = '';
    systemKw = 3;
    panelId = '';
    inverterId = '';
    batteryId = '';

    minKw = ASSUMPTIONS.minKw;
    maxKw = ASSUMPTIONS.maxKw;

    connectedCallback() {
        this.load();
    }

    async load() {
        try {
            const [opportunities, catalog, quotes] = await Promise.all([getOpportunities(), getCatalog(), getQuotes()]);
            this.opportunities = opportunities;
            this.catalog = catalog;
            this.quotes = quotes;
            if (!this.panelId) {
                this.panelId = catalog.panels[0].id;
                this.inverterId = catalog.inverters[0].id;
                this.batteryId = catalog.batteries[0].id;
            }
            if (!opportunities.some((o) => o.id === this.opportunityId)) {
                this.selectOpportunity(opportunities.length ? opportunities[0].id : '');
            }
        } catch (error) {
            this.toast('Could not load the quote builder', errorMessage(error), 'error');
        } finally {
            this.loaded = true;
        }
    }

    selectOpportunity(id) {
        this.opportunityId = id;
        const opportunity = this.opportunity;
        if (opportunity) this.systemKw = recommendedKw(opportunity.monthlyBill);
    }

    // ---- what is selected ----
    get opportunity() {
        return this.opportunities.find((o) => o.id === this.opportunityId);
    }
    get hasOpportunity() {
        return Boolean(this.opportunity && this.catalog);
    }
    get panel() {
        return this.catalog.panels.find((p) => p.id === this.panelId);
    }
    get inverter() {
        return this.catalog.inverters.find((i) => i.id === this.inverterId);
    }
    get battery() {
        return this.catalog.batteries.find((b) => b.id === this.batteryId);
    }
    get mountingPerKw() {
        const roof = this.catalog.roofTypes.find((r) => r.name === this.opportunity.roofType);
        return roof ? roof.mountingPerKw : 0;
    }
    get price() {
        return priceQuote({
            systemKw: this.systemKw,
            panel: this.panel,
            inverter: this.inverter,
            battery: this.battery,
            mountingPerKw: this.mountingPerKw,
            monthlyBill: this.opportunity.monthlyBill,
        });
    }

    // ---- options for the form ----
    get opportunityOptions() {
        return this.opportunities.map((o) => ({ value: o.id, label: `${o.name} · ${o.customerName}`, selected: o.id === this.opportunityId }));
    }
    get panelOptions() {
        return this.catalog.panels.map((p) => ({
            id: p.id,
            name: p.name,
            detail: `${money(p.pricePerKw)} per kW`,
            pressed: p.id === this.panelId ? 'true' : 'false',
            className: p.id === this.panelId ? 'choice choice_on' : 'choice',
        }));
    }
    get inverterOptions() {
        return this.catalog.inverters.map((i) => ({ value: i.id, label: `${i.name} · ${money(i.pricePerKw)} per kW`, selected: i.id === this.inverterId }));
    }
    get batteryOptions() {
        return this.catalog.batteries.map((b) => ({ value: b.id, label: b.price ? `${b.name} · ${money(b.price)}` : b.name, selected: b.id === this.batteryId }));
    }

    // ---- text for the summary ----
    get billLabel() {
        return money(this.opportunity.monthlyBill);
    }
    get suggestedKw() {
        return recommendedKw(this.opportunity.monthlyBill);
    }
    get showSuggestion() {
        return this.suggestedKw !== this.systemKw;
    }
    get sizeLabel() {
        return `${this.systemKw} kW · ${this.price.panelCount} panels`;
    }
    // A battery needs an inverter that can charge it: the same rule a
    // validation rule on the quote enforces on the platform.
    get configError() {
        return this.battery.kwh > 0 && this.inverterId === 'INV-1'
            ? 'A battery needs the hybrid inverter. Change the inverter or remove the battery.'
            : '';
    }
    get saveDisabled() {
        return this.busy || Boolean(this.configError);
    }
    get lines() {
        const p = this.price;
        const rows = [
            ['Panels', p.panels],
            ['Inverter', p.inverterCost],
            [`Mounting (${this.opportunity.roofType.toLowerCase()} roof)`, p.mounting],
        ];
        if (p.batteryCost) rows.push(['Battery', p.batteryCost]);
        rows.push(['Installation labour', p.labour], ['Tax', p.tax]);
        return rows.map(([label, amount]) => ({ label, amount: money(amount) }));
    }
    get grossLabel() {
        return money(this.price.gross);
    }
    get subsidyLabel() {
        return `- ${money(this.price.subsidy)}`;
    }
    get netLabel() {
        return money(this.price.net);
    }
    get unitsLabel() {
        return `${Math.round(this.price.annualUnits).toLocaleString('en-IN')} kWh`;
    }
    get savingLabel() {
        return money(this.price.annualSaving);
    }
    get paybackLabel() {
        const years = this.price.paybackYears;
        return years ? `${years.toFixed(1)} years` : 'n/a';
    }

    get hasQuotes() {
        return this.quotes.length > 0;
    }
    get quoteRows() {
        return this.quotes.map((q) => ({
            id: q.id,
            customerName: q.customerName,
            created: shortDate(q.createdAt),
            size: `${q.systemKw} kW`,
            net: money(q.netPrice),
            status: q.status,
            open: q.status !== 'Accepted',
            badgeClass: q.status === 'Accepted' ? 'slds-badge slds-theme_success' : 'slds-badge',
        }));
    }

    // ---- events ----
    handleOpportunity(event) {
        this.selectOpportunity(event.target.value);
    }
    handleSize(event) {
        this.systemKw = Number(event.target.value);
    }
    handlePanel(event) {
        this.panelId = event.currentTarget.dataset.id;
    }
    handleInverter(event) {
        this.inverterId = event.target.value;
    }
    handleBattery(event) {
        this.batteryId = event.target.value;
    }
    useSuggestion() {
        this.systemKw = this.suggestedKw;
    }

    async handleSave() {
        this.busy = true;
        try {
            const p = this.price;
            const saved = await saveQuote({
                quote: {
                    opportunityId: this.opportunityId,
                    systemKw: this.systemKw,
                    panelId: this.panelId,
                    inverterId: this.inverterId,
                    batteryId: this.batteryId,
                    grossPrice: Math.round(p.gross),
                    subsidy: Math.round(p.subsidy),
                    netPrice: Math.round(p.net),
                },
            });
            this.quotes = [saved, ...this.quotes];
            this.toast('Quote saved', `${saved.id} for ${saved.customerName} is ready to present.`, 'success');
        } catch (error) {
            this.toast('Quote not saved', errorMessage(error), 'error');
        } finally {
            this.busy = false;
        }
    }

    async handleWon(event) {
        const quoteId = event.currentTarget.dataset.id;
        this.busy = true;
        try {
            const installation = await markQuoteWon({ quoteId });
            this.toast('Deal won', `Installation ${installation.id} was created for ${installation.customerName}.`, 'success');
            // Tell the page, so it can show the new installation.
            this.dispatchEvent(new CustomEvent('quotewon', { detail: { installationId: installation.id } }));
            await this.load();
        } catch (error) {
            this.toast('Could not close the deal', errorMessage(error), 'error');
        } finally {
            this.busy = false;
        }
    }

    toast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }
}
