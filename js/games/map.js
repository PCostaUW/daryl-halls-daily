// Pinpoint. Tap five places on a globe.
(function (D) {
  let land = {};
  const world = res => land[res] || (land[res] = (() => {
    const t = D['TOPO' + res], o = t.objects.countries;
    return { land: geo.feature(t, o), borders: geo.mesh(t, o, (a, b) => a !== b) };
  })());

  D.Games.map = {
    title: 'Pinpoint', blurb: 'Five places, one globe',
    places(day) { return D.PLACES.map((tier, i) => D.pickDaily(tier, day, 101 + i)); },
    result(st, day) {
      const places = this.places(day);
      const rounds = st.pins.map((p, i) => D.score.mapRound(D.km(p, [places[i][2], places[i][1]])));
      const points = D.score.weighted(rounds);
      return { rounds, points, label: D.num(points) + ' / 1,000' };
    },

    mount(root, ctx) {
      const st = ctx.state || { pins: [] }, places = this.places(ctx.day), game = this;
      root.innerHTML = `<div class="map">
        <div class="map-top"><p class="round" aria-live="polite"></p><h3 class="ask" aria-live="polite"></h3></div>
        <div class="globe"><canvas tabindex="0" aria-label="Globe. Drag or use the arrow keys to turn it, plus and minus to zoom, and space to drop a pin in the centre."></canvas>
          <div class="zoom"><button type="button" data-z="1.5" aria-label="Zoom in">+</button><button type="button" data-z=".667" aria-label="Zoom out">−</button></div></div>
        <div class="map-foot"><p class="note" aria-live="polite"></p><button type="button" class="btn go"></button></div></div>`;
      const $ = s => root.querySelector(s), cv = $('canvas'), c = cv.getContext('2d');
      let W = 0, H = 0, R = 0, zoom = 1, rot = [30, -20], pin = null, reveal = false, busy = 0, anim = 0, dead = false;
      const proj = geo.geoOrthographic().clipAngle(90).precision(.4);
      const done = () => st.pins.length === 5 && !reveal;
      const target = i => [places[i][2], places[i][1]];

      function draw(fast) {
        if (dead || !W) return;
        const w = world(fast ? 110 : 50), s = R * zoom;
        proj.scale(s).translate([W / 2, H / 2]).rotate(rot).clipExtent([[-5, -5], [W + 5, H + 5]]);
        const path = geo.geoPath(proj, c);
        c.clearRect(0, 0, W, H);
        c.beginPath(); c.arc(W / 2, H / 2, s, 0, 7); c.fillStyle = '#5b86f2'; c.fill();
        c.beginPath(); path(geo.geoGraticule10()); c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1; c.stroke();
        c.beginPath(); path(w.land); c.fillStyle = '#fff4d6'; c.fill();
        c.beginPath(); path(w.borders); c.strokeStyle = '#b79f6c'; c.lineWidth = .8; c.stroke();
        if (reveal || done()) st.pins.forEach((p, i) => {
          if (reveal && i !== st.pins.length - 1) return;
          c.beginPath(); path({ type: 'LineString', coordinates: [p, target(i)] });
          c.strokeStyle = '#15151b'; c.lineWidth = 2.5; c.setLineDash([6, 5]); c.stroke(); c.setLineDash([]);
          dot(p, '#e1402c'); dot(target(i), '#0b7a55', done() ? i + 1 : '');
        });
        if (pin) dot(pin, '#e1402c');
      }
      function dot(p, colour, text) {
        if (geo.geoDistance(p, [-rot[0], -rot[1]]) > 1.56) return;
        const [x, y] = proj(p);
        c.beginPath(); c.arc(x, y, text ? 11 : 8, 0, 7); c.fillStyle = colour; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.stroke();
        if (text) { c.fillStyle = '#fff'; c.font = '700 12px Figtree, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + .5); }
      }
      // Coarse outlines while moving, detailed ones once the globe is still.
      let frame = 0;
      const moving = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(true); }); clearTimeout(busy); busy = setTimeout(() => draw(false), 140); };
      function flyTo(centre, z) {
        cancelAnimationFrame(anim);
        const a = rot.slice(), z0 = zoom; let dl = (-centre[0] - a[0]) % 360; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
        const b = [a[0] + dl, -centre[1]], t0 = performance.now(), ms = D.calm() ? 1 : 700;
        (function step(t) {
          const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - Math.pow(1 - k, 3);
          rot = [a[0] + dl * e, a[1] + (b[1] - a[1]) * e]; zoom = z0 + (z - z0) * e; draw(k < 1);
          if (k < 1 && !dead) anim = requestAnimationFrame(step);
        })(t0);
      }

      function show() {
        const i = st.pins.length, go = $('.go'), res = game.result(st, ctx.day);
        go.hidden = false; go.disabled = false;
        if (done()) {
          $('.round').textContent = 'All five played. Green marks the true spot.'; $('.ask').textContent = D.num(res.points) + ' points';
          $('.note').innerHTML = '<span class="map-list">' + places.map((p, k) => `<span><b>${k + 1}</b> ${D.esc(p[0])} <i>${D.distance(D.km(st.pins[k], target(k)))}, ${res.rounds[k]} × ${D.WEIGHTS[k]}</i></span>`).join('') + '</span>';
          go.textContent = 'See the chart'; go.onclick = ctx.chart;
        } else if (reveal) {
          const k = i - 1, km = D.km(st.pins[k], target(k));
          $('.round').textContent = places[k][0];
          $('.ask').textContent = `${D.distance(km)} away`;
          $('.note').textContent = `${res.rounds[k]} out of 100` + (D.WEIGHTS[k] > 1 ? `, counted ${D.WEIGHTS[k]} times` : '') + `. Total ${D.num(res.points)}.`;
          go.textContent = i === 5 ? 'Finish' : 'Next place';
          go.onclick = () => { reveal = false; pin = null; if (i < 5) flyTo([-rot[0], D.clamp(-rot[1], -30, 40)], 1); else { flyTo([-rot[0], 15], 1); } show(); };
        } else {
          $('.round').textContent = `Place ${i + 1} of 5` + (D.WEIGHTS[i] > 1 ? `, worth ${D.WEIGHTS[i]} times` : '');
          $('.ask').textContent = places[i][0];
          $('.note').textContent = pin ? 'Tap somewhere else to move the pin.' : 'Drag to turn the globe, then tap to drop a pin.';
          go.textContent = 'Lock it in'; go.disabled = !pin; go.onclick = lock;
        }
        draw(false);
      }
      function lock() {
        const i = st.pins.length, p = pin.map(v => +v.toFixed(3)), t = target(i), d = geo.geoDistance(p, t);
        st.pins.push(p); pin = null; reveal = true; ctx.save(st);
        if (st.pins.length === 5) { const r = game.result(st, ctx.day); ctx.finish(r.points, r.label, st); }
        const mid = geo.geoCentroid({ type: 'LineString', coordinates: [p, t] });
        show(); flyTo(d < 1e-6 ? t : mid, D.clamp(.62 / Math.max(.04, Math.sin(Math.min(d / 2, 1.5))), 1, 9));
      }

      // Drag to turn, pinch or scroll to zoom, tap to place.
      const pts = new Map(); let moved = 0, gap = 0, pinched = false;
      const place = (x, y) => {
        if (reveal || done() || Math.hypot(x - W / 2, y - H / 2) > R * zoom) return;
        proj.scale(R * zoom).translate([W / 2, H / 2]).rotate(rot);
        pin = proj.invert([x, y]); show();
      };
      const setZoom = z => { cancelAnimationFrame(anim); zoom = D.clamp(z, .9, 14); moving(); };
      const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
      cv.addEventListener('pointerdown', e => { cancelAnimationFrame(anim); try { cv.setPointerCapture(e.pointerId); } catch (_) {} pts.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); if (pts.size === 1) { moved = 0; pinched = false; } else { pinched = true; gap = spread(); } });
      cv.addEventListener('pointermove', e => {
        const p = pts.get(e.pointerId); if (!p) return;
        const dx = e.offsetX - p.x, dy = e.offsetY - p.y; p.x = e.offsetX; p.y = e.offsetY;
        if (pts.size === 2) { const g = spread(); setZoom(zoom * g / (gap || g)); gap = g; return; }
        moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 6) { const k = 57.3 / (R * zoom); rot = [rot[0] + dx * k / Math.max(.35, Math.cos(rot[1] / 57.3)), D.clamp(rot[1] - dy * k, -90, 90)]; moving(); }
      });
      const up = e => { if (!pts.delete(e.pointerId)) return; if (e.type === 'pointerup' && !pinched && moved <= 6) place(e.offsetX, e.offsetY); };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('wheel', e => { e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * .0016)); }, { passive: false });
      cv.addEventListener('keydown', e => {
        const k = 12 / zoom, m = { ArrowLeft: [k, 0], ArrowRight: [-k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[e.key];
        if (m) { rot = [rot[0] + m[0], D.clamp(rot[1] + m[1], -90, 90)]; moving(); }
        else if (e.key === '+' || e.key === '=') setZoom(zoom * 1.3); else if (e.key === '-') setZoom(zoom / 1.3);
        else if (e.key === ' ') place(W / 2, H / 2); else return;
        e.preventDefault();
      });
      $('.zoom').onclick = e => { if (e.target.dataset.z) setZoom(zoom * e.target.dataset.z); };

      const size = new ResizeObserver(() => {
        const b = $('.globe'); W = b.clientWidth; H = b.clientHeight; const q = Math.min(2, devicePixelRatio || 1);
        cv.width = W * q; cv.height = H * q; cv.style.width = W + 'px'; cv.style.height = H + 'px'; c.setTransform(q, 0, 0, q, 0, 0);
        R = Math.min(W, H) / 2 - 8; draw(false);
      });
      size.observe($('.globe')); show();
      return () => { dead = true; size.disconnect(); clearTimeout(busy); cancelAnimationFrame(anim); };
    }
  };
})(window.DHD);
