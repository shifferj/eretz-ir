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

  // the answer may be slow (a cold start of the sheet's script, the AI): the server goes on and saves it even after we stopped waiting,
  // so a second try a moment later is usually answered at once from the sheet
  // The judge thinks before it answers (measured 24.12.2026, on the live sheet): one new word takes about 3 seconds, two about 5, ten together 13.6.
  // So one request waits longer than before (it was 6.5 seconds, which a slow answer missed), and the words of one screen go in small
  // requests side by side, so many new words take about as long as four.
  const TRY = 12000; // longest one request is waited for, in ms
  const PER_REQUEST = 4; // words in one request at most
  const RETRY_AFTER = 400; // a pause before the one more try, in ms
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // the words of one results screen go together, in one request
  let waiting = [];
  let timer = 0;
  function send() {
    const all = waiting;
    waiting = [];
    timer = 0;
    for (let i = 0; i < all.length; i += PER_REQUEST) post(all.slice(i, i + PER_REQUEST));
  }
  function post(batch) {
    fetch(ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ type: 'judge', words: batch.map(({ letter, category, word }) => ({ letter, category, word })) }),
      signal: AbortSignal.timeout(TRY),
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
  // queue: a word nobody could check is kept (and later sent again) only when the player's own game asked, not when the later pass does
  const check = (word, category, queue) => {
    const id = `${category}|${word.trim()}`;
    if (!known.has(id)) {
      const single = undouble(word, category);
      const answer = single ? Promise.all([ask(word, category), ask(single, category)]).then((both) => {
        if (typeof both[0] !== 'number' && typeof both[1] === 'number') once.set(id, single);
        return best(both);
      }) : ask(word, category);
      known.set(id, answer);
      answer.then((found) => {
        if (found === null) { known.delete(id); if (queue) keep(word, category); } // no answer: may be asked again
        else if (kept().length) setTimeout(drain, 4000); // the judge is awake: the kept words may go now
      });
    }
    return known.get(id);
  };
  window.aiCheck = (word, category) => check(word, category, true);
  // one more try by itself when there is no answer; null only when there still is none
  const ask1 = (word, category) => new Promise((resolve) => {
    waiting.push({ letter: word.trim().charAt(0), category, word: word.trim(), done: (answer) => resolve(answer ? (answer.ok ? answer.rarity : answer.kind === 'none' ? 'none' : false) : null) });
    timer ||= setTimeout(send, 60);
  });
  const ask = async (word, category) => (await ask1(word, category)) ?? (await pause(RETRY_AFTER), ask1(word, category));
  window.aiCheck.on = true;

  // ---- a word nobody could check is not lost: it is sent to the judge again later, and the sheet keeps the answer for everyone ----
  const LATER = 'eretz-ir-unchecked'; // [category, word, tries]
  const MAX_KEPT = 30;
  const MAX_TRIES = 3;
  const kept = () => { try { const list = JSON.parse(localStorage.getItem(LATER)); return Array.isArray(list) ? list : []; } catch { return []; } };
  const store = (list) => { try { localStorage.setItem(LATER, JSON.stringify(list.slice(-MAX_KEPT))); } catch {} };
  const keep = (word, category) => {
    const list = kept();
    if (!list.some(([c, w]) => c === category && w === word.trim())) store([...list, [category, word.trim(), 0]]);
  };
  let draining = false;
  async function drain() {
    if (draining) return;
    draining = true;
    try {
      const list = kept();
      const now = list.slice(0, 6);
      const left = [];
      for (const [category, word, tries] of now) {
        if (typeof word !== 'string' || await check(word, category, false) !== null) continue; // answered: the sheet has it now
        if (tries + 1 < MAX_TRIES) left.push([category, word, tries + 1]);
      }
      store([...left, ...list.slice(6)]);
    } finally {
      draining = false;
    }
  }
  window.aiCheck.drain = drain;
  setTimeout(drain, 6000);

  // an objection asks the AI first, and Wikipedia only when the AI could not answer
  const wiki = window.checkWord;
  // Wikipedia not finding an article proves nothing (the article may simply not exist): that is "could not check", never a rejection
  window.checkWord = async (word, category) => {
    const answer = await window.aiCheck(word, category);
    if (answer !== null || !wiki) return answer;
    return (await wiki(word, category)) === true ? true : null;
  };

  // a second look at a word the judge turned down: the AI thinks again (not from its memory), and Wikipedia is asked too.
  // One yes is enough. null when neither could answer
  window.checkAgain = async (word, category) => {
    const single = undouble(word, category);
    return single ? best(await Promise.all([again(word, category), again(single, category)])) : again(word, category);
  };
  const again = async (word, category) => {
    const once = () => fetch(ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ type: 'judge', again: true, words: [{ letter: word.trim().charAt(0), category, word: word.trim() }] }),
      signal: AbortSignal.timeout(TRY),
    })
      .then((response) => response.json())
      .then(({ answers }) => { const a = answers?.[0]; return a ? (a.ok ? a.rarity : a.kind === 'none' ? 'none' : false) : null; })
      .catch(() => null);
    const ai = once().then((found) => found ?? pause(RETRY_AFTER).then(once)); // one more try by itself
    const [judge, page] = await Promise.all([ai, wiki ? Promise.resolve(wiki(word, category)).catch(() => null) : null]);
    return typeof judge === 'number' ? judge : page === true ? true : judge ?? null; // Wikipedia finding nothing is not an answer
  };
})();
