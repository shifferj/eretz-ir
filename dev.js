// Developer mode. Opens only with ?dev=shifer90 in the address (then it stays for this tab); without it this file does nothing at all.
// Nothing played in this mode is counted in the player's statistics, and nothing is sent to the sheet.
(() => {
  const FLAG = 'eretz-ir-dev';
  const SHORT = 'eretz-ir-dev-short';
  try {
    if (new URLSearchParams(location.search).get('dev') === 'shifer90') sessionStorage.setItem(FLAG, '1');
    if (sessionStorage.getItem(FLAG) !== '1') return;
  } catch { return; }

  window.DEV = { seconds: sessionStorage.getItem(SHORT) === '1' ? 10 : 0 };

  // ---- nothing is recorded or sent ----
  const noop = (fn) => (...args) => (window.DEV ? undefined : fn(...args));
  if (window.Profile) {
    window.Profile.addRound = noop(window.Profile.addRound);
    window.Profile.endGame = noop(window.Profile.endGame);
  }
  if (window.Unknown?.add) window.Unknown.add = noop(window.Unknown.add);
  const realFetch = window.fetch.bind(window);
  window.fetch = (url, options) =>
    /script\.google\.com/.test(String(url)) && String(options?.method || 'GET').toUpperCase() === 'POST'
      ? Promise.reject(new Error('developer mode: nothing is sent'))
      : realFetch(url, options);

  // ---- helpers ----
  const $ = (selector) => document.querySelector(selector);
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const shownScreen = () => [...document.querySelectorAll('.screen')].find((screen) => !screen.hidden)?.id;

  // a word for this letter and category, from the game's own list (easy words first)
  function wordFor(letter, category) {
    const tiers = window.WORDS?.[letter]?.[category];
    if (!tiers) return '';
    for (const list of tiers) {
      const words = String(list || '').split(',').map((w) => w.trim()).filter((w) => w && w.startsWith(letter));
      if (words.length) return words[Math.floor(Math.random() * words.length)];
    }
    return '';
  }
  function fill() {
    const letter = $('#round .badge').textContent;
    const picked = window.Picked.list();
    document.querySelectorAll('#round .answers input').forEach((input, i) => {
      const word = wordFor(letter, picked[i]);
      if (!word) return;
      input.value = word;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  // a letter that has a word in every chosen category, if there is one
  function letterFor(picked) {
    const letters = Object.keys(window.WORDS || {}).sort(() => Math.random() - 0.5);
    return letters.find((letter) => picked.every((category) => wordFor(letter, category))) || letters[0] || 'א';
  }

  // ---- jumps ----
  async function toWheel() {
    window.Match.start();
    await wait(200);
    window.Match.toWheel();
  }
  async function toRound() {
    window.Match.start();
    await wait(200);
    $('#wheel .chosen').textContent = letterFor(window.Picked.list());
    $('#wheel .go').click();
    await wait(700);
  }
  async function toResults() {
    await toRound();
    fill();
    $('#round .again').click();
  }
  async function toBonus() {
    await toRound();
    fill();
    $('#round .done').click();
  }
  async function toEnd() {
    window.Match.start();
    await wait(200);
    window.Match.next(60, 10);
    await wait(200);
    window.Match.next(60, 10); // round 3
    await wait(700);
    $('#wheel .chosen').textContent = letterFor(window.Picked.list());
    $('#wheel .go').click();
    await wait(700);
    fill();
    $('#round .again').click();
  }

  // ---- the button and the menu ----
  const style = document.createElement('style');
  style.textContent = `
    #devBtn { position: fixed; left: 44px; top: 9px; z-index: 900; width: 26px; height: 26px; border: 0; border-radius: 50%; background: rgba(20,19,26,.75); color: #fff; font-size: 13px; line-height: 1; padding: 0; opacity: .55; cursor: pointer; }
    #devMenu { position: fixed; left: 8px; top: 36px; z-index: 900; width: min(300px, calc(100vw - 16px)); max-height: 70vh; overflow-y: auto; padding: 10px; border-radius: 14px; background: #14131A; color: #fff; font: 500 14px/1.3 Rubik, Arial, sans-serif; box-shadow: 0 8px 30px rgba(0,0,0,.5); direction: rtl; }
    #devMenu[hidden] { display: none; }
    body:has(#open:not([hidden])) #devBtn { top: 47px; }
    @media (min-width: 700px) and (min-height: 560px) { body:has(#open:not([hidden])) #devBtn { top: calc(max(24px, (100dvh - var(--frame-h)) / 2) + 47px); } }
    /* on a wide screen both sit inside the phone frame, at its upper left */
    @media (min-width: 700px) and (min-height: 560px) {
      #devBtn { left: calc(50% - 215px + 48px); top: calc(max(24px, (100dvh - var(--frame-h)) / 2) + 13px); }
      #devMenu { left: calc(50% - 215px + 10px); top: calc(max(24px, (100dvh - var(--frame-h)) / 2) + 40px); bottom: auto; width: min(300px, 410px); }
    }
    #devMenu h4 { margin: 10px 0 6px; font-size: 13px; color: #9C9BAA; }
    #devMenu h4:first-child { margin-top: 0; }
    #devMenu button { margin: 0 0 6px 6px; padding: 7px 10px; border: 0; border-radius: 9px; background: #2B2A36; color: #fff; font: inherit; cursor: pointer; }
    #devMenu button.on { background: #22E06B; color: #14131A; font-weight: 700; }
  `;
  document.head.append(style);

  const button = document.createElement('button');
  button.id = 'devBtn';
  button.type = 'button';
  button.textContent = '🛠';
  button.setAttribute('aria-label', 'מצב מפתח');
  const menu = document.createElement('div');
  menu.id = 'devMenu';
  menu.hidden = true;
  document.body.append(button, menu);

  // every result sound: the shared ones, and those of each character's card (rivals.js, sounds)
  function sounds() {
    const list = [['תופים', 'sounds/sfx/drumroll.mp3'], ['שחקן מנצח', 'sounds/sfx/player-win.mp3'], ['שחקן מפסיד', 'sounds/sfx/player-lose.mp3']];
    const names = { win: 'ניצחון שלו', lose: 'הפסד שלו', even: 'תיקו' };
    for (const card of Object.values(window.Rivals.cards)) {
      for (const [kind, label] of Object.entries(names)) if (card.sounds?.[kind]) list.push([`${card.name}: ${label}`, card.sounds[kind]]);
    }
    return list;
  }

  function render() {
    const cards = Object.values(window.Rivals.cards);
    const now = window.Rivals.current().id;
    menu.innerHTML = `
      <h4>קליפי פתיחה</h4>
      ${cards.filter((c) => c.unlockClip).map((c) => `<button data-clip="${c.id}">🎬 ${c.name}</button>`).join('') || '<p>אין</p>'}
      <h4>קפיצה למסך</h4>
      <button data-go="wheel">גלגל</button><button data-go="round">סיבוב</button><button data-go="results">תוצאות</button><button data-go="bonus">בונוס</button><button data-go="end">סוף משחק</button>
      <h4>יריב (גם אם לא נפתח)</h4>
      ${cards.map((c) => `<button data-rival="${c.id}" class="${c.id === now ? 'on' : ''}">${c.name}</button>`).join('')}
      <h4>צלילים (גם כשהשתקה דולקת)</h4>
      ${sounds().map(([label, url]) => `<button data-sfx="${url}">🔈 ${label}</button>`).join('')}
      <h4>עזרים</h4>
      <button data-act="fill">מלא שדות במילים</button>
      <button data-act="short" class="${window.DEV.seconds ? 'on' : ''}">שעון 10 שניות</button>
      <h4>מכשיר</h4>
      <button data-act="reset">איפוס לשחקן חדש</button>
      <button data-act="exit">יציאה ממצב מפתח</button>`;
  }

  button.addEventListener('click', () => {
    if (menu.hidden) render();
    menu.hidden = !menu.hidden;
  });
  menu.addEventListener('click', async (event) => {
    const target = event.target.closest('button');
    if (!target) return;
    const { clip, go, rival, act, sfx } = target.dataset;
    if (sfx) { window.Sfx.stop(); window.Sfx.play(sfx, { force: true }); return; }
    if (clip) {
      menu.hidden = true;
      // "straight to the game" starts a match against the character of the clip (nothing is saved, and she stays locked)
      const go = () => { window.Rivals.preview(clip); window.Match.start(); };
      const unlock = window.Rivals.cards[clip].unlockClip;
      if (window.Results.hasClip(unlock)) window.Results.playSong(unlock, go);
      else { window.alert('קבצי השיר עדיין לא קיימים, מתחילים ישר משחק'); go(); }
    } else if (go) {
      menu.hidden = true;
      const jumps = { wheel: toWheel, round: toRound, results: toResults, bonus: toBonus, end: toEnd };
      await jumps[go]();
    } else if (rival) {
      window.Rivals.preview(rival);
      render();
    } else if (act === 'fill') {
      if (shownScreen() !== 'round') { target.textContent = 'רק במסך סיבוב'; return; }
      fill();
      menu.hidden = true;
    } else if (act === 'short') {
      window.DEV.seconds = window.DEV.seconds ? 0 : 10;
      sessionStorage.setItem(SHORT, window.DEV.seconds ? '1' : '0');
      render();
    } else if (act === 'reset') {
      if (!confirm('למחוק את כל מה ששמור במכשיר הזה ולהתחיל כשחקן חדש?')) return;
      Object.keys(localStorage).filter((key) => key.startsWith('eretz-ir-')).forEach((key) => localStorage.removeItem(key));
      Object.keys(sessionStorage).filter((key) => key.startsWith('eretz-ir-') && key !== FLAG && key !== SHORT).forEach((key) => sessionStorage.removeItem(key));
      location.href = `${location.pathname}?dev=shifer90`;
    } else if (act === 'exit') {
      sessionStorage.removeItem(FLAG);
      sessionStorage.removeItem(SHORT);
      location.href = location.pathname;
    }
  });
})();
