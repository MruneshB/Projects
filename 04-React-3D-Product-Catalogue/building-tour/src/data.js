// Everything the page says about the building. Positions are in metres, in the model's
// own space: x is left to right, y is up, z points out of the front door.

export const BUILDING = { name: 'Lumen House', place: 'A made-up building' }

export const FLOOR_HEIGHT = 3.2

/** One entry per stop of the tour, bottom to top. */
export const FLOORS = [
  {
    id: 'lobby',
    lift: 'G',
    level: 'Ground floor',
    title: 'The lobby',
    text: 'Walk in under the canopy. A four-storey glass atrium brings daylight down to the front desk.',
    facts: ['Double-height trees', 'Reception, 8 am to 8 pm', 'Step-free entrance'],
    hotspots: [
      { at: [0, 1.5, -3.4], title: 'Front desk', text: 'Parcels, visitor passes and room bookings are handled here.' },
      { at: [3.9, 1.0, -0.4], title: 'Lounge', text: 'Two seating corners for guests who are waiting.' },
    ],
  },
  {
    id: 'cafe',
    lift: '1',
    level: 'First floor',
    title: 'The café',
    text: 'Coffee from seven in the morning. Six tables, a long oak counter and a view down into the atrium.',
    facts: ['Seats 12', 'Open to visitors', 'Fresh bakes daily'],
    hotspots: [
      { at: [-2.4, 4.7, -3.6], title: 'Counter', text: 'Espresso machine, cake display and shelves of beans to take home.' },
      { at: [1.4, 4.2, -0.2], title: 'Balcony tables', text: 'The front row looks straight out through the glass facade.' },
    ],
  },
  {
    id: 'studio',
    lift: '2',
    level: 'Second floor',
    title: 'The studio',
    text: 'A shared workspace for small teams: six desks, a meeting table and a wall screen.',
    facts: ['6 desks', 'Meeting table for 6', 'Fibre internet'],
    hotspots: [
      { at: [-0.8, 7.7, -1.3], title: 'Desks', text: 'Each desk has a monitor, a task chair and a strip light overhead.' },
      { at: [3.3, 7.5, -2.4], title: 'Meeting corner', text: 'Book it by the hour. The wall screen connects without cables.' },
    ],
  },
  {
    id: 'apartment',
    lift: '3',
    level: 'Third floor',
    title: 'The apartment',
    text: 'A one-bedroom home with an open kitchen and living room, finished in oak and sage.',
    facts: ['72 m²', '1 bedroom', 'Fitted kitchen'],
    hotspots: [
      { at: [-3.0, 10.9, -4.6], title: 'Kitchen', text: 'Fitted units, a full-height fridge and a dining table for four.' },
      { at: [3.6, 10.6, -3.6], title: 'Bedroom', text: 'A quiet room behind the living room wall, with a king-size bed.' },
    ],
  },
  {
    id: 'roof',
    lift: 'R',
    level: 'Rooftop',
    title: 'The terrace',
    text: 'The tour ends in the open air: a deck with loungers, planters and a pergola for long dinners.',
    facts: ['Shared by residents', 'Pergola dining for 6', 'Evening lights'],
    hotspots: [
      { at: [3.3, 15.4, -1.8], title: 'Pergola', text: 'A dining table under timber slats and a string of lights.' },
      { at: [-3.4, 13.5, -1.0], title: 'Sun deck', text: 'Two loungers facing the afternoon sun.' },
    ],
  },
]

/**
 * The camera's route. "at" is the scroll position in sections (0 = the opening screen,
 * 1 = the lobby, 2 = the café and so on). Between two stops the camera glides in a
 * straight line, which takes it through the front door and then up the atrium. The lens
 * angle (fov, in degrees) is wider indoors, so a whole room fits.
 */
export const CAMERA_PATH = [
  { at: 0, position: [13, 8.5, 27], target: [0, 6.2, 0], fov: 50 },
  { at: 0.6, position: [0, 1.9, 13], target: [0, 1.8, 0], fov: 55 },
  { at: 1, position: [0, 1.75, 5.1], target: [0, 1.3, -3], fov: 58 },
  { at: 2, position: [0, 5.1, 5.2], target: [0, 4.3, -3], fov: 58 },
  { at: 3, position: [0, 8.3, 5.2], target: [0, 7.5, -3], fov: 58 },
  { at: 4, position: [0, 11.5, 5.2], target: [0, 10.7, -3], fov: 58 },
  { at: 5, position: [9, 18.5, 12], target: [0, 13.2, -1.5], fov: 50 },
]
