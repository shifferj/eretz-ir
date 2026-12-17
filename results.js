// Scoring and the results screen.
(() => {
  const POINTS = [0, 10, 12, 15];
  const SAME = 5;
  const EMPTY = -5; // an unfilled category costs points
  const TIER_NAMES = ['', 'שכיח', 'רגיל', 'נדיר!'];

  const strip = (word) => word.replace(/[\s'"׳״’‘”“\-–־.]/g, '').replace(/יי/g, 'י').replace(/וו/g, 'ו');
  const clean = (word) => {
    const alias = Object.entries(window.ALIASES ?? {}).find(([other]) => strip(other) === strip(word));
    return strip(alias ? alias[1] : word);
  };
  const tiers = (letter, category) => window.WORDS[letter][category].map((list) => list.split(','));

  // in 'מקום בטבע' the generic first word does not count: הר, ים, בקעת and the like
  const placeName = (word) => word.trim().replace(/^(ה?אוקיינוס|ה?אגם|ה?מדבר|ה?נהר|ה?נחל|ה?עמק|בקעת|ה?בקעה|ה?ים|ה?הר|הרי|מפרץ|מפל|מצר|האי|אי)\s+/, '');

  // A hint opens one more letter of an easy word; rarer words only if there is no easy one.
  // Never the last letter, so it is not the whole answer.
  function hint(letter, category) {
    const place = window.CATEGORIES[category] === 'מקום בטבע';
    for (const tier of tiers(letter, category)) {
      const open = tier
        .map((word) => (place ? placeName(word) : word))
        .filter((word) => word.startsWith(letter) && word.length > 2 && word[1] !== ' ');
      if (open.length) return open[Math.floor(Math.random() * open.length)].slice(0, 2);
    }
    return null;
  }

  function judge(word, letter, category) {
    let key = clean(word);
    if (window.CATEGORIES[category] === 'מקום בטבע') {
      // the letter comes from the name itself: הר, ים, בקעת and the like do not count
      const name = placeName(word);
      key = clean(name);
      if (!key.startsWith(letter) && key.startsWith('ה' + letter)) key = key.slice(1);
    }
    if (!key) return { mark: '✗', points: EMPTY, why: 'לא מולא' };
    if (!key.startsWith(letter)) return { mark: '✗', points: 0, why: `לא מתחילה ב־${letter}` };
    const rejected = Object.entries(window.REJECTED[category] ?? {}).find(([w]) => clean(w) === key);
    if (rejected) return { mark: '✗', points: 0, why: rejected[1] };
    const find = (wanted) => tiers(letter, category).findIndex((list) => list.some((w) => clean(w) === wanted)) + 1;
    let tier = find(key);
    // the letter is already in the row, so typing the whole word doubles it
    if (!tier && key.startsWith(letter + letter)) tier = find(key.slice(1));
    // a famous person typed with first and last name: a listed surname (or name) is enough
    if (!tier && /מפורסמת/.test(window.CATEGORIES[category])) {
      const parts = word.trim().split(/\s+/);
      if (parts.length > 1) tier = [...parts].reverse().map((p) => find(clean(p))).find(Boolean) ?? 0;
    }
    if (!tier) return { mark: '?', points: 0, why: 'לא במאגר', unknown: true };
    return { mark: tier === 3 ? '⭐' : '✓', points: POINTS[tier], why: TIER_NAMES[tier] };
  }

  // Liam is easy: mostly the obvious word, now and then a nicer one.
  function liamWord(letter, category) {
    const [common, nice] = tiers(letter, category);
    const list = Math.random() < 0.85 ? common : nice;
    return list[Math.floor(Math.random() * list.length)];
  }

  // picked: indexes into CATEGORIES, in the order of the table
  // Each correct answer is worth more the earlier in the round it was written.
  const speedBonus = (second) => (second <= 20 ? 3 : second <= 40 ? 2 : second <= 60 ? 1 : 0);

  function play(letter, picked, answers, liamCount) {
    return picked.map((category, i) => {
      const mine = { word: answers[i].trim(), ...judge(answers[i], letter, category) };
      const word = i < liamCount ? liamWord(letter, category) : '';
      // rows Liam never reached cost him nothing: missing them is punishment enough
      const his = word ? { word, ...judge(word, letter, category) } : { word, mark: '✗', points: 0, why: 'לא הספיק' };
      if (mine.points > 0 && clean(mine.word) === clean(his.word)) {
        mine.points = his.points = SAME;
        mine.why = his.why = 'אותה תשובה';
      }
      return { name: window.CATEGORIES[category], mine, his };
    });
  }

  window.Scoring = { judge, play, speedBonus, hint };
  if (typeof document === 'undefined') return;

  const screen = document.querySelector('#results');
  const list = screen.querySelector('.rows');
  const total = screen.querySelector('.total');
  const verdict = screen.querySelector('.verdict');
  const next = screen.querySelector('.next');
  let rows = [];
  let objected = false;
  let scores = { mine: 0, his: 0 };

  // only the player gets the speed bonus: Liam is the easy rival
  // a hint is a gamble: 3 off and no speed bonus when it works, -10 when it does not
  const worth = ({ mine, bonus, hinted }) => {
    if (hinted) return mine.points > 0 ? mine.points - 3 : -10;
    return mine.points > 0 ? mine.points + bonus : mine.points;
  };
  const reason = ({ mine, bonus, hinted }) => {
    if (hinted) return `${mine.why}, ${mine.points > 0 ? 'רמז ‎-3' : 'והרמז נכשל'}`;
    return mine.points > 0 && bonus ? `${mine.why}, מהירות +${bonus}` : mine.why;
  };

  const cell = (who, { word, mark, points, why }) => `
    <div class="cell"><small>${who}</small><b></b><span class="stamp">${mark} <bdi dir="ltr">${points}</bdi></span><em>${why}</em></div>`;

  function summary() {
    // the penalty never pushes a round below zero
    const add = (values) => Math.max(0, values.reduce((sum, points) => sum + points, 0));
    const mine = add(rows.map(worth));
    const his = add(rows.map((row) => row.his.points));
    total.textContent = `${mine} : ${his}`;
    scores = { mine, his };

    const before = window.Match.total();
    const sum = { mine: before.mine + mine, his: before.his + his };
    const round = window.Match.round();
    const last = round === window.Match.rounds;
    const [a, b] = last ? [sum.mine, sum.his] : [mine, his];
    const [won, lost, even] = last
      ? ['ניצחתם את ליאם! "זה היה לאג."', 'ליאם ניצח במשחק: "אמרתי לך."', 'תיקו במשחק. ליאם: "עוד משחק, עכשיו."']
      : ['הסיבוב שלכם! ליאם: "חימום."', 'הסיבוב של ליאם: "אמרתי לך."', 'תיקו בסיבוב. ליאם: "עוד אחד."'];
    verdict.textContent = a > b ? won : a < b ? lost : even;
    screen.querySelector('.match').textContent = `${last ? 'סך הכול' : `אחרי ${round} מתוך ${window.Match.rounds}`}, אתם ${sum.mine} : ליאם ${sum.his}`;
    screen.querySelector('.tip').textContent = last ? ''
      : rows.some((row) => !row.mine.word) ? 'טיפ: שורה ריקה עולה 5 נקודות.'
      : !rows.some((row) => row.mine.mark === '⭐') ? 'טיפ: מילה נדירה שווה 15 במקום 10.'
      : 'טיפ: מילה שנכתבת ב־20 השניות הראשונות שווה עוד 3 נקודות.';
    next.textContent = last ? 'משחק חדש' : `לסיבוב ${round + 1}`;
  }

  function draw(animate) {
    list.replaceChildren(...rows.map((row, i) => {
      const item = document.createElement('li');
      item.innerHTML = `<h2>${row.name}</h2>${cell('אתם', { ...row.mine, points: worth(row), why: reason(row) })}${cell('ליאם', row.his)}`;
      // typed text goes in as text, never as markup
      const words = item.querySelectorAll('b');
      words[0].textContent = row.mine.word || 'ריק';
      words[1].textContent = row.his.word || 'ריק';
      if (animate) item.style.animationDelay = `${i * 0.5}s`;
      else item.style.animation = 'none';
      // one objection per round, for a real word the small list does not know yet
      if (row.mine.unknown && !objected) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'object';
        button.textContent = 'מתנגד!';
        button.addEventListener('click', async () => {
          objected = true;
          list.querySelectorAll('.object').forEach((other) => (other.disabled = true));
          button.textContent = 'בודקים בוויקיפדיה...';
          let found = null; // null: could not ask, so the player is trusted
          try {
            found = await window.checkWord(row.mine.word, row.name);
          } catch {}
          Object.assign(row.mine, found === false
            ? { mark: '✗', why: 'ויקיפדיה: לא נמצא בקטגוריה', unknown: false }
            : { mark: '✓', points: POINTS[2], why: found ? 'אושר בוויקיפדיה, רגיל' : 'התקבל בערעור, רגיל', unknown: false });
          draw(false);
          summary();
          window.report?.({
            type: 'objection', letter: row.mine.word.charAt(0), category: row.name, word: row.mine.word,
            result: found === null ? 'לא נבדק' : found ? 'אושר' : 'נדחה',
          });
        });
        item.append(button);
      }
      return item;
    }));
  }

  window.showResults = (letter, picked, answers, liamCount, written, hinted) => {
    rows = play(letter, picked, answers, liamCount);
    objected = false;
    rows.forEach((row, i) => {
      row.bonus = speedBonus(written[i] ?? Infinity);
      row.hinted = Boolean(hinted[i]);
    });
    screen.querySelector('h1').textContent = `תוצאות, האות ${letter}`;
    draw(true);
    summary();
    show('results');

    // the comment box comes once, at the end of a match, and only when results are collected
    const feedback = screen.querySelector('.feedback');
    feedback.hidden = !(window.report && window.Match.round() === window.Match.rounds);
    feedback.querySelector('[role="status"]').textContent = '';
    window.report?.({
      type: 'round', round: window.Match.round(), letter, mine: scores.mine, his: scores.his,
      rows: rows.map((row, i) => ({
        category: row.name, word: row.mine.word, mark: row.mine.mark, points: worth(row),
        second: written[i] === undefined ? '' : Math.round(written[i]), hint: row.hinted,
      })),
    });
  };

  next.addEventListener('click', () => window.Match.next(scores.mine, scores.his));
})();
