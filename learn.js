// The game learns: an answer the list does not know is checked by AI, through the owner's Google Sheet.
// What the AI approved is kept in the sheet and accepted for every player from then on.
// The AI key is kept in the sheet's script, never here. Only the word, its letter and category are sent.
(() => {
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbwvH1BoCngdKus73rhGYpeLJzXEm3yzzFaX5SU-Em-USLqzrMOVC5XgTlFEFIAQIkqFpw/exec';
  const KEY = 'eretz-ir-learned';
  let on = /(^|\.)(eretzir\.app|github\.io)$/.test(location.hostname); // the public site: its own domain, and the old address
  try {
    on ||= localStorage.getItem('eretz-ir-ai-test') === '1';
  } catch {}
  if (!ENDPOINT || !on) return;

  const key = (w) => String(w).replace(/[ךםןףץ]/g, (e) => 'כמנפצ'['ךםןףץ'.indexOf(e)]).replace(/[\s'"׳״’‘”“\-–־.]/g, '').replace(/יי/g, 'י').replace(/וו/g, 'ו');

  // approved words join the list, at their rarity: 1 common, 2 regular, 3 rare
  function teach(words) {
    for (const [letter, category, word, rarity] of words) {
      const lists = window.WORDS?.[letter]?.[window.CATEGORIES.indexOf(category)];
      if (!lists || typeof word !== 'string') continue;
      const at = Math.min(3, Math.max(1, rarity)) - 1;
      // a word whose tier came from the new word file (newwords.js): what the sheet approved wins, so it moves to the sheet's tier
      const fromFile = window.NEWWORD_KEYS?.has(`${letter}|${category}|${key(word)}`);
      if (fromFile) {
        for (let i = 0; i < 3; i++) lists[i] = lists[i].split(',').filter((w) => w && key(w) !== key(word)).join(',');
      } else if (lists.some((list) => list.split(',').includes(word))) continue;
      lists[at] = lists[at] ? `${lists[at]},${word}` : word;
    }
  }
  // what was learned before, at once; the newest list from the sheet, in the background
  try {
    teach(JSON.parse(localStorage.getItem(KEY)) ?? []);
  } catch {}
  fetch(`${ENDPOINT}?type=learned`, { signal: AbortSignal.timeout(8000) })
    .then((response) => response.json())
    .then(({ words }) => {
      if (!Array.isArray(words)) return;
      teach(words);
      try {
        localStorage.setItem(KEY, JSON.stringify(words.slice(-3000)));
      } catch {}
    })
    .catch(() => {});

  // the words of one results screen go together, in one request
  let waiting = [];
  let timer = 0;
  function send() {
    const batch = waiting;
    waiting = [];
    timer = 0;
    fetch(ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ type: 'judge', words: batch.map(({ letter, category, word }) => ({ letter, category, word })) }),
      signal: AbortSignal.timeout(7500),
    })
      .then((response) => response.json())
      .then(({ answers }) => batch.forEach((ask, i) => ask.done(answers?.[i] ?? null)))
      .catch(() => batch.forEach((ask) => ask.done(null)));
  }

  // rarity 1 to 3 when it fits, false when it is a real word of another category, 'none' when the judge said it does not exist,
  // null when the AI could not answer (an old answer without a kind counts as another category)
  // the letter is already in the row, so typing the whole word doubles it ("לליאור רז"): both ways are asked, together,
  // and one yes is enough. A word that really starts with a double letter ("ממתק") is approved as it was written
  // never in the bonus "דאבל": there the doubled letter is the point, the word is checked and shown exactly as written
  const undouble = (word, category) => { const w = word.trim(); return category !== 'דאבל' && w.length > 2 && w[0] === w[1] ? w.slice(1) : ''; };
  const once = new Map(); // the words that were approved only without the doubled letter: the results show them that way
  window.typedOnce = (word, category) => once.get(`${category}|${word.trim()}`);
  const best = ([asTyped, single]) => (typeof asTyped === 'number' ? asTyped : typeof single === 'number' ? single
    : asTyped === null || single === null ? null : asTyped === false || single === false ? false : 'none');
  // one question for each word: the round asks as soon as it ends, and the results get the same answer without waiting again
  const known = new Map();
  window.aiCheck = (word, category) => {
    const id = `${category}|${word.trim()}`;
    if (!known.has(id)) {
      const single = undouble(word, category);
      const answer = single ? Promise.all([ask(word, category), ask(single, category)]).then((both) => {
        if (typeof both[0] !== 'number' && typeof both[1] === 'number') once.set(id, single);
        return best(both);
      }) : ask(word, category);
      known.set(id, answer);
      answer.then((found) => { if (found === null) known.delete(id); }); // no answer: may be asked again
    }
    return known.get(id);
  };
  const ask = (word, category) => new Promise((resolve) => {
    waiting.push({ letter: word.trim().charAt(0), category, word: word.trim(), done: (answer) => resolve(answer ? (answer.ok ? answer.rarity : answer.kind === 'none' ? 'none' : false) : null) });
    timer ||= setTimeout(send, 60);
  });
  window.aiCheck.on = true;

  // an objection asks the AI first, and Wikipedia only when the AI could not answer
  const wiki = window.checkWord;
  window.checkWord = async (word, category) => {
    const answer = await window.aiCheck(word, category);
    return answer === null && wiki ? wiki(word, category) : answer;
  };

  // a second look at a word the judge turned down: the AI thinks again (not from its memory), and Wikipedia is asked too.
  // One yes is enough. null when neither could answer
  window.checkAgain = async (word, category) => {
    const single = undouble(word, category);
    return single ? best(await Promise.all([again(word, category), again(single, category)])) : again(word, category);
  };
  const again = async (word, category) => {
    const ai = fetch(ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ type: 'judge', again: true, words: [{ letter: word.trim().charAt(0), category, word: word.trim() }] }),
      signal: AbortSignal.timeout(7500),
    })
      .then((response) => response.json())
      .then(({ answers }) => { const a = answers?.[0]; return a ? (a.ok ? a.rarity : a.kind === 'none' ? 'none' : false) : null; })
      .catch(() => null);
    const [judge, page] = await Promise.all([ai, wiki ? Promise.resolve(wiki(word, category)).catch(() => null) : null]);
    return typeof judge === 'number' ? judge : page === true ? true : judge ?? page;
  };
})();
