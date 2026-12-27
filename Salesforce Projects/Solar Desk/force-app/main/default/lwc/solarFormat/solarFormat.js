// Shared formatting helpers. A folder with only a .js file is a service
// component: other components import it as 'c/solarFormat'.
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const HOUR = 60 * 60 * 1000;

export const money = (amount) => inr.format(Math.round(amount || 0));

export const shortDate = (iso) =>
    iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

export const dateTime = (iso) =>
    iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';

// "3 h", "2 d 4 h" or "40 min" for a span of milliseconds.
export function duration(ms) {
    const abs = Math.abs(ms);
    if (abs < HOUR) return `${Math.max(1, Math.round(abs / 60000))} min`;
    const hours = Math.floor(abs / HOUR);
    if (hours < 24) return `${hours} h`;
    const rest = hours % 24;
    return rest ? `${Math.floor(hours / 24)} d ${rest} h` : `${Math.floor(hours / 24)} d`;
}

// The message of a failed Apex call, whatever shape the error has.
export function errorMessage(error) {
    return (error && error.body && error.body.message) || (error && error.message) || 'Something went wrong.';
}
