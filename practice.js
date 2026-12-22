// "משחקי אימון": a quiet round against the clock only. No characters, no music, no bonus question (decided 21-22.12.2026).
// It has its own two screens and touches nothing of the game against the rivals or of the rooms:
// no medals, no ladder, no profile. The words go to the judge as always, so the list keeps learning.
// Hidden until window.PRACTICE is true (index.html).
(() => {
  if (!window.PRACTICE) return;
  const C = window.SCORING_CONFIG;
  const ROWS = 5;
  const MIN_WORDS = 4; // a category needs this many listed words for the letter: the round has to be possible to finish
  const MIN_LETTERS = 6; // and the wheel needs this many letters to choose from
  const TIMES = [70, 90, 120, 180];
  const KEY = 'eretz-ir-practice'; // { time, best, fastest, rounds }

  const play = document.querySelector('#practice');
  const over = document.querySelector('#practiceover');
  const list = play.querySelector('.answers');
  const clock = play.querySelector('.clock');
  const done = play.querySelector('.done');
  const time = play.querySelector('.timepick');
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

  time.innerHTML = TIMES.map((t) => `<option value="${t}">${fmt(t)}</option>`).join('');
  time.value = TIMES.includes(saved.time) ? saved.time : 120;
  time.addEventListener('change', () => { saved.time = Number(time.value); save(); });

  // ---------- a new round: five categories, never the ones of the round before when there are others; then the wheel gives the letter ----------
  let letter = '';
  let picked = [];
  let letters = []; // the ones that fit the categories: the wheel stops only on them
  const mix = (all) => all.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  // how many words are still open today, so a small category never runs dry
  const size = (l, c, gone) => (window.WORDS[l]?.[c] || []).join(',').split(',').filter((word) => word && !(gone.size && gone.has(keyOf(word)))).length;
  function deal() {
    const brand = window.Bonus?.index?.['מותג'];
    const all = [...(window.Bonus?.playable() ?? names().map((_, i) => i)), ...(brand === undefined ? [] : [brand])];
    const old = picked;
    const gone = new Set(usedToday());
    for (let i = 0; i < 40; i++) {
      const open = mix(all);
      picked = [...open.filter((c) => !old.includes(c)), ...open.filter((c) => old.includes(c))].slice(0, ROWS).sort((a, b) => a - b);
      letters = Object.keys(window.WORDS).filter((l) => l !== letter && picked.every((c) => size(l, c, gone) >= MIN_WORDS));
      if (letters.length >= MIN_LETTERS) return;
    }
  }

  // ---------- the clock: stands still while the words are checked ----------
  let seconds = 120;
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
    const left = Math.max(0, Math.ceil(seconds - passed()));
    clock.textContent = fmt(left);
    play.classList.toggle('hurry', left <= 10);
    if (left === 0) check(true);
  }

  // ---------- the rows ----------
  let rows = []; // { category, input, box, note, second, result }
  const filled = (row) => row.input.value.trim().length > 1;
  const full = () => rows.every(filled);
  const caret = (input) => input.setSelectionRange(input.value.length, input.value.length);

  function draw() {
    list.replaceChildren(...(rows = picked.map((category) => {
      const box = document.createElement('label');
      box.className = 'empty';
      box.innerHTML = '<span></span><input type="text" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="next" maxlength="40"><i></i>';
      box.querySelector('span').textContent = names()[category];
      box.querySelector('span').classList.toggle('long', names()[category].length > 10);
      const input = box.querySelector('input');
      input.value = letter;
      return { category, input, box, note: box.querySelector('i'), second: 0, result: null };
    })).map((row) => row.box));
    refresh();
  }
  function refresh() {
    rows.forEach((row) => {
      const right = window.Scoring.startsRight?.(row.input.value, letter, row.category) ?? true;
      row.box.classList.toggle('empty', !filled(row));
      row.box.classList.toggle('wrongstart', filled(row) && !right);
    });
    done.disabled = !full();
  }
  const rowOf = (target) => rows.find((row) => row.input === target);
  list.addEventListener('input', (event) => {
    const row = rowOf(event.target);
    row.second = passed();
    row.result = null;
    row.note.textContent = '';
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
    else if (full()) check(false);
  });

  // ---------- checking: the list first, then the judge, as everywhere in the game ----------
  async function judge(row) {
    if (row.result) return row.result; // did not change since the last check
    const word = row.input.value.trim();
    if (!filled(row)) return { ok: false, points: 0, why: 'לא מולא', word: '' };
    const found = window.Scoring.judge(word, letter, row.category);
    const bonus = window.Scoring.speedBonus(row.second);
    const good = (points, why, shown = word) => ({ ok: true, points: points + bonus, why, word: shown });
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
    return { ok: false, points: 0, why: answer === 'none' ? 'המילה לא קיימת' : `לא זוהה כ${names()[row.category]}`, word };
  }

  let checking = false;
  async function check(timeUp) {
    if (checking) return;
    checking = true;
    hold();
    const mine = token;
    rows.forEach((row) => { row.input.readOnly = true; });
    done.disabled = true;
    done.textContent = 'בודקים...';
    const results = await Promise.all(rows.map(judge));
    checking = false;
    if (mine !== token) return;
    done.textContent = 'סיימתי';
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
      row.input.readOnly = result.ok; // a right answer is closed
      if (result.ok) row.input.value = result.word; // the letter typed twice is shown once
    });
    const all = results.every((result) => result.ok);
    if (all || timeUp) return finish(results, all);
    refresh();
    run(); // something is wrong: the clock goes on, and the player fixes it
    rows.find((row) => row.box.classList.contains('bad'))?.input.focus();
  }
  done.addEventListener('click', () => { if (full()) check(false); });

  // ---------- the end ----------
  function finish(results, all) {
    const points = results.reduce((sum, result) => sum + result.points, 0);
    const took = Math.max(1, Math.round(used));
    remember(results.filter((result) => result.ok).map((result) => result.word));
    const better = all && points > (saved.best || 0);
    const faster = all && took < (saved.fastest || Infinity);
    if (all) {
      saved.best = Math.max(points, saved.best || 0);
      saved.fastest = Math.min(took, saved.fastest || Infinity);
      saved.rounds = (saved.rounds || 0) + 1;
      save();
    }
    over.querySelector('h1').textContent = all ? 'סיימתם!' : 'נגמר הזמן';
    over.querySelector('.points').textContent = points;
    over.querySelector('.took').textContent = fmt(took);
    over.querySelector('.record').textContent = !all ? 'לא נורא. סיבוב שלא הושלם לא נכנס לשיאים.'
      : better && faster ? 'שיא חדש, גם בנקודות וגם בזמן!' : better ? 'שיא נקודות חדש!' : faster ? 'הסיבוב הכי מהיר שלכם!'
        : `השיא שלכם: ${saved.best} נקודות. הכי מהיר: ${fmt(saved.fastest)}`;
    over.querySelector('ul').replaceChildren(...results.map((result, i) => {
      const item = document.createElement('li');
      item.className = result.ok ? 'ok' : 'bad';
      item.innerHTML = '<small></small><b></b><em></em><p></p>';
      item.querySelector('small').textContent = names()[picked[i]];
      item.querySelector('b').textContent = result.word || '—';
      item.querySelector('em').textContent = result.points;
      const example = result.ok || /^כבר/.test(result.why) ? '' : window.Scoring.hint(letter, picked[i])?.word;
      item.querySelector('p').textContent = [result.why, example ? `למשל: ${example}` : ''].filter(Boolean).join('. ');
      return item;
    }));
    document.activeElement?.blur();
    show('practiceover');
    over.querySelector('.scroll').scrollTop = 0;
  }

  // ---------- the way in and out ----------
  function open() {
    token += 1;
    hold();
    quiet(false);
    deal();
    play.className = 'screen dark ready';
    play.querySelector('.cats').replaceChildren(...picked.map((category) => {
      const item = document.createElement('li');
      item.textContent = names()[category];
      return item;
    }));
    show('practice');
  }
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
    seconds = Number(time.value);
    used = 0;
    checking = false;
    done.textContent = 'סיימתי';
    play.classList.remove('ready');
    draw();
    clock.textContent = fmt(seconds);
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
  button.textContent = 'משחקי אימון';
  button.addEventListener('click', open);
  document.querySelector('#homeBottom .homelinks').append(button);

  window.Practice = { open };
})();
