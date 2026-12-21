// Merges the new word file (newwords-data.js, built from eretz-ir-words.json) into the word lists.
// Loaded after bigwords.js and before names.js, foods.js, extras.js and basics.js, so every hand-made file wins over it,
// and the file wins over bigwords.js. Words the sheet approved (learn.js) win over the file.
// Tiers: 1 common (שכיח), 2 regular (רגיל), 3 rare (נדיר). The points of each tier are in scoring-config.js.
(() => {
  const norm = (t) => String(t).replace(/[ךםןףץ]/g, (e) => 'כמנפצ'['ךםןףץ'.indexOf(e)]);
  const strip = (w) => norm(w.replace(/[\s'"׳״’‘”“\-–־.]/g, '').replace(/יי/g, 'י').replace(/וו/g, 'ו').replace(/סטאן/g, 'סטן'));
  // Liam writes only words from his short easy list. A word the file does not rate common leaves it, except these.
  const KEEP_EASY = { 'שם של בן': 'ויקטור' };

  const known = (window.NEWWORD_KEYS = new Set()); // 'letter|category|word': a word whose tier came from the file
  for (const [name, letters] of Object.entries(window.NEW_WORDS ?? {})) {
    const at = window.CATEGORIES.indexOf(name);
    if (at < 0) continue;
    const keep = (KEEP_EASY[name] ?? '').split(',').map(strip);
    for (const [letter, added] of Object.entries(letters)) {
      const lists = window.WORDS[letter]?.[at];
      if (!lists) continue;
      const tiers = lists.map((list) => list.split(',').filter(Boolean));
      const where = new Map();
      tiers.forEach((list, i) => list.forEach((w) => where.set(strip(w), i)));
      const gone = new Set();
      added.forEach((text, t) => {
        for (const word of text.split(',').filter(Boolean)) {
          const key = strip(word);
          known.add(`${letter}|${name}|${key}`);
          const now = where.get(key);
          if (now === t) continue;
          if (now !== undefined) tiers[now] = tiers[now].filter((w) => strip(w) !== key);
          tiers[t].push(word);
          where.set(key, t);
          if (t > 0 && !keep.includes(key)) gone.add(key);
        }
      });
      tiers.forEach((list, i) => (lists[i] = list.join(',')));
      if (gone.size && window.EASY?.[letter]) {
        window.EASY[letter][at] = (window.EASY[letter][at] ?? '').split(',').filter((w) => w && !gone.has(strip(w))).join(',');
      }
    }
  }
})();
