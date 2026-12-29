// Five Letters. One five-letter word, six guesses.
(function (D) {
  // Marks a guess. 2 = right place, 1 = elsewhere in the word, 0 = not in it. Repeated letters are only credited as often as they occur.
  D.markWord = (guess, answer) => {
    const m = [0, 0, 0, 0, 0], left = {};
    for (let i = 0; i < 5; i++) if (guess[i] === answer[i]) m[i] = 2; else left[answer[i]] = (left[answer[i]] || 0) + 1;
    for (let i = 0; i < 5; i++) if (!m[i] && left[guess[i]] > 0) { m[i] = 1; left[guess[i]]--; }
    return m;
  };
  const KEYS = ['qwertyuiop', 'asdfghjkl', '>zxcvbnm<'], SAY = ['not in the word', 'wrong place', 'right place'];

  D.Games.word = {
    title: 'Five Letters', blurb: 'One word, six guesses',
    answer: day => D.ANSWERS[(((day - 1) % D.ANSWERS.length) + D.ANSWERS.length) % D.ANSWERS.length],
    mount(root, ctx) {
      const st = ctx.state || { guesses: [] }, answer = this.answer(ctx.day), known = new Set(D.ANSWERS);
      let typed = '', shake = 0;
      root.innerHTML = `<div class="wgame"><div class="grid" role="group" aria-label="Your guesses"></div>
        <p class="note" aria-live="polite"></p><div class="keys"></div><button type="button" class="btn go" hidden>See the chart</button></div>`;
      const $ = s => root.querySelector(s), over = () => st.guesses.includes(answer) || st.guesses.length >= 6;
      $('.go').onclick = ctx.chart;

      function draw(fresh) {
        const best = {};
        $('.grid').innerHTML = [0, 1, 2, 3, 4, 5].map(r => {
          const g = st.guesses[r], m = g && D.markWord(g, answer), now = !g && r === st.guesses.length;
          if (g) m.forEach((v, i) => best[g[i]] = Math.max(best[g[i]] ?? 0, v));
          return `<div class="row${now && shake ? ' shake' : ''}">` + [0, 1, 2, 3, 4].map(i => {
            const ch = g ? g[i] : now ? typed[i] || '' : '';
            return `<span class="tile${g ? ' m' + m[i] : ch ? ' on' : ''}${g && fresh === r ? ' flip' : ''}" style="--i:${i}"${g ? ` aria-label="${ch}, ${SAY[m[i]]}"` : ''}>${ch}</span>`;
          }).join('') + '</div>';
        }).join('');
        $('.keys').hidden = over(); $('.go').hidden = !over(); shake = 0;
        $('.keys').innerHTML = KEYS.map(r => '<div>' + [...r].map(k => k === '>' ? '<button type="button" data-k="Enter" class="wide">Enter</button>' : k === '<' ? '<button type="button" data-k="Backspace" class="wide" aria-label="Delete">⌫</button>' : `<button type="button" data-k="${k}" class="${k in best ? 'm' + best[k] : ''}">${k}</button>`).join('') + '</div>').join('');
        if (over()) say(st.guesses.includes(answer) ? `${ctx.label()}. ${D.num(ctx.points())} points.` : `The word was ${answer.toUpperCase()}.`);
      }
      const say = t => $('.note').textContent = t;
      function press(k) {
        if (over()) return;
        if (k === 'Backspace') { typed = typed.slice(0, -1); say(''); }
        else if (k === 'Enter') {
          if (typed.length < 5) { shake = 1; say('That needs five letters.'); }
          else if (!known.has(typed) && !D.ALLOWED.has(typed)) { shake = 1; say('That is not in the word list.'); }
          else {
            st.guesses.push(typed); typed = ''; say(''); ctx.save(st);
            if (over()) { const n = st.guesses.length, won = st.guesses[n - 1] === answer; ctx.finish(won ? D.score.guesses(n) : 0, won ? n + (n === 1 ? ' guess' : ' guesses') : 'Missed', st); }
            return draw(st.guesses.length - 1);
          }
        } else if (/^[a-z]$/.test(k) && typed.length < 5) { typed += k; say(''); }
        draw();
      }
      const onKey = e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (/^([a-z]|Enter|Backspace)$/.test(k)) { if (k === 'Enter' && (over() || e.target.closest('.close'))) return; e.preventDefault(); press(k); } };
      // Keep focus off the keys, so Enter always submits the guess.
      $('.keys').addEventListener('pointerdown', e => e.preventDefault());
      $('.keys').onclick = e => { const b = e.target.closest('button'); if (b) press(b.dataset.k); };
      document.addEventListener('keydown', onKey);
      draw(); if (!st.guesses.length) say('Blue is the right place. Yellow is in the word but elsewhere.');
      return () => document.removeEventListener('keydown', onKey);
    }
  };
})(window.DHD);
