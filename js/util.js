// Dates, the daily shuffle, scoring and small helpers.
(function (D) {
  D.today = () => new Intl.DateTimeFormat('en-CA', { timeZone: D.TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const utc = s => Date.parse(s + 'T00:00:00Z');
  D.addDays = (s, n) => new Date(utc(s) + n * 864e5).toISOString().slice(0, 10);
  D.daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
  D.dayNumber = s => D.daysBetween(D.FIRST_DAY, s) + 1;
  D.niceDate = (s, o) => new Date(utc(s)).toLocaleDateString('en-US', Object.assign({ timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }, o));

  // Seeded random numbers, so every device builds the same puzzle from the same day number.
  D.rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  D.shuffle = (list, seed) => { const r = D.rng(seed), a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Works through the whole shuffled list before anything repeats.
  D.pickDaily = (list, day, salt) => D.shuffle(list, salt)[(((day - 1) % list.length) + list.length) % list.length];

  // ---- Every game ends as a score from 0 to 1,000 ----
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  D.clamp = clamp;
  D.WEIGHTS = [1, 1, 2, 3, 3]; // map and size rounds, worth 1,000 in total
  D.score = {
    // 1,000 for one guess, then 1000 - 10x². A miss scores nothing.
    guesses: x => x === 1 ? 1000 : 1000 - 10 * x * x,
    // A missed country still earns up to 500 for the closest guess (closeness runs 0 to 1).
    nearMiss: closeness => Math.round(500 * clamp(closeness, 0, 1)),
    // One map round out of 100. Within 40 km is perfect.
    mapRound: km => Math.round(100 * Math.exp(-Math.max(0, km - 40) / 2800)),
    // One size round out of 100. Half or double the true size is 50, four times off is 0.
    sizeRound: ratio => { const off = Math.abs(Math.log2(ratio)); return off < 0.043 ? 100 : Math.round(100 * clamp(1 - off / 2, 0, 1)); },
    // Krillion tops out at 700. The square root stops one hard set of prompts from sinking the day.
    krillion: s => Math.round(1000 * Math.sqrt(clamp(s, 0, 700) / 700)),
    weighted: rounds => rounds.reduce((t, r, i) => t + r * D.WEIGHTS[i], 0)
  };

  D.num = n => Math.round(n).toLocaleString('en-US');
  D.esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  D.el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

  // Browser storage that falls back to memory when it is blocked.
  const mem = {};
  D.ls = {
    get(k) { try { const v = localStorage.getItem('dhd:' + k); return v === null ? (k in mem ? mem[k] : null) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : null; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem('dhd:' + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { delete mem[k]; try { localStorage.removeItem('dhd:' + k); } catch (e) {} }
  };

  // ---- Shared map helpers ----
  const cache = {};
  D.shapeOf = key => {
    if (cache[key]) return cache[key];
    const g = D.TOPO50.objects.countries.geometries.find(x => x.properties.name === key);
    const f = geo.feature(D.TOPO50, g).geometry;
    const polys = (f.type === 'Polygon' ? [f.coordinates] : f.coordinates)
      .map(c => { const p = { type: 'Polygon', coordinates: c }; return { c, area: geo.geoArea(p), mid: geo.geoCentroid(p) }; })
      .sort((a, b) => b.area - a.area);
    // Leave out specks and far-flung territories, such as French Guiana from France.
    const main = polys[0], deg = 180 / Math.PI;
    const reach = Math.max(28, 1.6 * deg * Math.max(...main.c[0].map(q => geo.geoDistance(q, main.mid))) + 4);
    const keep = polys.filter(p => p.area > main.area * 0.0005 && geo.geoDistance(p.mid, main.mid) * deg < reach);
    const shape = { type: 'MultiPolygon', coordinates: keep.map(p => p.c) };
    return cache[key] = { shape, mid: geo.geoCentroid(shape), km2: geo.geoArea(shape) * 6371 * 6371 };
  };
  D.km = (a, b) => geo.geoDistance(a, b) * 6371; // [lon, lat] pairs
  D.distance = km => km < 10 ? km.toFixed(1) + ' km' : D.num(km) + ' km';
})(window.DHD);
