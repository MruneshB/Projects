// Stand-in for lightning/platformShowToastEvent. On the platform the Lightning
// container catches this event and shows the toast; here the app shell does.
export class ShowToastEvent extends CustomEvent {
  constructor({ title, message, variant = 'info' }) {
    super('lightning__showtoast', { bubbles: true, composed: true, detail: { title, message, variant } });
  }
}
