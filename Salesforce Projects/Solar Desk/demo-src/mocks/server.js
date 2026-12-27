// A stand-in for the Salesforce org. On the platform each function below is an
// @AuraEnabled Apex method reading and writing real records; here it works on
// sample records held in memory, so the page resets when it is reloaded.
//
// Every person, address and figure is invented.

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const now = () => Date.now();
const iso = (offsetMs) => new Date(now() + offsetMs).toISOString();
const clone = (v) => JSON.parse(JSON.stringify(v));
let counter = 100;
const nextId = (prefix) => `${prefix}-${++counter}`;

export const STAGES = ['Site Survey', 'Permit & Net Metering', 'Installation', 'Inspection', 'Live'];
const WARRANTY_YEARS = 5;

const db = {
  customers: [
    { id: 'ACC-1', name: 'Asha Menon', city: 'Pune' },
    { id: 'ACC-2', name: 'Rohan Kulkarni', city: 'Nashik' },
    { id: 'ACC-3', name: 'Farah Sheikh', city: 'Pune' },
    { id: 'ACC-4', name: 'Vikram Nair', city: 'Kolhapur' },
    { id: 'ACC-5', name: 'Meera Joshi', city: 'Satara' },
    { id: 'ACC-6', name: "Daniel D'Souza", city: 'Pune' },
  ],
  opportunities: [
    { id: 'OPP-1', customerId: 'ACC-5', name: 'Joshi residence rooftop', stage: 'Proposal', monthlyBill: 4200, roofType: 'Concrete flat' },
    { id: 'OPP-2', customerId: 'ACC-6', name: "D'Souza bungalow rooftop", stage: 'Site Survey Done', monthlyBill: 7800, roofType: 'Sloped tile' },
    { id: 'OPP-3', customerId: 'ACC-4', name: 'Nair clinic rooftop', stage: 'Proposal', monthlyBill: 11500, roofType: 'Metal sheet' },
  ],
  catalog: {
    panels: [
      { id: 'PNL-1', name: 'Standard mono 540 W', watts: 540, pricePerKw: 27000, efficiency: 1 },
      { id: 'PNL-2', name: 'High-efficiency 580 W', watts: 580, pricePerKw: 31500, efficiency: 1.06 },
      { id: 'PNL-3', name: 'Bifacial 600 W', watts: 600, pricePerKw: 35000, efficiency: 1.11 },
    ],
    inverters: [
      { id: 'INV-1', name: 'String inverter', pricePerKw: 9000 },
      { id: 'INV-2', name: 'Hybrid inverter (battery ready)', pricePerKw: 15500 },
    ],
    batteries: [
      { id: 'BAT-0', name: 'No battery', kwh: 0, price: 0 },
      { id: 'BAT-1', name: 'Lithium 5 kWh', kwh: 5, price: 145000 },
      { id: 'BAT-2', name: 'Lithium 10 kWh', kwh: 10, price: 268000 },
    ],
    roofTypes: [
      { name: 'Concrete flat', mountingPerKw: 6500 },
      { name: 'Sloped tile', mountingPerKw: 8200 },
      { name: 'Metal sheet', mountingPerKw: 5200 },
    ],
  },
  quotes: [],
  installations: [
    { id: 'INS-1', customerId: 'ACC-1', systemKw: 5, stageIndex: 2, crew: 'Crew B', scheduledDate: iso(2 * DAY), goLiveDate: null,
      stageDates: [iso(-21 * DAY), iso(-9 * DAY), null, null, null] },
    { id: 'INS-2', customerId: 'ACC-2', systemKw: 3, stageIndex: 1, crew: 'Crew A', scheduledDate: iso(9 * DAY), goLiveDate: null,
      stageDates: [iso(-8 * DAY), null, null, null, null] },
    { id: 'INS-3', customerId: 'ACC-3', systemKw: 8, stageIndex: 4, crew: 'Crew A', scheduledDate: iso(-400 * DAY), goLiveDate: iso(-380 * DAY),
      stageDates: [iso(-430 * DAY), iso(-415 * DAY), iso(-398 * DAY), iso(-384 * DAY), iso(-380 * DAY)] },
    { id: 'INS-4', customerId: 'ACC-4', systemKw: 10, stageIndex: 3, crew: 'Crew C', scheduledDate: iso(-3 * DAY), goLiveDate: null,
      stageDates: [iso(-40 * DAY), iso(-26 * DAY), iso(-3 * DAY), null, null] },
  ],
  cases: [
    { id: 'CAS-1', number: '00001042', customerId: 'ACC-3', installationId: 'INS-3', subject: 'Inverter shows grid fault at noon', priority: 'High',
      status: 'In Progress', openedAt: iso(-5 * HOUR), slaHours: 8, resolvedAt: null,
      events: [
        { at: iso(-5 * HOUR), who: 'Farah Sheikh', kind: 'Opened', text: 'Inverter trips with a grid fault code around midday.' },
        { at: iso(-4 * HOUR), who: 'Service desk', kind: 'Comment', text: 'Remote log pulled. Voltage rises above the limit when export peaks.' },
      ] },
    { id: 'CAS-2', number: '00001038', customerId: 'ACC-3', installationId: 'INS-3', subject: 'Request for panel cleaning visit', priority: 'Low',
      status: 'New', openedAt: iso(-30 * HOUR), slaHours: 72, resolvedAt: null,
      events: [{ at: iso(-30 * HOUR), who: 'Farah Sheikh', kind: 'Opened', text: 'Output looks lower after the dust storm. Please schedule a cleaning.' }] },
    { id: 'CAS-3', number: '00001021', customerId: 'ACC-1', installationId: 'INS-1', subject: 'Reschedule installation to a weekend', priority: 'Medium',
      status: 'In Progress', openedAt: iso(-29 * HOUR), slaHours: 24, resolvedAt: null,
      events: [{ at: iso(-29 * HOUR), who: 'Asha Menon', kind: 'Opened', text: 'Nobody is home on weekdays. Can the crew come on Saturday?' }] },
  ],
};

// ---- helpers ----------------------------------------------------------------
const customer = (id) => db.customers.find((c) => c.id === id);
const withCustomer = (r) => ({ ...r, customerName: customer(r.customerId).name, city: customer(r.customerId).city });
function warrantyOf(installation) {
  if (!installation || !installation.goLiveDate) return { covered: false, until: null, reason: 'The system is not live yet, so the warranty has not started.' };
  const until = new Date(installation.goLiveDate);
  until.setFullYear(until.getFullYear() + WARRANTY_YEARS);
  const covered = until.getTime() > now();
  return { covered, until: until.toISOString(), reason: covered ? 'Inside the workmanship warranty.' : 'The workmanship warranty has ended.' };
}
function installationView(i) {
  return { ...withCustomer(i), stage: STAGES[i.stageIndex], stages: STAGES, warranty: warrantyOf(i) };
}
function caseView(c) {
  const due = new Date(c.openedAt).getTime() + c.slaHours * HOUR;
  const installation = db.installations.find((i) => i.id === c.installationId);
  return { ...withCustomer(c), slaDueAt: new Date(due).toISOString(), warranty: warrantyOf(installation) };
}
const fail = (message) => { throw new Error(message); };

// ---- "Apex" methods ---------------------------------------------------------
const apex = {
  // Sales
  'QuoteController.getOpportunities': () => db.opportunities.map(withCustomer),
  'QuoteController.getCatalog': () => db.catalog,
  'QuoteController.getQuotes': () => db.quotes.map(withCustomer),
  'QuoteController.saveQuote': ({ quote }) => {
    const opp = db.opportunities.find((o) => o.id === quote.opportunityId) || fail('Choose an opportunity first.');
    if (!(quote.systemKw > 0)) fail('System size must be more than zero.');
    const saved = { ...quote, id: nextId('QUO'), customerId: opp.customerId, opportunityName: opp.name, status: 'Presented', createdAt: iso(0) };
    db.quotes.unshift(saved);
    return withCustomer(saved);
  },
  'QuoteController.markQuoteWon': ({ quoteId }) => {
    const quote = db.quotes.find((q) => q.id === quoteId) || fail('Quote not found.');
    if (quote.status === 'Accepted') fail('This quote is already accepted.');
    quote.status = 'Accepted';
    db.opportunities = db.opportunities.filter((o) => o.id !== quote.opportunityId);
    const installation = {
      id: nextId('INS'), customerId: quote.customerId, systemKw: quote.systemKw, stageIndex: 0, crew: 'Unassigned',
      scheduledDate: iso(14 * DAY), goLiveDate: null, stageDates: [null, null, null, null, null],
    };
    db.installations.unshift(installation);
    return installationView(installation);
  },

  // Installations
  'InstallationController.getInstallations': () => db.installations.map(installationView),
  'InstallationController.advanceStage': ({ installationId }) => {
    const i = db.installations.find((x) => x.id === installationId) || fail('Installation not found.');
    if (i.stageIndex >= STAGES.length - 1) fail('This installation is already live.');
    i.stageDates[i.stageIndex] = iso(0);
    i.stageIndex += 1;
    if (i.stageIndex === STAGES.length - 1) {
      i.stageDates[i.stageIndex] = iso(0);
      i.goLiveDate = iso(0);
    }
    return installationView(i);
  },

  // Service
  'CaseController.getCases': () => db.cases.map(caseView),
  'CaseController.addComment': ({ caseId, text }) => {
    const c = db.cases.find((x) => x.id === caseId) || fail('Case not found.');
    if (!text || !text.trim()) fail('Write a comment first.');
    c.events.push({ at: iso(0), who: 'Service desk', kind: 'Comment', text: text.trim() });
    if (c.status === 'New') c.status = 'In Progress';
    return caseView(c);
  },
  'CaseController.resolveCase': ({ caseId }) => {
    const c = db.cases.find((x) => x.id === caseId) || fail('Case not found.');
    if (c.status === 'Resolved') fail('This case is already resolved.');
    c.status = 'Resolved';
    c.resolvedAt = iso(0);
    c.events.push({ at: iso(0), who: 'Service desk', kind: 'Resolved', text: 'Case resolved.' });
    return caseView(c);
  },

  // Agent actions: the same three jobs an Agentforce agent would be given.
  'AgentActions.getCustomers': () => db.customers.filter((c) => db.installations.some((i) => i.customerId === c.id)),
  'AgentActions.getInstallationStatus': ({ customerId }) => {
    const i = db.installations.find((x) => x.customerId === customerId);
    return i ? installationView(i) : null;
  },
  'AgentActions.checkWarranty': ({ customerId }) => {
    const i = db.installations.find((x) => x.customerId === customerId);
    return { ...warrantyOf(i), systemKw: i ? i.systemKw : null };
  },
  'AgentActions.bookServiceVisit': ({ customerId, reason }) => {
    const i = db.installations.find((x) => x.customerId === customerId) || fail('No installation found for this customer.');
    const c = {
      id: nextId('CAS'), number: String(1000 + ++counter).padStart(8, '0'), customerId, installationId: i.id,
      subject: `Service visit: ${reason}`, priority: 'Medium', status: 'New', openedAt: iso(0), slaHours: 48, resolvedAt: null,
      events: [{ at: iso(0), who: 'Agent', kind: 'Opened', text: `Service visit requested through the assistant. Reason: ${reason}.` }],
    };
    db.cases.unshift(c);
    return { ...caseView(c), visitDate: iso(2 * DAY) };
  },
};

export const apexMethods = Object.keys(apex);

// Called by the generated @salesforce/apex modules. Like a real Apex call it is
// asynchronous, returns a copy of the data, and rejects with `body.message`.
export function callApex(method, params) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(clone(apex[method](clone(params || {}))));
      } catch (e) {
        reject({ body: { message: e.message } });
      }
    }, 220);
  });
}
