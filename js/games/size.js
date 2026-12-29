// To Scale. Resize one thing until it looks right beside another.
(function (D) {
  const LIMITS = [[1.2, 2], [1.2, 2.5], [1.8, 3.5], [2.5, 5], [3, 6.5]]; // how far apart each round's pair may be
  let pools;
  function build() {
    if (pools) return pools;
    const things = D.THINGS.map(t => { const [x, y, w, h] = t.box, unit = t.m / (t.ax === 'h' ? h : w); return { id: t.id, name: t.name, m: t.m, kind: t.ax === 'h' ? 'tall' : 'across', w: w * unit, h: h * unit, d: t.d, box: t.box }; });
    const planets = D.PLANETS.map(([n, km]) => ({ id: n, name: n, m: km * 1000, kind: 'across', w: km * 1000, h: km * 1000, d: 'M-50 0a50 50 0 1 0 100 0a50 50 0 1 0 -100 0z', box: [-50, -50, 100, 100] }));
    const lands = D.COUNTRIES.filter(c => !c.tiny).map(c => ({ id: c.k, name: c.name, kind: 'area', key: c.k }));
    return pools = { things, planets, lands };
  }
  function land(l) {
    if (l.d) return l;
    const s = D.shapeOf(l.key), p = geo.geoPath(geo.geoAzimuthalEqualArea().rotate([-s.mid[0], -s.mid[1]]).scale(1000).translate([0, 0]).precision(.5));
    const b = p.bounds(s.shape), k = 6371; // 1 unit = 6,371 m
    l.d = p(s.shape); l.box = [b[0][0], b[0][1], b[1][0] - b[0][0], b[1][1] - b[0][1]]; l.w = l.box[2] * k; l.h = l.box[3] * k; l.km2 = s.km2; l.m = Math.sqrt(s.km2) * 1000;
    return l;
  }
  const trim = v => v >= 100 ? D.num(v) : +v.toPrecision(3) + '';
  function length(m) {
    if (m >= 1e4) return `${D.num(+(m / 1000).toPrecision(3))} km (${D.num(+(m / 1609.34).toPrecision(3))} mi)`;
    const ft = m * 3.28084, metric = m >= 1 ? trim(m) + ' m' : m >= .01 ? trim(m * 100) + ' cm' : trim(m * 1000) + ' mm';
    return `${metric} (${ft >= 3 ? trim(ft) + ' ft' : trim(ft * 12) + ' in'})`;
  }
  const describe = (t, factor) => t.kind === 'area' ? D.num(+(t.km2 * factor * factor).toPrecision(3)) + ' km²' : length(t.m * factor) + (t.kind === 'tall' ? ' tall' : ' across');

  D.Games.size = {
    title: 'To Scale', blurb: 'compare sizes of things',
    pairs(day) {
      const p = build(), r = D.rng(day * 7919 + 13), used = new Set(), out = [];
      const landRound = 1 + Math.floor(r() * 4), planetRound = day % 4 === 0 ? (landRound % 4) + 1 : -1;
      for (let i = 0; i < 5; i++) {
        const pool = i === landRound ? p.lands : i === planetRound ? p.planets : p.things;
        for (let tries = 0; ; tries++) {
          const a = pool[Math.floor(r() * pool.length)], b = pool[Math.floor(r() * pool.length)];
          if (a === b || used.has(a.id) || used.has(b.id)) continue;
          if (a.key) { land(a); land(b); }
          const gap = Math.max(a.m / b.m, b.m / a.m), wide = tries > 400 ? 2 : 1;
          // Compare the drawn extents too, so neither shape becomes a speck.
          const seen = Math.max(a.w, a.h) / Math.max(b.w, b.h);
          if (gap < LIMITS[i][0] / wide || gap > LIMITS[i][1] * wide || seen > 9 || seen < 1 / 9) continue;
          used.add(a.id); used.add(b.id); out.push([a, b]); break;
        }
      }
      return out;
    },
    result(st) {
      const rounds = st.ratios.map(D.score.sizeRound), off = Math.exp(st.ratios.reduce((s, r) => s + Math.abs(Math.log(r)), 0) / (st.ratios.length || 1)) - 1;
      return { rounds, points: D.score.weighted(rounds), label: off < 1 ? Math.round(off * 100) + '% off on average' : (off + 1).toFixed(1) + '× off on average' };
    },

    mount(root, ctx) {
      const st = ctx.state || { ratios: [] }, pairs = this.pairs(ctx.day), game = this;
      let guess = 1, reveal = false;
      root.innerHTML = `<div class="size"><div class="size-top"><p class="round"></p><h3 class="ask" aria-live="polite"></h3></div>
        <div class="stage"><svg aria-hidden="true"></svg></div>
        <div class="size-foot"><label class="slide"><span>Smaller</span><input type="range" min="-1000" max="1000" step="1" aria-label="Size"><span>Bigger</span></label>
        <p class="note" aria-live="polite"></p><button type="button" class="btn go"></button></div></div>`;
      const $ = s => root.querySelector(s), svg = $('svg'), slider = $('input');
      // The slider covers a tenth to ten times the reference, evenly by proportion.
      const fromSlider = () => Math.pow(10, slider.value / 1000);
      const over = () => st.ratios.length === 5 && !reveal;

      function shape(t, factor, x, ground, px, fill, extra) {
        const w = t.w * factor * px, h = t.h * factor * px;
        return `<svg x="${x}" y="${ground - h}" width="${w}" height="${h}" viewBox="${t.box.join(' ')}" preserveAspectRatio="none" overflow="visible"><path d="${t.d}" fill-rule="evenodd" ${fill} ${extra || ''}/></svg>`;
      }
      function draw() {
        const W = $('.stage').clientWidth, H = $('.stage').clientHeight; if (!W) return;
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        if (over()) { svg.innerHTML = ''; return; }
        const i = reveal ? st.ratios.length - 1 : st.ratios.length, [ref, tgt] = pairs[i];
        // guess is a multiple of the reference; f turns it into a multiple of the target's true size.
        const f = guess * ref.m / tgt.m, big = reveal ? Math.max(f, 1) : f, ground = H - 34, gapPx = Math.max(24, W * .07);
        const px = Math.min((W - 40 - gapPx) / (ref.w + tgt.w * big), (ground - 26) / Math.max(ref.h, tgt.h * big));
        const left = (W - gapPx - (ref.w + tgt.w * big) * px) / 2, x2 = left + ref.w * px + gapPx;
        const cap = (x, w, s) => `<text x="${D.clamp(x + w / 2, 60, W - 60)}" y="${H - 11}" text-anchor="middle">${D.esc(s)}</text>`;
        svg.innerHTML = `<line x1="0" x2="${W}" y1="${ground}" y2="${ground}" stroke="#15151b" stroke-width="2"/>`
          + shape(ref, 1, left, ground, px, 'fill="#15151b"')
          + shape(tgt, f, x2, ground, px, `fill="#d2351f" fill-opacity="${reveal ? .4 : 1}"`)
          + (reveal ? shape(tgt, 1, x2, ground, px, 'fill="none" stroke="#15151b" stroke-width="2.5" stroke-dasharray="7 4" vector-effect="non-scaling-stroke"') : '')
          + cap(left, ref.w * px, 'Reference') + cap(x2, tgt.w * big * px, reveal ? 'Dashed line is the true size' : 'Your size');
      }
      function show() {
        const i = st.ratios.length, go = $('.go'), res = game.result(st);
        $('.slide').hidden = reveal || over(); root.firstChild.classList.toggle('over', over());
        if (over()) {
          $('.round').textContent = 'All five played'; $('.ask').textContent = D.num(res.points) + ' points';
          $('.note').innerHTML = '<span class="size-list">' + pairs.map(([, t], k) => `<span><svg viewBox="${t.box.join(' ')}" aria-hidden="true"><path d="${t.d}" fill-rule="evenodd"/></svg><b>${D.esc(t.name)}</b><i>${describe(t, 1)}</i><i>${res.rounds[k]} × ${D.WEIGHTS[k]}</i></span>`).join('') + '</span>';
          go.textContent = 'See the chart'; go.disabled = false; go.onclick = ctx.chart;
        } else if (reveal) {
          const [, t] = pairs[i - 1], r = st.ratios[i - 1], pct = r >= 1 ? r - 1 : 1 / r - 1;
          $('.ask').textContent = `${t.name}, ${describe(t, 1)}`;
          $('.note').textContent = `${pct < .03 ? 'Spot on' : pct >= 1 ? `${(pct + 1).toFixed(1)} times too ${r > 1 ? 'big' : 'small'}` : `Too ${r > 1 ? 'big' : 'small'} by ${Math.round(pct * 100)}%`}. ${res.rounds[i - 1]} out of 100. Total ${D.num(res.points)}.`;
          go.textContent = i === 5 ? 'Finish' : 'Next pair';
          go.onclick = () => { reveal = false; guess = 1; slider.value = 0; show(); if (!over()) slider.focus({ preventScroll: true }); };
        } else {
          const [ref, t] = pairs[i];
          $('.round').textContent = `Pair ${i + 1} of 5` + (D.WEIGHTS[i] > 1 ? `, worth ${D.WEIGHTS[i]} times` : '');
          $('.ask').innerHTML = `<b class="hot">${D.esc(t.name)}</b><small>Reference is ${D.esc(ref.name)}, ${describe(ref, 1)}</small>`;
          size(); go.textContent = 'Lock it in'; go.onclick = lock;
        }
        draw();
      }
      function size() { const [ref, t] = pairs[st.ratios.length]; $('.note').textContent = 'Your size is ' + describe(t, guess * ref.m / t.m) + '.'; }
      function lock() {
        const [ref, t] = pairs[st.ratios.length];
        st.ratios.push(+(guess * ref.m / t.m).toFixed(4)); reveal = true; ctx.save(st);
        if (st.ratios.length === 5) { const r = game.result(st); ctx.finish(r.points, r.label, st); }
        show();
      }
      slider.oninput = () => { guess = fromSlider(); size(); draw(); };
      // Dragging up or down on the picture works as well as the slider.
      let y0 = null; const stage = $('.stage');
      stage.addEventListener('pointerdown', e => { if (reveal || over()) return; y0 = e.clientY; stage.setPointerCapture(e.pointerId); });
      stage.addEventListener('pointermove', e => { if (y0 === null) return; slider.value = +slider.value + (y0 - e.clientY) * 2.4; y0 = e.clientY; slider.oninput(); });
      ['pointerup', 'pointercancel'].forEach(n => stage.addEventListener(n, () => y0 = null));
      slider.value = 0;
      const ro = new ResizeObserver(draw); ro.observe(stage); show();
      return () => ro.disconnect();
    }
  };
})(window.DHD);
