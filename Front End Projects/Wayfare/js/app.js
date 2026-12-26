// Wayfare app logic. Plain JavaScript, no libraries.
(() => {
  'use strict';

  const { DESTINATIONS, REGIONS, TYPES, FALLBACK_RATES } = window.WayfareData;
  const { scene, LABELS } = window.WayfareScenes;

  // ---------- Helpers ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const byId = (id) => DESTINATIONS.find((d) => d.id === id);
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // Small element builder: h('p', { class: 'muted' }, 'text', childNode)
  function h(tag, props = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key === 'class') el.className = value;
      else if (key === 'html') el.innerHTML = value; // only ever given our own generated SVG
      else if (key === 'dataset') Object.assign(el.dataset, value);
      else if (key in el && !key.startsWith('aria')) el[key] = value;
      else el.setAttribute(key, value);
    }
    el.append(...kids.filter((k) => k != null));
    return el;
  }

  const store = {
    get(key, fallback) {
      try { const raw = localStorage.getItem(key); return raw == null ? fallback : JSON.parse(raw); }
      catch { return fallback; }
    },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } },
  };

  function todayISO() {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }
  function addDays(iso, days) {
    const d = new Date(`${iso}T12:00:00`);
    d.setDate(d.getDate() + days);
    return d;
  }
  const dayFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
  const longFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short' });

  // ---------- State ----------
  const MAX_NIGHTS = 14;
  const saved = store.get('wayfare.trip', {});
  const state = {
    filters: { q: '', region: 'All', type: 'All', budget: 250, sort: 'featured' },
    trip: {
      items: (Array.isArray(saved.items) ? saved.items : [])
        .filter((it) => it && byId(it.id))
        .map((it) => ({ id: it.id, nights: clamp(Number(it.nights) || 2, 1, MAX_NIGHTS) })),
      start: /^\d{4}-\d{2}-\d{2}$/.test(saved.start) && saved.start >= todayISO() ? saved.start : '',
      travellers: clamp(Number(saved.travellers) || 2, 1, 8),
    },
    currency: store.get('wayfare.currency', 'USD'),
    rates: { ...FALLBACK_RATES },
  };
  if (!(state.currency in state.rates)) state.currency = 'USD';

  const formatters = {};
  function money(usd) {
    const cur = state.currency;
    formatters[cur] ??= new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, maximumFractionDigits: 0 });
    return formatters[cur].format(usd * state.rates[cur]);
  }

  const inTrip = (id) => state.trip.items.some((it) => it.id === id);
  const tripNights = () => state.trip.items.reduce((sum, it) => sum + it.nights, 0);
  const tripTotal = () => state.trip.items.reduce((sum, it) => sum + byId(it.id).price * it.nights, 0) * state.trip.travellers;

  // Start and end date of every stop, or null when no start date is set.
  function tripDates() {
    if (!state.trip.start) return state.trip.items.map(() => null);
    let offset = 0;
    return state.trip.items.map((it) => {
      const from = addDays(state.trip.start, offset);
      offset += it.nights;
      return { from, to: addDays(state.trip.start, offset) };
    });
  }
  const rangeText = (r) => (r ? `${dayFmt.format(r.from)} to ${dayFmt.format(r.to)}` : 'Set a start date to see dates');

  // ---------- Toast ----------
  const toastEl = $('#toast');
  let toastTimer;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2600);
  }

  // ---------- Theme ----------
  const themeBtn = $('#theme-toggle');
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    themeBtn.setAttribute('aria-pressed', String(theme === 'dark'));
  }
  applyTheme(document.documentElement.dataset.theme);
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem('wayfare.theme', next); } catch { /* storage unavailable */ }
  });

  // ---------- Mobile navigation ----------
  const navToggle = $('.nav-toggle');
  const nav = $('#site-nav');
  function setNav(open) {
    nav.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
  }
  navToggle.addEventListener('click', () => setNav(navToggle.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setNav(false); });

  // ---------- Scroll reveal ----------
  const revealer = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-in');
          revealer.unobserve(entry.target);
        }
      }, { rootMargin: '0px 0px -8% 0px' })
    : null;
  function reveal(el) { revealer ? revealer.observe(el) : el.classList.add('is-in'); }
  $$('.reveal').forEach(reveal);

  // ---------- Destination grid ----------
  const grid = $('#grid');
  const cardTemplate = $('#card-template');
  let firstRender = true;

  function filtered() {
    const f = state.filters;
    const q = f.q.trim().toLowerCase();
    const list = DESTINATIONS.filter((d) =>
      (f.region === 'All' || d.region === f.region) &&
      (f.type === 'All' || d.type === f.type) &&
      d.price <= f.budget &&
      (!q || `${d.name} ${d.country} ${d.region} ${d.type}`.toLowerCase().includes(q)));
    const sorters = {
      'price-asc': (a, b) => a.price - b.price,
      'price-desc': (a, b) => b.price - a.price,
      name: (a, b) => a.name.localeCompare(b.name),
    };
    return sorters[f.sort] ? list.sort(sorters[f.sort]) : list;
  }

  function card(d, index) {
    const li = cardTemplate.content.firstElementChild.cloneNode(true);
    li.dataset.id = d.id;
    $('.card-art', li).innerHTML = scene(d, 'day', { decorative: true });
    $('[data-f="type"]', li).textContent = d.type;
    $('[data-f="region"]', li).textContent = d.region;
    $('.card-link', li).textContent = `${d.name}, ${d.country}`;
    $('.card-blurb', li).textContent = d.blurb;
    $('[data-f="price"]', li).textContent = money(d.price);
    setToggle($('[data-action="toggle"]', li), d);
    if (firstRender) {
      li.classList.add('reveal');
      li.style.setProperty('--delay', `${(index % 4) * 70}ms`);
      reveal(li);
    }
    return li;
  }

  function setToggle(btn, d) {
    const added = inTrip(d.id);
    btn.setAttribute('aria-pressed', String(added));
    btn.textContent = added ? 'In trip' : 'Add to trip';
    btn.setAttribute('aria-label', `${added ? 'Remove' : 'Add'} ${d.name} ${added ? 'from' : 'to'} trip`);
  }

  function renderGrid() {
    const list = filtered();
    grid.replaceChildren(...list.map(card));
    firstRender = false;
    $('#result-count').textContent = `${plural(list.length, 'destination')} of ${DESTINATIONS.length}`;
    $('#empty').hidden = list.length > 0;
  }

  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const d = byId(btn.closest('.card').dataset.id);
    if (btn.dataset.action === 'details') openDestination(d, btn);
    else toggleTrip(d);
  });

  // ---------- Filters ----------
  const fq = $('#f-q'), fType = $('#f-type'), fBudget = $('#f-budget'), fSort = $('#f-sort');
  const chipRow = $('#region-chips');

  fType.append(...TYPES.map((t) => h('option', { value: t }, t === 'All' ? 'Any landscape' : t)));
  chipRow.append(...REGIONS.map((r) => h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', dataset: { region: r } }, r === 'All' ? 'All regions' : r)));
  fBudget.max = String(Math.ceil(Math.max(...DESTINATIONS.map((d) => d.price)) / 10) * 10);
  fBudget.value = fBudget.max;
  state.filters.budget = Number(fBudget.max);

  function syncFilterControls() {
    const f = state.filters;
    fq.value = f.q; fType.value = f.type; fBudget.value = String(f.budget); fSort.value = f.sort;
    $('#f-budget-out').textContent = `up to ${money(f.budget)}`;
    $$('.chip', chipRow).forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.region === f.region)));
  }
  function setFilters(patch) {
    Object.assign(state.filters, patch);
    syncFilterControls();
    renderGrid();
  }

  let typing;
  fq.addEventListener('input', () => {
    clearTimeout(typing);
    typing = setTimeout(() => setFilters({ q: fq.value }), 150);
  });
  fType.addEventListener('change', () => setFilters({ type: fType.value }));
  fSort.addEventListener('change', () => setFilters({ sort: fSort.value }));
  fBudget.addEventListener('input', () => setFilters({ budget: Number(fBudget.value) }));
  chipRow.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) setFilters({ region: chip.dataset.region });
  });
  $('#filters').addEventListener('submit', (e) => e.preventDefault());
  $('#reset-filters').addEventListener('click', () => {
    setFilters({ q: '', region: 'All', type: 'All', budget: Number(fBudget.max), sort: 'featured' });
    fq.focus();
  });

  // ---------- Hero ----------
  const heroPick = DESTINATIONS[1];
  $('#hero-scene').innerHTML = scene(heroPick, 'sunset');
  $('#hero-caption').textContent = `${heroPick.name}, ${heroPick.country}`;
  $('#where-list').append(...[...new Set(DESTINATIONS.flatMap((d) => [d.name, d.country]))].map((v) => h('option', { value: v })));

  const sStart = $('#s-start'), sTravellers = $('#s-travellers');
  $('#hero-search').addEventListener('submit', (e) => {
    e.preventDefault();
    if (sStart.value && sStart.value >= todayISO()) state.trip.start = sStart.value;
    state.trip.travellers = clamp(Number(sTravellers.value) || 1, 1, 8);
    saveTrip();
    setFilters({ q: $('#s-where').value, region: 'All', type: 'All', budget: Number(fBudget.max) });
    $('#destinations').scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  });

  // ---------- Trip planner ----------
  const tripList = $('#trip-list');
  const tripStart = $('#trip-start'), tripTravellers = $('#trip-travellers');
  const bookBtn = $('#book-btn'), clearBtn = $('#clear-btn');
  const countBadge = $('#trip-count');

  function saveTrip() {
    store.set('wayfare.trip', state.trip);
    renderPlanner();
    $$('.card', grid).forEach((li) => setToggle($('[data-action="toggle"]', li), byId(li.dataset.id)));
  }

  function toggleTrip(d) {
    if (inTrip(d.id)) {
      state.trip.items = state.trip.items.filter((it) => it.id !== d.id);
      toast(`${d.name} removed from your trip`);
    } else {
      state.trip.items.push({ id: d.id, nights: 2 });
      toast(`${d.name} added to your trip`);
      countBadge.classList.remove('bump');
      void countBadge.offsetWidth; // restart the animation
      countBadge.classList.add('bump');
    }
    saveTrip();
  }

  function iconButton(label, action, path, disabled = false) {
    return h('button', { type: 'button', class: 'icon-btn', 'aria-label': label, disabled, dataset: { action },
      html: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>` });
  }

  function renderPlanner() {
    const { items, travellers, start } = state.trip;
    const dates = tripDates();
    tripList.replaceChildren(...items.map((it, i) => {
      const d = byId(it.id);
      return h('li', { class: 'trip-item', dataset: { id: d.id } },
        h('div', { class: 'trip-art', html: scene(d, 'day', { decorative: true }) }),
        h('div', { class: 'trip-info' },
          h('h3', {}, `${d.name}, ${d.country}`),
          h('p', { class: 'muted' }, rangeText(dates[i]))),
        h('div', { class: 'trip-controls' },
          h('div', { class: 'stepper', role: 'group', 'aria-label': `Nights in ${d.name}` },
            iconButton(`One night fewer in ${d.name}`, 'dec', 'M6 12h12', it.nights <= 1),
            h('output', {}, plural(it.nights, 'night')),
            iconButton(`One night more in ${d.name}`, 'inc', 'M12 6v12M6 12h12', it.nights >= MAX_NIGHTS)),
          h('p', { class: 'trip-sub' }, money(d.price * it.nights * travellers)),
          h('div', { class: 'trip-actions' },
            iconButton(`Move ${d.name} earlier`, 'up', 'M12 18V6M6 12l6-6 6 6', i === 0),
            iconButton(`Move ${d.name} later`, 'down', 'M12 6v12M6 12l6 6 6-6', i === items.length - 1),
            iconButton(`Remove ${d.name}`, 'remove', 'M6 6l12 12M18 6 6 18'))));
    }));

    $('#trip-empty').hidden = items.length > 0;
    tripStart.value = start;
    tripTravellers.value = String(travellers);
    sTravellers.value = String(travellers);
    if (start) sStart.value = start;
    $('#sum-stops').textContent = String(items.length);
    $('#sum-nights').textContent = String(tripNights());
    $('#sum-total').textContent = money(tripTotal());
    bookBtn.disabled = clearBtn.disabled = items.length === 0;
    countBadge.textContent = String(items.length);
    $('#trip-count-text').textContent = plural(items.length, 'stop');
  }

  tripList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const id = btn.closest('.trip-item').dataset.id;
    const items = state.trip.items;
    const i = items.findIndex((it) => it.id === id);
    const action = btn.dataset.action;
    if (action === 'inc') items[i].nights = clamp(items[i].nights + 1, 1, MAX_NIGHTS);
    if (action === 'dec') items[i].nights = clamp(items[i].nights - 1, 1, MAX_NIGHTS);
    if (action === 'up' && i > 0) [items[i - 1], items[i]] = [items[i], items[i - 1]];
    if (action === 'down' && i < items.length - 1) [items[i + 1], items[i]] = [items[i], items[i + 1]];
    if (action === 'remove') { toggleTrip(byId(id)); return; }
    saveTrip();
    // Rendering replaced the button, so put focus back on its replacement.
    const again = $(`.trip-item[data-id="${id}"] [data-action="${action}"]`, tripList);
    (again && !again.disabled ? again : $(`.trip-item[data-id="${id}"] [data-action]:not(:disabled)`, tripList))?.focus();
  });

  tripStart.addEventListener('change', () => {
    state.trip.start = tripStart.value && tripStart.value >= todayISO() ? tripStart.value : '';
    saveTrip();
  });
  tripTravellers.addEventListener('change', () => {
    state.trip.travellers = clamp(Number(tripTravellers.value) || 1, 1, 8);
    saveTrip();
  });
  clearBtn.addEventListener('click', () => {
    state.trip.items = [];
    saveTrip();
    toast('Trip cleared');
  });
  bookBtn.addEventListener('click', openBooking);

  // ---------- Dialog basics ----------
  // Clicking the dimmed area outside a dialog closes it; so does any [data-close] button.
  $$('dialog').forEach((dialog) => {
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
    });
  });

  // ---------- Destination dialog ----------
  const destDialog = $('#dest-dialog');
  const track = $('#carousel-track'), dots = $('#carousel-dots'), carousel = $('#carousel');
  const VARIANTS = ['day', 'sunset', 'night'];
  let current = null, slide = 0, opener = null;

  function openDestination(d, from) {
    current = d;
    opener = from;
    $('#dd-meta').textContent = `${d.type} · ${d.region}`;
    $('#dd-title').textContent = `${d.name}, ${d.country}`;
    $('#dd-blurb').textContent = d.blurb;
    $('#dd-best').textContent = d.best;
    $('#dd-highlights').replaceChildren(...d.highlights.map((text) => h('li', {}, text)));
    track.replaceChildren(...VARIANTS.map((v) => h('div', { class: 'carousel-slide', html: scene(d, v) })));
    dots.replaceChildren(...VARIANTS.map((v, i) => h('button', { type: 'button', class: 'carousel-dot', 'aria-label': `Show ${d.name} ${LABELS[v]}`, dataset: { index: String(i) } })));
    goTo(0);
    refreshDestination();
    destDialog.showModal();
    loadWeather(d);
  }

  function refreshDestination() {
    if (!current) return;
    $('#dd-price').textContent = `${money(current.price)} a night`;
    const added = inTrip(current.id);
    $('#dd-toggle').textContent = added ? 'Remove from trip' : 'Add to trip';
  }

  function goTo(index) {
    slide = (index + VARIANTS.length) % VARIANTS.length;
    track.style.transform = `translateX(${-100 * slide}%)`;
    $$('.carousel-dot', dots).forEach((dot, i) => dot.setAttribute('aria-current', String(i === slide)));
    $('#carousel-caption').textContent = `${current.name} ${LABELS[VARIANTS[slide]]} (${slide + 1} of ${VARIANTS.length})`;
  }

  carousel.addEventListener('click', (e) => {
    const arrow = e.target.closest('.carousel-btn');
    const dot = e.target.closest('.carousel-dot');
    if (arrow) goTo(slide + Number(arrow.dataset.dir));
    if (dot) goTo(Number(dot.dataset.index));
  });
  carousel.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { goTo(slide - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { goTo(slide + 1); e.preventDefault(); }
  });
  let swipeX = null;
  carousel.addEventListener('pointerdown', (e) => { swipeX = e.clientX; });
  carousel.addEventListener('pointerup', (e) => {
    if (swipeX == null) return;
    const dx = e.clientX - swipeX;
    swipeX = null;
    if (Math.abs(dx) > 40 && !e.target.closest('button')) goTo(slide + (dx < 0 ? 1 : -1));
  });

  $('#dd-toggle').addEventListener('click', () => { toggleTrip(current); refreshDestination(); });
  destDialog.addEventListener('close', () => {
    weatherRequest?.abort();
    current = null;
    if (opener?.isConnected) opener.focus();
  });

  // ---------- Live weather (Open-Meteo) ----------
  const weatherBox = $('#dd-weather');
  const weatherCache = new Map();
  let weatherRequest = null;

  function weatherLabel(code) {
    if (code === 0) return 'Clear sky';
    if (code <= 3) return 'Partly cloudy';
    if (code <= 48) return 'Fog';
    if (code <= 57) return 'Drizzle';
    if (code <= 67) return 'Rain';
    if (code <= 77) return 'Snow';
    if (code <= 82) return 'Rain showers';
    if (code <= 86) return 'Snow showers';
    return 'Thunderstorm';
  }

  function showWeather(data) {
    const now = data.current, daily = data.daily;
    weatherBox.replaceChildren(
      h('p', { class: 'weather-now' },
        h('span', { class: 'weather-temp' }, `${Math.round(now.temperature_2m)}°C`),
        h('span', {}, `${weatherLabel(now.weather_code)}, wind ${Math.round(now.wind_speed_10m)} km/h`)),
      h('ul', { class: 'weather-days' }, ...daily.time.map((day, i) => h('li', {},
        h('span', {}, i === 0 ? 'Today' : weekdayFmt.format(new Date(`${day}T12:00:00`))),
        h('span', { class: 'muted' }, weatherLabel(daily.weather_code[i])),
        h('span', {}, `${Math.round(daily.temperature_2m_max[i])}° / ${Math.round(daily.temperature_2m_min[i])}°`)))));
  }

  async function loadWeather(d) {
    if (weatherCache.has(d.id)) { showWeather(weatherCache.get(d.id)); return; }
    weatherBox.replaceChildren(
      h('p', { class: 'sr-only' }, 'Loading weather'),
      h('div', { class: 'skeleton', style: 'width:55%;height:2.2em' }),
      h('div', { class: 'skeleton', style: 'width:90%' }),
      h('div', { class: 'skeleton', style: 'width:80%' }));
    weatherRequest?.abort();
    weatherRequest = new AbortController();
    const url = 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
      latitude: d.lat, longitude: d.lon,
      current: 'temperature_2m,weather_code,wind_speed_10m',
      daily: 'temperature_2m_max,temperature_2m_min,weather_code',
      forecast_days: 3, timezone: 'auto',
    });
    try {
      const res = await fetch(url, { signal: weatherRequest.signal });
      if (!res.ok) throw new Error(`Weather request failed: ${res.status}`);
      const data = await res.json();
      weatherCache.set(d.id, data);
      if (current?.id === d.id) showWeather(data);
    } catch (err) {
      if (err.name !== 'AbortError' && current?.id === d.id) {
        weatherBox.replaceChildren(h('p', { class: 'muted' }, 'Weather is unavailable right now.'));
      }
    }
  }

  // ---------- Currency (Frankfurter) ----------
  const currencySelect = $('#currency');
  currencySelect.append(...Object.keys(FALLBACK_RATES).map((c) => h('option', { value: c }, c)));
  currencySelect.value = state.currency;
  currencySelect.addEventListener('change', () => {
    state.currency = currencySelect.value;
    store.set('wayfare.currency', state.currency);
    renderAll();
  });

  async function loadRates() {
    const note = $('#rates-note');
    note.textContent = 'Using approximate rates.';
    try {
      const symbols = Object.keys(FALLBACK_RATES).filter((c) => c !== 'USD').join(',');
      const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=USD&symbols=${symbols}`);
      if (!res.ok) throw new Error(`Rates request failed: ${res.status}`);
      const data = await res.json();
      for (const [code, rate] of Object.entries(data.rates)) {
        if (code in state.rates && Number.isFinite(rate) && rate > 0) state.rates[code] = rate;
      }
      note.textContent = `Rates from ${data.date}.`;
      renderAll();
    } catch { /* keep the approximate rates */ }
  }

  // ---------- Booking form ----------
  const bookingDialog = $('#booking-dialog');
  const bookingForm = $('#booking-form');
  const stepEls = $$('.step', bookingForm);
  const progress = $$('#booking-steps li');
  const backBtn = $('#b-back'), nextBtn = $('#b-next');
  const bStart = $('#b-start'), bTravellers = $('#b-travellers');
  let step = 0, lastBooking = null;

  function openBooking() {
    bookingForm.reset();
    $$('.error', bookingForm).forEach((p) => { p.hidden = true; });
    $$('[aria-invalid]', bookingForm).forEach((el) => el.removeAttribute('aria-invalid'));
    bStart.min = todayISO();
    bStart.value = state.trip.start;
    bTravellers.value = String(state.trip.travellers);
    showStep(0);
    bookingDialog.showModal();
  }

  function itineraryList(className) {
    const dates = tripDates();
    return h('ul', { class: className }, ...state.trip.items.map((it, i) => {
      const d = byId(it.id);
      return h('li', {},
        h('span', {}, `${i + 1}. ${d.name}, ${d.country}`),
        h('span', {}, `${plural(it.nights, 'night')}${dates[i] ? `, ${rangeText(dates[i])}` : ''}`));
    }));
  }

  function showStep(index) {
    step = index;
    stepEls.forEach((el, i) => { el.hidden = i !== step; });
    progress.forEach((li, i) => {
      li.classList.toggle('is-done', i < step);
      i === step ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current');
    });
    backBtn.hidden = step === 0 || step === 3;
    nextBtn.textContent = ['Continue', 'Review trip', 'Confirm booking', 'Done'][step];

    if (step === 0) $('#b-itinerary').replaceChildren(itineraryList('itinerary'));
    if (step === 2) {
      const data = new FormData(bookingForm);
      $('#b-review').replaceChildren(
        itineraryList('review-list'),
        h('p', { class: 'review-total' }, h('span', {}, `Total for ${plural(state.trip.travellers, 'traveller')}`), h('span', {}, money(tripTotal()))),
        h('p', { class: 'review-who' }, `Starting ${longFmt.format(addDays(state.trip.start, 0))}. Lead traveller: ${data.get('name')}, ${data.get('email')}.`));
    }
    const focusTarget = step === 3 ? $('#b-done') : $('input, textarea', stepEls[step]) || nextBtn;
    focusTarget.focus();
  }

  function errorMessage(el) {
    const v = el.validity;
    const label = (el.labels[0]?.textContent || 'This field').replace(' (optional)', '');
    if (v.valueMissing) return el.type === 'checkbox' ? 'Tick this box to continue.' : `${label} is required.`;
    if (v.typeMismatch || v.patternMismatch) return `Enter a valid ${label.toLowerCase()}.`;
    if (v.tooShort) return `${label} is too short.`;
    if (v.rangeUnderflow || v.rangeOverflow) {
      return el.type === 'date' ? 'Choose today or a later date.' : `${label} must be between ${el.min} and ${el.max}.`;
    }
    return el.validationMessage;
  }

  function showError(el) {
    const message = el.validity.valid ? '' : errorMessage(el);
    const box = $(`#${el.id}-err`);
    if (box) { box.textContent = message; box.hidden = !message; }
    message ? el.setAttribute('aria-invalid', 'true') : el.removeAttribute('aria-invalid');
    return !message;
  }

  function validateStep() {
    const invalid = $$('input, textarea', stepEls[step]).filter((el) => !showError(el));
    invalid[0]?.focus();
    return invalid.length === 0;
  }

  // Clear an error as soon as the field is fixed.
  bookingForm.addEventListener('input', (e) => {
    if (e.target.getAttribute('aria-invalid') === 'true') showError(e.target);
  });
  [bStart, bTravellers].forEach((el) => el.addEventListener('change', () => {
    if (bStart.validity.valid) state.trip.start = bStart.value;
    if (bTravellers.validity.valid) state.trip.travellers = Number(bTravellers.value);
    saveTrip();
    $('#b-itinerary').replaceChildren(itineraryList('itinerary'));
  }));

  backBtn.addEventListener('click', () => showStep(step - 1));

  bookingForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (step === 3) { bookingDialog.close(); return; }
    if (!validateStep()) return;
    if (step < 2) { showStep(step + 1); return; }
    confirmBooking();
  });

  function confirmBooking() {
    const data = new FormData(bookingForm);
    const ref = `WF-${Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, 'X')}`;
    const dates = tripDates();
    lastBooking = [
      `Wayfare itinerary ${ref} (demo, not a real booking)`,
      `Lead traveller: ${data.get('name')}`,
      `Travellers: ${state.trip.travellers}`,
      `Start: ${longFmt.format(addDays(state.trip.start, 0))}`,
      '',
      ...state.trip.items.map((it, i) => {
        const d = byId(it.id);
        return `${i + 1}. ${d.name}, ${d.country}: ${plural(it.nights, 'night')}, ${rangeText(dates[i])}`;
      }),
      '',
      `Total: ${money(tripTotal())}`,
      data.get('notes') ? `Requests: ${data.get('notes')}` : null,
    ].filter((line) => line != null).join('\n');

    $('#b-done').replaceChildren(
      h('div', { html: '<svg class="done-mark" viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="36"/><path d="M21 37l10 10 20-22"/></svg>' }),
      h('h3', {}, 'Your demo trip is confirmed'),
      h('p', { class: 'muted' }, `Thanks, ${String(data.get('name')).split(' ')[0]}. Nothing was charged and nothing was sent.`),
      h('p', { class: 'ref' }, ref),
      h('button', { type: 'button', class: 'btn', id: 'b-download', dataset: { ref } }, 'Download itinerary'));
    showStep(3);
    state.trip.items = [];
    saveTrip();
  }

  bookingForm.addEventListener('click', (e) => {
    const btn = e.target.closest('#b-download');
    if (!btn || !lastBooking) return;
    const url = URL.createObjectURL(new Blob([lastBooking], { type: 'text/plain' }));
    h('a', { href: url, download: `wayfare-${btn.dataset.ref}.txt` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  // ---------- Start ----------
  function renderAll() {
    syncFilterControls();
    renderGrid();
    renderPlanner();
    refreshDestination();
  }

  const minDate = todayISO();
  [sStart, tripStart].forEach((el) => { el.min = minDate; });
  renderAll();
  loadRates();
})();
