// Draws each destination as an SVG illustration, so the site ships no image files.
// The same destination always gets the same drawing: shapes come from a seeded random generator.
window.WayfareScenes = (() => {
  'use strict';

  const W = 400, H = 260;
  let uid = 0;

  const SKY = {
    day: ['#5fb8ee', '#dff3ff'],
    sunset: ['#4d4594', '#ff9e6d'],
    night: ['#060b22', '#27356e'],
  };
  const LAND = {
    Mountains: ['#8496b0', '#4f6f5e', '#2f4a3d'],
    Beach: ['#2596b0', '#f1d9a2', '#2f7d4f'],
    City: ['#8f9ab5', '#4a546e', '#2b3247'],
    Desert: ['#e6bd7e', '#cf8f4a', '#9c5d2e'],
  };
  const LABELS = { day: 'by day', sunset: 'at sunset', night: 'after dark' };

  function hash(text) {
    let h = 2166136261;
    for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function seeded(seed) {
    let a = seed;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const n = (v) => v.toFixed(1);

  function ridge(r, base, amp, step, fill) {
    let d = `M0 ${H} L0 ${base}`;
    for (let x = 0, i = 0; x <= W; x += step, i++) {
      const lift = amp * (0.35 + 0.65 * r()) * (i % 2 ? 1 : 0.4);
      d += ` L${x} ${n(base - lift)}`;
    }
    return `<path d="${d} L${W} ${H} Z" fill="${fill}"/>`;
  }

  function mountains(r, c) {
    let trees = '';
    for (let i = 0; i < 9; i++) {
      const x = 15 + i * 45 + r() * 20, s = 12 + r() * 12;
      trees += `<path d="M${n(x)} ${n(236 - s * 2)} l${n(s * 0.6)} ${n(s * 2)} h${n(-s * 1.2)} z" fill="#1f3a2e"/>`;
    }
    return [ridge(r, 175, 105, 40, c[0]) + ridge(r, 205, 60, 50, c[1]) + `<rect y="232" width="${W}" height="28" fill="${c[2]}"/>` + trees, ''];
  }

  function beach(r, c) {
    let waves = '';
    for (let i = 0; i < 4; i++) {
      const y = 158 + i * 14, x = r() * 60;
      waves += `<path d="M${n(x)} ${y} q20 -6 40 0 t40 0 t40 0 t40 0" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".45"/>`;
    }
    const ix = 230 + r() * 80;
    const island = `<ellipse cx="${n(ix)}" cy="146" rx="${n(40 + r() * 30)}" ry="${n(10 + r() * 8)}" fill="#5f8f8a"/>`;
    const px = 60 + r() * 30;
    let leaves = '';
    for (const [dx, dy] of [[-44, 8], [-30, -22], [4, -30], [36, -16], [46, 12]]) {
      leaves += `<path d="M${n(px + 16)} 132 q${dx / 2} ${dy - 12} ${dx} ${dy} q${-dx / 2} ${-dy / 3} ${-dx} ${-dy}" fill="${c[2]}"/>`;
    }
    const palm = `<path d="M${n(px)} 226 q4 -50 16 -94" fill="none" stroke="#7a5230" stroke-width="6" stroke-linecap="round"/>${leaves}`;
    return [
      `<rect y="140" width="${W}" height="120" fill="${c[0]}"/>${island}${waves}` +
      `<path d="M0 ${H} L0 214 Q130 184 ${W} 236 L${W} ${H} Z" fill="${c[1]}"/>${palm}`, ''];
  }

  function city(r, c, variant) {
    let far = '', near = '', lights = '';
    for (let x = -5; x < W; ) {
      const w = 16 + r() * 22, hgt = 50 + r() * 70;
      far += `<rect x="${n(x)}" y="${n(215 - hgt)}" width="${n(w)}" height="${n(hgt)}" fill="${c[0]}"/>`;
      x += w + 2;
    }
    for (let x = -8; x < W; ) {
      const w = 26 + r() * 26, hgt = 40 + r() * 100, top = 232 - hgt;
      near += `<rect x="${n(x)}" y="${n(top)}" width="${n(w)}" height="${n(hgt)}" fill="${c[1]}"/>`;
      for (let wy = top + 8; wy < 222; wy += 12) {
        for (let wx = x + 5; wx < x + w - 6; wx += 9) {
          const on = r() > 0.45;
          if (variant === 'night') { if (on) lights += `<rect x="${n(wx)}" y="${n(wy)}" width="4" height="6" fill="#ffd866"/>`; }
          else near += `<rect x="${n(wx)}" y="${n(wy)}" width="4" height="6" fill="#fff" opacity="${on ? 0.4 : 0.15}"/>`;
        }
      }
      x += w + 3;
    }
    return [far + near + `<rect y="230" width="${W}" height="30" fill="${c[2]}"/>`, lights];
  }

  function desert(r, c) {
    const a = 150 + r() * 30, b = 185 + r() * 20;
    let cacti = '';
    for (let i = 0; i < 2; i++) {
      const x = 50 + i * 230 + r() * 60, y = 196 + i * 8;
      cacti += `<g fill="none" stroke="#3f6b4a" stroke-width="7" stroke-linecap="round"><path d="M${n(x)} ${y + 34} v-34"/><path d="M${n(x)} ${y + 20} h-10 v-10"/><path d="M${n(x)} ${y + 14} h10 v-12"/></g>`;
    }
    return [
      `<path d="M0 195 Q100 ${n(a)} 210 188 T${W} 172 L${W} ${H} L0 ${H} Z" fill="${c[0]}"/>` +
      `<path d="M0 222 Q150 ${n(b)} 270 216 T${W} 206 L${W} ${H} L0 ${H} Z" fill="${c[1]}"/>` +
      `<path d="M0 248 Q200 218 ${W} 244 L${W} ${H} L0 ${H} Z" fill="${c[2]}"/>${cacti}`, ''];
  }

  const DRAW = { Mountains: mountains, Beach: beach, City: city, Desert: desert };

  function celestial(r, variant) {
    if (variant === 'day') {
      let clouds = '';
      for (let i = 0; i < 3; i++) {
        const x = 40 + i * 120 + r() * 50, y = 30 + r() * 45, s = 0.7 + r() * 0.6;
        clouds += `<g fill="#fff" opacity=".85" transform="translate(${n(x)} ${n(y)}) scale(${n(s)})"><ellipse rx="26" ry="10"/><ellipse cx="-10" cy="-8" rx="14" ry="10"/><ellipse cx="10" cy="-10" rx="16" ry="12"/></g>`;
      }
      return [`<circle cx="322" cy="58" r="26" fill="#fff6c9"/>${clouds}`, ''];
    }
    if (variant === 'sunset') {
      return ['<circle cx="200" cy="162" r="46" fill="#ffd27a"/><circle cx="200" cy="162" r="70" fill="#ffd27a" opacity=".25"/>', ''];
    }
    let stars = '';
    for (let i = 0; i < 34; i++) {
      stars += `<circle cx="${n(r() * W)}" cy="${n(r() * 120)}" r="${n(0.5 + r() * 1.1)}" fill="#fff" opacity="${n(0.5 + r() * 0.5)}"/>`;
    }
    return ['', `${stars}<circle cx="318" cy="52" r="17" fill="#f4f1de"/><circle cx="325" cy="47" r="15" fill="${SKY.night[0]}" opacity=".9"/>`];
  }

  // Returns an SVG string. Pass { decorative: true } where nearby text already names the place.
  function scene(dest, variant = 'day', { decorative = false } = {}) {
    const r = seeded(hash(dest.id));
    const id = `sky-${uid++}`;
    const [top, bottom] = SKY[variant];
    const [land, landLights] = DRAW[dest.type](r, LAND[dest.type], variant);
    const [behind, above] = celestial(seeded(hash(dest.id + variant)), variant);
    const tint = variant === 'night' ? `<rect y="110" width="${W}" height="150" fill="#060b22" opacity=".5"/>`
      : variant === 'sunset' ? `<rect width="${W}" height="${H}" fill="#ff7a3d" opacity=".16"/>` : '';
    const a11y = decorative ? 'aria-hidden="true"' : `role="img" aria-label="Illustration of ${dest.name} ${LABELS[variant]}"`;
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" ${a11y}>` +
      `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>` +
      `<rect width="${W}" height="${H}" fill="url(#${id})"/>${behind}${land}${tint}${landLights}${above}</svg>`;
  }

  return { scene, LABELS };
})();
