// Usernames and scores. Uses Firebase when it is configured, this device otherwise.
(function (D) {
  const live = !!D.FIREBASE.apiKey;
  let db;
  if (live) db = fb.getFirestore(fb.initializeApp(D.FIREBASE));
  const idOf = name => name.trim().toLowerCase();
  const keyOf = s => s.date + '_' + s.game + '_' + s.user;

  const local = {
    async getUser(id) { return (D.ls.get('users') || {})[id] || null; },
    async addUser(u) { const all = D.ls.get('users') || {}; all[u.id] = u; D.ls.set('users', all); },
    async scores(date) { return Object.values(D.ls.get('scores') || {}).filter(s => s.date === date); },
    async addScore(s) { const all = D.ls.get('scores') || {}; if (!all[keyOf(s)]) { all[keyOf(s)] = s; D.ls.set('scores', all); } }
  };
  const remote = {
    async getUser(id) { const d = await fb.getDoc(fb.doc(db, 'users', id)); return d.exists() ? { id, name: d.data().name } : null; },
    async addUser(u) { await fb.setDoc(fb.doc(db, 'users', u.id), { name: u.name }); },
    async scores(date) { return (await fb.getDocs(fb.query(fb.collection(db, 'scores'), fb.where('date', '==', date)))).docs.map(d => d.data()); },
    async addScore(s) {
      const ref = fb.doc(db, 'scores', keyOf(s));
      // The database rules refuse a second attempt, so check first and keep the original.
      if (!(await fb.getDoc(ref)).exists()) await fb.setDoc(ref, s);
    }
  };
  const back = live ? remote : local;

  D.store = {
    live, idOf,
    getUser: back.getUser,
    async createUser(name) {
      const u = { id: idOf(name), name: name.trim() };
      if (await back.getUser(u.id)) throw new Error('taken');
      await back.addUser(u);
      return u;
    },
    // Scores that could not be sent wait on this device and are sent again later.
    async submit(s) {
      const wait = D.ls.get('pending') || {}; wait[keyOf(s)] = s; D.ls.set('pending', wait);
      return this.flush();
    },
    async flush() {
      let ok = true;
      for (const [k, s] of Object.entries(D.ls.get('pending') || {})) {
        try {
          await back.addScore(s);
          const now = D.ls.get('pending') || {}; delete now[k]; D.ls.set('pending', now);
        } catch (e) { console.error('Score not saved yet', e); ok = false; }
      }
      return ok;
    },
    async scores(date) {
      const out = {};
      for (const s of await back.scores(date)) out[keyOf(s)] = s;
      for (const [k, s] of Object.entries(D.ls.get('pending') || {})) if (s.date === date && !out[k]) out[k] = s;
      return Object.values(out);
    }
  };
})(window.DHD);
