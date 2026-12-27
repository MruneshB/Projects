// Pricing rules for a rooftop solar quote. The quote builder uses them to show
// a live price while the rep changes the configuration. All rates are sample
// assumptions for the demo, not real tariffs or subsidy rules.
export const ASSUMPTIONS = {
    tariffPerUnit: 9, // rupees per kWh bought from the grid
    unitsPerKwPerMonth: 120, // kWh a 1 kW system generates in a month
    labourRate: 0.08, // installation labour, share of equipment cost
    taxRate: 0.12,
    subsidyFirstTwoKw: 30000, // per kW, for the first 2 kW
    subsidyThirdKw: 18000, // for the third kW
    minKw: 1,
    maxKw: 15,
};

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// System size that covers the customer's monthly bill, to the nearest 0.5 kW.
export function recommendedKw(monthlyBill) {
    const units = (monthlyBill || 0) / ASSUMPTIONS.tariffPerUnit;
    const kw = Math.round((units / ASSUMPTIONS.unitsPerKwPerMonth) * 2) / 2;
    return clamp(kw, ASSUMPTIONS.minKw, ASSUMPTIONS.maxKw);
}

export function subsidyFor(systemKw) {
    const firstTwo = Math.min(systemKw, 2) * ASSUMPTIONS.subsidyFirstTwoKw;
    const third = systemKw >= 3 ? ASSUMPTIONS.subsidyThirdKw : 0;
    return firstTwo + third;
}

// Full price breakdown for one configuration.
export function priceQuote({ systemKw, panel, inverter, battery, mountingPerKw, monthlyBill }) {
    const panels = panel.pricePerKw * systemKw;
    const inverterCost = inverter.pricePerKw * systemKw;
    const mounting = mountingPerKw * systemKw;
    const batteryCost = battery.price;
    const equipment = panels + inverterCost + mounting + batteryCost;
    const labour = equipment * ASSUMPTIONS.labourRate;
    const subtotal = equipment + labour;
    const tax = subtotal * ASSUMPTIONS.taxRate;
    const gross = subtotal + tax;
    const subsidy = subsidyFor(systemKw);
    const net = gross - subsidy;

    const annualUnits = systemKw * ASSUMPTIONS.unitsPerKwPerMonth * 12 * panel.efficiency;
    const annualBill = (monthlyBill || 0) * 12;
    // A system cannot save more than the customer spends on electricity.
    const annualSaving = Math.min(annualUnits * ASSUMPTIONS.tariffPerUnit, annualBill);
    const paybackYears = annualSaving > 0 ? net / annualSaving : null;
    const panelCount = Math.ceil((systemKw * 1000) / panel.watts);

    return { panels, inverterCost, mounting, batteryCost, labour, subtotal, tax, gross, subsidy, net, annualUnits, annualSaving, paybackYears, panelCount };
}
