// Scoring and the results screen.
(() => {
  // every score and penalty number lives in scoring-config.js
  const C = window.SCORING_CONFIG;
  const POINTS = C.tiers;
  const TIER_NAMES = ['', 'שכיח', 'רגיל', 'נדיר!'];

  // the one place where final letters become plain ones: ם→מ, ן→נ, ץ→צ, ף→פ, ך→כ (every letter check in the game goes through it)
  const norm = (text) => String(text).replace(/[ךםןףץ]/g, (end) => 'כמנפצ'['ךםןףץ'.indexOf(end)]);
  const strip = (word) => norm(word.replace(/[\s'"׳״’‘”“\-–־.]/g, '').replace(/יי/g, 'י').replace(/וו/g, 'ו'));
  const clean = (word) => {
    const alias = Object.entries(window.ALIASES ?? {}).find(([other]) => strip(other) === strip(word));
    return strip(alias ? alias[1] : word);
  };
  const tiers = (letter, category) => window.WORDS[letter][category].map((list) => list.split(','));

  // in 'מקום בטבע' the generic first word does not count: הר, ים, בקעת and the like
  const placeName = (word) => word.trim().replace(/^(ה?אוקיינוס|ה?אגם|ה?מדבר|ה?נהר|ה?נחל|ה?עמק|בקעת|ה?בקעה|ה?ים|ה?הר|הרי|מפרץ|מפל|מצר|האי|אי)\s+/, '');

  // A hint opens one more letter of an easy word; rarer words only if there is no easy one.
  // Never the last letter, so it is not the whole answer. The whole word is kept, to show it when the hint did not help.
  function hint(letter, category) {
    const place = window.CATEGORIES[category] === 'מקום בטבע';
    for (const tier of tiers(letter, category)) {
      const open = tier
        .map((word) => (place ? placeName(word) : word))
        .filter((word) => word.startsWith(letter) && word.length > 2 && word[1] !== ' ');
      if (open.length) {
        // one word is a clearer hint (and a clearer answer to show) than a long name
        const single = open.filter((word) => !word.includes(' '));
        const pool = single.length ? single : open;
        const word = pool[Math.floor(Math.random() * pool.length)];
        return { prefix: word.slice(0, 2), word };
      }
    }
    return null;
  }

  // one typo away: a letter more, less, different, or two swapped
  const near = (a, b) => {
    if (a === b || Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    const x = a.slice(i);
    const y = b.slice(i);
    return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
  };
  // a listed word the player may have meant, for "did you mean"
  function closest(key, letter, category) {
    if (key.length < 4) return null;
    for (const list of tiers(letter, category)) {
      const hit = list.find((w) => w && near(key, clean(w)));
      if (hit) return hit;
    }
    return null;
  }

  // the words of one letter and category, ready to compare: cleaned word -> { word, tier }
  const shelves = {};
  function shelf(letter, category) {
    const name = letter + category;
    if (shelves[name]) return shelves[name];
    const map = new Map();
    tiers(letter, category).forEach((list, i) => list.forEach((word) => {
      const key = word && clean(word);
      if (key && !map.has(key)) map.set(key, { word, tier: i + 1 });
    }));
    return (shelves[name] = map);
  }

  // the family names of the best known people, for a player who writes only "איינשטיין"
  let families = null;
  function family(key) {
    if (!families) {
      const at = window.CATEGORIES.findIndex((name) => /מפורסמת/.test(name));
      families = new Set();
      for (const letter of Object.keys(window.WORDS)) {
        for (const name of tiers(letter, at)[0]) {
          const parts = name.trim().split(/\s+/);
          if (parts.length > 1) families.add(clean(parts[parts.length - 1]));
        }
      }
    }
    return key.length >= 4 && families.has(key);
  }

  // the same word in another form: תפוחים is תפוח, עגבניות is עגבנייה, חתולה is חתול
  function otherForm(key, map, name) {
    if (!/^(חי|צומח|מאכל)$/.test(name)) return 0;
    const bases = [];
    if (key.endsWith('ות')) bases.push(`${key.slice(0, -2)}ה`, key.slice(0, -2));
    if (key.endsWith('ימ')) bases.push(key.slice(0, -2), `${key.slice(0, -2)}ה`);
    if (name === 'חי' && key.endsWith('ה') && key !== 'שורה') bases.push(key.slice(0, -1));
    return bases.filter((base) => base.length >= 3).map((base) => map.get(base)?.tier).find(Boolean) ?? 0;
  }

  // Written fast: a yod or a vav too many or too few, or one wrong letter in a word of five letters or more.
  // Accepted only when exactly one listed word fits, and never for first names, which are too close to each other.
  const bones = (key) => key[0] + key.slice(1).replace(/[יו]/g, '');
  function slip(key, map, name) {
    if (/^שם של/.test(name)) return null;
    const only = (test) => {
      const hits = [...map].filter(([other]) => test(other));
      return hits.length === 1 ? hits[0][1] : null;
    };
    const full = key.length >= 4 && bones(key).length >= 3 ? only((other) => bones(other) === bones(key)) : null;
    if (full) return { ...full, typo: false };
    const wrong = key.length >= 5 ? only((other) => near(key, other)) : null;
    return wrong && { ...wrong, typo: true };
  }

  // the cleaned word the letter is checked on
  function keyOf(word, letter, category) {
    let key = clean(word);
    if (window.CATEGORIES[category] === 'מקום בטבע') {
      // the letter comes from the name itself: הר, ים, בקעת and the like do not count
      const name = placeName(word);
      key = clean(name);
      if (!key.startsWith(norm(letter)) && key.startsWith('ה' + norm(letter))) key = key.slice(1);
    }
    return key;
  }
  // does the word start with the letter of the round? (also shown at once in the table, in orange)
  const startsRight = (word, letter, category) => keyOf(word, letter, category).startsWith(norm(letter));

  // A failed answer carries 'fail' ('empty', 'wrong' or 'none') and no points: what it costs is decided by the one who counts it,
  // so a rival's mistake costs him nothing (play) and a friend in a room pays in full (room-game.js).
  function judge(word, letter, category) {
    const key = keyOf(word, letter, category);
    // a bonus taken and not answered costs like a wrong answer
    if (!key && window.Bonus?.isBonus(category)) return { mark: '✗', points: window.Bonus.MISS, why: 'בונוס בלי תשובה' };
    if (!key) return { mark: '✗', points: 0, fail: 'empty', why: 'לא מולא' };
    if (!key.startsWith(norm(letter))) return { mark: '✗', points: 0, fail: 'wrong', why: `לא מתחילה ב־${letter}` };
    // a bonus question: its own rule first; most kinds have no list, so the AI decides
    if (window.Bonus?.isBonus(category)) {
      const broken = window.Bonus.rule(category, word, key, letter);
      if (broken) return { mark: '✗', points: window.Bonus.MISS, why: broken };
      if (window.Bonus.askOnly(category)) return { mark: '?', points: 0, why: 'לא במאגר', unknown: true };
    }
    const rejected = Object.entries(window.REJECTED[category] ?? {}).find(([w]) => clean(w) === key);
    if (rejected) return { mark: '✗', points: 0, fail: 'wrong', why: rejected[1] };
    const name = window.CATEGORIES[category];
    const map = shelf(letter, category);
    const find = (wanted) => map.get(wanted)?.tier ?? 0;
    let tier = find(key);
    // the letter is already in the row, so typing the whole word doubles it
    if (!tier && key.startsWith(letter + letter)) tier = find(key.slice(1));
    // a famous person typed with first and last name: a listed surname (or name) is enough
    if (!tier && /מפורסמת/.test(window.CATEGORIES[category])) {
      const parts = word.trim().split(/\s+/);
      if (parts.length === 1 && family(key)) tier = 1;
      else if (parts.length > 1) tier = [...parts].reverse().map((p) => find(clean(p))).find(Boolean) ?? 0;
    }
    tier ||= otherForm(key, map, name);
    let fixed = '';
    if (!tier) {
      const meant = slip(key, map, name);
      // a wrong letter is the player's mistake: ask first, and it costs a point
      if (meant?.typo) return { mark: '?', points: 0, why: 'טעות כתיב?', unknown: false, suggest: meant.word };
      if (meant) {
        tier = meant.tier;
        fixed = meant.word;
      }
    }
    if (!tier) return { mark: '?', points: 0, why: 'לא במאגר', unknown: true, suggest: closest(key, letter, category) };
    return { mark: tier === 3 ? '⭐' : '✓', points: POINTS[tier], why: TIER_NAMES[tier], fixed };
  }

  // picked: indexes into CATEGORIES, in the order of the table
  // Each correct answer is worth more the earlier in the round it was written.
  const speedBonus = (second) => C.speed.find((step) => second <= step.upTo)?.points ?? 0;

  // what a failed answer ('empty', 'wrong' or 'none') costs the player against the rival who plays now
  const penaltyOf = (fail) => {
    if (fail === 'none') return C.gibberish;
    const table = C.penalties[window.Rivals.current().id] ?? C.penalties.default;
    return table[fail];
  };

  function play(letter, picked, answers, liamCount) {
    return picked.map((category, i) => {
      const mine = { word: answers[i].trim(), ...judge(answers[i], letter, category) };
      if (mine.fail) mine.points = penaltyOf(mine.fail); // only the player pays: the rival's misses cost him nothing
      // the rival's word comes from his own card (rivals.js)
      const rival = window.Rivals.current();
      const wrote = i < liamCount && !window.Bonus?.isBonus(category) ? rival.word(letter, category, { tiers, judge }) : { word: '' };
      const word = wrote.word;
      // rows the rival never reached cost him nothing: missing them is punishment enough
      const his = wrote.mixup ? { word, mark: '✗', points: 0, why: rival.mixup }
        : word ? { word, ...judge(word, letter, category) }
        : window.Bonus?.isBonus(category) ? { word, mark: '—', points: 0, why: 'בונוס רק לך' }
        : { word, mark: '✗', points: 0, why: rival.missed };
      if (mine.points > 0 && clean(mine.fixed || mine.word) === clean(his.word)) {
        mine.points = his.points = C.same;
        mine.why = his.why = 'אותה תשובה';
      }
      return { name: window.CATEGORIES[category], category, letter, mine, his };
    });
  }

  // One objection per answer, checked on Wikipedia. When Wikipedia cannot be asked, the player decides.
  const options = { wait: 8000, lockWait: 5000 }; // longest a check may take, and longest the results wait for the AI before they show, in ms
  let generation = 0; // changes with every new results screen, so a late answer never touches a newer round
  let onChange = () => {};

  const asked = (word, name) => Promise.race([
    Promise.resolve().then(() => window.checkWord(word, name)),
    new Promise((resolve, reject) => setTimeout(() => reject(new Error('slow')), options.wait)),
  ]);

  const note = (row, result) => {
    row.logged = result;
    window.Unknown?.update(row.unknownId, { objection: 'כן', result });
    window.report?.({ type: 'objection', letter: row.mine.word.charAt(0), category: row.name, word: row.mine.word, result });
  };

  // found: a rarity 1 to 3 from the AI, true from Wikipedia, false when it is real but does not fit the category,
  // 'none' when the judge said the word does not exist, null when it could not be asked
  function settle(row, found) {
    const bonus = window.Bonus?.isBonus(row.category);
    if (found === null) {
      // nobody could judge it: it counts as a wrong category, and the player may still confirm it by hand
      row.state = 'confirm';
      row.mine.points = bonus ? C.bonusRejected : penaltyOf('wrong');
      note(row, 'לא נבדק');
      return;
    }
    row.state = 'done';
    const tier = found === true ? C.approvedTier : found;
    if (found === 'none') {
      Object.assign(row.mine, { mark: '✗', points: bonus ? C.bonusRejected : penaltyOf('none'), why: 'המילה לא קיימת', unknown: false });
    } else if (found) {
      Object.assign(row.mine, { mark: '✓', points: POINTS[tier], why: `אושר בבדיקה, ${TIER_NAMES[tier]}`, unknown: false });
    } else {
      Object.assign(row.mine, { mark: '✗', points: bonus ? C.bonusRejected : penaltyOf('wrong'), why: `לא זוהה כ${row.name}`, unknown: false });
    }
    note(row, found === 'none' ? 'לא קיימת' : found ? 'אושר' : 'נדחה');
  }

  // the player's own yes or no, after "could not check"
  function confirmRow(row, yes) {
    if (row.state !== 'confirm' || !row.mine.unknown) return;
    row.state = 'done';
    Object.assign(row.mine, yes
      ? { mark: '✓', points: POINTS[C.approvedTier], why: 'לא נבדק, אושר על ידכם, רגיל', unknown: false }
      : { mark: '✗', why: 'לא אושר', unknown: false }); // the points stay as they were: a wrong category
    note(row, yes ? 'לא נבדק, אושר ידנית' : 'לא נבדק, לא אושר');
  }

  async function objectRow(row) {
    if (row.state || !row.mine.unknown) return; // one objection per answer, also on a double tap
    const mine = row.mine;
    const round = generation;
    row.state = 'checking';
    onChange(row);
    let found = null;
    try {
      found = await asked(row.mine.word, row.name);
    } catch {}
    // the game moved on, or the word was fixed meanwhile: this answer no longer counts for anything
    if (round !== generation || row.mine !== mine) return;
    settle(row, found);
    onChange(row);
  }

  // The player may question Liam's word. Wikipedia decides: a word that does not fit the category loses its points.
  async function challengeLiam(row) {
    if (row.hisState || !row.his.word || !(row.his.points > 0) || row.his.why === 'אותה תשובה') return;
    const his = row.his;
    const round = generation;
    row.hisState = 'checking';
    onChange(row);
    let found = null;
    try {
      found = await asked(his.word, row.name);
    } catch {}
    if (round !== generation || row.his !== his) return; // the game moved on
    row.hisState = 'done';
    if (found === false || found === 'none') {
      Object.assign(his, { mark: '✗', points: 0, why: `ערעור התקבל: לא זוהה כ${row.name}` });
      row.hisNote = `הערעור התקבל, ${window.Rivals.current().name} ${window.Rivals.g(window.Rivals.current(), 'מאבד', 'מאבדת')} את הנקודות של השורה הזו.`;
    } else if (found) {
      row.hisNote = `הערעור נדחה: המילה מתאימה לקטגוריה, והנקודות של ${window.Rivals.current().name} נשארות.`;
    } else {
      row.hisNote = `לא הצלחנו לבדוק, הנקודות של ${window.Rivals.current().name} נשארות.`;
    }
    onChange(row);
  }

  window.Scoring = { norm, startsRight, judge, penaltyOf, clean, play, speedBonus, hint, settle, confirmRow, objectRow, challengeLiam, options, newRound: () => generation++, onChange: (fn) => (onChange = fn) };
  if (typeof document === 'undefined') return;

  const screen = document.querySelector('#results');
  const list = screen.querySelector('.rows');
  const total = screen.querySelector('.total');
  const verdict = screen.querySelector('.verdict');
  const headBar = screen.querySelector('.head');
  screen.querySelector('.scroll').addEventListener('scroll', (event) => {
    const top = event.target.scrollTop;
    if (top > 50) headBar.classList.add('small'); // two limits, so it does not flicker at the edge
    else if (top < 6) headBar.classList.remove('small');
  }, { passive: true });
  const next = screen.querySelector('.next');
  const scroll = screen.querySelector('.scroll');
  const rail = screen.querySelector('.rail');

  // the bar at the side: always visible while there is more to scroll to
  function bar() {
    const { scrollTop, scrollHeight, clientHeight } = scroll;
    const room = scrollHeight - clientHeight;
    rail.classList.toggle('off', room <= 1);
    if (room <= 1) return;
    const size = Math.max(0.15, clientHeight / scrollHeight);
    rail.firstElementChild.style.height = `${size * 100}%`;
    rail.firstElementChild.style.top = `${(scrollTop / room) * (1 - size) * 100}%`;
  }
  scroll.addEventListener('scroll', bar, { passive: true });
  new ResizeObserver(bar).observe(scroll);

  let rows = [];
  let scores = { mine: 0, his: 0 };

  // The score is locked before the screen shows and nothing changes it after, except an appeal or a late check:
  // that opens it, recounts, locks it again and says so on the screen ("+15 אחרי ערעור").
  let locked = false;
  let change = { appeal: { mine: 0, his: 0 }, check: { mine: 0, his: 0 } };
  const delta = document.createElement('p');
  delta.className = 'delta';
  delta.setAttribute('role', 'status');
  delta.hidden = true;
  delta.style.cssText = 'margin:.2em 0;font-weight:700;text-align:center';
  total.after(delta);
  function lockScore() {
    locked = true;
    window.scoreLocked = true;
    window.dispatchEvent(new CustomEvent('scoreLocked', { detail: { ...scores, round: window.Match.round() } }));
  }
  // kind: 'appeal' when the player acted, 'check' when a late answer of the AI came by itself
  function rescore(kind = 'appeal') {
    const before = scores;
    locked = false;
    window.scoreLocked = false;
    summary();
    if (scores.mine !== before.mine || scores.his !== before.his) {
      change[kind].mine += scores.mine - before.mine;
      change[kind].his += scores.his - before.his;
      const rival = window.Rivals.current();
      const parts = [];
      for (const [k, label] of [['check', 'אחרי בדיקה'], ['appeal', 'אחרי ערעור']]) {
        if (change[k].mine) parts.push(`${signed(change[k].mine)} ${label}`);
        if (change[k].his) parts.push(`${rival.name} ${signed(change[k].his)} ${label}`);
      }
      delta.textContent = parts.join(' · ');
      delta.hidden = !parts.length;
    }
    lockScore();
  }

  // only the player gets the speed bonus: the rivals play without it
  // a hint is a gamble: points off for every opened letter and no speed bonus when it works, a fixed penalty when it does not (scoring-config.js)
  // stopBonus: the player stopped the round first, so every valid field earns a little more
  const worth = ({ mine, bonus, hinted, hintCost, stopBonus = 0 }) => {
    if (hinted) return mine.points > 0 ? mine.points - hintCost + stopBonus : C.hint.fail;
    return mine.points > 0 ? mine.points + bonus + stopBonus : mine.points;
  };
  // why the points: one line for each part, and together they make the number in the corner
  const reasons = ({ mine, bonus, hinted, hintCost, stopBonus = 0 }) => {
    if (hinted && !(mine.points > 0)) return [...(mine.word ? [[mine.why, 0]] : []), ['הרמז לא הצליח', C.hint.fail]];
    const lines = [[mine.why, mine.points]];
    if (hinted) lines.push(['רמז', -hintCost]);
    else if (mine.points > 0 && bonus) lines.push(['מהירות', bonus]);
    if (mine.points > 0 && stopBonus) lines.push(['עצרת ראשון', stopBonus]);
    return lines;
  };
  const signed = (points) => (points > 0 ? `+${points}` : String(points));

  const cell = (who, points, lines) => `
    <div class="cell ${who}">
      <div class="word"><b></b><span class="stamp${points > 0 ? ' good' : ''}">${signed(points)}</span></div>
      <div class="why">${lines.map(([, value]) => `<p><span></span><bdi dir="ltr">${signed(value)}</bdi></p>`).join('')}</div>
      <div class="tools"></div>
    </div>`;

  // the rival's reply at the end of every round (his card in rivals.js, "says"):
  // one line per outcome, never the same line twice in a row, and it stays put while the screen redraws
  let said = null; // {round, outcome, text}
  let matchOutcome = ''; // the whole match, after the last round: won, lost or even
  function saying(outcome) {
    const rival = window.Rivals.current();
    if (said && said.round === generation && said.outcome === outcome && said.rival === rival.id) return said.text;
    const list = rival.says[outcome];
    const key = `eretz-ir-${rival.id}-said-${outcome}`;
    let lastText = '';
    try { lastText = localStorage.getItem(key) || ''; } catch {}
    const fresh = list.length > 1 ? list.filter((line) => line !== lastText) : list;
    const text = fresh[Math.floor(Math.random() * fresh.length)];
    try { localStorage.setItem(key, text); } catch {}
    said = { round: generation, outcome, text, rival: rival.id };
    return text;
  }

  // After a whole match: the next rival opens with a win (characters/dog/dog.md, "מתי פוגשים אותו").
  // Until then he shows locked. Against a later rival there is always a way back to the earlier one.
  let doorTo = null; // the rival the big button of the box leads to
  let switchTo = null; // the rival of the small button
  function rivalDoors(last, rival) {
    const text = screen.querySelector('.unlock-text');
    const go = screen.querySelector('.unlock-go');
    const locked = screen.querySelector('.locked');
    const other = screen.querySelector('.switch');
    const after = window.Rivals.nextAfter(rival.id);
    const won = matchOutcome === 'won';
    doorTo = last && after && (won || window.Rivals.isOpen(after.id)) ? after : null;
    switchTo = last && rival.unlockAfter ? window.Rivals.cards[rival.unlockAfter] : null;
    go.hidden = !doorTo;
    locked.hidden = !(last && after && !doorTo);
    other.hidden = !switchTo;
    if (doorTo) {
      // the win that opens him: the opening line, in place of the verdict
      if (won) verdict.textContent = '';
      text.textContent = won ? doorTo.unlockText : '';
      go.innerHTML = rivalButton(doorTo, doorTo.cta || `שחקו מול ${doorTo.name}`);
    }
    text.hidden = !(doorTo && won);
    if (!locked.hidden) locked.textContent = `🔒 ${after.name} ${window.Rivals.g(after, 'נפתח', 'נפתחת')} אחרי ניצחון על ${rival.name} במשחק שלם`;
    if (switchTo) other.innerHTML = rivalButton(switchTo, `שחקו שוב מול ${switchTo.name}`);
  }
  // the rival's face in a circle, the size of the player's face on the score button
  const rivalButton = (card, label) =>
    `<span class="ico rival-${card.id}" aria-hidden="true"><img src="${card.media.win.still}" alt=""></span><span>${label}</span>`;
  function playAgainst(card) {
    if (!card) return;
    countRound();
    window.Rivals.unlock(card.id);
    window.Rivals.use(card.id);
    window.Match.start();
  }
  screen.querySelector('.unlock-go').addEventListener('click', () => playAgainst(doorTo));
  screen.querySelector('.switch').addEventListener('click', () => playAgainst(switchTo));

  function summary() {
    // the penalty never pushes a round below zero
    const add = (values) => Math.max(0, values.reduce((sum, points) => sum + points, 0));
    const mine = add(rows.map(worth));
    const his = add(rows.map((row) => row.his.points));
    total.querySelector('.me').textContent = mine;
    total.querySelector('.him').textContent = his;
    const rival = window.Rivals.current();
    total.setAttribute('aria-label', `אתם ${mine}, ${rival.name} ${his}`);
    scores = { mine, his };

    const before = window.Match.total();
    const sum = { mine: before.mine + mine, his: before.his + his };
    const round = window.Match.round();
    const last = round === window.Match.rounds;
    const [a, b] = last ? [sum.mine, sum.his] : [mine, his];
    // the rival follows the score, also when an objection turns it over (mood.js)
    const { won, lost, even } = rival.verdict;
    verdict.textContent = !last ? '' : a > b ? won : a < b ? lost : even;
    matchOutcome = !last ? '' : a > b ? 'won' : a < b ? 'lost' : 'even';
    rivalDoors(last, rival);
    window.LiamMood?.set(b > a ? 'win' : 'sulk'); // only the score decides, so the clip and the text agree
    const says = screen.querySelector('.says');
    if (says) {
      const outcome = b > a ? 'win' : b < a ? 'lose' : 'even';
      const text = saying(outcome);
      says.textContent = text;
      says.setAttribute('aria-label', `${rival.name}: ${text}`);
    }
    // the sum of the match, from the second round on
    const matchLine = screen.querySelector('.match');
    matchLine.textContent = round === 1 ? '' : `${sum.mine} : ${sum.his}`; // yours on the right, like the score above
    matchLine.setAttribute('aria-label', round === 1 ? '' : `אתם ${sum.mine}, ${rival.name} ${sum.his}`);
    screen.querySelector('.final').hidden = round === 1;
    screen.querySelector('.tip').textContent = last ? ''
      : rows.some((row) => !row.mine.word) ? `טיפ: שורה ריקה עולה ${-penaltyOf('empty')} נקודות.`
      : !rows.some((row) => row.mine.mark === '⭐') ? `טיפ: מילה נדירה שווה ${POINTS[3]} במקום ${POINTS[1]}.`
      : `טיפ: מילה שנכתבת ב־${C.speed[0].upTo} השניות הראשונות שווה עוד ${C.speed[0].points} נקודות.`;
    next.textContent = last ? 'משחק חדש' : `לסיבוב ${round + 1}`;
    const tome = screen.querySelector('.tome');
    tome.hidden = !(last && window.Profile);
    if (!tome.hidden) {
      tome.querySelector('.face-me').innerHTML = window.Profile.avatarHtml?.() || '';
      const name = window.Profile.me?.().name;
      tome.querySelector('.tome-label').textContent = `${name ? `${name}, ` : ''}לדף הניקוד והסטטיסטיקה`;
    }
  }

  // "what is this?": a short explanation from Wikipedia, kept on the row so a redraw does not lose it
  async function explainRow(row, key, word) {
    if (row[key]) return;
    const round = generation;
    row[key] = 'מחפשים הסבר...';
    draw(false);
    let text = 'לא מצאנו הסבר לזה.';
    try {
      const found = await Promise.race([
        window.explainWord(word),
        new Promise((resolve, reject) => setTimeout(() => reject(new Error('slow')), options.wait)),
      ]);
      if (found) text = `${found.title}: ${found.text}`;
    } catch {
      text = 'לא הצלחנו לחפש הסבר עכשיו.';
    }
    if (round !== generation) return;
    row[key] = text;
    draw(false);
  }

  const tool = (label, onClick, className = 'ask', disabled = false) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = label;
    button.disabled = disabled;
    button.addEventListener('click', onClick);
    return button;
  };
  const textLine = (text, className) => {
    const line = document.createElement('p');
    line.className = className;
    line.textContent = text; // text from outside goes in as text, never as markup
    return line;
  };

  function draw(animate) {
    list.replaceChildren(...rows.map((row, i) => {
      const item = document.createElement('li');
      const mineLines = reasons(row);
      const hisLines = [[row.his.why, row.his.points]];
      item.innerHTML = `<h2>${window.Bonus?.isBonus(row.category) ? '🎁 בונוס: ' : ''}${row.name}</h2><div class="pair">${cell('mine', worth(row), mineLines)}${cell('his', row.his.points, hisLines)}</div>`;
      const [mineCell, hisCell] = item.querySelectorAll('.cell');
      const mineTools = mineCell.querySelector('.tools');
      // the colour tells the story: green scored, yellow waits for you, dark is nothing
      const waits = row.mine.unknown || (row.mine.suggest && !(row.mine.points > 0));
      mineCell.classList.add(worth(row) > 0 ? 'good' : waits ? 'ask' : 'zero');
      hisCell.classList.add(row.his.points > 0 ? 'good' : 'zero');
      if (row.his.word && !(row.his.points > 0) && row.hisState === 'done') hisCell.classList.add('out');
      const hisTools = hisCell.querySelector('.tools');
      // typed text goes in as text, never as markup
      const words = item.querySelectorAll('b');
      words[0].textContent = row.mine.word || 'ריק';
      words[1].textContent = row.his.word || 'ריק';
      words.forEach((word) => word.classList.toggle('long', word.textContent.split(/[\s-]/).some((part) => part.length > 7)));
      [...mineLines, ...hisLines].forEach(([text], k) => { item.querySelectorAll('.why span')[k].textContent = text; });

      if (row.mine.fixed) mineCell.querySelector('.why').append(textLine(`תוקן ל${row.mine.fixed}`, 'fixed'));

      // an objection for each answer the list does not know, one at a time
      if (row.mine.unknown && row.state === 'confirm') {
        mineCell.querySelector('.why').append(textLine('לא הצלחנו לבדוק. לאשר בכל זאת?', 'ask-line'));
        for (const [label, yes] of [['כן', true], ['לא', false]]) {
          mineTools.append(tool(label, () => {
            confirmRow(row, yes);
            draw(false);
            rescore();
          }, 'object'));
        }
      } else if (row.mine.unknown) {
        mineTools.append(tool(row.state === 'checking' ? 'בבדיקה...' : 'מתנגד!', () => objectRow(row), 'object', Boolean(row.state)));
      }
      // a hint that did not help: the computer's word, in red, so it is clear who gave it and that it earns nothing
      if (row.hinted && row.hintWord && !(row.mine.points > 0)) {
        if (row.mine.word.length <= 2) {
          words[0].textContent = row.hintWord;
          words[0].classList.add('given');
        }
        mineCell.querySelector('.why').append(textLine(`התשובה מהמחשב: ${row.hintWord}`, 'given'));
        mineTools.append(tool('מה זה?', () => explainRow(row, 'explainHint', row.hintWord), 'ask', row.explainHint === 'מחפשים הסבר...'));
        if (row.explainHint) item.append(textLine(row.explainHint, 'explain'));
      }
      // a close match in the list: "did you mean", one tap fixes the word and scores it as the listed one, less the typo price
      if (row.mine.suggest && !(row.mine.points > 0) && row.state !== 'checking') {
        mineTools.append(tool(`התכוונת ל${row.mine.suggest}?`, () => {
          const wanted = row.mine.suggest;
          window.Unknown?.update(row.unknownId, { result: `${row.logged ? `${row.logged}, ` : ''}תוקן ל${wanted}` });
          row.state = 'done';
          // the listed word's score, less the price of a spelling mistake; the typed word stays on screen
          const right = judge(wanted, row.letter, row.category);
          const points = Math.max(0, right.points + C.typo);
          row.mine = { ...right, word: row.mine.word, fixed: wanted, points, why: `${right.why}, ${C.typo} על טעות כתיב` };
          draw(false);
          rescore();
        }, 'suggest'));
      }
      // Liam's word: what is it, and is it right?
      if (row.his.word && window.explainWord) {
        hisTools.append(tool('מה זה?', () => explainRow(row, 'explainHis', row.his.word), 'ask', row.explainHis === 'מחפשים הסבר...'));
        if (row.his.points > 0 && row.his.why !== 'אותה תשובה' && !row.hisState) hisTools.append(tool('לערער', () => challengeLiam(row), 'appeal'));
        if (row.hisState === 'checking') hisTools.append(tool('בודק...', () => {}, 'appeal', true));
        if (row.hisNote) item.append(textLine(row.hisNote, 'explain'));
        if (row.explainHis) item.append(textLine(row.explainHis, 'explain'));
      }
      if (animate) item.style.animationDelay = `${i * 0.12}s`;
      else item.style.animation = 'none';
      return item;
    }));
    bar();
  }

  // a check changes the table and holds the way to the next round for a few seconds at most
  window.Scoring.onChange((row) => {
    next.disabled = rows.some((row) => row.state === 'checking' || row.hisState === 'checking');
    if (!locked) return; // before the lock nothing is drawn: the screen is not shown yet
    draw(false);
    rescore(row?.auto ? 'check' : 'appeal');
  });

  // stopped: the player stopped the round first (before the rival and before the clock ran out)
  window.showResults = (letter, picked, answers, liamCount, written, hinted, hintLen = [], stopped = false) => {
    rows = play(letter, picked, answers, liamCount);
    currentLetter = letter;
    counted = false;
    locked = false;
    window.scoreLocked = false;
    change = { appeal: { mine: 0, his: 0 }, check: { mine: 0, his: 0 } };
    delta.hidden = true;
    window.Scoring.newRound();
    const mine = generation;
    next.disabled = false;
    rows.forEach((row, i) => {
      row.bonus = speedBonus(written[i] ?? Infinity);
      row.hinted = Boolean(hinted[i]);
      row.stopBonus = stopped && !window.Bonus?.isBonus(row.category) ? C.stopBonus : 0;
      row.hintCost = C.hint.perLetter * Math.max(1, (hintLen[i] || 2) - 1); // the price of each letter the hint opened
      row.hintWord = typeof hinted[i] === 'string' ? hinted[i] : ''; // the word the computer opened
      row.second = written[i] ?? null; // when it was written, for the player's profile
      row.hintLetters = hintLen[i] || 0;
    });
    // answers the list does not know are kept on this device, for the owner to read later
    const stamp = Date.now();
    rows.forEach((row, i) => {
      if (!row.mine.unknown) return;
      row.unknownId = `${stamp}-${i}`;
      window.Unknown?.add({ id: row.unknownId, word: row.mine.word, category: row.name, letter });
    });
    screen.querySelector('h1').textContent = `תוצאות, האות ${letter}`;
    // the game learns: with the AI on, every answer it does not know is checked at once, without a tap.
    // The score waits for these checks, at most lockWait; an answer still out then shows "בבדיקה", not as a miss.
    const checks = window.aiCheck?.on ? rows.filter((row) => row.mine.unknown).map((row) => { row.auto = true; return window.Scoring.objectRow(row); }) : [];
    const patience = checks.length ? new Promise((resolve) => setTimeout(resolve, options.lockWait)) : null;
    (patience ? Promise.race([Promise.all(checks), patience]) : Promise.resolve()).then(() => {
      if (mine !== generation) return; // a newer round already took the screen
      reveal(letter, written);
    });
  };

  function reveal(letter, written) {
    draw(true);
    summary();
    lockScore();
    show('results');
    scroll.scrollTop = 0;
    bar();

    // the comment box comes once, at the end of a match, and only when results are collected
    const feedback = screen.querySelector('.feedback');
    feedback.hidden = !(window.report && window.Match.round() === window.Match.rounds);
    feedback.querySelector('[role="status"]').textContent = '';
    // beta: at the end of a match, one tap to say how it was (asked once, ever), and a way to send the game to a friend
    const lastRound = window.Match.round() === window.Match.rounds;
    let rated = false;
    try { rated = Boolean(localStorage.getItem('eretz-ir-rated')); } catch {}
    const rate = screen.querySelector('.rate');
    rate.hidden = !(window.report && lastRound && !rated);
    rate.querySelector('.rate-q').textContent = 'איך היה המשחק?';
    rate.querySelector('.rate-btns').hidden = false;
    screen.querySelector('.sharegame').hidden = !lastRound;
    window.report?.({
      type: 'round', round: window.Match.round(), letter, mine: scores.mine, his: scores.his,
      rows: rows.map((row, i) => ({
        category: row.name, word: row.mine.word, mark: row.mine.mark, points: worth(row),
        second: written[i] === undefined ? '' : Math.round(written[i]), hint: row.hinted,
      })),
    });
  }

  // the rating: the face goes to the comments sheet at once, then the comment box opens right under it, for words if they want
  screen.querySelector('.rate').addEventListener('click', (event) => {
    const face = event.target.closest('[data-rate]')?.dataset.rate;
    if (!face) return;
    window.report?.({ type: 'comment', text: `דירוג: ${face}` });
    try { localStorage.setItem('eretz-ir-rated', face); } catch {}
    const rate = screen.querySelector('.rate');
    rate.querySelector('.rate-btns').hidden = true;
    rate.querySelector('.rate-q').textContent = `${face} תודה! רוצה להוסיף משהו? רעיון, משהו שנתקע…`;
    const feedback = screen.querySelector('.feedback');
    rate.after(feedback);
    feedback.hidden = false;
    feedback.querySelector('textarea').focus({ preventScroll: true });
  });
  // share the game: the phone's own share sheet, or WhatsApp where there is none
  screen.querySelector('.sharegame').addEventListener('click', () => {
    const url = 'https://shifferj.github.io/eretz-ir/';
    const share = window.Rivals.current().share;
    const line = share[matchOutcome] || share.even;
    const text = `${line} בוא תנסה:`;
    if (navigator.share) navigator.share({ text, url }).catch(() => {});
    else window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener');
  });

  // the player's profile counts each round once, as it ended, after every check and appeal
  let counted = false;
  let currentLetter = '';
  function countRound() {
    if (counted) return;
    counted = true;
    // the player's profile counts the round as it ended, after every check and appeal
    window.Profile?.addRound(rows.map((row) => {
      const valid = row.mine.points > 0 && worth(row) > 0;
      return {
        word: row.mine.word, valid, second: row.second, hinted: row.hinted, hintLetters: row.hintLetters,
        typo: Boolean(row.mine.fixed || String(row.mine.why || '').includes('טעות כתיב')),
        tier: !valid ? 0 : row.mine.mark === '⭐' ? 3 : row.mine.points >= 15 ? 2 : 1,
      };
    }), scores.mine, currentLetter);
    if (window.Match.round() === window.Match.rounds) {
      const sum = window.Match.total();
      const won = sum.mine + scores.mine > sum.his + scores.his;
      window.Profile?.endGame({ won, rival: window.Rivals.current().id });
      // a whole match won: the next rival is open from now on, on this phone
      const after = window.Rivals.nextAfter(window.Rivals.current().id);
      if (won && after) window.Rivals.unlock(after.id);
    }
  }
  next.addEventListener('click', () => {
    countRound();
    window.Match.next(scores.mine, scores.his);
  });
  // after the last round: a way to the player's page, to see the numbers
  const toMe = screen.querySelector('.tome');
  toMe.addEventListener('click', () => {
    countRound();
    window.Profile?.open();
  });
})();
