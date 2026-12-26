// Product content for the demo. Everything here is made up.

export const PRODUCT = { name: 'Keyline K60', price: 8499 }

// The layers of the keyboard, top to bottom, in the order they are explained on scroll.
// `lift` is how far each part travels (in key units) when the keyboard is fully exploded.
export const LAYERS = [
  { part: 'Keycaps', title: 'Keycaps', text: 'Double-shot PBT, 1.5 mm thick. The legends never fade.', lift: 3.0 },
  { part: 'Switches', title: 'Switches', text: 'Hot-swappable linear switches, lubed at the factory.', lift: 1.7 },
  { part: 'Plate', title: 'Brass plate', text: 'Every switch clips into its own cut-out for a firm, even landing.', lift: 0.5 },
  { part: 'PCB', title: 'Circuit board', text: 'Hot-swap sockets, per-key diodes, USB-C and 1000 Hz polling.', lift: -0.6 },
  { part: 'Case', title: 'Aluminium case', text: 'Machined from one block, then anodised.', lift: -1.9 },
]

export const OPTIONS = {
  case: [
    { name: 'Graphite', colour: '#2b2e35' },
    { name: 'Silver', colour: '#c9ccd1' },
    { name: 'Navy', colour: '#1d2b4f' },
  ],
  keycaps: [
    { name: 'Cream', colour: '#e9e6df' },
    { name: 'Charcoal', colour: '#3a3d44' },
    { name: 'Sage', colour: '#a9b8a2' },
  ],
  accent: [
    { name: 'Orange', colour: '#ff7a2f' },
    { name: 'Teal', colour: '#1fb5a6' },
    { name: 'Red', colour: '#e5484d' },
  ],
}

export const SPECS = [
  ['Layout', '60%, 61 keys'],
  ['Switches', 'Linear, 45 g, hot-swappable'],
  ['Connection', 'USB-C, 1000 Hz'],
  ['Case', 'CNC aluminium'],
  ['Weight', '820 g'],
  ['Size', '295 × 105 × 38 mm'],
]
