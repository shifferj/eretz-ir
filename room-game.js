// The game itself in a room with friends: one wheel for all, the same letter at the same moment,
// counters of how many each friend filled, "סטופ!" that leaves the others 10 seconds,
// a results table with everyone's answers, and a podium after 3 rounds.
// No hints in a room, and no Liam.
(() => {
  const ROUNDS = 3;
  const STOP_SECONDS = 10;
  const WAIT_FOR_ALL = 24000; // after the round ends, the longest we wait for a friend's answers

  // ---------- room scoring (pure, also run by node for tests) ----------

  // rows of one player: [{ w: word, k: cleaned word, p: points by rarity (0 if wrong), t: second written }]
  // answers: { uid: { rows } }, stops: { uid: time }
  const R = (typeof window !== 'undefined' ? window.SCORING_CONFIG : require('./scoring-config.js')).room;
  const C = typeof window !== 'undefined' ? window.SCORING_CONFIG : require('./scoring-config.js');
  function scoreRound(categories, raw, stops = {}) {
    const ids = Object.keys(raw);
    // a word one phone could not check, and a friend's judge approved: approved for both
    const answers = Object.fromEntries(ids.map((id) => [id, { rows: categories.map((_, i) => {
      const row = raw[id].rows?.[i];
      if (!row) return row;
      const twin = row.f === 'unchecked' && ids.map((other) => raw[other].rows?.[i]).find((r) => r && r.k === row.k && r.p > 0);
      return { ...row, ...(twin ? { p: twin.p, f: '', why: '' } : {}), p: Number(twin ? twin.p : row.p) || 0 };
    }) }]));
    const result = Object.fromEntries(ids.map((id) => [id, { cells: [], total: 0 }]));
    categories.forEach((_, i) => {
      const valid = ids.filter((id) => answers[id].rows?.[i]?.p > 0);
      const fastest = valid.length > 1
        ? valid.reduce((best, id) => (answers[id].rows[i].t < answers[best].rows[i].t ? id : best))
        : null;
      const tie = fastest && valid.filter((id) => answers[id].rows[i].t === answers[fastest].rows[i].t).length > 1;
      ids.forEach((id) => {
        const row = answers[id].rows?.[i] || { w: '', p: 0, f: 'empty' };
        // a failed row costs the full penalty of a room: 'f' says how it failed
        const cell = { word: row.w || '', points: row.p > 0 ? 0 : R[row.f || 'empty'] ?? 0, tags: [], kind: 'zero' };
        if (row.p > 0) {
          const shared = valid.some((other) => other !== id && answers[other].rows[i].k === row.k);
          cell.points = shared ? Math.ceil(row.p / 2) : row.p;
          cell.kind = shared ? 'shared' : 'full';
          if (shared) cell.tags.push('משותפת');
          if (valid.length === 1 && ids.length > 1) {
            cell.points += R.alone;
            cell.tags.push(`🏝️ לבד בשטח +${R.alone}`);
          }
          if (id === fastest && !tie) {
            cell.points += R.fastest;
            cell.tags.push(`⚡ הכי מהיר +${R.fastest}`);
          }
        } else if (row.why) {
          cell.tags.push(row.why);
        }
        result[id].cells.push(cell);
        result[id].total += cell.points;
      });
    });
    // the first "סטופ!": a clean table earns, a wrong or empty row costs
    const first = Object.entries(stops).filter(([id]) => result[id]).sort((a, b) => a[1] - b[1])[0];
    if (first) {
      const [id] = first;
      const clean = categories.every((_, i) => answers[id].rows?.[i]?.p > 0 || answers[id].rows?.[i]?.f === 'unchecked');
      result[id].stop = clean ? R.stopClean : R.stopWrong;
      result[id].total += result[id].stop;
    }
    return result;
  }

  if (typeof module !== 'undefined') module.exports = { scoreRound };
  if (typeof document === 'undefined') return;

  // ---------- the game in the browser ----------

  const wheelScreen = document.querySelector('#wheel');
  const screen = document.querySelector('#roomres');
  if (!screen) return;
  const title = screen.querySelector('h1');
  const state = screen.querySelector('.state');
  const totals = screen.querySelector('.totals');
  const table = screen.querySelector('.table');
  const podium = screen.querySelector('.podium');
  const next = screen.querySelector('.next');

  let data = null; // the room as it is now
  let me = null; // { code, id, host }
  let seenRound = 0; // the round this phone has started
  let seenSpin = '';
  let submitted = 0; // the round this phone has sent its answers for
  let shownResults = 0;
  let waitTimer = 0;
  let stopShown = 0;
  let writing = 0; // the round being written now: a "סטופ!" that came earlier waits for it
  let drawn = ''; // whose answers the results on the screen show

  const players = () => Object.entries(data?.players || {}).sort((a, b) => a[1].at - b[1].at);
  const game = () => data?.game || {};
  const set = (path, value) => window.Rooms.set(path, value);
  const safe = (text) => String(text || '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const face = (p) => window.Rooms.face(p || {});

  // how the round screen and the wheel ask about the room
  window.RoomPlay = {
    active: false,
    seconds: 70,
    // the counters of the friends, in the place of Liam's circle
    drawRivals(box) {
      const live = data?.live || {};
      box.innerHTML = `<div class="rivals">${players().filter(([id]) => id !== me?.id).map(([id, p]) =>
        `<span class="rivalface">${face(p)}<b>${live[id]?.n === seenRound ? Number(live[id].c) || 0 : 0}</b></span>`).join('')}</div>`;
    },
    progress(count) {
      if (me) set(`live/${me.id}`, { n: seenRound, c: count });
    },
    stop() {
      if (me) set(`stops/${seenRound}/${me.id}`, Date.now());
    },
    writing() {
      writing = seenRound;
      followStops();
    },
    finished(round) {
      sendAnswers(round);
    },
  };

  // ---------- the host moves the game on ----------

  function newRoundData(n) {
    const all = (window.Bonus?.playable() ?? window.CATEGORIES.map((_, i) => i)).sort(() => Math.random() - 0.5);
    return { n, cats: all.slice(0, 5).sort((a, b) => a - b), seconds: window.Picked?.seconds?.() || 70, spin: 'idle', letter: '', at: Date.now() };
  }
  // called by rooms.js when the host presses "מתחילים!"
  function begin() {
    if (!window.Rooms.current()?.host || game().n) return;
    set('game', newRoundData(1));
  }

  // the wheel: only the host spins; the others watch the same drum
  window.Wheel.onSpin = () => {
    if (window.RoomPlay.active && me?.host) set('game/spin', 'spinning');
  };
  // the letter goes out when the host's drum starts to brake, with the time left until it lands: nobody starts late
  window.Wheel.onStop = (letter, seconds) => {
    if (window.RoomPlay.active && me?.host && !(game().spin === 'landed' && game().letter === letter)) set('game', { ...game(), spin: 'landed', letter, in: Math.round(seconds * 100) / 100 });
  };
  window.Wheel.onLand = (letter) => {
    if (window.RoomPlay.active && me?.host && game().letter !== letter) set('game', { ...game(), spin: 'landed', letter, in: 0 });
  };

  function startRound(g) {
    window.Round?.cancel?.(); // the round before may still be running on this phone
    wheelScreen.classList.add('inroom');
    seenRound = g.n;
    seenSpin = '';
    stopShown = 0;
    clearTimeout(waitTimer);
    window.RoomPlay.active = true;
    window.RoomPlay.seconds = g.seconds || 70;
    window.Picked.set(g.cats);
    window.Wheel.reset();
    window.Wheel.locked = !me.host;
    wheelScreen.classList.toggle('locked', !me.host);
    const button = wheelScreen.querySelector('.spin');
    if (!me.host) {
      button.disabled = true;
      button.textContent = 'המארח מסובב…';
    }
    show('wheel');
  }

  function followSpin(g) {
    if (me.host || g.n !== seenRound || g.spin === seenSpin) return;
    seenSpin = g.spin;
    if (g.spin === 'spinning') window.Wheel.remoteSpin();
    if (g.spin === 'landed' && g.letter) window.Wheel.remoteLand(g.letter, g.in);
  }

  // someone pressed "סטופ!": everyone still writing gets 10 seconds
  function followStops() {
    const stops = data?.stops?.[seenRound];
    if (!stops || stopShown === seenRound || writing !== seenRound) return;
    const [id] = Object.entries(stops).sort((a, b) => a[1] - b[1])[0];
    stopShown = seenRound;
    if (id !== me.id) window.Round?.hurry(STOP_SECONDS, `${data.players?.[id]?.name || 'מישהו'} עצר! נשארו ${STOP_SECONDS} שניות`);
  }

  // ---------- answers: judged on the phone that wrote them ----------

  async function judgeRow(word, letter, category) {
    const found = word ? window.Scoring.judge(word, letter, category) : { points: 0, fail: 'empty', why: 'לא מולא' };
    let points = Math.max(0, found.points || 0);
    let why = found.why || '';
    let fail = found.fail || (points > 0 ? '' : 'wrong'); // how a row that earns nothing failed
    if (found.suggest && !found.unknown) {
      // a spelling slip ("התכוונת ל...?") counts, 5 points less: there is no time to ask in a room
      const meant = window.Scoring.judge(found.suggest, letter, category);
      points = meant.points > 0 ? C.spell(meant.points) : 0;
      why = points ? `טעות כתיב, ${C.typo}` : found.why;
    } else if (found.unknown) {
      // a word the game does not know: the AI decides, as in a game against Liam
      try {
        const answer = await Promise.race([
          window.checkWord(word, window.CATEGORIES[category]),
          new Promise((done) => setTimeout(() => done(null), 15000)), // the judge is asked, and once more by itself (learn.js)
        ]);
        if (typeof answer === 'number') points = C.tiers[answer] || C.tiers[C.approvedTier];
        else if (answer === true) points = C.tiers[C.approvedTier];
        else if (answer === 'none') fail = 'gibberish';
        // nobody answered: not the player's fault, so it costs nothing
        fail = points ? '' : fail === 'gibberish' ? fail : answer === null || answer === undefined ? 'unchecked' : 'wrong';
        why = points ? '' : fail === 'gibberish' ? 'המילה לא קיימת' : fail === 'unchecked' ? 'לא נבדק' : `לא זוהה כ${window.CATEGORIES[category]}`;
      } catch {
        why = 'לא נבדק';
        fail = 'unchecked';
      }
    }
    // the key friends' words are compared by: the listed word, whatever way it was written
    let key = word ? window.Scoring.clean(word) : '';
    if (found.same) key = found.same;
    else if (found.suggest && !found.unknown) key = window.Scoring.judge(found.suggest, letter, category).same || window.Scoring.clean(found.suggest);
    else if (found.unknown && key.startsWith(letter + letter)) key = key.slice(1);
    // the letter was already in the row and was typed again: show the word once
    const twice = found.same && window.Scoring.clean(word) === letter + found.same;
    return { w: twice ? word.trim().slice(1) : word, k: key, p: points, f: points ? '' : fail || 'wrong', why };
  }

  async function sendAnswers(round) {
    if (!me || submitted === seenRound) return;
    const n = seenRound;
    const { id } = me;
    submitted = n;
    showWaiting(n);
    // from now, not from the server's reply: the wait must not run into the next round, or never start without a connection
    clearTimeout(waitTimer);
    waitTimer = setTimeout(() => showResults(n, true), WAIT_FOR_ALL);
    const rows = await Promise.all(round.picked.map(async (category, i) => ({
      ...(await judgeRow(round.answers[i], round.letter, category)),
      t: Math.round(round.written[i] ?? 999),
    })));
    if (me?.id !== id) return; // left the room meanwhile
    try {
      await set(`answers/${n}/${id}`, { rows, at: Date.now() });
    } catch (error) {
      console.log('answers', error);
    }
  }

  function showWaiting(n) {
    title.textContent = `סיבוב ${n} מתוך ${ROUNDS}`;
    totals.innerHTML = '';
    table.innerHTML = '';
    podium.hidden = true;
    next.hidden = true;
    state.textContent = 'בודקים את התשובות…';
    show('roomres');
  }

  // ---------- results ----------

  const answered = (n) => Object.keys(data?.answers?.[n] || {}).sort().join();

  function showResults(n, timedOut = false, again = false) {
    const g = game();
    if (g.n !== n) return; // the room is already in another round
    const answers = data?.answers?.[n] || {};
    const waiting = players().filter(([id]) => !answers[id]);
    if (waiting.length && !timedOut) {
      state.textContent = `מחכים ל${waiting.map(([, p]) => p.name).join(', ')}…`;
      return;
    }
    shownResults = n;
    drawn = answered(n);
    clearTimeout(waitTimer);
    // a friend who left or did not answer in time counts as empty
    const all = Object.fromEntries(players().map(([id]) => [id, answers[id] || { rows: [] }]));
    const scored = scoreRound(g.cats, all, data?.stops?.[n]);
    const before = n > 1 ? matchTotalsFrom(n - 1) : {};
    const ranked = players().map(([id, p]) => ({ id, p, round: scored[id].total, total: (before[id] || 0) + scored[id].total, stop: scored[id].stop }))
      .sort((a, b) => b.total - a.total);
    title.textContent = n === ROUNDS ? 'סוף המשחק!' : `סיבוב ${n} מתוך ${ROUNDS}`;
    state.textContent = `האות ${g.letter || ''}`;
    const num = (x, sign = '') => `<bdi dir="ltr">${sign}${x}</bdi>`;
    ranked.forEach((r) => (r.place = 1 + ranked.filter((other) => other.total > r.total).length)); // a tie shares the place
    totals.innerHTML = ranked.map((r) =>
      `<li class="${r.id === me.id ? 'me' : ''}"><span class="place">${r.place}</span>${face(r.p)}<span class="nm">${safe(r.p.name)}${r.stop ? `<small>${r.stop > 0 ? `סטופ נקי +${r.stop}` : `סטופ עם טעות −${-r.stop}`}</small>` : ''}</span><span class="add${r.round < 0 ? ' minus' : ''}">${num(r.round, r.round > 0 ? '+' : '')}</span><b>${num(r.total)}</b></li>`).join('');
    table.innerHTML = g.cats.map((category, i) => `<section><h3>${safe(window.CATEGORIES[category])}</h3><ul>${
      players().map(([id, p]) => {
        const cell = scored[id].cells[i];
        return `<li class="${cell.kind}">${face(p)}<span class="word">${safe(cell.word) || '—'}${cell.tags.length ? `<small>${safe(cell.tags.join(' · '))}</small>` : ''}</span><b>${num(cell.points)}</b></li>`;
      }).join('')}</ul></section>`).join('');
    if (n === ROUNDS) {
      const medals = ['🥇', '🥈', '🥉'];
      podium.hidden = false;
      podium.innerHTML = `<h2>הפודיום</h2><ol>${ranked.slice(0, 3).map((r, i) =>
        `<li class="step${i + 1}">${face(r.p)}<span>${medals[r.place - 1] || ''} ${safe(r.p.name)}</span><b>${num(r.total)}</b></li>`).join('')}</ol>`;
    }
    if (!again) screen.querySelector('.scroll').scrollTop = 0; // from the top: the podium, then the totals
    next.hidden = !me.host;
    next.textContent = n === ROUNDS ? 'משחק חדש בחדר' : `לסיבוב ${n + 1}`;
    if (!me.host) state.textContent += n === ROUNDS ? ' · מחכים למארח' : ' · המארח יעביר לסיבוב הבא';
    window.RoomPlay.active = false;
  }
  const matchTotalsFrom = (upTo) => {
    const sum = {};
    for (let n = 1; n <= upTo; n += 1) {
      const kept = data?.rounds?.[n];
      // the host's phone wrote the totals when it moved on: a friend who left, or a late answer, does not change them
      if (kept?.totals) {
        Object.entries(kept.totals).forEach(([id, x]) => (sum[id] = (sum[id] || 0) + (Number(x) || 0)));
        continue;
      }
      const answers = data?.answers?.[n];
      const cats = kept;
      if (!answers || !cats) continue;
      const all = Object.fromEntries(players().map(([id]) => [id, answers[id] || { rows: [] }]));
      Object.entries(scoreRound(cats, all, data?.stops?.[n])).forEach(([id, r]) => (sum[id] = (sum[id] || 0) + r.total));
    }
    return sum;
  };

  next.addEventListener('click', () => {
    if (!me?.host) return;
    const n = game().n;
    if (n >= ROUNDS) {
      set('answers', null);
      set('stops', null);
      set('rounds', null);
      set('game', newRoundData(1));
    } else {
      const all = Object.fromEntries(players().map(([id]) => [id, data?.answers?.[n]?.[id] || { rows: [] }]));
      const totalsNow = Object.fromEntries(Object.entries(scoreRound(game().cats, all, data?.stops?.[n])).map(([id, r]) => [id, r.total]));
      set(`rounds/${n}`, { cats: game().cats, totals: totalsNow }); // kept for the match total
      set('game', newRoundData(n + 1));
    }
  });
  const quit = () => {
    stopGame();
    window.Rooms.leave();
    show('open');
  };
  screen.querySelector('.leave').addEventListener('click', quit);
  wheelScreen.querySelector('.quit')?.addEventListener('click', quit);

  // the host closed the room: true when this phone is reading the final results, and stays there
  function hostLeft() {
    if (screen.hidden || shownResults !== ROUNDS) return false;
    stopGame();
    state.textContent = 'המארח יצא מהחדר';
    return true;
  }

  function stopGame() {
    window.RoomPlay.active = false;
    window.Wheel.locked = false;
    wheelScreen.classList.remove('locked', 'inroom');
    clearTimeout(waitTimer);
    window.Round?.cancel?.();
    seenSpin = drawn = '';
    stopShown = writing = 0;
    me = null;
    data = null;
    seenRound = submitted = shownResults = 0;
    known = {};
    alone = false;
  }

  // a friend left in the middle of the game: the others carry on, with a short line. Alone in the room: a message and the way home
  let known = {}; // who was in the room at the last change: id -> name
  let alone = false;
  function whoLeft(room, who) {
    const now = Object.fromEntries(Object.entries(room.players || {}).map(([id, p]) => [id, p.name || 'שחקן']));
    const gone = room.state === 'started' && room.game ? Object.entries(known).filter(([id]) => !(id in now) && id !== who.id).map(([, name]) => name) : [];
    known = now;
    if (!gone.length) return;
    const line = `${gone.join(' ו')} כבר לא במשחק`;
    if (Object.keys(now).length < 2 && !alone) {
      alone = true;
      window.Nav?.notice({ title: line, text: 'נשארת לבד בחדר', button: 'חזרה לדף הבית', onClick: quit });
    } else window.Nav?.toast(line);
  }

  // every change in the room comes here (from rooms.js)
  function update(room, who) {
    if (!room || !who) {
      if (me) stopGame();
      return;
    }
    data = room;
    me = who;
    whoLeft(room, who);
    if (room.state !== 'started') return;
    const g = room.game;
    if (!g) return;
    if (g.n !== seenRound) {
      // the host started this round; the round before is over for everyone
      // or this phone reloaded, or slept: it catches up from where the room is now
      const back = !seenRound && room.answers?.[g.n]?.[who.id];
      startRound(g);
      if (back) {
        submitted = g.n;
        showWaiting(g.n);
        waitTimer = setTimeout(() => showResults(g.n, true), WAIT_FOR_ALL);
        showResults(g.n);
      } else if (g.spin === 'landed' && g.letter) {
        seenSpin = 'landed';
        window.Wheel.remoteLand(g.letter, 1);
      } else followSpin(g);
      return;
    }
    followSpin(g);
    followStops();
    if (!document.querySelector('#round').hidden && window.RoomPlay.active) window.RoomPlay.drawRivals(document.querySelector('#roundLiam'));
    if (submitted === g.n && shownResults !== g.n) showResults(g.n);
    // an answer that came after the wait: everyone's table shows it
    else if (shownResults === g.n && drawn !== answered(g.n)) showResults(g.n, true, true);
  }

  window.RoomGame = { update, begin, stop: stopGame, hostLeft, scoreRound, quit, finished: () => shownResults === ROUNDS };
})();
