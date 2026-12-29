// Krillion is played on its own site. This reads the result people paste back.
(function (D) {
  D.parseKrillion = text => {
    const id = /krillion\s*#\s*(\d+)/i.exec(text); if (!id) return null;
    const score = text.slice(id.index + id[0].length).split(/\r?\n/).map(l => /^\D{0,4}([\d,]+)\D{0,4}$/.exec(l.trim())).find(Boolean); if (!score) return null;
    const lines = text.trim().split(/\r?\n/).map(l => l.trim()).filter(Boolean), last = lines[lines.length - 1];
    return { number: +id[1], score: +score[1].replace(/,/g, ''), row: /[\w/]/.test(last) ? '' : last.slice(0, 60) };
  };
  D.krillionDate = n => D.addDays(D.KRILLION_ANCHOR.date, n - D.KRILLION_ANCHOR.number);

  D.Games.krillion = {
    title: 'Krillion', blurb: 'Play there, paste here',
    mount(root, ctx) {
      root.innerHTML = '<div class="krill"></div>';
      const box = root.firstChild;
      const saved = st => { box.innerHTML = `<p class="round">Krillion #${st.number}</p><h3 class="ask">${D.num(st.score)}</h3><p class="row-e">${D.esc(st.row)}</p><p class="note">Worth ${D.num(D.score.krillion(st.score))} points here.</p><button type="button" class="btn go">See the chart</button>`; box.querySelector('.go').onclick = ctx.chart; };
      if (ctx.state) return void saved(ctx.state);
      box.innerHTML = `<h3 class="ask">Play today's Krillion, then paste your result</h3>
        <a class="btn" href="https://krillion.io" target="_blank" rel="noopener">Open krillion.io</a>
        <form><label for="kpaste">Your shared result</label><textarea id="kpaste" rows="5" placeholder="Krillion #${D.KRILLION_ANCHOR.number + D.daysBetween(D.KRILLION_ANCHOR.date, ctx.date)}&#10;310"></textarea><p class="note" aria-live="polite"></p><button class="btn">Save result</button></form>`;
      const area = box.querySelector('textarea'), note = box.querySelector('.note');
      const check = () => {
        const r = D.parseKrillion(area.value); if (!r) return { say: area.value.trim() ? 'That does not look like a Krillion result. It should include the number and the score.' : '' };
        if (r.score > 700) return { say: 'Krillion scores stop at 700. Please check what you pasted.' };
        const gap = D.daysBetween(ctx.date, D.krillionDate(r.number));
        // Krillion can change over at a different hour, so yesterday's and tomorrow's numbers are accepted too.
        if (Math.abs(gap) > 1) return { say: `Krillion #${r.number} is not from today.` };
        return { r, date: D.krillionDate(r.number), say: `Krillion #${r.number}, score ${r.score}.` + (gap ? ` It will count for ${D.niceDate(D.krillionDate(r.number))}.` : '') };
      };
      area.oninput = () => note.textContent = check().say;
      box.querySelector('form').onsubmit = async e => {
        e.preventDefault(); const c = check(); if (!c.r) { note.textContent = c.say || 'Paste your result first.'; return; }
        ctx.finish(D.score.krillion(c.r.score), String(c.r.score), c.r, c.date); saved(c.r);
      };
    }
  };
})(window.DHD);
