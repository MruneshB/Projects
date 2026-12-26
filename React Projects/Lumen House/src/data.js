// Everything the page says about the villa. The pictures themselves are rendered in Blender
// (see blender/build_villa.py) and live in public/views, once by day and once by night.

export const VILLA = { name: 'Lumen House', place: 'A made-up villa' }

/** How many pictures make up the fly-in from the garden to the front door. */
export const FLY_FRAMES = 24

/** The lift buttons, top to bottom. Each one jumps to the first stop on that level. */
export const LEVELS = [
  { key: '1', label: '1', name: 'First floor' },
  { key: 'G', label: 'G', name: 'Ground floor' },
  { key: 'P', label: 'P', name: 'Garden and pool' },
]

/**
 * One entry per stop of the tour, in scroll order. "id" is also the name of the picture.
 * Hotspot keys match the points listed in the Blender script, which works out where each
 * one falls in its picture and saves that to public/views/hotspots.json.
 */
export const STOPS = [
  {
    id: 'living',
    level: 'G',
    title: 'The living room',
    text: 'Step in from the terrace. One long room under a timber ceiling, with glass from floor to ceiling along the garden side.',
    facts: ['Oak floor', 'Sliding glass wall', 'Open to the kitchen'],
    hotspots: {
      sofa: { title: 'Sofa', text: 'A deep three-seater facing the garden, with a round oak table in front.' },
      art: { title: 'Painting', text: 'A three-metre canvas in terracotta and teal, lit from the ceiling.' },
    },
  },
  {
    id: 'kitchen',
    level: 'G',
    title: 'Kitchen and dining',
    text: 'A stone island for breakfast, a table for six, and dark fitted units along the back wall.',
    facts: ['Island with 3 stools', 'Dining for 6', 'Built-in oven'],
    hotspots: {
      island: { title: 'Island', text: 'A marble top that folds down both ends, with storage on the kitchen side.' },
      shelf: { title: 'Open shelf', text: 'One oak shelf runs the length of the worktop, above a stone splashback.' },
    },
  },
  {
    id: 'hall',
    level: 'G',
    title: 'Hall and study',
    text: 'Through the door from the living room: a desk by the garden, a wall of books, and the stairs up.',
    facts: ['Floating oak stairs', 'Study desk', 'Built-in bookshelves'],
    hotspots: {
      stairs: { title: 'Stairs', text: 'Nineteen oak treads fixed to the side wall, with open space beneath.' },
      desk: { title: 'Desk', text: 'A quiet place to work, looking out through the sliding glass.' },
    },
  },
  {
    id: 'bedroom',
    level: '1',
    title: 'The bedroom',
    text: 'The upper floor is one calm room: a king-size bed against a slatted oak wall, and glass on two sides.',
    facts: ['King-size bed', 'Balcony over the garden', 'Door to the roof terrace'],
    hotspots: {
      bed: { title: 'Bed', text: 'Linen bedding, two oak bedside tables and a leather bench at the foot.' },
      void: { title: 'Stair landing', text: 'A glass guard runs around the opening, so light reaches the hall below.' },
    },
  },
  {
    id: 'terrace',
    level: '1',
    title: 'The roof terrace',
    text: 'Step out of the bedroom onto a timber deck on the lower roof, with a corner sofa and a view of the pool.',
    facts: ['Timber deck', 'Glass balustrade', 'Corner sofa'],
    hotspots: {
      lounge: { title: 'Outdoor lounge', text: 'A corner sofa around a low concrete table, sheltered by planters.' },
      view: { title: 'Glass balustrade', text: 'A frameless glass guard keeps the view over the pool and garden open.' },
    },
  },
  {
    id: 'pool',
    level: 'P',
    title: 'Pool and garden',
    text: 'The tour ends back outside: an eight-metre pool set into the stone terrace, with hedges all around.',
    facts: ['8 m pool', 'Stone terrace', 'Private hedged garden'],
    hotspots: {
      water: { title: 'Pool', text: 'Tiled in pale teal and lit from under the water after dark.' },
      loungers: { title: 'Sun loungers', text: 'Two timber loungers on the afternoon side of the pool.' },
    },
  },
]
