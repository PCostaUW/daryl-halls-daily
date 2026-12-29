// Outlines. Name the country from its shape.
(function (D) {
  const FAR = 20000; // roughly the greatest distance between two places on Earth, in km
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, '');
  const ALSO = { 'United States': 'usa america us', 'United Kingdom': 'uk great britain england', 'DR Congo': 'democratic republic of the congo', 'Republic of the Congo': 'congo brazzaville', 'Ivory Coast': 'cote divoire', 'Eswatini': 'swaziland', 'Myanmar': 'burma', 'Timor-Leste': 'east timor', 'Czechia': 'czech republic', 'Turkey': 'turkiye', 'Netherlands': 'holland', 'United Arab Emirates': 'uae', 'Cape Verde': 'cabo verde' };
  const bearing = (a, b) => { const r = Math.PI / 180, dl = (b[0] - a[0]) * r, p = a[1] * r, q = b[1] * r; return (Math.atan2(Math.sin(dl) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(dl)) / r + 360) % 360; };
  const COMPASS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];

  D.Games.outline = {
    title: 'Outlines', blurb: 'Name that country',
    answer: day => D.pickDaily(D.COUNTRIES.filter(c => !c.tiny), day, 303),
    clue(guessKey, ans) { const a = D.shapeOf(guessKey).mid, b = D.shapeOf(ans.k).mid, km = D.km(a, b); return { km, turn: bearing(a, b), close: guessKey === ans.k ? 1 : D.clamp(1 - km / FAR, 0, .99) }; },
    mount(root, ctx) {
      const st = ctx.state || { guesses: [] }, ans = this.answer(ctx.day), clue = k => this.clue(k, ans);
      const list = D.COUNTRIES.map(c => ({ k: c.k, name: c.name, find: ' ' + plain(c.name) + ' ' + (ALSO[c.name] || '') })).sort((a, b) => a.name.localeCompare(b.name));
      const nameOf = k => list.find(c => c.k === k).name;
      root.innerHTML = `<div class="outline"><div class="shape"><svg viewBox="0 0 400 300" role="img" aria-label="Outline of today's country"><path/></svg></div>
        <div class="side"><ol class="tries"></ol><p class="note" aria-live="polite"></p>
        <form autocomplete="off"><div class="combo"><ul role="listbox" id="olist" hidden></ul><input type="text" role="combobox" aria-expanded="false" aria-controls="olist" aria-label="Country" placeholder="Type a country" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="go"></div><button class="btn">Guess</button></form>
        <button type="button" class="btn go" hidden>See the chart</button></div></div>`;
      const $ = s => root.querySelector(s), box = $('input'), ul = $('ul'), form = $('form');
      const s = D.shapeOf(ans.k), pr = geo.geoAzimuthalEqualArea().rotate([-s.mid[0], -s.mid[1]]).fitExtent([[12, 12], [388, 288]], s.shape);
      $('path').setAttribute('d', geo.geoPath(pr)(s.shape));
      const over = () => st.guesses.includes(ans.k) || st.guesses.length >= 6;
      let hits = [], at = 0;
      $('.go').onclick = ctx.chart;

      function draw() {
        $('.tries').innerHTML = [0, 1, 2, 3, 4, 5].map(i => {
          const g = st.guesses[i]; if (!g) return '<li class="empty"></li>';
          const c = clue(g), right = g === ans.k, way = COMPASS[Math.round(c.turn / 45) % 8];
          return `<li class="${right ? 'right' : ''}"><i style="width:${Math.round(c.close * 100)}%"></i><b>${D.esc(nameOf(g))}</b><span>${right ? 'That is it' : D.num(c.km) + ' km'}</span>${right ? '' : `<svg viewBox="0 0 24 24" role="img" aria-label="${way}" style="transform:rotate(${Math.round(c.turn)}deg)"><path d="M12 3l7 9h-4.5v9h-5v-9H5z"/></svg>`}</li>`;
        }).join('');
        form.hidden = over(); $('.go').hidden = !over();
        $('.note').textContent = over() ? (st.guesses.includes(ans.k) ? `${ctx.label()}. ${D.num(ctx.points())} points.` : `It was ${ans.name}. Your closest guess earns ${D.num(ctx.points())} points.`)
          : st.guesses.length ? 'Each arrow points from your guess towards the answer.' : 'Every guess shows its distance and direction from the answer.';
      }
      function suggest() {
        const q = plain(box.value).trim(), order = c => (c.find + ' ').includes(' ' + q + ' ') ? 0 : plain(c.name).startsWith(q) ? 1 : 2;
        hits = q ? list.filter(c => c.find.includes(' ' + q) && !st.guesses.includes(c.k)).sort((a, b) => order(a) - order(b)).slice(0, 6) : [];
        at = 0; paint();
      }
      function paint() {
        ul.hidden = !hits.length; box.setAttribute('aria-expanded', !!hits.length);
        ul.innerHTML = hits.map((c, i) => `<li role="option" id="o${i}" aria-selected="${i === at}" data-k="${D.esc(c.k)}">${D.esc(c.name)}</li>`).join('');
        if (hits.length) box.setAttribute('aria-activedescendant', 'o' + at); else box.removeAttribute('aria-activedescendant');
      }
      box.oninput = suggest;
      box.onkeydown = e => { if (!hits.length) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { at = (at + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length; paint(); e.preventDefault(); } };
      ul.addEventListener('pointerdown', e => { const li = e.target.closest('li'); if (!li) return; e.preventDefault(); box.value = nameOf(li.dataset.k); hits = []; paint(); });
      form.onsubmit = e => {
        e.preventDefault();
        const q = plain(box.value).trim(), pick = hits.length ? hits[at] : list.find(c => plain(c.name).trim() === q);
        if (!pick) { $('.note').textContent = q ? 'Choose a country from the list.' : 'Type a country first.'; return; }
        if (st.guesses.includes(pick.k)) { $('.note').textContent = `You have already tried ${pick.name}.`; return; }
        st.guesses.push(pick.k); box.value = ''; hits = []; paint(); ctx.save(st);
        if (over()) {
          const n = st.guesses.length, won = pick.k === ans.k;
          if (won) ctx.finish(D.score.guesses(n), n + (n === 1 ? ' guess' : ' guesses'), st);
          else { const near = Math.max(...st.guesses.map(g => clue(g).close)), km = Math.min(...st.guesses.map(g => clue(g).km)); ctx.finish(D.score.nearMiss(near), `Missed by ${D.num(km)} km`, st); }
        }
        draw();
      };
      draw();
    }
  };
})(window.DHD);
