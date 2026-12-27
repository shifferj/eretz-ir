// The player's profile: name, avatar, the "Eretz Ir index" (1 to 100), status, level and the numbers behind them.
// Stage 1 keeps everything on this device. Saving to Firebase and the secret code come next (multiplayers.md).
(() => {
  const KEY = 'eretz-ir-me';
  const WINDOW = 20; // the index looks at the last 20 games
  const CALIBRATION = 5; // until then it says "calibrating"

  // ---------- the numbers (pure, also run in tests) ----------

  const clamp = (n, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));

  // one round as the results saw it, after every check and appeal
  // rows: [{ word, valid, tier (1-3, 0 when not valid), second (when it was written, or null), hinted, hintLetters, points }]
  function roundStats(rows, roundPoints) {
    const written = rows.filter((r) => r.word);
    const valid = rows.filter((r) => r.valid);
    const seconds = valid.map((r) => r.second).filter((s) => Number.isFinite(s)).sort((a, b) => a - b);
    // seconds between one correct answer and the next: 5 or less is fast
    const gaps = seconds.map((s, i) => s - (i ? seconds[i - 1] : 0));
    return {
      cells: rows.length,
      filled: written.length,
      valid: valid.length,
      tierPoints: valid.reduce((sum, r) => sum + [0, 10, 15, 20][r.tier || 1], 0),
      rare: valid.filter((r) => r.tier === 3).length,
      // the time it took, per correct answer: the last correct one, divided by how many
      busy: seconds.length ? seconds[seconds.length - 1] : 0,
      timed: seconds.length,
      fast: gaps.filter((g) => g <= 5).length,
      hints: rows.filter((r) => r.hinted).length,
      hintLetters: rows.reduce((sum, r) => sum + (r.hinted ? Math.max(1, (r.hintLetters || 2) - 1) : 0), 0),
      perfect: rows.length > 0 && valid.length === rows.length && !rows.some((r) => r.hinted),
      typos: rows.filter((r) => r.typo).length,
      time: Math.max(0, ...rows.map((r) => (Number.isFinite(r.second) ? r.second : 0))), // the last answer of the round
      points: Math.max(0, roundPoints || 0),
      room: false,
    };
  }

  // a game is its rounds added up
  function gameStats(rounds, extra = {}) {
    const sum = (k) => rounds.reduce((s, r) => s + (r[k] || 0), 0);
    return {
      at: extra.at ?? Date.now(),
      won: Boolean(extra.won),
      room: Boolean(extra.room),
      cells: sum('cells'), filled: sum('filled'), valid: sum('valid'), tierPoints: sum('tierPoints'), rare: sum('rare'),
      busy: sum('busy'), timed: sum('timed'), fast: sum('fast'), hints: sum('hints'), hintLetters: sum('hintLetters'),
      perfect: rounds.filter((r) => r.perfect).length, points: sum('points'), typos: sum('typos'), time: sum('time'),
    };
  }

  // the six parts of the index, each 0 to 100, over the last games
  function parts(games, gamesPlayed) {
    const last = games.slice(-WINDOW);
    const sum = (k) => last.reduce((s, g) => s + (g[k] || 0), 0);
    const cells = sum('cells');
    const filled = sum('filled');
    const valid = sum('valid');
    const perAnswer = sum('timed') ? sum('busy') / sum('timed') : 30;
    // in a room there are no hints, so a room game counts as fully independent
    const hintCells = last.reduce((s, g) => s + (g.room ? 0 : g.hints + 0.5 * Math.max(0, g.hintLetters - g.hints)), 0);
    return {
      accuracy: filled ? (100 * valid) / filled : 0,
      speed: clamp(((30 - perAnswer) / 25) * 100), // 5 seconds an answer or less is 100, 30 or more is 0
      rarity: valid ? clamp(((sum('tierPoints') / valid - 10) / 10) * 100) : 0, // all common 0, all rare 100
      fill: cells ? (100 * filled) / cells : 0,
      independence: cells ? clamp(100 - (100 * hintCells) / (cells * 0.3)) : 0, // nothing to show before the first game // hints in 30% of the cells is 0
      experience: clamp((100 * Math.log(1 + gamesPlayed)) / Math.log(101)), // 100 games is full
    };
  }

  const WEIGHTS = { accuracy: 0.25, speed: 0.2, rarity: 0.2, fill: 0.15, independence: 0.1, experience: 0.1 };
  const PART_NAMES = {
    accuracy: ['🎯', 'דיוק'], speed: ['⚡', 'מהירות'], rarity: ['💎', 'נדירות'],
    fill: ['📋', 'מילוי'], independence: ['🧠', 'עצמאות'], experience: ['🗓️', 'ניסיון'],
  };
  const TIPS = {
    accuracy: 'בדקו שהמילה באמת מתאימה לקטגוריה לפני שאתם ממשיכים.',
    speed: 'תתחילו מהקטגוריה הכי קלה לכם, ותחזרו לקשות בסוף.',
    rarity: 'מילה נדירה שווה 20 במקום 10. נסו מילה שפחות אנשים יחשבו עליה.',
    fill: 'נסו לא להשאיר משבצות ריקות, גם מילה שכיחה עדיפה על ריק.',
    independence: 'כל רמז מוריד מהמדד. נסו עוד כמה שניות לבד לפני שאתם לוקחים רמז.',
    experience: 'עוד משחקים, והמדד יתייצב.',
  };

  function index(games, gamesPlayed) {
    const p = parts(games, gamesPlayed);
    const score = Object.entries(WEIGHTS).reduce((s, [k, w]) => s + w * p[k], 0);
    return { value: Math.round(clamp(score, 1, 100)), parts: p, calibrating: gamesPlayed < CALIBRATION };
  }

  const STATUSES = [
    [95, '👑', 'אגדת ארץ עיר'], [88, '🌍', 'אטלס'], [80, '🏛️', 'שגריר'], [70, '⚓', 'קפטן'], [60, '🗺️', 'מגלה ארצות'],
    [50, '🔭', 'חוקר'], [35, '🧭', 'נווט'], [20, '🎒', 'תרמילאי'], [1, '🌱', 'מתחיל'],
  ];
  const statusOf = (value) => STATUSES.find(([from]) => value >= from);

  // the status moves up at once, and down only after 3 games in a row at least 5 under its line
  // everyone starts at the bottom and climbs one status per game at most; down only after 3 weak games in a row
  function nextStatus(current, value, lowStreak) {
    const reached = statusOf(value);
    const bottom = STATUSES[STATUSES.length - 1][0];
    if (!current) return { status: bottom, lowStreak: 0 };
    if (reached[0] > current) {
      const at = STATUSES.findIndex(([from]) => from === current);
      return { status: at > 0 ? STATUSES[at - 1][0] : current, lowStreak: 0 };
    }
    if (reached[0] === current) return { status: current, lowStreak: 0 };
    const low = value <= current - 5 ? lowStreak + 1 : 0;
    return low >= 3 ? { status: reached[0], lowStreak: 0 } : { status: current, lowStreak: low };
  }

  // journey points: quality and help, not hours
  function gameXp(g) {
    return Math.round(g.points / 4 + 5 * g.rare + 2 * g.fast + 10 * g.perfect + 5); // a strong game is about 230, a weak one about 15
  }
  // level 2 at 100 points, each level 12% more than the one before, no last level
  function levelOf(xp) {
    let level = 1;
    let need = 100;
    let left = xp;
    while (left >= need) {
      left -= need;
      level += 1;
      need *= 1.12;
    }
    return { level, into: left, need: Math.round(need) };
  }

  // categories that were meant to open with the status. Nothing locks a category, and the screen no longer says so (Guy, 25.12.2026)
  const UNLOCKS = [[35, 'צבע'], [50, 'משקה'], [60, 'ענף ספורט'], [70, 'מקום בטבע'], [80, 'סרט או סדרה']];

  // a name of one's own: up to 12 characters, no digits, no links
  function checkName(name) {
    const clean = String(name || '').trim().replace(/\s+/g, ' ');
    if (!clean) return { ok: false, why: 'כתבו שם' };
    if (clean.length > 12) return { ok: false, why: 'עד 12 תווים' };
    if (/[0-9٠-٩]/.test(clean)) return { ok: false, why: 'בלי מספרים' };
    if (/https?:|www\.|\.(com|co|il|net|org)\b|@/i.test(clean)) return { ok: false, why: 'בלי קישורים' };
    return { ok: true, name: clean };
  }

  const core = { roundStats, gameStats, parts, index, statusOf, nextStatus, gameXp, levelOf, checkName, UNLOCKS, STATUSES };
  if (typeof module !== 'undefined') module.exports = core;
  if (typeof document === 'undefined') return;

  // ---------- this device ----------

  const AVATARS = 12;
  const PHOTO = -1; // the avatar number of a photo the player uploaded
  const COLORS = ['#22E06B', '#FFC400', '#D6D0F5', '#FF8A5B', '#5BC0FF', '#FF6FB5', '#A8FBC7', '#FFE995', '#B9A8FF', '#7CE0D6', '#FFB4A2', '#C6F06B'];
  const blank = () => ({
    name: '', avatar: Math.floor(Math.random() * AVATARS), created: Date.now(),
    games: [], played: 0, xp: 0, status: 0, lowStreak: 0, unlocked: [],
    totals: { wins: 0, valid: 0, rare: 0, perfect: 0, seconds: 0 }, helped: { feedbackDay: '' },
  });
  let me = blank();
  try {
    me = { ...me, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {}
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(me));
    } catch {}
    window.Account?.changed(); // the kept player follows (account.js)
  };

  let rounds = [];
  function addRound(rows, roundPoints, letter) {
    const r = roundStats(rows, roundPoints);
    rounds.push(r);
    // how each letter goes for you: points per category, over all the rounds with it
    if (letter) {
      me.letters = me.letters || {};
      const l = (me.letters[letter] = me.letters[letter] || { rounds: 0, cells: 0, points: 0 });
      l.rounds += 1;
      l.cells += r.cells;
      l.points += r.points;
      save();
    }
  }
  // a game ended: it joins the last 20, and the index, status, level and categories follow
  // the games before the rivals were split were all against Liam
  function versus() {
    if (!me.vs) me.vs = { liam: { won: me.totals.wins || 0, lost: Math.max(0, me.played - (me.totals.wins || 0)) } };
    return me.vs;
  }
  function endGame(extra = {}) {
    if (!rounds.length) return;
    versus(); // before this game is counted
    const g = gameStats(rounds, extra);
    rounds = [];
    me.games = [...me.games, g].slice(-WINDOW);
    me.played += 1;
    me.lastPlayed = Date.now();
    me.xp += gameXp(g);
    me.totals.wins += g.won ? 1 : 0;
    // wins and losses against each rival (rivals.js); a tie counts as a game not won, as before
    const vs = versus();
    const against = (vs[extra.rival || 'liam'] = vs[extra.rival || 'liam'] || { won: 0, lost: 0 });
    against[g.won ? 'won' : 'lost'] += 1;
    // records: best score, and wins in a row against Liam
    me.best = Math.max(me.best || 0, g.points || 0);
    me.streak = g.won ? (me.streak || 0) + 1 : 0;
    me.bestStreak = Math.max(me.bestStreak || 0, me.streak);
    me.totals.valid += g.valid;
    me.totals.rare += g.rare;
    me.totals.perfect += g.perfect;
    me.totals.seconds = (me.totals.seconds || 0) + g.time;
    me.totals.answers = (me.totals.answers || 0) + g.filled;
    me.totals.typos = (me.totals.typos || 0) + g.typos;
    me.totals.hints = (me.totals.hints || 0) + g.hints;
    const now = index(me.games, me.played);
    const before = me.status;
    Object.assign(me, nextStatus(me.status, now.value, me.lowStreak));
    if (before && me.status > before) me.news = { up: me.status }; // shown once, on the scores page
    UNLOCKS.forEach(([from, name]) => me.status >= from && !me.unlocked.includes(name) && me.unlocked.push(name));
    save();
  }
  // help counts too: feedback once a day
  function helped(kind) {
    const day = new Date().toISOString().slice(0, 10);
    if (kind === 'feedback' && me.helped.feedbackDay !== day) {
      me.helped.feedbackDay = day;
      me.xp += 30;
      save();
    }
  }

  // ---------- the card ----------

  const screen = document.querySelector('#me');
  const avatarHtml = (i, size = '') => me.photo && i === PHOTO
    ? `<span class="avatar ${size}" style="--c:#fff"><img src="${me.photo}" alt=""></span>`
    :
    `<span class="avatar ${size}" style="--c:${COLORS[i % COLORS.length]}"><img src="characters/avatars/avatar-${String(i + 1).padStart(2, '0')}.webp" alt="" onerror="this.remove()"><b>${(me.name || '?').charAt(0)}</b></span>`;

  // the chosen avatar, big at the top, before the first game (later the card shows it)
  function drawChosen() {
    const box = screen.querySelector('.chosen');
    box.hidden = Boolean(me.played);
    const typed = screen.querySelector('.namebox input')?.value.trim();
    box.innerHTML = `${avatarHtml(me.avatar, 'xl')}<p>${typed || me.name || ''}</p>`;
  }
  // the strongest and the weakest letter, once there are two letters to compare
  function letterLine() {
    const played = Object.entries(me.letters || {}).filter(([, l]) => l.cells).map(([k, l]) => [k, l.points / l.cells]);
    if (played.length < 2) return '';
    played.sort((a, b) => b[1] - a[1]);
    const best = played[0][0];
    const worst = played[played.length - 1][0];
    return `<h3>🔤 אותיות</h3><ul class="tiles letters"><li><b>${best}</b><span>האות הכי חזקה שלכם</span></li><li><b>${worst}</b><span>האות הכי חלשה שלכם</span></li></ul>`;
  }
  // the ladder of statuses: what you passed, where you are, and what is next
  function ladder(value, mine) {
    const at = STATUSES.findIndex(([from]) => from === mine);
    const next = STATUSES[at - 1];
    const steps = STATUSES.map(([from, icon, name], i) => {
      const kind = i === at ? 'now' : i === at - 1 ? 'next' : i > at ? 'done' : '';
      const tail = kind === 'now' ? ' · אתם כאן' : '';
      return `<li class="${kind}"><em>${icon}</em><span>${name}${tail}</span><small>${from}</small></li>`;
    }).join('');
    const togo = !next
      ? '<p class="togo">הגעת לפסגה 👑</p>'
      : value >= next[0]
        ? `<p class="togo">המדד שלכם כבר מספיק! עוד משחק אחד ואתם ${next[2]} ${next[1]}</p>`
        : `<p class="togo">עוד ${next[0] - value} נקודות במדד ואתם ${next[2]} ${next[1]}</p>`;
    return `<h3>🏆 הדירוג שלכם</h3><div class="box"><ol class="ladder">${steps}</ol>${togo}</div>`;
  }
  const clock = (sec) => { const s = Math.round(sec || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  let editing = false;
  // what comes after saving, instead of a game (the friends room asks for a player first)
  let after = null;
  screen.querySelector('.editme').addEventListener('click', () => {
    editing = true;
    draw();
    screen.querySelector('.edit').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  const clipOf = (card) => card.unlockClip || card.replayClip;
  // a tap on a rival's row: a new match against him, straight to the letter wheel
  screen.querySelector('.card').addEventListener('click', (event) => {
    // the clip of a rival the player has beaten, to watch again (Guy, 27.12.2026)
    const watch = event.target.closest('.rclip');
    if (watch) {
      const beaten = window.Rivals.cards[watch.dataset.clip];
      window.Results.playSong({ ...clipOf(beaten), say: '' }, () => watch.focus({ preventScroll: true }), 'סגירה ✕');
      return;
    }
    const row = event.target.closest('.rival-row');
    if (!row || row.disabled || !window.Rivals?.use(row.dataset.rival)) return;
    screen.querySelector('.play-now').click();
  });
  function draw() {
    const card = screen.querySelector('.card');
    // before the first game: just you, and an invitation. No numbers yet.
    if (!me.played) {
      card.hidden = true;
      screen.querySelector('.play-now').textContent = after ? 'המשך להזמנה' : 'בואו נשחק כבר!!';
      screen.querySelector('.editme').hidden = true;
      screen.querySelector('.edit').hidden = false;
      drawChosen();
      return;
    }
    card.hidden = false;
    screen.querySelector('.play-now').textContent = after ? 'המשך להזמנה' : 'לגלגל את גלגל האותיות!';
    // after the first game the page is about your scores; the avatar and the name fold away under one button
    screen.querySelector('.editme').hidden = editing;
    screen.querySelector('.edit').hidden = !editing;
    drawChosen();
    const now = { ...index(me.games, me.played) };
    // a long break: after 14 days, one point a day, never below the line of the status under yours. One game brings it back.
    const away = me.lastPlayed ? Math.floor((Date.now() - me.lastPlayed) / 864e5) : 0;
    let missed = '';
    let held = me.status || now.value;
    if (away > 14) {
      const at = STATUSES.findIndex(([from]) => from === statusOf(held)[0]);
      const floor = (STATUSES[at + 1] || STATUSES[at])[0];
      const before = now.value;
      now.value = Math.max(Math.min(floor, before), before - (away - 14));
      if (now.value < held) held = statusOf(now.value)[0];
      if (before > now.value) missed = `<p class="missed">ליאם מתגעגע 😈 לא שיחקת ${away} יום, המדד ירד ב־${before - now.value}</p>`;
    }
    const status = statusOf(held);
    const lv = levelOf(me.xp);
    const wins = me.totals.wins || 0;
    // the rivals, one short row each, so 10 to 15 of them still fit: face, name, your wins : his, and a tap plays him again
    const rivalsBoxes = () => `<ul class="rivals-list">${Object.values(window.Rivals?.cards || {}).map((card) => {
      const v = versus()[card.id] || { won: 0, lost: 0 };
      const open = window.Rivals.isOpen(card.id);
      const before = window.Rivals.cards[card.unlockAfter];
      const clip = v.won > 0 && window.Results?.hasClip(clipOf(card));
      return `<li><button type="button" class="rival-row${open ? '' : ' locked'}" data-rival="${card.id}"${open ? '' : ' disabled'}
          aria-label="${open ? `לשחק מול ${card.name}. ניצחתם ${v.won}, ${card.name} ${window.Rivals.g(card, 'ניצח', 'ניצחה')} ${v.lost}` : `${card.name} ${window.Rivals.g(card, 'נעול', 'נעולה')}`}">
        <span class="avatar sm liam rival-${card.id}"><img src="${card.media.play.still}" alt=""></span>
        <span class="rname">${card.name}${open ? '' : `<small>${window.Rivals.g(card, 'נפתח', 'נפתחת')} אחרי ניצחון על ${before?.name || ''}</small>`}</span>
        ${open ? `<span class="rscore"><b class="w">${v.won}</b><i>:</i><b>${v.lost}</b></span><span class="rplay">▶</span>` : '<span class="rplay">🔒</span>'}
      </button>${clip ? `<button type="button" class="rclip" data-clip="${card.id}" aria-label="לראות שוב את ${clipOf(card).label}">🎬</button>` : ''}</li>`;
    }).join('')}</ul><p class="versus-note">הניצחונות שלכם : שלו. לחיצה על יריב פותחת משחק חדש מולו.</p>`;
    // just climbed: a big line at the top, once
    const up = me.news?.up ? statusOf(me.news.up) : null;
    if (me.news) {
      me.news = null;
      save();
    }
    card.innerHTML = `
      ${up ? `<p class="levelup">${up[1]} עלית לדרגת ${up[2]}!</p>` : ''}
      <div class="box top">
        <div class="who">${avatarHtml(me.avatar, 'lg')}<div><h2>${me.name || 'שחקן חדש'}</h2>
          <p class="status">${status[1]} ${status[2]}</p></div>
          <div class="score"><b>${now.value}</b><span>מדד ארץ עיר</span></div></div>
        <div class="level"><span>רמה ${lv.level}</span><i style="--p:${Math.round((100 * lv.into) / lv.need)}%"></i>
          <small>${Math.round(lv.into)} / ${lv.need} נקודות מסע</small></div>
        ${missed}
      </div>
      ${ladder(now.value, status[0])}
      <h3>😈 מול היריבים</h3>
      ${rivalsBoxes()}
      <h3>🎮 משחקים</h3>
      <ul class="tiles">
        <li class="wide"><div><b>${me.played}</b><span>משחקים</span></div><div><b>${wins}</b><span>ניצחונות</span></div><div><b>${Math.round((100 * wins) / me.played)}%</b><span>אחוז ניצחון</span></div></li>
        <li><b>${me.bestStreak || 0}</b><span>רצף ניצחונות שיא</span></li>
        <li><b>${me.best || 0}</b><span>שיא נקודות</span></li>
      </ul>
      <h3>⏱️ זמן ומילים</h3>
      <ul class="tiles">
        <li><b>${clock(me.totals.seconds / me.played)}</b><span>זמן ממוצע למשחק</span></li>
        <li><b>${me.totals.answers ? Math.round(me.totals.seconds / me.totals.answers) : 0} שנ׳</b><span>ממוצע לקטגוריה</span></li>
        <li><b>${me.totals.typos || 0}</b><span>שגיאות כתיב</span></li>
        <li><b>${me.totals.hints || 0}</b><span>רמזים</span></li>
      </ul>
      ${letterLine()}`;
  }

  // name and avatar, no sign-up
  const form = screen.querySelector('.edit');
  const nameBox = form.querySelector('.namebox input');
  const note = form.querySelector('.why');
  const picks = form.querySelector('.picks');
  picks.innerHTML = Array.from({ length: AVATARS }, (_, i) =>
    `<label><input type="radio" name="avatar" value="${i}"><span class="avatar" style="--c:${COLORS[i]}"><img src="characters/avatars/avatar-${String(i + 1).padStart(2, '0')}.webp" alt="" onerror="this.remove()"><b>${i + 1}</b></span></label>`).join('');
  // your own picture: cut to a square, made small (160 pixels, about 10KB) and kept on this device only
  const photoBox = form.querySelector('.photo .upload input');
  const photoPick = form.querySelector('.photo .avatar');
  const dropPhoto = form.querySelector('.photo .drop');
  function drawPhotoPick() {
    photoPick.innerHTML = me.photo ? `<img src="${me.photo}" alt="">` : '<b>+</b>';
    dropPhoto.hidden = !me.photo;
  }
  // the "+" circle opens the gallery too, while there is no photo yet
  form.querySelector('.photo .pick').addEventListener('click', (event) => {
    if (me.photo) return;
    event.preventDefault();
    photoBox.click();
  });
  // some phones reload the page while the gallery is open: come back to this screen, not to the start
  photoBox.addEventListener('click', () => {
    try {
      sessionStorage.setItem('eretz-ir-back-to-me', '1');
    } catch {}
  });
  photoBox.addEventListener('change', () => {
    try {
      sessionStorage.removeItem('eretz-ir-back-to-me');
    } catch {}
    const file = photoBox.files?.[0];
    photoBox.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 15e6) {
      note.textContent = 'התמונה גדולה מדי';
      return;
    }
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 160;
      canvas.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 160, 160);
      URL.revokeObjectURL(img.src);
      me.photo = canvas.toDataURL('image/webp', 0.8);
      if (!me.photo.startsWith('data:image/webp')) me.photo = canvas.toDataURL('image/jpeg', 0.8);
      me.avatar = PHOTO;
      me.shadow = false;
      save();
      drawPhotoPick();
      form.querySelector('input[name=avatar][value="-1"]').checked = true;
      note.textContent = 'התמונה נשמרה. היא נשמרת רק בטלפון שלכם.';
      draw();
    };
    img.onerror = () => {
      note.textContent = 'לא הצלחנו לפתוח את התמונה';
    };
    img.src = URL.createObjectURL(file);
  });
  dropPhoto.addEventListener('click', () => {
    me.photo = '';
    if (me.avatar === PHOTO) me.avatar = 0;
    save();
    drawPhotoPick();
    form.querySelector(`input[name=avatar][value="${me.avatar}"]`).checked = true;
    note.textContent = 'התמונה הוסרה.';
    draw();
  });

  function keep() {
    const checked = nameBox.value.trim() ? checkName(nameBox.value) : { ok: true, name: me.name };
    if (!checked.ok) {
      note.textContent = checked.why;
      return false;
    }
    me.name = checked.name;
    me.avatar = Number(form.querySelector('input[name=avatar]:checked')?.value ?? me.avatar);
    save();
    return true;
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (after && !nameBox.value.trim()) {
      note.textContent = 'כתבו איך יקראו לכם';
      nameBox.focus();
      return;
    }
    if (!keep()) return;
    if (after) {
      form.querySelector('.firstnote')?.setAttribute('hidden', '');
      const next = after;
      after = null;
      me.shadow = false;
      save();
      next();
      return;
    }
    if (!me.played) {
      document.querySelector('#homeBottom .play').click(); // a new player: into the game from the start
      return;
    }
    // a player who has played: a new match, straight to the letter wheel
    editing = false;
    if (window.Match.resume()) return; // a match that was left in the middle comes first
    window.Match.start();
    window.Match.toWheel();
  });
  nameBox.addEventListener('input', drawChosen);
  // a new avatar is kept at once, the card follows
  picks.addEventListener('change', () => {
    me.shadow = false;
    me.avatar = Number(form.querySelector('input[name=avatar]:checked')?.value ?? me.avatar);
    save();
    draw();
  });

  function open(options = {}) {
    after = typeof options.then === 'function' ? options.then : null;
    nameBox.value = me.name;
    note.textContent = '';
    drawPhotoPick();
    const pick = form.querySelector(`input[name=avatar][value="${me.avatar}"]`);
    if (pick) pick.checked = true;
    draw();
    // a line at the top, before choosing: why this screen came first
    let first = form.querySelector('.firstnote');
    if (!first) {
      first = document.createElement('p');
      first.className = 'firstnote';
      form.prepend(first);
    }
    first.hidden = !after;
    first.textContent = 'קודם בואו ניצור לכם שחקן 🙂';
    if (after) screen.querySelector('.play-now').textContent = 'המשך להזמנה';
    show('me');
    screen.querySelector('.scroll').scrollTop = 0;
  }
  document.querySelector('#homeBottom .mebtn')?.addEventListener('click', () => open());
  // the button at the bottom: save the name and the avatar, and straight into a game
  screen.querySelector('.play-now').addEventListener('click', () => form.requestSubmit());

  // feedback sent at the end of a match is help to the game
  document.querySelector('#results .feedback')?.addEventListener('submit', () => { // capture: before the form is cleared
    if (document.querySelector('#results .feedback textarea').value.trim()) helped('feedback');
  }, true);

  // sharing your own picture with friends in a room: off unless you tick it
  const shareBox = form.querySelector('.sharephoto');
  const drawShare = () => {
    if (!shareBox) return;
    shareBox.hidden = !me.photo;
    shareBox.querySelector('input').checked = Boolean(me.sharePhoto);
  };
  shareBox?.querySelector('input').addEventListener('change', (event) => {
    me.sharePhoto = event.target.checked;
    save();
  });
  new MutationObserver(drawShare).observe(photoPick, { childList: true });
  drawShare();

  window.Profile = { addRound, endGame, helped, open,
    // the rounds of a match that has not ended yet: kept and given back by match.js
    pending: () => rounds, restore: (list) => { rounds = list; },
    // the player that was kept by email comes to this phone (account.js). The photo of this phone stays
    replace: (data) => {
      const name = checkName(data.name || '');
      const photo = me.photo;
      me = { ...blank(), ...data, name: name.ok ? name.name : '' };
      delete me.photo;
      if (photo) me.photo = photo;
      me.avatar = Number.isInteger(me.avatar) && me.avatar < AVATARS && (me.avatar >= 0 || (me.avatar === PHOTO && photo)) ? me.avatar : 0;
      save();
      if (!screen.hidden) { nameBox.value = me.name; draw(); }
    },
    me: () => me, avatarHtml: () => avatarHtml(me.avatar), COLORS,
    // came in by a friend's link: a shadow until an avatar is picked
    setName: (name) => { me.name = name; me.shadow = true; save(); },
    setAvatar: (i) => { me.avatar = i; me.shadow = false; save(); },
    ...core,
  };
  try {
    if (sessionStorage.getItem('eretz-ir-back-to-me')) {
      sessionStorage.removeItem('eretz-ir-back-to-me');
      setTimeout(open, 0);
    }
  } catch {}
})();
