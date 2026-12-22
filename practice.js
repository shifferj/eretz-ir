// "שחק סולו" (was "משחקי אימון"): a quiet round, alone. No characters, no music, no bonus question (decided 21-22.12.2026).
// It has its own two screens and touches nothing of the game against the rivals or of the rooms:
// no medals, no ladder, no profile. The words go to the judge as always, so the list keeps learning.
// Hidden until window.PRACTICE is true (index.html).
(() => {
  if (!window.PRACTICE) return;
  const C = window.SCORING_CONFIG;
  const COUNTS = [3, 4, 5, 6, 7, 8, 9, 10, 11]; // how many categories, the player's choice
  const SLOW = 30; // seconds for a category, from which speed adds nothing to the score
  const MIN_WORDS = 4; // a category needs this many listed words for the letter: the round has to be possible to finish
  const MIN_LETTERS = 6; // and the wheel needs this many letters to choose from
  const KEY = 'eretz-ir-practice'; // { clock, many, choice: [names of categories the player chose], records: { 5: { score } }, rounds, day, words,
  // set: the rounds on the way to the next medal [{ score, level }], medals: [gold, silver, bronze] }

  const play = document.querySelector('#practice');
  const over = document.querySelector('#practiceover');
  const list = play.querySelector('.answers');
  const clock = play.querySelector('.clock');
  const done = play.querySelector('.done');
  const time = play.querySelector('.time');
  const many = play.querySelector('.many');
  const fmt = (n) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
  const names = () => window.CATEGORIES;

  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };

  // an answer is good once a day, in every round and category (Guy, 22.12.2026). Only accepted answers are remembered
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const usedToday = () => (saved.day === today() ? saved.words || [] : []);
  const keyOf = (word) => window.Scoring.clean(word);
  function remember(words) {
    saved.words = [...new Set([...usedToday(), ...words.map(keyOf)])];
    saved.day = today();
    save();
  }

  // the clock counts up, with no end, and may be turned off, as in a sudoku (Guy, 22.12.2026)
  time.checked = saved.clock !== false;
  time.addEventListener('change', () => { saved.clock = time.checked; save(); });

  many.innerHTML = COUNTS.map((n) => `<option>${n}</option>`).join('');
  many.value = COUNTS.includes(saved.many) ? saved.many : 5;
  many.addEventListener('change', () => { saved.many = Number(many.value); delete saved.choice; save(); deal(); draft(); });

  // ---------- every five rounds a medal, by the average (Guy, 22.12.2026). A round with nothing right does not count ----------
  const SET = 5;
  const MEDALS = ['🥇', '🥈', '🥉'];
  const LEVELS = [1.5, 1.1]; // points for each category, in tens: gold from here, silver from here, and the rest bronze
  const mean = (list) => list.reduce((sum, x) => sum + x, 0) / list.length;
  const medalOf = (set) => { const level = mean(set.map((one) => one.level)); return level >= LEVELS[0] ? 0 : level >= LEVELS[1] ? 1 : 2; };
  const won = () => { // with the medal that is on the screen now
    const all = [...(saved.medals || [0, 0, 0])];
    if ((saved.set || []).length >= SET) all[medalOf(saved.set)] += 1;
    return all;
  };
  const medals = () => won().map((n, i) => (n ? `${MEDALS[i]}${n}` : '')).filter(Boolean).join(' ');
  function closeSet() {
    if ((saved.set || []).length < SET) return;
    saved.medals = won();
    saved.set = [];
    save();
  }
  let inSet = -1; // the place of the round on the screen in its set: an appeal changes it there
  function drawSet(score, results) {
    const set = saved.set ||= [];
    if (results.some((result) => result.ok)) {
      if (inSet < 0) inSet = set.length;
      set[inSet] = { score, level: score / (results.length * C.tiers[1]) };
      save();
    }
    const full = set.length >= SET;
    const box = over.querySelector('.set');
    box.classList.toggle('full', full);
    const dots = box.querySelector('.dots');
    dots.setAttribute('aria-label', `${set.length} מתוך ${SET}`);
    dots.innerHTML = Array.from({ length: SET }, (_, i) => `<i class="${i < set.length ? 'on' : ''}"></i>`).join('');
    box.querySelector('.medal').innerHTML = full ? `<b>${MEDALS[medalOf(set)]}</b>ממוצע ${Math.round(mean(set.map((one) => one.score)))}` : '';
    box.querySelector('.medals').textContent = full ? medals() : '';
  }

  // ---------- a new round: five categories, never the ones of the round before when there are others; then the wheel gives the letter ----------
  let letter = '';
  let picked = [];
  let letters = []; // the ones that fit the categories: the wheel stops only on them
  const mix = (all) => all.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  // how many words are still open today, so a small category never runs dry
  const size = (l, c, gone) => (window.WORDS[l]?.[c] || []).join(',').split(',').filter((word) => word && !(gone.size && gone.has(keyOf(word)))).length;
  // two kinds of the bonus question are plain categories here
  const every = () => [...(window.Bonus?.playable() ?? names().map((_, i) => i)), ...['מותג', 'רגש או תחושה'].map((name) => window.Bonus?.index?.[name]).filter((i) => i !== undefined)];
  // the letters that fit these categories; a hard choice of categories lowers the bar, so there is always a letter
  function lettersFor(cats) {
    const gone = new Set(usedToday());
    const all = Object.keys(window.WORDS).filter((l) => l !== letter);
    for (let least = MIN_WORDS; least > 0; least--) {
      const fit = all.filter((l) => cats.every((c) => size(l, c, gone) >= least));
      if (fit.length >= Math.min(MIN_LETTERS, 3)) return fit;
    }
    return all;
  }
  function deal() {
    // the player's own choice stays until "בחר בשבילי" or another number
    const mine = every().filter((c) => saved.choice?.includes(names()[c]));
    if (mine.length >= COUNTS[0]) {
      picked = mine;
      letters = lettersFor(picked);
      return;
    }
    const all = every();
    const count = Number(many.value);
    let best = null; // the deal with the most letters, if none has enough
    const old = picked;
    const gone = new Set(usedToday());
    for (let i = 0; i < 40; i++) {
      const open = mix(all);
      picked = [...open.filter((c) => !old.includes(c)), ...open.filter((c) => old.includes(c))].slice(0, count).sort((a, b) => a - b);
      letters = Object.keys(window.WORDS).filter((l) => l !== letter && picked.every((c) => size(l, c, gone) >= MIN_WORDS));
      if (letters.length >= MIN_LETTERS) return;
      if (letters.length && letters.length > (best?.letters.length || 0)) best = { picked, letters };
    }
    if (best) ({ picked, letters } = best);
    else letters = lettersFor(picked);
  }

  // ---------- the clock: counts up, and stands still while the words are checked or the page is hidden ----------
  let used = 0; // seconds that already passed, before the last start of the clock
  let since = 0; // when the clock last started; 0 while it stands
  let timer = 0;
  let token = 0; // changes when the round is left, so a late check never touches another round
  const passed = () => used + (since ? (Date.now() - since) / 1000 : 0);
  function run() {
    since = Date.now();
    clearInterval(timer);
    timer = setInterval(tick, 200);
  }
  function hold() {
    used = passed();
    since = 0;
    clearInterval(timer);
  }
  function tick() {
    clock.textContent = fmt(passed());
  }
  let away = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { away = Boolean(since); if (away) hold(); } else if (away) { away = false; if (!checking) run(); }
  });

  // ---------- the rows ----------
  let checking = false;
  let rows = []; // { category, input, box, note, ask, result, last }
  const filled = (row) => row.input.value.trim().length > 1;
  const full = () => rows.every(filled);
  const caret = (input) => input.setSelectionRange(input.value.length, input.value.length);

  function draw() {
    list.replaceChildren(...(rows = picked.map((category) => {
      const box = document.createElement('label');
      box.className = 'empty';
      box.innerHTML = '<span></span><input type="text" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="next" maxlength="40"><div class="say"><i></i><button class="appeal" type="button" hidden>ערעור</button></div>';
      box.querySelector('span').textContent = names()[category];
      box.querySelector('span').classList.toggle('long', names()[category].length > 10);
      const input = box.querySelector('input');
      input.value = letter;
      return { category, input, box, note: box.querySelector('i'), ask: box.querySelector('.appeal'), result: null };
    })).map((row) => row.box));
    refresh();
  }
  function refresh() {
    rows.forEach((row) => {
      const right = window.Scoring.startsRight?.(row.input.value, letter, row.category) ?? true;
      row.box.classList.toggle('empty', !filled(row));
      row.box.classList.toggle('wrongstart', filled(row) && !right);
    });
    label();
  }
  // one button for every way to end: all rows are written = check them; a row is missing, or the check found a wrong word = give up on it
  let sure = 0; // giving up asks once: "בטוח?"
  function label(asking = false) {
    clearTimeout(sure);
    sure = asking ? setTimeout(label, 2500) : 0;
    const open = full() && rows.some((row) => !row.result && !row.box.classList.contains('bad'));
    done.dataset.does = open ? 'check' : 'giveup';
    done.disabled = checking;
    done.textContent = checking ? 'בודקים...' : open ? 'סיימתי' : asking ? 'בטוח?' : full() ? 'לסיום' : 'ויתרתי';
  }
  const rowOf = (target) => rows.find((row) => row.input === target);
  list.addEventListener('input', (event) => {
    const row = rowOf(event.target);
    row.result = null;
    row.note.textContent = '';
    row.ask.hidden = true;
    row.box.classList.remove('bad', 'ok');
    refresh();
  });
  list.addEventListener('focusin', (event) => { if (event.target.matches('input')) setTimeout(() => caret(event.target)); });
  list.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const i = rows.findIndex((row) => row.input === event.target);
    const next = [...rows.slice(i + 1), ...rows.slice(0, i)].find((row) => !filled(row) || row.box.classList.contains('bad'));
    if (next) next.input.focus();
    else if (done.dataset.does === 'check') check(false);
  });

  // ---------- checking: the list first, then the judge, as everywhere in the game ----------
  async function judge(row) {
    if (row.result) return row.result; // did not change since the last check
    const word = row.input.value.trim();
    if (!filled(row)) return { ok: false, points: 0, why: 'לא מולא', word: '' };
    if (row.last && 'appeal' in row.last && row.last.word === word) return row.last; // the judge already said no to this word
    const found = window.Scoring.judge(word, letter, row.category);
    const good = (points, why, shown = word) => ({ ok: true, points, why, word: shown });
    const once = found.same && window.Scoring.clean(word) === letter + found.same ? word.slice(1) : word; // the letter was typed twice
    if (found.points > 0) return good(found.points, '', once);
    if (found.suggest && !found.unknown) { // a spelling slip counts, a point less
      const meant = window.Scoring.judge(found.suggest, letter, row.category);
      if (meant.points > 0) return good(meant.points + C.typo, `כתיב נכון: ${found.suggest}`);
    }
    if (!found.unknown) return { ok: false, points: 0, why: found.why || 'לא מתאים', word };
    let answer = null;
    try {
      answer = await Promise.race([window.checkWord(word, names()[row.category]), new Promise((stop) => setTimeout(() => stop(null), 8000))]);
    } catch {}
    if (typeof answer === 'number') return good(C.tiers[answer] || C.tiers[C.approvedTier], '', window.typedOnce?.(word, names()[row.category]) || word);
    if (answer === true) return good(C.tiers[C.approvedTier], '');
    if (answer === null || answer === undefined) return { ok: true, points: 0, why: 'לא הצלחנו לבדוק', word }; // not the player's fault: the round may end
    return { ok: false, points: 0, why: answer === 'none' ? 'המילה לא קיימת' : `לא זוהה כ${names()[row.category]}`, word, appeal: Boolean(window.checkAgain) };
  }

  async function check(giveUp) {
    if (checking) return;
    checking = true;
    hold();
    const mine = token;
    rows.forEach((row) => { row.input.readOnly = true; });
    label();
    const results = await Promise.all(rows.map(judge));
    checking = false;
    if (mine !== token) return;
    // the same answer twice, in this round or earlier today, is not good again
    const seen = new Set(usedToday());
    results.forEach((result, i) => {
      if (!result.ok) return;
      const key = keyOf(result.word);
      if (seen.has(key)) results[i] = { ok: false, points: 0, word: result.word, why: usedToday().includes(key) ? 'כבר כתבתם אותה היום' : 'כבר כתבתם אותה כאן' };
      seen.add(key);
    });
    results.forEach((result, i) => {
      const row = rows[i];
      row.result = result.ok ? result : null; // a wrong one is looked at again: the row it repeated may have changed
      row.box.classList.toggle('bad', !result.ok);
      row.box.classList.toggle('ok', result.ok);
      row.note.textContent = result.ok ? '✓' : result.why;
      row.ask.hidden = !result.appeal;
      row.last = result;
      row.input.readOnly = result.ok; // a right answer is closed
      if (result.ok) row.input.value = result.word; // the letter typed twice is shown once
    });
    const all = results.every((result) => result.ok);
    if (all || giveUp) return finish(results);
    refresh();
    run(); // something is wrong: the clock goes on, and the player fixes it
    rows.find((row) => row.box.classList.contains('bad'))?.input.focus();
  }
  done.addEventListener('click', () => {
    if (done.dataset.does === 'check') return check(false);
    if (!sure) return label(true);
    label();
    check(true); // the round ends with what there is
  });

  // ---------- an appeal: the judge thinks again, once for each word. The clock stands meanwhile ----------
  async function appeal(result, category) {
    let answer = null;
    try {
      answer = await Promise.race([window.checkAgain(result.word, names()[category]), new Promise((stop) => setTimeout(() => stop(null), 9000))]);
    } catch {}
    if (answer === null || answer === undefined) return { ...result, why: 'לא הצלחנו לבדוק, נסו שוב' };
    if (typeof answer === 'number' || answer === true) {
      return { ok: true, points: C.tiers[answer === true ? C.approvedTier : answer] || C.tiers[C.approvedTier], why: '', word: result.word };
    }
    return { ...result, appeal: false, why: 'נבדק שוב, עדיין לא' };
  }
  list.addEventListener('pointerdown', (event) => { if (event.target.closest('.appeal')) event.preventDefault(); }); // the keyboard stays open
  list.addEventListener('click', async (event) => {
    const button = event.target.closest('.appeal');
    if (!button || checking) return;
    event.preventDefault();
    const row = rows.find((one) => one.ask === button);
    const mine = token;
    checking = true;
    hold();
    label();
    row.input.readOnly = true;
    row.ask.hidden = true;
    row.note.textContent = 'בודקים שוב...';
    const result = await appeal(row.last, row.category);
    checking = false;
    if (mine !== token) return;
    row.last = result;
    row.result = result.ok ? result : null;
    row.box.classList.toggle('bad', !result.ok);
    row.box.classList.toggle('ok', result.ok);
    row.note.textContent = result.ok ? '✓' : result.why;
    row.ask.hidden = !result.appeal;
    row.input.readOnly = result.ok;
    if (rows.every((one) => one.result)) return finish(rows.map((one) => one.result));
    refresh();
    run();
  });

  // ---------- the end ----------
  function finish(results) {
    remember(results.filter((result) => result.ok).map((result) => result.word));
    draught = results;
    inSet = -1;
    counted = false;
    summary();
    document.activeElement?.blur();
    show('practiceover');
    over.querySelector('.scroll').scrollTop = 0;
  }
  let draught = []; // the results on the screen: an appeal may still change them
  let news = false; // this round is the record
  let counted = false; // a full round enters the records once
  function summary() {
    const results = draught;
    const right = results.filter((result) => result.ok).length;
    const all = right === results.length;
    const points = results.reduce((sum, result) => sum + result.points, 0);
    const took = Math.max(1, Math.round(used));
    const kept = { ...saved.records?.[results.length] }; // a record for each number of categories
    const timed = time.checked;
    // one number for both (Guy, 22.12.2026): the points, and up to twice as much for speed. Half a minute for each category
    // or slower adds nothing, so taking the time never costs. A row that was missed takes its part of the speed too.
    const quick = timed ? Math.max(0, 1 - took / (SLOW * results.length)) * (right / results.length) : 0;
    const score = Math.round(points * (1 + quick));
    const better = all && score > (kept.score || 0);
    if (all && !counted) {
      counted = true;
      kept.score = Math.max(score, kept.score || 0);
      news = better;
      saved.rounds = (saved.rounds || 0) + 1;
      saved.records = { ...saved.records, [results.length]: kept };
      save();
    }
    over.querySelector('h1').textContent = all ? 'סיימתם!' : `${right} מתוך ${results.length}`;
    drawSet(score, results);
    over.querySelector('.score b').textContent = score;
    over.querySelector('.points').textContent = points;
    over.querySelector('.took').textContent = fmt(took);
    over.querySelector('.timebox').hidden = !timed;
    over.querySelector('.record').textContent = !all ? ''
      : news ? 'שיא חדש!' : `שיא: ${kept.score}`;
    over.querySelector('ul').replaceChildren(...results.map((result, i) => {
      const item = document.createElement('li');
      item.className = result.ok ? 'ok' : 'bad';
      item.innerHTML = '<small></small><b></b><em></em><p></p>';
      item.querySelector('small').textContent = names()[picked[i]];
      item.querySelector('b').textContent = result.word || '—';
      item.querySelector('em').textContent = result.points;
      const example = result.ok || /^כבר/.test(result.why) ? '' : window.Scoring.hint(letter, picked[i])?.word;
      result.example ??= example;
      item.querySelector('p').textContent = [result.why, result.example && !result.ok ? `למשל: ${result.example}` : ''].filter(Boolean).join('. ');
      if (result.appeal) {
        const ask = document.createElement('button');
        ask.type = 'button';
        ask.className = 'appeal';
        ask.textContent = 'ערעור';
        ask.addEventListener('click', async () => {
          ask.disabled = true;
          ask.textContent = 'בודקים שוב...';
          const mine = token;
          const answer = await appeal(result, picked[i]);
          if (mine !== token) return;
          results[i] = answer;
          if (answer.ok) remember([answer.word]);
          summary();
        });
        item.append(ask);
      }
      return item;
    }));
  }

  // ---------- the way in and out ----------
  function open() {
    token += 1;
    hold();
    quiet(false);
    closeSet();
    play.querySelector('.medals').textContent = medals();
    deal();
    play.className = 'screen dark ready';
    draft();
    show('practice');
  }
  // the categories of the coming round, on the first screen
  function draft() {
    many.value = picked.length;
    play.querySelector('.cats').replaceChildren(...every().map((category) => {
      const item = document.createElement('button');
      const on = picked.includes(category);
      item.type = 'button';
      item.textContent = names()[category];
      item.setAttribute('aria-pressed', on);
      item.disabled = on && picked.length <= COUNTS[0]; // not less than three
      item.addEventListener('click', () => {
        picked = every().filter((c) => (c === category ? !on : picked.includes(c)));
        letters = lettersFor(picked);
        saved.choice = picked.map((c) => names()[c]);
        saved.many = picked.length;
        save();
        draft();
      });
      return item;
    }));
  }
  play.querySelector('.shuffle').addEventListener('click', () => { delete saved.choice; save(); deal(); draft(); });
  // the same wheel as in the game, but quiet: the ticks and one short sound, no announcer, no jingle and no confetti
  const wheel = document.querySelector('#wheel');
  let onWheel = false;
  function quiet(on) {
    onWheel = on;
    window.Wheel.quiet = on;
    window.Wheel.only = on ? letters : null;
    wheel.classList.toggle('quiet', on);
  }
  play.querySelector('.go').addEventListener('click', () => {
    quiet(true);
    window.Wheel.locked = false;
    wheel.classList.remove('locked', 'inroom');
    window.Wheel.reset();
    show('wheel');
  });
  // on the way down to the buttons of the wheel, before the game and the rooms hear them
  wheel.addEventListener('click', (event) => {
    if (!onWheel) return;
    const go = event.target.closest('.go');
    if (!go && !event.target.closest('.quit')) return;
    event.stopPropagation();
    if (!go) return leave();
    letter = wheel.querySelector('.chosen').textContent;
    quiet(false);
    start();
  }, true);
  function start() {
    play.querySelector('.badge').textContent = letter;
    used = 0;
    checking = false;
    play.classList.remove('ready');
    draw();
    clock.textContent = fmt(0);
    play.classList.toggle('noclock', !time.checked);
    show('practice');
    run();
    rows[0].input.focus({ preventScroll: true });
  }
  const leave = () => {
    token += 1;
    hold();
    if (onWheel) window.Wheel.reset();
    quiet(false);
    show('open');
  };
  play.querySelectorAll('.leave').forEach((button) => button.addEventListener('click', leave));
  over.querySelector('.leave').addEventListener('click', leave);
  over.querySelector('.next').addEventListener('click', open);

  const button = document.createElement('button');
  button.className = 'rules practicebtn';
  button.type = 'button';
  button.textContent = 'שחק סולו';
  button.addEventListener('click', open);
  document.querySelector('#homeBottom .homelinks').append(button);

  window.Practice = { open };
})();
