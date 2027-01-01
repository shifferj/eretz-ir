// A match is 3 rounds against the rival (rivals.js): the computer picks the categories, then you, then the rival.
// The winner is whoever has more points over all three.
(() => {
  const ROUNDS = 3;

  const screen = document.querySelector('#intro');
  let round = 1;
  let total = { mine: 0, his: 0 };

  // A match that was left between rounds is kept on this phone, and the green button of the home screen goes on from it (Guy, 23.12.2026).
  // It is written when the score of round 1 or 2 is locked, and again after an appeal. A round that was left in the middle starts over.
  const KEEP_KEY = 'eretz-ir-match';
  const KEEP_DAYS = 7;
  let ended = false; // the results of this round are on the screen: a late answer after "next" changes nothing here
  function kept() {
    try {
      const m = JSON.parse(localStorage.getItem(KEEP_KEY));
      const sum = m && m.total;
      const good = m && m.v === 1 && (m.round === 2 || m.round === 3) && Number.isFinite(sum?.mine) && Number.isFinite(sum?.his)
        && Array.isArray(m.stats) && Date.now() - m.at < KEEP_DAYS * 864e5 && window.Rivals.cards[m.rival] && window.Rivals.isOpen(m.rival);
      return good ? m : null;
    } catch {
      return null;
    }
  }
  function drop() {
    if (window.DEV) return; // developer mode does not touch the player's match
    try { localStorage.removeItem(KEEP_KEY); } catch {}
    drawHome();
  }
  // the home screen: the green button goes on with the match, and a small one starts a new one
  function drawHome() {
    const line = document.querySelector('#open .play .small');
    const fresh = document.querySelector('#homeBottom .newgame');
    if (!line || !fresh) return;
    const m = window.DEV ? null : kept();
    line.dataset.first ??= line.textContent;
    line.textContent = m ? `להמשיך מסיבוב ${m.round}` : line.dataset.first;
    fresh.hidden = !m;
  }
  window.addEventListener('scoreLocked', ({ detail }) => {
    if (detail.first) ended = true;
    if (!ended || window.DEV) return;
    if (round === ROUNDS) { drop(); return; }
    const stats = [...(window.Profile?.pending?.() ?? []), window.Results.stats()].filter(Boolean);
    try {
      localStorage.setItem(KEEP_KEY, JSON.stringify({
        v: 1, at: Date.now(), round: round + 1, rival: window.Rivals.current().id, stats,
        total: { mine: total.mine + detail.mine, his: total.his + detail.his },
      }));
    } catch {}
    drawHome();
  });

  // the strips at the top: how many of the rounds are behind us, this one included
  function strips() {
    document.querySelectorAll('.strips').forEach((box) => {
      box.setAttribute('aria-label', `סיבוב ${round} מתוך ${ROUNDS}`);
      box.replaceChildren(...Array.from({ length: ROUNDS }, (_, i) => {
        const strip = document.createElement('i');
        strip.className = i < round ? 'on' : '';
        return strip;
      }));
    });
  }

  // round 3 is the rival's: his screen has him in it, as a video once the file is there
  const liamVideo = screen.querySelector('.liamstage video');
  liamVideo.addEventListener('playing', () => liamVideo.classList.add('ready'));
  function liamStage(on) {
    screen.classList.toggle('liams', on);
    if (on && !matchMedia('(prefers-reduced-motion: reduce)').matches) liamVideo.play().catch(() => {});
    else liamVideo.pause();
  }

  const cue = document.querySelector('#wheel .cue'); // what to do here: only for whoever came straight to the wheel
  function toWheel(event, first = false) {
    liamVideo.pause();
    if (cue) cue.hidden = !first;
    window.Wheel.reset(); // after a round it still shows the last letter
    show('wheel');
  }

  function intro(line, picked) {
    window.Picked.set(picked);
    screen.querySelector('h1').textContent = `סיבוב ${round}`;
    screen.querySelector('.lead').textContent = line;
    screen.querySelector('ul').replaceChildren(...picked.map((category) => {
      const item = document.createElement('li');
      item.textContent = window.CATEGORIES[category];
      item.className = item.textContent.length > 10 ? 'long' : '';
      return item;
    }));
    liamStage(round === ROUNDS);
    show('intro');
  }

  // straight: round 1 opens on the wheel, with no screen of categories before it
  function begin(straight = false) {
    const open = (line, picked) => {
      if (!straight) { intro(line, picked); return; }
      window.Picked.set(picked);
      liamStage(false);
      toWheel(null, true);
    };
    strips();
    window.Wheel.prepare();
    const dare = window.Challenge?.round?.(round); // a friend's challenge (challenge.js): round 1 is his round
    if (dare) {
      // a new player: straight to the wheel, no screen of categories to read (Guy, 25.12.2026)
      window.Picked.set(dare.cats);
      liamStage(false);
      toWheel();
    } else if (round === 1 && !window.Profile?.me?.().played) {
      // whoever has not finished a match yet starts with the game everyone remembers (Guy, 29.12.2026)
      const name = Math.random() < 0.5 ? 'שם של בן' : 'שם של בת';
      open('מתחילים עם הקלאסיות', ['ארץ', 'עיר', 'חי', 'צומח', name].map((one) => window.CATEGORIES.indexOf(one)).filter((i) => i >= 0));
    } else if (round === 1) {
      const all = (window.Bonus?.playable() ?? window.CATEGORIES.map((name, i) => i)).sort(() => Math.random() - 0.5);
      open('ואלה הקטגוריות שהמחשב בחר', all.slice(0, 5).sort((a, b) => a - b));
    } else if (round === 2) {
      window.Picked.open();
    } else {
      const rival = window.Rivals.current();
      intro(`ואלה הקטגוריות ש${rival.name} ${window.Rivals.g(rival, 'בחר', 'בחרה')}`, rival.picks.map((name) => window.CATEGORIES.indexOf(name)).filter((i) => i >= 0));
    }
  }

  screen.querySelector('.big').addEventListener('click', toWheel);

  // which songs were already heard before a match. In private mode nothing is kept: remembered until the page closes.
  // The song's own page (liam/index.html) writes the same key
  const songs = new Set();
  const heardSong = (id) => {
    try { return songs.has(id) || localStorage.getItem(`eretz-ir-song-${id}`) === '1'; } catch { return songs.has(id); }
  };
  const keepSong = (id) => {
    songs.add(id);
    try { localStorage.setItem(`eretz-ir-song-${id}`, '1'); } catch {}
  };

  // the first match against Liam comes with his song, once, as every rival's does (Guy, 28.12.2026).
  // Not on a friend's challenge: that one goes straight to the wheel
  const songWaits = (rival) => rival.songFirst && !window.DEV && window.Results?.hasClip(rival.replayClip) && !window.Challenge?.round?.(1) && !heardSong(rival.id);
  let songLater = false; // this match opened on the wheel: the song comes after round 1 (Guy, 1.1.2027)

  window.Match = {
    toWheel,
    round: () => round,
    rounds: ROUNDS,
    total: () => total,
    // straight: from a link in a post (vs.js), at once on the wheel
    start({ straight = false } = {}) {
      const rival = window.Rivals.current();
      songLater = straight;
      if (!straight && songWaits(rival)) {
        window.Results.playSong(rival.replayClip, () => { keepSong(rival.id); this.start(); });
        return;
      }
      ended = false;
      drop();
      round = 1;
      total = { mine: 0, his: 0 };
      begin(straight);
    },
    // goes on with the match that was kept; false when there is none
    resume() {
      const m = window.DEV ? null : kept();
      if (!m) return false;
      ended = false;
      window.Rivals.use(m.rival);
      window.Profile?.restore?.(m.stats);
      total = { mine: m.total.mine, his: m.total.his };
      round = m.round;
      begin();
      return true;
    },
    // called from the results, with the points of the round that just ended
    next(mine, his) {
      if (round === ROUNDS) return this.start();
      ended = false;
      total = { mine: total.mine + mine, his: total.his + his };
      round += 1;
      const rival = window.Rivals.current();
      if (songLater && songWaits(rival)) {
        window.Results.playSong(rival.replayClip, () => { keepSong(rival.id); begin(); }, `ישר לסיבוב ${round} ⏭`);
        return;
      }
      begin();
    },
  };
  drawHome();
})();
