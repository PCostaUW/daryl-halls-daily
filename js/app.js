// The home page: sign-in, the rack of games, the enlarged panel and the chart.
(function (D) {
  const $ = (s, r) => (r || document).querySelector(s), ORDER = ['map', 'word', 'size', 'outline', 'krillion'];
  D.calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let me = D.ls.get('me'), date = D.today(), scores = [], failed = false, open = null, tab = 'all', chartDate = date, chartScores = [];

  const ART = {
    map: '<circle cx="100" cy="112" r="74" fill="#5b86f2"/><g fill="none" stroke="#fff4d6" stroke-width="5"><ellipse cx="100" cy="112" rx="74" ry="26"/><ellipse cx="100" cy="112" rx="30" ry="74"/><path d="M100 38v148"/></g><path d="M128 92c0-17 12-27 25-27s25 10 25 27c0 18-25 44-25 44s-25-26-25-44z" fill="#e1402c"/><circle cx="153" cy="90" r="9" fill="#fff4d6"/>',
    word: '<g fill="#fff"><path d="M14 48h52v52H14zM74 48h52v52H74z"/></g><path d="M134 48h52v52h-52z" fill="#f7c53b"/><path d="M14 108h52v52H14zM134 108h52v52h-52z" fill="#1f3fa6"/><path d="M74 108h52v52H74z" fill="#fff"/>',
    size: '<path d="M22 176V126h30v50zM64 176V30h52v146z" fill="#15151b"/><path d="M130 176V92h48v84z" fill="#d2351f"/><path d="M130 92V56h48v36" fill="none" stroke="#15151b" stroke-width="4" stroke-dasharray="8 6"/><path d="M8 178h184" stroke="#15151b" stroke-width="5"/>',
    outline: '', krillion: '<g fill="none" stroke-width="6"><path d="M-6 58q17-16 34 0t34 0 34 0 34 0 34 0 34 0 34 0" stroke="#8ff0df"/><path d="M-6 92q17-16 34 0t34 0 34 0 34 0 34 0 34 0 34 0" stroke="#4fb9b3"/><path d="M-6 126q17-16 34 0t34 0 34 0 34 0 34 0 34 0 34 0" stroke="#2a8288"/></g><path d="M100 40v112" stroke="#fff4d6" stroke-width="4"/><circle cx="100" cy="160" r="13" fill="#f7c53b"/>'
  };
  // The Outlines cover uses Italy, drawn from the same map data as the game.
  (() => { const s = D.shapeOf('Italy'), p = geo.geoAzimuthalEqualArea().rotate([-s.mid[0], -s.mid[1]]).fitExtent([[24, 24], [176, 180]], s.shape); ART.outline = `<path d="${geo.geoPath(p)(s.shape)}" fill="#fff4d6"/>`; })();

  const mine = id => me && scores.find(s => s.game === id && s.user === me.id);
  const progKey = (id, d) => `play:${d || date}:${id}:${me.id}`;

  // ---- Header and sign-in ----
  function header() {
    $('.today').textContent = `${D.niceDate(date)}, No. ${D.dayNumber(date)}`;
    $('.who').innerHTML = me ? `<b>${D.esc(me.name)}</b><button type="button" class="link">Sign out</button>` : '';
    if (me) $('.who button').onclick = () => { me = null; D.ls.del('me'); render(); };
    const b = $('.banner'); b.hidden = D.store.live && !failed;
    b.textContent = failed ? 'The scores could not be reached. You can still play, and your results will be sent when the connection returns.' : 'Test mode. Scores stay on this device until Firebase is connected.';
    join();
  }
  function join(mode, name) {
    const box = $('.join'); box.hidden = !!me; if (me) return;
    if (!mode) {
      box.innerHTML = '<h2>Who is playing?</h2><div class="join-row"><button type="button" class="btn" data-m="create">Create username</button><button type="button" class="btn quiet" data-m="signin">Sign in</button></div>';
      box.querySelectorAll('button').forEach(b => b.onclick = () => join(b.dataset.m)); return;
    }
    const make = mode === 'create';
    box.innerHTML = `<h2>${make ? 'Choose a username' : 'Welcome back'}</h2><form class="join-row"><input type="text" aria-label="Username" placeholder="Username" maxlength="16" autocapitalize="off" autocorrect="off" autocomplete="username" spellcheck="false"><button class="btn">${make ? 'Create username' : 'Sign in'}</button><button type="button" class="link">Back</button></form><p class="note" aria-live="polite"></p>`;
    const input = $('input', box), note = $('.note', box); input.value = name || ''; input.focus();
    $('.link', box).onclick = () => join();
    $('form', box).onsubmit = async e => {
      e.preventDefault(); const v = input.value.trim(), btn = $('.btn', box);
      if (!/^[a-z0-9_-]{2,16}$/i.test(v)) { note.textContent = 'Use 2 to 16 letters, numbers, dashes or underscores.'; return; }
      btn.disabled = true; note.textContent = '';
      try {
        const u = make ? await D.store.createUser(v) : await D.store.getUser(D.store.idOf(v));
        if (!u) { note.innerHTML = `Nobody is called ${D.esc(v)} yet. <button type="button" class="link">Create it</button>`; $('button', note).onclick = () => join('create', v); }
        else { me = { id: u.id, name: u.name }; D.ls.set('me', me); await load(); }
      } catch (err) {
        if (err.message === 'taken') { note.innerHTML = `${D.esc(v)} is taken. <button type="button" class="link">Sign in as ${D.esc(v)}</button>`; $('button', note).onclick = () => join('signin', v); }
        else { console.error(err); note.textContent = 'The usernames could not be reached. Check your connection and try again.'; }
      }
      btn.disabled = false;
    };
  }

  // ---- The rack ----
  function rack() {
    $('.rack').innerHTML = ORDER.map(id => {
      const g = D.Games[id], s = mine(id), begun = me && !s && D.ls.get(progKey(id));
      return `<button type="button" class="sleeve ${id}${s ? ' done' : ''}" data-g="${id}">
        <span class="disc" aria-hidden="true"></span>
        <span class="cover"><svg viewBox="0 0 200 200" aria-hidden="true">${ART[id]}</svg><span class="name">${g.title}</span><span class="blurb">${s ? D.esc(s.label) : begun ? 'Carry on' : g.blurb}</span></span></button>`;
    }).join('');
    $('.rack').querySelectorAll('button').forEach(b => b.onclick = () => {
      if (!me) { const j = $('.join'); j.scrollIntoView({ block: 'center', behavior: D.calm() ? 'auto' : 'smooth' }); j.classList.remove('nudge'); void j.offsetWidth; j.classList.add('nudge'); $('button', j).focus({ preventScroll: true }); return; }
      enlarge(b.dataset.g, b);
    });
  }

  // ---- A panel grows into its game ----
  function enlarge(id, from) {
    if (open) return;
    const g = D.Games[id], day = date, r = $('.cover', from).getBoundingClientRect(), veil = $('.veil');
    const p = D.el(`<div class="panel ${id}" role="dialog" aria-modal="true" aria-label="${g.title}"><div class="bar"><h2>${g.title}</h2><button type="button" class="close" aria-label="Close">✕</button></div><div class="play" tabindex="-1"></div></div>`);
    document.body.append(p); veil.hidden = false; document.body.classList.add('locked');
    const b = p.getBoundingClientRect(), small = { top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px' }, big = { top: b.top + 'px', left: b.left + 'px', width: b.width + 'px', height: b.height + 'px' };
    const ms = D.calm() ? 1 : 420, ease = 'cubic-bezier(.2,.8,.2,1)';
    p.classList.add('growing'); veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms });
    const s0 = mine(id); let quit, state = D.ls.get(progKey(id, day));
    if (s0 && s0.detail) try { state = JSON.parse(s0.detail); } catch (e) {}
    const done = {};
    const ctx = {
      day: D.dayNumber(day), date: day, state,
      points: () => (done.s || mine(id) || {}).points || 0, label: () => (done.s || mine(id) || {}).label || '',
      save: st => D.ls.set(progKey(id, day), st),
      finish(points, label, st, forDate) {
        const s = { date: forDate || day, game: id, user: me.id, name: me.name, points, label, detail: JSON.stringify(st) };
        if (s.date === date && !mine(id)) scores.push(s); done.s = s;
        D.store.submit(s).then(ok => { failed = !ok; header(); refresh(); });
        rack(); chart();
      },
      chart() { shut(); chartDate = date; tab = 'all'; refresh(); $('.chart').scrollIntoView({ behavior: D.calm() ? 'auto' : 'smooth' }); }
    };
    const start = () => { if (open !== me_) return; p.classList.remove('growing'); quit = g.mount($('.play', p), ctx); const f = matchMedia('(hover:hover)').matches && $('canvas, input', p) || $('.play', p); f.focus({ preventScroll: true }); };
    const me_ = open = { shut };
    p.animate([small, big], { duration: ms, easing: ease }).onfinish = start;
    history.pushState({ game: id }, '');
    $('.close', p).onclick = () => shut(); veil.onclick = () => shut(); $('.close', p).focus({ preventScroll: true });
    function shut(popped) {
      if (open !== me_) return; open = null; if (quit) quit();
      if (!popped && history.state && history.state.game) history.back();
      document.body.classList.remove('locked'); rack();
      const to = $(`.sleeve.${id} .cover`).getBoundingClientRect(); p.classList.add('growing');
      const end = () => { p.remove(); veil.hidden = true; };
      veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms * .7, fill: 'forwards' }).onfinish = e => { end(); e.target.cancel(); };
      p.animate([big, { top: to.top + 'px', left: to.left + 'px', width: to.width + 'px', height: to.height + 'px' }], { duration: ms * .75, easing: ease, fill: 'forwards' });
      $(`.sleeve.${id}`).focus({ preventScroll: true });
    }
  }
  addEventListener('popstate', () => open && open.shut(true));
  addEventListener('keydown', e => {
    if (!open) return;
    if (e.key === 'Escape') open.shut();
    if (e.key === 'Tab') { // keep focus inside the panel
      const f = [...document.querySelectorAll('.panel button, .panel input, .panel textarea, .panel a, .panel canvas')].filter(x => x.offsetParent && !x.disabled);
      if (!f.length) return; const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); } else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); }
    }
  });

  // ---- The chart ----
  const rank = rows => { rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name)); rows.forEach((r, i) => r.place = i && rows[i - 1].points === r.points ? rows[i - 1].place : i + 1); return rows; };
  function chart() {
    if (chartDate === date) chartScores = scores;
    const list = chartScores, box = $('.chart'), tabs = [['all', 'Overall'], ...ORDER.map(id => [id, D.Games[id].title])];
    let body;
    if (tab === 'all') {
      const by = {}; list.forEach(s => { const r = by[s.user] = by[s.user] || { user: s.user, name: s.name, points: 0, games: {} }; r.points += s.points; r.games[s.game] = s; });
      const rows = rank(Object.values(by));
      body = rows.length ? `<table class="overall"><thead><tr><th>Rank</th><th>Player</th>${ORDER.map(id => `<th class="g">${D.Games[id].title}</th>`).join('')}<th>Total</th></tr></thead><tbody>${rows.map(r => `<tr class="${me && r.user === me.id ? 'me' : ''}"><td class="place">${r.place}</td><td class="nm">${D.esc(r.name)}<small>${Object.keys(r.games).length} of 5 played</small></td>${ORDER.map(id => `<td class="g">${r.games[id] ? D.num(r.games[id].points) : '–'}</td>`).join('')}<td class="tot">${D.num(r.points)}</td></tr>`).join('')}</tbody></table>` : '';
    } else {
      const rows = rank(list.filter(s => s.game === tab).map(s => ({ ...s })));
      body = rows.length ? `<table><thead><tr><th>Rank</th><th>Player</th><th>Result</th><th>Beat</th></tr></thead><tbody>${rows.map(r => `<tr class="${me && r.user === me.id ? 'me' : ''}"><td class="place">${r.place}</td><td class="nm">${D.esc(r.name)}</td><td>${D.esc(r.label)}</td><td class="tot">${rows.length > 1 ? Math.round(100 * rows.filter(o => o.points < r.points).length / (rows.length - 1)) + '%' : '–'}</td></tr>`).join('')}</tbody></table><p class="foot">Beat shows the share of friends who played and scored lower.</p>` : '';
    }
    box.innerHTML = `<div class="chart-top"><h2>${chartDate === date ? "Today's chart" : 'The chart'}</h2><div class="days"><button type="button" aria-label="Previous day" ${chartDate <= D.FIRST_DAY ? 'disabled' : ''}>←</button><span>${D.niceDate(chartDate, { weekday: 'short', month: 'short' })}</span><button type="button" aria-label="Next day" ${chartDate >= date ? 'disabled' : ''}>→</button></div></div>
      <div class="tabs" role="group" aria-label="Which chart">${tabs.map(([k, n]) => `<button type="button" data-t="${k}" aria-pressed="${k === tab}">${n}</button>`).join('')}</div>
      ${body || `<p class="empty">Nobody has ${tab === 'all' ? 'played' : 'played ' + D.Games[tab].title} ${chartDate === date ? 'yet today' : 'that day'}.</p>`}`;
    const [prev, next] = box.querySelectorAll('.days button');
    prev.onclick = () => { chartDate = D.addDays(chartDate, -1); refresh(); }; next.onclick = () => { chartDate = D.addDays(chartDate, 1); refresh(); };
    box.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { tab = b.dataset.t; chart(); $(`.tabs [data-t="${tab}"]`).focus({ preventScroll: true }); });
  }

  // ---- Loading ----
  async function refresh() {
    const want = chartDate;
    try { const got = await D.store.scores(want); if (want !== chartDate) return; if (want === date) scores = got; chartScores = got; if (failed) { failed = false; header(); } }
    catch (e) { console.error(e); if (want !== date) chartScores = []; if (!failed) { failed = true; header(); } }
    chart();
  }
  function render() { header(); rack(); chart(); }
  async function load() {
    await D.store.flush();
    try { scores = await D.store.scores(date); failed = false; } catch (e) { console.error(e); failed = true; }
    render();
  }
  // Pick up friends' scores every half minute, and roll over at midnight.
  setInterval(tick, 30000); document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  async function tick() {
    if (document.hidden || open) return;
    if (D.today() !== date) { const was = date; date = D.today(); scores = []; if (chartDate === was) chartDate = date; return load(); }
    if (me && Object.keys(D.ls.get('pending') || {}).length) await D.store.flush();
    const before = scores.length; await refresh(); if (scores.length !== before) rack();
  }
  render(); load();
})(window.DHD);
