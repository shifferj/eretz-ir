// Scoring and the results screen.
(() => {
  // every score and penalty number lives in scoring-config.js
  const C = window.SCORING_CONFIG;
  const POINTS = C.tiers;
  const TIER_NAMES = ['', 'שכיח', 'רגיל', 'נדיר!'];

  // the one place where final letters become plain ones: ם→מ, ן→נ, ץ→צ, ף→פ, ך→כ (every letter check in the game goes through it)
  const norm = (text) => String(text).replace(/[ךםןףץ]/g, (end) => 'כמנפצ'['ךםןףץ'.indexOf(end)]);
  const strip = (word) => norm(word.replace(/[\s'"׳״’‘”“\-–־.]/g, '').replace(/יי/g, 'י').replace(/וו/g, 'ו').replace(/סטאן/g, 'סטן')); // כורדיסטאן = כורדיסטן
  let aliases = { size: -1, map: new Map() }; // built once: clean() runs on thousands of words when a round ends
  const clean = (word) => {
    const all = window.ALIASES ?? {};
    const size = Object.keys(all).length;
    if (size !== aliases.size) aliases = { size, map: new Map(Object.entries(all).reverse().map(([other, main]) => [strip(other), strip(main)])) };
    const key = strip(word);
    return aliases.map.get(key) ?? key;
  };
  // a city that is also the name of a country: it stays valid, with a star and a short note (only capitals that share the country's name)
  const CAPITAL_AND_COUNTRY = ['כווית', 'סינגפור', 'מונקו', 'ג\u0027יבוטי', 'גואטמלה', 'פנמה', 'מקסיקו', 'לוקסמבורג', 'סן מרינו', 'ותיקן'].map((name) => [strip(name), name]);
  const cityNote = (word, category) => {
    if (window.CATEGORIES[category] !== 'עיר' || !word) return '';
    const hit = CAPITAL_AND_COUNTRY.find(([key]) => key === strip(String(word)));
    return hit ? `עיר הבירה של ${hit[1]} נקראת גם היא ${hit[1]}` : '';
  };
  const tiers = (letter, category) => window.WORDS[letter][category].map((list) => list.split(','));

  // in 'מקום בטבע' the generic first word does not count: הר, ים, בקעת and the like
  const placeName = (word) => word.trim().replace(/^(ה?אוקיינוס|ה?אגם|ה?מדבר|ה?נהר|ה?נחל|ה?עמק|בקעת|ה?בקעה|ה?ים|ה?הר|הרי|ה?מפרץ|ה?מפל|מפלי|ה?מצר|מצרי|האי|אי|איי)\s+/, '');

  // A hint opens one more letter of an easy word; rarer words only if there is no easy one.
  // Never the last letter, so it is not the whole answer. The whole word is kept, to show it when the hint did not help.
  function hint(letter, category) {
    const place = window.CATEGORIES[category] === 'מקום בטבע';
    const refused = new Set(Object.keys(window.REJECTED?.[category] ?? {}).map(clean)); // listed, but the game itself does not accept it (אנגליה)
    for (const tier of tiers(letter, category)) {
      const open = tier
        .map((word) => (place ? placeName(word) : word))
        .filter((word) => word.startsWith(letter) && word.length > 2 && word[1] !== ' ' && !refused.has(clean(word)));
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
    if (!/^(חי|צומח|מאכל)$/.test(name)) return '';
    const bases = [];
    if (key.endsWith('ות')) bases.push(`${key.slice(0, -2)}ה`, key.slice(0, -2));
    if (key.endsWith('ימ')) bases.push(key.slice(0, -2), `${key.slice(0, -2)}ה`);
    if (name === 'חי' && key.endsWith('ה') && key !== 'שורה') bases.push(key.slice(0, -1));
    return bases.find((base) => base.length >= 3 && map.get(base)?.tier) ?? '';
  }

  // Written fast. Three kinds of slip, all with the right first letter, and only when exactly one listed word fits:
  //  - a yod or a vav too many or too few: not a mistake at all, full points ('full')
  //  - a letter that sounds like the right one (ט/ת, כ/ק, ח/כ, א/ע/ה, ס/ש), in a word of four letters or more: a spelling mistake, points less 5 ('sound')
  //  - one wrong letter in a word of five letters or more: the player is asked first ("התכוונת ל...?"), see slip
  // Never for first names, which are too close to each other. Anything else goes to the judge (Guy, 24.12.2026).
  const bones = (key) => key[0] + key.slice(1).replace(/[יו]/g, '');
  const SOUNDS = { ט: 'ת', ק: 'כ', ח: 'כ', ע: 'א', ה: 'א', ס: 'ש' };
  const sounds = (key) => [...key.slice(1)].filter((c) => c !== 'י' && c !== 'ו').map((c) => SOUNDS[c] ?? c).join('');
  // map: cleaned word -> { word, ... }; returns { how: 'full' | 'sound', key, entry } or null
  // minFull: how many letters (without yod and vav) a word needs before a missing or extra yod/vav is forgiven: 3 for the categories;
  // 4 for the bonus lists, which hold many short words that invented words would otherwise land on (measured: under 1% invented words accepted).
  // minSound: the same for a letter that sounds alike, 4 for the categories and 5 for the bonus lists
  function close(key, map, name, minFull = 3, minSound = 4) {
    if (/^שם של/.test(name) || key.length < 3) return null;
    const only = (test) => {
      const hits = [...map].filter(([other]) => other[0] === key[0] && Math.abs(other.length - key.length) <= 1 && test(other));
      return hits.length === 1 ? { key: hits[0][0], entry: hits[0][1] } : null;
    };
    const full = only((other) => bones(other).length >= minFull && bones(other) === bones(key));
    if (full) return { how: 'full', ...full };
    const sound = key.length >= minSound ? only((other) => bones(other).length >= minSound && sounds(other) === sounds(key)) : null;
    return sound && { how: 'sound', ...sound };
  }
  function slip(key, map, name) {
    const near1 = close(key, map, name);
    if (near1) return { ...near1.entry, typo: false, sound: near1.how === 'sound' };
    if (/^שם של/.test(name) || key.length < 5) return null;
    const hits = [...map].filter(([other]) => near(key, other));
    return hits.length === 1 ? { ...hits[0][1], typo: true } : null;
  }

  // the cleaned word the letter is checked on
  function keyOf(word, letter, category) {
    let key = clean(word);
    if (window.CATEGORIES[category] === 'מקום בטבע') {
      // a name whose first word is part of it, and is listed that way, stays whole: "ים המלח" is right under י (Guy, 25.12.2026)
      if (key.startsWith(norm(letter)) && shelf(letter, category).has(key)) return key;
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
    if (!key.startsWith(norm(letter))) {
      // a place is checked on its name, without הר, נהר and the like: the player who sees his letter first is told why
      const dropped = window.CATEGORIES[category] === 'מקום בטבע' && clean(word).startsWith(norm(letter)) && placeName(word) !== word.trim();
      const why = dropped ? `האות נבדקת לפי השם, בלי המילה "${word.trim().split(/\s+/)[0]}"` : `לא מתחילה ב־${letter}`;
      return { mark: '✗', points: 0, fail: 'wrong', why };
    }
    // a bonus question: its own rule first; most kinds have no list, so the AI decides
    if (window.Bonus?.isBonus(category)) {
      // a word on the bonus's own list scores at once: 15 (10 with a spelling mistake). The corrected word is on the list, so it meets the rule
      const own = window.Bonus.words(category, letter);
      if (own) {
        const exact = own.get(key);
        const hit = exact ? { how: 'exact', key, entry: exact } : close(key, own, '', 4, 5);
        if (hit) {
          const spell = hit.how === 'sound';
          return { mark: '✓', points: spell ? C.bonusSpelling : C.bonusWord, why: 'נכון', fixed: hit.how === 'exact' ? '' : hit.entry.word, same: hit.key, spell };
        }
      }
      const broken = window.Bonus.rule(category, word, key, letter);
      if (broken) return { mark: '✗', points: window.Bonus.MISS, why: broken };
      if (window.Bonus.askOnly(category)) return { mark: '?', points: 0, why: 'לא במאגר', unknown: true };
    }
    const rejected = Object.entries(window.REJECTED[category] ?? {}).find(([w]) => clean(w) === key);
    if (rejected) return { mark: '✗', points: 0, fail: 'wrong', why: rejected[1] };
    const name = window.CATEGORIES[category];
    const map = shelf(letter, category);
    const find = (wanted) => map.get(wanted)?.tier ?? 0;
    let same = key; // the listed word behind the answer: friends in a room who wrote it in two ways wrote the same word
    let tier = find(key);
    // the letter is already in the row, so typing the whole word doubles it
    if (!tier && key.startsWith(letter + letter) && find(key.slice(1))) {
      same = key.slice(1);
      tier = find(same);
    }
    // a famous person typed by the family name alone. A name of several words counts only when the whole of it is listed:
    // one listed word in it is not enough, or an invented name would pass. The judge decides the rest (Guy, 28.12.2026).
    if (!tier && /מפורסמת/.test(window.CATEGORIES[category]) && !/\s/.test(word.trim()) && family(key)) tier = 1;
    if (/מפורסמת/.test(name) && same === key) same = clean(word.trim().split(/\s+/).pop());
    const base = tier ? '' : otherForm(key, map, name);
    if (base) {
      same = base;
      tier = find(base);
    }
    let fixed = '';
    let spell = false; // a spelling mistake that costs points: a letter that sounds alike
    // a word the game knows in another category is that word, not a spelling slip: פרגוואי is not the city פרוג'ה
    const known = !tier && window.CATEGORIES.some((_, other) => other !== category && window.WORDS[letter]?.[other] && shelf(letter, other).has(key));
    if (!tier && !known) {
      const meant = slip(key, map, name);
      // a wrong letter is the player's mistake: ask first, and it costs a point
      if (meant?.typo) return { mark: '?', points: 0, why: 'טעות כתיב?', unknown: false, suggest: meant.word };
      if (meant) {
        tier = meant.tier;
        fixed = meant.word;
        same = clean(fixed);
        spell = Boolean(meant.sound);
      }
    }
    if (!tier) return { mark: '?', points: 0, why: 'לא במאגר', unknown: true, suggest: known ? null : closest(key, letter, category) };
    return { mark: tier === 3 ? '⭐' : '✓', points: spell ? C.spell(POINTS[tier]) : POINTS[tier], why: spell ? `${TIER_NAMES[tier]}, שגיאת כתיב` : TIER_NAMES[tier], fixed, same, spell };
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
    const result = picked.map((category, i) => {
      const mine = { word: answers[i].trim(), ...judge(answers[i], letter, category) };
      // the letter was already in the row and was typed again: the word is shown, and compared with the rival's, as it is written
      if (mine.same && clean(mine.word) === norm(letter) + mine.same && mine.same.startsWith(norm(letter))) mine.word = mine.word.slice(1);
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
    // a bonus of a category kind: all its words are one group (the best scores in full, the others a little; see worth)
    const group = result.filter((row) => window.Bonus?.multi?.(row.category));
    if (group.length) {
      const used = new Set(result.filter((row) => !group.includes(row)).map((row) => clean(row.mine.word)).filter(Boolean));
      const inBonus = new Set();
      group.forEach((row) => {
        row.group = group;
        const key = clean(row.mine.word);
        if (!key) return;
        // a word already written in the round, or added twice in the bonus, is worth nothing
        if (used.has(key)) row.mine = { word: row.mine.word, mark: '✗', points: 0, why: 'כבר כתבתם את זה בסיבוב' };
        else if (inBonus.has(key)) row.mine = { word: row.mine.word, mark: '✗', points: 0, why: 'מילה שכבר הוספתם' };
        inBonus.add(key);
      });
    }
    return result;
  }

  // One objection per answer, checked on Wikipedia. When Wikipedia cannot be asked, the player decides.
  const options = { wait: 15000, lockWait: 900, lockWaitLast: 3000 }; // longest a check may take (the judge is asked, and once more by itself, see learn.js), and longest the results wait for the AI before they show (more in the last round, which decides who won), in ms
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
      // nobody could judge it (the judge and Wikipedia both stayed silent, or Wikipedia only found no article): not the player's fault.
      // 0 points, no penalty, no way to approve it by hand; the player may try again, and learn.js sends the word to the judge again later
      row.state = 'unchecked';
      Object.assign(row.mine, { mark: '?', points: 0, why: 'לא הצלחנו לבדוק', unknown: true });
      note(row, 'לא נבדק');
      return;
    }
    row.state = 'done';
    const tier = found === true ? C.approvedTier : found;
    const flat = window.Bonus?.listed?.(row.category); // the two bonuses with a list: a right word is 15, whatever its rarity
    if (found === 'none') {
      Object.assign(row.mine, { mark: '✗', points: bonus ? C.bonusRejected : penaltyOf('none'), why: 'המילה לא קיימת', unknown: false });
    } else if (found) {
      Object.assign(row.mine, flat
        ? { mark: '✓', points: C.bonusWord, why: 'נכון, אושר בבדיקה', unknown: false }
        : { mark: '✓', points: POINTS[tier], why: `אושר בבדיקה, ${TIER_NAMES[tier]}`, unknown: false });
    } else {
      Object.assign(row.mine, { mark: '✗', points: bonus ? C.bonusRejected : penaltyOf('wrong'), why: `לא זוהה כ${row.name}`, unknown: false });
    }
    note(row, found === 'none' ? 'לא קיימת' : found ? 'אושר' : 'נדחה');
  }

  // "could not check": the player may ask again. Nobody approves a word by hand (it would never reach the judge)
  function retryRow(row) {
    if (row.state !== 'unchecked') return;
    row.state = undefined;
    objectRow(row);
  }

  // the round is over: the words the list does not know go to the judge at once, while the player still looks at the round
  function precheck(letter, picked, answers) {
    if (!window.aiCheck?.on) return;
    answers.forEach((word, i) => {
      if (word && judge(word, letter, picked[i]).unknown) window.aiCheck(word, window.CATEGORIES[picked[i]]);
    });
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
    // without the AI only Wikipedia can answer, and no article is not a verdict
    if (found === false && !window.aiCheck?.on) found = null;
    if (typeof found === 'number') mine.word = window.typedOnce?.(mine.word, row.name) || mine.word;
    settle(row, found);
    onChange(row);
  }

  // The judge checked the word by itself and turned it down: the player may ask once for a second look (AI again, and Wikipedia).
  // It can only help: another "no" costs nothing more. Every request reaches the owner's report.
  const canRecheck = (row) => Boolean(window.checkAgain) && row.auto && !row.rechecked && row.state === 'done' && row.mine.word && !(row.mine.points > 0);
  async function recheckRow(row) {
    if (!canRecheck(row)) return;
    const mine = row.mine;
    const round = generation;
    const why = mine.why;
    row.state = 'checking';
    row.auto = false; // from here on it is the player's appeal
    row.recheckNote = '';
    onChange(row);
    let found = null;
    try {
      found = await Promise.race([window.checkAgain(mine.word, row.name), new Promise((resolve) => setTimeout(() => resolve(null), options.wait))]);
    } catch {}
    if (round !== generation || row.mine !== mine) return;
    if (found === null) {
      row.state = 'done';
      row.auto = true; // nobody answered: the button stays
      row.recheckNote = 'לא הצלחנו לבדוק עכשיו. אפשר לנסות שוב.';
    } else {
      row.rechecked = true;
      if (found && found !== 'none') settle(row, found);
      else {
        row.state = 'done';
        mine.why = `${why}, גם בבדיקה חוזרת`;
        note(row, 'נדחה');
      }
    }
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

  window.Scoring = { cityNote, norm, startsRight, judge, penaltyOf, clean, play, speedBonus, hint, settle, retryRow, objectRow, precheck, recheckRow, challengeLiam, options, newRound: () => generation++, onChange: (fn) => (onChange = fn) };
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

  // 'On my own word' (Guy, 25.12.2026): the judge said no, and no again on the appeal (or the player asked by hand and got a no).
  // The player may then approve one word of the round himself. It scores as a common word, in the round and in the match;
  // the records never count it (statRows, fairPoints), and the owner reads of it in his report and on his review page.
  // Never when the judge was only silent (that is 'לנסות שוב'), and never in a category bonus or on a hinted row.
  const canVouch = (row) => !row.group && !row.hinted && Boolean(row.unknownId) && row.state === 'done' && !row.auto
    && Boolean(row.mine.word) && !(row.mine.points > 0) && !rows.some((r) => r.vouched);
  function vouchRow(row) {
    if (!canVouch(row)) return;
    row.vouched = true;
    Object.assign(row.mine, { mark: '✓', points: POINTS[1], why: 'אושר על אחריותך', unknown: false });
    note(row, 'אושר על אחריות השחקן');
    draw(false);
    rescore();
  }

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
  function lockScore(first = false) {
    locked = true;
    window.scoreLocked = true;
    window.dispatchEvent(new CustomEvent('scoreLocked', { detail: { ...scores, round: window.Match.round(), first } }));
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
  // a bonus of a category kind (row.group): the valid word with the most points scores in full, each other valid word adds a little,
  // a word that is not valid costs nothing, and the group costs the bonus penalty once, only when it has no valid word at all
  const groupParts = (row) => {
    const valid = row.group.filter((r) => r.mine.points > 0).sort((a, b) => b.mine.points - a.mine.points);
    const checking = row.group.some((r) => r.state === 'checking');
    // a word the judge turned down is worth 0, never a penalty (as before); the penalty is for a bonus with nothing valid and
    // nothing judged: no answer, or only words that break the game's own rule.
    const judged = row.group.some((r) => r.state === 'done' || r.state === 'unchecked');
    const top = valid[0] || null;
    const penalty = !valid.length && !checking && !judged && row === row.group[0];
    return { valid, top, penalty, checking };
  };
  // what each valid word of the group earns: the best in full, then +1 each up to the cap
  const partsOf = (row) => {
    const { valid } = groupParts(row);
    const cap = C.bonusExtraCap ?? Infinity;
    return valid.map((r, k) => (k === 0 ? r.mine.points : k <= cap ? C.bonusExtraWord : 0));
  };
  const groupWorth = (row) => {
    const { valid, penalty } = groupParts(row);
    if (!(row.mine.points > 0)) return penalty ? window.Bonus.MISS : 0;
    return partsOf(row)[valid.indexOf(row)];
  };
  // "3 מילים: 20+1+1": the best word first (the numbers stay left to right inside the Hebrew line; the text is all ours)
  const groupLine = (row) => {
    const { valid, checking } = groupParts(row);
    const nums = (text) => `<bdi dir="ltr">${text}</bdi>`;
    if (!valid.length) return checking ? 'בודקים את המילים...' : `אין מילה תקינה: ${nums(signed(groupWorth(row.group[0])))}`;
    const parts = partsOf(row);
    const counted = parts.filter((p, k) => k === 0 || p > 0);
    const capped = counted.length < parts.length;
    const sum = valid.length === 1 ? `מילה אחת: ${nums(parts[0])}` : `${valid.length} מילים: ${nums(counted.join('+'))}`;
    return capped ? `${sum} (עד ${C.bonusExtraCap} נוספות)` : sum;
  };
  const worth = (row) => {
    const { mine, bonus, hinted, hintCost, stopBonus = 0 } = row;
    if (row.group) return groupWorth(row);
    if (hinted) return mine.points > 0 ? mine.points - hintCost + stopBonus : C.hint.fail;
    return mine.points > 0 ? mine.points + bonus + stopBonus : mine.points;
  };
  const reasons = (row) => {
    const { mine, bonus, hinted, hintCost, stopBonus = 0 } = row;
    if (row.group) {
      const { top, penalty } = groupParts(row);
      if (mine.points > 0) {
        const value = groupWorth(row);
        return [[row === top ? mine.why : value > 0 ? `${mine.why}, מילה נוספת` : `${mine.why}, מעבר לתקרה`, value]];
      }
      return [[mine.why, penalty ? window.Bonus.MISS : 0]];
    }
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
  let matchSum = null; // the final score of the match, for the share message: {mine, his}
  function saying(outcome) {
    const rival = window.Rivals.current();
    if (said && said.round === generation && said.outcome === outcome && said.rival === rival.id) return said.text;
    // a line may be tied to what happened ({ text, when }): "they turned my word down" only when a word of his got no points
    const rejected = rows.some((row) => row.his.word && !(row.his.points > 0));
    const list = rival.says[outcome].filter((line) => !line.when || (line.when === 'rejected' && rejected)).map((line) => line.text ?? line);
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
      // the first time, when her song comes before the game: a microphone on the button
      const song = hasClip(doorTo.unlockClip) && !window.Rivals.isOpen(doorTo.id) ? '🎤 ' : '';
      go.innerHTML = rivalButton(doorTo, song + (doorTo.cta || `שחקו מול ${doorTo.name}`));
    }
    text.hidden = !(doorTo && won);
    if (!locked.hidden) locked.textContent = `🔒 ${after.name} ${window.Rivals.g(after, 'נפתח', 'נפתחת')} אחרי ניצחון על ${rival.name} במשחק שלם`;
    if (switchTo) other.innerHTML = rivalButton(switchTo, `שחקו שוב מול ${switchTo.name}`);
  }
  // the rival's face in a circle, the size of the player's face on the score button
  const rivalButton = (card, label) =>
    `<span class="ico rival-${card.id}" aria-hidden="true"><img src="${card.media.win.still}" alt=""></span><span>${label}</span>`;
  // her song, full screen, once: when a rival with an unlockClip opens for the first time
  function playSong(clip, done, skip = 'ישר למשחק ⏭') {
    const box = document.createElement('div');
    box.className = clip.whole ? 'song whole' : 'song';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', clip.label || 'השיר');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.innerHTML = `<div class="song-media"><img class="song-still" src="${clip.poster}" alt="">
      <video class="song-video" src="${clip.video}" poster="${clip.poster}" loop playsinline preload="auto" hidden></video></div>
      <button class="song-sound" type="button" hidden aria-label="השתקה">🔊</button>
      <div class="song-ui"><p class="song-say" hidden></p>
      <button class="song-play" type="button" hidden>▶ לשמוע את השיר</button>
      <button class="song-skip" type="button">${skip}</button></div>`;
    const video = box.querySelector('video');
    const play = box.querySelector('.song-play');
    const sound = box.querySelector('.song-sound');
    const say = box.querySelector('.song-say');
    // 🔊 when the song has sound, 🔇 when it is muted
    // it is the same switch as the speaker button of the game (sound.js), so the choice stays
    const heard = () => !window.Sound?.muted;
    const icon = () => {
      video.muted = !heard();
      sound.textContent = heard() ? '🔊' : '🔇';
      sound.setAttribute('aria-label', heard() ? 'להשתיק את כל הצלילים' : 'להפעיל צלילים');
    };
    const unwatch = window.Sound?.onChange(icon);
    // nothing behind the layer takes the keyboard or a tap while it is open
    const shut = [...document.body.children].filter((el) => el !== box && !el.inert);
    shut.forEach((el) => { el.inert = true; });
    // the page behind does not scroll while the layer is open: wheel, touch, the scroll keys, and any scroll that still happens is undone
    const pinned = window.scrollY;
    const html = document.documentElement;
    const was = { html: html.style.overflow, over: html.style.overscrollBehavior };
    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    const hold = (event) => event.preventDefault();
    const back = () => { if (window.scrollY !== pinned) window.scrollTo(0, pinned); };
    window.addEventListener('wheel', hold, { passive: false, capture: true });
    window.addEventListener('touchmove', hold, { passive: false, capture: true });
    window.addEventListener('scroll', back, true);
    let wait = 0;
    const keys = (event) => {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key)) { event.preventDefault(); return; }
      if (event.key === 'Escape') { event.preventDefault(); finish(); }
      else if ((event.key === ' ' || event.key === 'Enter') && !event.target.closest?.('.song button')) { event.preventDefault(); finish(); }
      else if (event.key === 'Tab') { // stays inside the layer
        const buttons = [...box.querySelectorAll('button')].filter((b) => !b.hidden);
        const at = buttons.indexOf(document.activeElement);
        const to = event.shiftKey ? (at <= 0 ? buttons.length - 1 : at - 1) : (at === buttons.length - 1 ? 0 : at + 1);
        event.preventDefault();
        buttons[to]?.focus();
      }
    };
    const finish = () => {
      clearTimeout(wait);
      document.removeEventListener('keydown', keys, true);
      window.removeEventListener('wheel', hold, true);
      window.removeEventListener('touchmove', hold, true);
      window.removeEventListener('scroll', back, true);
      html.style.overflow = was.html;
      html.style.overscrollBehavior = was.over;
      unwatch?.();
      video.pause(); video.removeAttribute('src'); video.load();
      box.remove();
      shut.forEach((el) => { el.inert = false; });
      done();
    };
    const start = () => {
      clearTimeout(wait);
      say.hidden = true;
      video.hidden = false;
      play.hidden = true;
      video.currentTime = 0;
      video.muted = !heard();
      box.querySelector('.song-skip').focus();
      return video.play().then(() => { box.classList.add('playing'); sound.hidden = false; icon(); }).catch(() => {
        video.hidden = true; // blocked (sound): the picture and a button to press
        play.hidden = false;
      });
    };
    box.querySelector('.song-skip').addEventListener('click', finish);
    play.addEventListener('click', start);
    sound.addEventListener('click', () => window.Sound?.toggle());
    document.addEventListener('keydown', keys, true);
    document.body.appendChild(box);
    say.textContent = clip.say || '';
    say.hidden = !clip.say;
    if (calm) play.hidden = false; // reduced motion: only the picture, the line and the buttons, until asked
    else wait = setTimeout(start, clip.say ? 2000 : 0); // the picture and her line for 2 seconds, then the song
    box.querySelector('.song-skip').focus();
  }
  // a clip marked ready:false has no files yet (Uzi's): no layer, the match starts at once
  const hasClip = (clip) => Boolean(clip) && clip.ready !== false;
  window.Results = { playSong, hasClip, // for dev.js
    stats: () => window.Profile?.roundStats(statRows(), fairPoints()) }; // for the kept match (match.js)
  function playAgainst(card) {
    if (!card) return;
    if (hasClip(card.unlockClip) && !window.Rivals.isOpen(card.id)) {
      playSong(card.unlockClip, () => start(card));
      return;
    }
    start(card);
  }
  function start(card) {
    countRound();
    if (window.DEV) window.Rivals.preview(card.id); // developer mode: nothing is saved
    else {
      window.Rivals.unlock(card.id);
      window.Rivals.use(card.id);
    }
    window.Match.start();
  }
  screen.querySelector('.to-detail').addEventListener('click', () => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    screen.querySelector('.rows').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  });
  screen.querySelector('.unlock-go').addEventListener('click', () => playAgainst(doorTo));
  screen.querySelector('.switch').addEventListener('click', () => playAgainst(switchTo));

  let outcomeNow = 'even';
  function summary() {
    // the penalty never pushes a round below zero
    const add = (values) => Math.max(0, values.reduce((sum, points) => sum + points, 0));
    const mine = add(rows.map(worth));
    const his = add(rows.map((row) => row.his.points));
    const rival = window.Rivals.current();
    scores = { mine, his };

    const before = window.Match.total();
    const sum = { mine: before.mine + mine, his: before.his + his };
    const round = window.Match.round();
    const last = round === window.Match.rounds;
    const [a, b] = last ? [sum.mine, sum.his] : [mine, his];
    // the big numbers say who is ahead where it matters: the round, and at the end the whole match (Guy, 27.12.2026)
    total.querySelector('.me').textContent = last ? sum.mine : mine;
    total.querySelector('.him').textContent = last ? sum.his : his;
    total.setAttribute('aria-label', `אתם ${a}, ${rival.name} ${b}`);
    // the rival follows the score, also when an objection turns it over (mood.js)
    const { won, lost, even } = rival.verdict;
    verdict.textContent = !last ? '' : a > b ? won : a < b ? lost : even;
    matchOutcome = !last ? '' : a > b ? 'won' : a < b ? 'lost' : 'even';
    matchSum = last ? { mine: sum.mine, his: sum.his } : null;
    rivalDoors(last, rival);
    window.LiamMood?.set(b > a ? 'win' : 'sulk'); // only the score decides, so the clip and the text agree
    const says = screen.querySelector('.says');
    outcomeNow = b > a ? 'win' : b < a ? 'lose' : 'even'; // from the rival's side: win = he wins the round (the match, in the last round)
    if (says) {
      const outcome = outcomeNow;
      const text = saying(outcome);
      says.textContent = text;
      says.setAttribute('aria-label', `${rival.name}: ${text}`);
    }
    // the sum of the match, from the second round on
    const matchLine = screen.querySelector('.match');
    const between = round === 1 || last; // at the end the sum is the big numbers themselves
    matchLine.textContent = between ? '' : `(${sum.mine} : ${sum.his})`; // between the two scores of the round, yours on the right
    matchLine.setAttribute('aria-label', between ? '' : `בסך הכול: אתם ${sum.mine}, ${rival.name} ${sum.his}`);
    total.querySelector('.lastround').textContent = last && round > 1 ? `בסיבוב האחרון: ${mine} מול ${his}` : '';
    screen.querySelector('.final').hidden = !last; // the white card comes only at the end of the match
    screen.querySelector('.tip').textContent = last ? ''
      : rows.some((row) => !row.mine.word) ? `טיפ: שורה ריקה עולה ${-penaltyOf('empty')} נקודות.`
      : !rows.some((row) => row.mine.mark === '⭐') ? `טיפ: מילה נדירה שווה ${POINTS[3]} במקום ${POINTS[1]}.`
      : `טיפ: מילה שנכתבת ב־${C.speed[0].upTo} השניות הראשונות שווה עוד ${C.speed[0].points} נקודות.`;
    next.textContent = last ? 'משחק חדש' : `לסיבוב ${round + 1}`;
    const tome = screen.querySelector('.tome');
    tome.hidden = !(last && window.Profile);
    if (!tome.hidden) {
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
      if (row.group) {
        // the words of a category bonus: one heading and one sum for all of them, each word with its ✓ or ✗
        item.classList.add('bgroup');
        if (row === row.group[0]) {
          const sum = document.createElement('p');
          sum.className = 'bsum';
          sum.innerHTML = groupLine(row);
          item.querySelector('h2').after(sum);
        } else {
          item.querySelector('h2').remove();
        }
      }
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
      words[0].textContent = row.group ? `${row.mine.points > 0 ? '✓' : row.mine.unknown && row.state === 'unchecked' ? '?' : row.mine.unknown && row.state !== 'done' ? '…' : '✗'} ${row.mine.word || 'ריק'}` : row.mine.word || 'ריק';
      words[1].textContent = row.his.word || 'ריק';
      // a city that is also a country: a star after the word, a tap opens the note
      const starFor = (word, key, anchor, host) => {
        const note = cityNote(word, row.category);
        if (!note) return;
        const star = tool('*', () => { row[key] = !row[key]; draw(false); }, 'star');
        star.setAttribute('aria-label', 'הסבר על המילה');
        star.setAttribute('aria-expanded', String(Boolean(row[key])));
        anchor.after(star);
        if (row[key]) host.append(textLine(note, 'explain'));
      };
      if (row.mine.points > 0) starFor(row.mine.word, 'noteMine', words[0], item);
      if (row.his.points > 0) starFor(row.his.word, 'noteHis', words[1], item);
      words.forEach((word) => word.classList.toggle('long', word.textContent.split(/[\s-]/).some((part) => part.length > 7)));
      [...mineLines, ...hisLines].forEach(([text], k) => { item.querySelectorAll('.why span')[k].textContent = text; });

      if (row.mine.fixed) mineCell.querySelector('.why').append(textLine(`תוקן ל${row.mine.fixed}${row.mine.spell && !(row.group && row !== groupParts(row).top) ? ` (כתיב ${-C.typo}-)` : ''}`, 'fixed'));

      // an objection for each answer the list does not know, one at a time
      if (row.mine.unknown && row.state === 'unchecked') {
        mineCell.querySelector('.why').append(textLine('אין קנס. אפשר לנסות שוב.', 'ask-line'));
        mineTools.append(tool('לנסות שוב', () => retryRow(row), 'object'));
      } else if (row.mine.unknown) {
        mineTools.append(tool(row.state === 'checking' ? 'בבדיקה...' : 'מתנגד!', () => objectRow(row), 'object', Boolean(row.state)));
      }
      if (canRecheck(row)) mineTools.append(tool('לבדוק שוב', () => recheckRow(row), 'object'));
      else if (row.state === 'checking' && !row.mine.unknown) mineTools.append(tool('בבדיקה...', () => {}, 'object', true));
      if (canVouch(row)) {
        mineCell.querySelector('.why').append(textLine('בטוחים שהמילה נכונה? אפשר לאשר מילה אחת בסיבוב.', 'ask-line'));
        mineTools.append(tool('מאשר על אחריותי', () => vouchRow(row), 'object'));
      }
      if (row.vouched) mineCell.querySelector('.why').append(textLine('נספר במשחק, לא בשיא.', 'ask-line'));
      if (row.recheckNote) item.append(textLine(row.recheckNote, 'explain'));
      // a hint that did not help: the computer's word, in red, so it is clear who gave it and that it earns nothing
      if (row.hinted && row.hintWord && !(row.mine.points > 0)) {
        if (row.mine.word.length <= 2) {
          words[0].textContent = row.hintWord;
          words[0].classList.add('given');
        }
        const given = textLine(`התשובה מהמחשב: ${row.hintWord}`, 'given');
        mineCell.querySelector('.why').append(given);
        starFor(row.hintWord, 'noteHint', given, item);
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
          const points = right.points > 0 ? C.spell(right.points) : 0;
          row.mine = { ...right, word: row.mine.word, fixed: wanted, points, spell: true, why: `${right.why}, שגיאת כתיב` };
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
    const patience = checks.length ? new Promise((resolve) => setTimeout(resolve, window.Match.round() === window.Match.rounds ? options.lockWaitLast : options.lockWait)) : null;
    (patience ? Promise.race([Promise.all(checks), patience]) : Promise.resolve()).then(() => {
      if (mine !== generation) return; // a newer round already took the screen
      reveal(letter, written);
    });
  };

  // ---- the reveal: a drumroll, then the rival's sound as his clip starts (rivals.js, sounds), once per round ----
  // The score is locked at once; only what the screen shows waits. A tap, or the speaker button, ends the wait.
  const SFX = { drum: 'sounds/sfx/drumroll.mp3', win: 'sounds/sfx/player-win.mp3', lose: 'sounds/sfx/player-lose.mp3' };
  let seq = 0; // the reveal that is running; a newer one, or leaving the screen, ends an older one
  let soundedFor = -1; // the round (generation) whose sounds already played
  const allSounds = () => [SFX.drum, SFX.win, SFX.lose, ...Object.values(window.Rivals.cards).flatMap((card) => Object.values(card.sounds || {}))];
  document.addEventListener('pointerdown', () => window.Sfx?.preload(allSounds()), { once: true, capture: true }); // after the first touch the sounds are loaded
  new MutationObserver(() => {
    if (!screen.hidden) return;
    seq++;
    screen.classList.remove('suspense');
    window.Sfx?.stop();
    window.Music?.hold('reveal', false);
  }).observe(screen, { attributes: true, attributeFilter: ['hidden'] });

  function revealSounds(token) {
    const sfx = window.Sfx;
    const alive = () => token === seq && !screen.hidden;
    if (!sfx || soundedFor === generation) { window.Music?.hold('reveal', false); return; }
    soundedFor = generation;
    const last = window.Match.round() === window.Match.rounds;
    const rival = window.Rivals.current();
    // the background music waits (hold) until the drumroll, the rival's sound and the final sound are over
    sfx.play(rival.sounds?.[outcomeNow]).then(() => {
      if (!alive() || !last) return;
      if (matchOutcome === 'won') return sfx.play(SFX.win);
      if (matchOutcome === 'lost') return sfx.play(SFX.lose);
    }).finally(() => { if (token === seq) window.Music?.hold('reveal', false); });
  }

  function reveal(letter, written) {
    const sfx = window.Sfx;
    const token = ++seq;
    // the drumroll, when it can play now (sound on, loaded); otherwise the results show at once
    const suspense = Boolean(sfx?.ready(SFX.drum)) && soundedFor !== generation;
    if (soundedFor !== generation) window.Music?.hold('reveal', true); // released when the sounds of this reveal are over
    if (suspense) {
      window.LiamMood?.hold();
      screen.classList.add('suspense');
    }
    draw(true);
    summary();
    lockScore(true);
    show('results');
    scroll.scrollTop = 0;
    bar();
    if (suspense) {
      const ended = new Promise((resolve) => {
        const skip = () => { document.removeEventListener('pointerdown', skip, true); document.removeEventListener('keydown', skip, true); resolve(); };
        document.addEventListener('pointerdown', skip, true);
        document.addEventListener('keydown', skip, true);
        sfx.play(SFX.drum).then(skip); // ends by itself, or when it is stopped (the speaker button)
      });
      ended.then(() => {
        sfx.stop();
        if (token !== seq || screen.hidden) return;
        screen.classList.remove('suspense');
        window.LiamMood?.release();
        revealSounds(token);
      });
    } else {
      revealSounds(token);
    }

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
    fetchDare(lastRound);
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
    rate.querySelector('.rate-q').textContent = `${face} תודה! רוצים להוסיף משהו? רעיון, משהו שנתקע…`;
    const feedback = screen.querySelector('.feedback');
    rate.after(feedback);
    feedback.hidden = false;
    feedback.querySelector('textarea').focus({ preventScroll: true });
  });
  // the rival's video to a friend (Guy, 26.12.2026): one button, "challenge a friend". Where the rival has a video and the device can share a file (a phone),
  // it sends the video: the rival dances or sings in a card and dares whoever gets it, and the words next to it name the sender. Anywhere else: the challenge in words.
  // The file is fetched when the match ends, so the tap itself opens the share sheet at once; a file that is not ready yet means the challenge in words
  let dareFile = null; // { src, file }: the video of this rival, ready to share
  const canSendVideo = () => {
    try { return Boolean(navigator.canShare?.({ files: [new File([''], 'eretz-ir.mp4', { type: 'video/mp4' })] })); } catch { return false; }
  };
  // A match won: the button shows off instead, and sends the player's victory card (Guy, 27.12.2026)
  const shareLabel = screen.querySelector('.sharegame span:last-child');
  const shareHint = screen.querySelector('.dare-hint');
  const plainLabel = shareLabel.textContent;
  const plainHint = shareHint?.textContent;
  function fetchDare(lastRound) {
    const rival = window.Rivals.current();
    const boast = lastRound && !window.RoomPlay?.active && canSendVideo() && matchOutcome === 'won' && Boolean(rival?.victoryVideo);
    shareLabel.textContent = boast ? 'להשוויץ בניצחון 🏆' : plainLabel;
    if (shareHint) shareHint.textContent = boast ? 'שלחו לוואטסאפ או לפייסבוק, ונראה אם מישהו מצליח' : plainHint;
    const src = lastRound && !window.RoomPlay?.active && canSendVideo() ? (boast ? rival.victoryVideo : rival?.dareVideo) : '';
    if (!src) { dareFile = null; return; }
    if (dareFile?.src === src) return;
    const mine = dareFile = { src, file: null };
    fetch(src).then((answer) => (answer.ok ? answer.blob() : Promise.reject())).then((blob) => {
      mine.file = new File([blob], 'eretz-ir.mp4', { type: 'video/mp4' });
    }).catch(() => { if (dareFile === mine) dareFile = null; });
  }
  function sendDare() {
    if (!dareFile?.file) return false;
    const card = window.Rivals.current();
    const url = window.Challenge.url?.() || 'https://eretzir.app/?ref=vid';
    const text = dareFile.src === card.victoryVideo
      ? `ניצחתי את ${card.victoryName} במשחק ארץ עיר! נראה אתכם 😏 אפשר גם לשחק מולי\n${url}`
      : window.Challenge.videoText({ rival: card.name, she: Boolean(card.she), name: window.Profile?.me?.().name, outcome: matchSum ? matchOutcome : '' }, url);
    navigator.share({ files: [dareFile.file], text }).catch(() => {});
    return true;
  }

  // share the game: the phone's own share sheet, or WhatsApp where there is none
  screen.querySelector('.sharegame').addEventListener('click', () => {
    if (sendDare()) return; // the rival's video, where there is one
    if (window.Challenge?.offer?.()) return; // a challenge with the best round of this match (challenge.js); without one, the plain share
    const url = 'https://eretzir.app/?ref=wa'; // ref: so the count shows who came from a share
    const card = window.Rivals.current();
    const she = Boolean(card.she);
    // three messages: won, lost, or no result (even, or no score)
    const body = matchSum && matchOutcome === 'won'
      ? `ניצחתי את ${card.name} 🏆 תורך 😏`
      : matchSum && matchOutcome === 'lost'
        ? `${card.name} ${she ? 'ניצחה' : 'ניצח'} אותי 😤 תנקום בשבילי?`
        : 'ארץ עיר מול כלב עצבני 🐶 נראה אותך';
    const text = `${body}\n${url}`;
    // a phone (touch screen): the device's own share sheet; a computer: a small box of the game with three big buttons
    const touch = matchMedia('(pointer: coarse)').matches;
    if (touch && navigator.share) navigator.share({ text }).catch(() => {});
    else shareBox(text, url, body);
  });

  // the share box for a computer: WhatsApp Web, Facebook, copy the link; ✕, Esc or a tap outside closes it
  function shareBox(text, url, body) {
    document.querySelector('.sharebox')?.remove();
    const box = document.createElement('div');
    box.className = 'sharebox';
    box.innerHTML = `<div class="share-card" role="dialog" aria-modal="true" aria-label="שיתוף המשחק">
      <button class="share-close" type="button" aria-label="סגירה">✕</button>
      <h2>שתפו עם חבר</h2>
      <button class="share-wa" type="button">וואטסאפ</button>
      <button class="share-fb" type="button">פייסבוק</button>
      <button class="share-copy" type="button">העתיקו קישור</button>
      <p class="share-msg" role="status"></p></div>`;
    const card = box.querySelector('.share-card');
    const msg = box.querySelector('.share-msg');
    const opener = document.activeElement;
    const close = () => { document.removeEventListener('keydown', keys, true); box.remove(); opener?.focus?.({ preventScroll: true }); };
    const keys = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); close(); return; }
      if (event.key !== 'Tab') return;
      const items = [...card.querySelectorAll('button')];
      const at = items.indexOf(document.activeElement);
      event.preventDefault();
      items[(at + (event.shiftKey ? -1 : 1) + items.length) % items.length].focus();
    };
    box.addEventListener('pointerdown', (event) => { if (event.target === box) close(); });
    card.querySelector('.share-close').addEventListener('click', close);
    card.querySelector('.share-wa').addEventListener('click', () => {
      window.open(`https://web.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    });
    card.querySelector('.share-fb').addEventListener('click', () => {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(body)}`, '_blank', 'noopener');
    });
    card.querySelector('.share-copy').addEventListener('click', async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(url); ok = true; } catch {
        const field = document.createElement('textarea'); // an old browser, or no permission: the old way
        field.value = url; field.style.cssText = 'position:fixed;opacity:0';
        document.body.append(field); field.select();
        try { ok = document.execCommand('copy'); } catch {}
        field.remove();
      }
      msg.textContent = ok ? 'הקישור הועתק ✓' : 'לא הצלחנו להעתיק. אפשר לסמן את הקישור בשורת הכתובת.';
    });
    document.addEventListener('keydown', keys, true);
    document.body.append(box);
    card.querySelector('.share-wa').focus();
  }

  // the player's profile counts each round once, as it ended, after every check and appeal
  let counted = false;
  let currentLetter = '';
  const statRows = () => rows.map((row) => {
    const valid = row.mine.points > 0 && worth(row) > 0 && !row.vouched; // a word on the player's own word is not a right answer in the records
    return {
      word: row.mine.word, valid, second: row.second, hinted: row.hinted, hintLetters: row.hintLetters,
      typo: Boolean(row.mine.fixed || String(row.mine.why || '').includes('טעות כתיב')),
      tier: !valid ? 0 : row.mine.mark === '⭐' ? 3 : row.mine.points >= 15 ? 2 : 1,
    };
  });
  // the score the records see: the round without the word the player approved himself
  const fairPoints = () => Math.max(0, scores.mine - rows.reduce((sum, row) => sum + (row.vouched ? Math.max(0, worth(row)) : 0), 0));
  function countRound() {
    if (counted) return;
    counted = true;
    // the player's profile counts the round as it ended, after every check and appeal
    window.Profile?.addRound(statRows(), fairPoints(), currentLetter);
    if (window.Match.round() === window.Match.rounds) {
      const sum = window.Match.total();
      const won = sum.mine + scores.mine > sum.his + scores.his;
      window.Profile?.endGame({ won, rival: window.Rivals.current().id });
      // a whole match won: the next rival is open from now on, on this phone
      const after = window.Rivals.nextAfter(window.Rivals.current().id);
      if (won && after && !window.DEV) window.Rivals.unlock(after.id); // developer mode saves nothing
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
