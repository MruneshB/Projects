// Entry point of the demo page. Synthetic shadow lets the global design-system
// stylesheet reach inside components, as it does on Salesforce.
import '@lwc/synthetic-shadow';
import { createElement } from 'lwc';
import App from 'c/solarDeskApp';

const app = createElement('c-solar-desk-app', { is: App });
// Keep the open tab in the address, so a tab can be linked to (…/demo/#cases).
const fromHash = () => {
    app.activeTab = location.hash.slice(1);
};
fromHash();
window.addEventListener('hashchange', fromHash);
app.addEventListener('tabchange', (event) => history.replaceState(null, '', `#${event.detail.tab}`));
document.getElementById('app').appendChild(app);

// On Salesforce the Lightning container shows toasts. Here the page does.
const tray = document.getElementById('toasts');
document.addEventListener('lightning__showtoast', (event) => {
    const { title, message, variant } = event.detail;
    const toast = document.createElement('div');
    toast.className = `slds-notify slds-notify_toast slds-theme_${variant === 'error' ? 'error' : 'success'} toast`;
    toast.setAttribute('role', 'status');
    const heading = document.createElement('h2');
    heading.className = 'slds-text-heading_small';
    heading.textContent = title;
    const body = document.createElement('p');
    body.textContent = message;
    toast.append(heading, body);
    tray.appendChild(toast);
    setTimeout(() => toast.remove(), 4500);
});
