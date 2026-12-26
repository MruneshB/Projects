// Destination data. Prices are illustrative, in US dollars per person per night.
window.WayfareData = (() => {
  'use strict';

  const DESTINATIONS = [
    { id: 'kyoto', name: 'Kyoto', country: 'Japan', region: 'Asia', type: 'City', price: 140, lat: 35.0116, lon: 135.7681, best: 'March to May',
      blurb: 'Wooden townhouses, temple gardens and quiet lanes that come alive at dusk.',
      highlights: ['Walk the gates of Fushimi Inari', 'Arashiyama bamboo grove at sunrise', 'An evening in the Gion district'] },
    { id: 'santorini', name: 'Santorini', country: 'Greece', region: 'Europe', type: 'Beach', price: 210, lat: 36.3932, lon: 25.4615, best: 'May to October',
      blurb: 'White villages on a volcanic rim, with the Aegean spread out below.',
      highlights: ['Sunset from Oia', 'Sail around the caldera', 'Black sand at Perissa'] },
    { id: 'banff', name: 'Banff', country: 'Canada', region: 'Americas', type: 'Mountains', price: 180, lat: 51.1784, lon: -115.5708, best: 'June to September',
      blurb: 'Turquoise lakes and Rocky Mountain trails an hour from the nearest city.',
      highlights: ['Canoe on Lake Louise', 'Drive the Icefields Parkway', 'Soak in the Upper Hot Springs'] },
    { id: 'marrakech', name: 'Marrakech', country: 'Morocco', region: 'Africa', type: 'Desert', price: 95, lat: 31.6295, lon: -7.9811, best: 'March to May',
      blurb: 'Rose-coloured walls, crowded souks and the desert a day trip away.',
      highlights: ['Jemaa el-Fnaa after dark', 'The Majorelle Garden', 'A night in the Agafay desert'] },
    { id: 'reykjavik', name: 'Reykjavik', country: 'Iceland', region: 'Europe', type: 'Mountains', price: 230, lat: 64.1466, lon: -21.9426, best: 'June to August',
      blurb: 'A small, colourful capital surrounded by glaciers, geysers and lava fields.',
      highlights: ['The Golden Circle route', 'A geothermal lagoon', 'Northern lights in winter'] },
    { id: 'bali', name: 'Bali', country: 'Indonesia', region: 'Asia', type: 'Beach', price: 85, lat: -8.4095, lon: 115.1889, best: 'April to October',
      blurb: 'Surf beaches in the south, rice terraces and temples in the hills.',
      highlights: ['Tegalalang rice terraces', 'Sunset at Uluwatu temple', 'Snorkelling off Nusa Penida'] },
    { id: 'cape-town', name: 'Cape Town', country: 'South Africa', region: 'Africa', type: 'City', price: 120, lat: -33.9249, lon: 18.4241, best: 'November to March',
      blurb: 'A harbour city under Table Mountain, between two oceans.',
      highlights: ['Cable car up Table Mountain', 'Penguins at Boulders Beach', 'The Cape Peninsula drive'] },
    { id: 'lisbon', name: 'Lisbon', country: 'Portugal', region: 'Europe', type: 'City', price: 130, lat: 38.7223, lon: -9.1393, best: 'April to June',
      blurb: 'Seven hills of tiled houses, old trams and viewpoints over the river.',
      highlights: ['Tram 28 through Alfama', 'Pastries in Belem', 'A day trip to Sintra'] },
    { id: 'queenstown', name: 'Queenstown', country: 'New Zealand', region: 'Oceania', type: 'Mountains', price: 190, lat: -45.0312, lon: 168.6626, best: 'December to February',
      blurb: 'A lakeside town ringed by peaks, built for the outdoors.',
      highlights: ['Cruise Milford Sound', 'The Skyline gondola', 'Hike part of the Routeburn Track'] },
    { id: 'cusco', name: 'Cusco', country: 'Peru', region: 'Americas', type: 'Mountains', price: 90, lat: -13.5320, lon: -71.9675, best: 'May to September',
      blurb: 'The old Inca capital, high in the Andes and the gateway to Machu Picchu.',
      highlights: ['Train to Machu Picchu', 'The Sacred Valley', 'San Pedro market'] },
    { id: 'jaipur', name: 'Jaipur', country: 'India', region: 'Asia', type: 'Desert', price: 60, lat: 26.9124, lon: 75.7873, best: 'October to March',
      blurb: 'The Pink City: hilltop forts, palaces and bazaars at the edge of the Thar.',
      highlights: ['Amber Fort at opening time', 'The Hawa Mahal facade', 'Block-print workshops in Sanganer'] },
    { id: 'goa', name: 'Goa', country: 'India', region: 'Asia', type: 'Beach', price: 55, lat: 15.2993, lon: 74.1240, best: 'November to February',
      blurb: 'Long palm-lined beaches, Portuguese-era churches and slow afternoons.',
      highlights: ['Palolem beach at sunset', 'The churches of Old Goa', 'A spice plantation tour'] },
  ];

  const REGIONS = ['All', ...new Set(DESTINATIONS.map((d) => d.region))];
  const TYPES = ['All', ...new Set(DESTINATIONS.map((d) => d.type))];

  // Used until live rates load. Approximate.
  const FALLBACK_RATES = { USD: 1, EUR: 0.92, GBP: 0.79, INR: 84, JPY: 150, AUD: 1.52 };

  return { DESTINATIONS, REGIONS, TYPES, FALLBACK_RATES };
})();
