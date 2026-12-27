// A challenge to a friend (Guy, 25.12.2026). At the end of a match the player sends his best round: the letter, the score,
// the categories and the time, with a few words of his own. It all travels inside the link, no server.
// The friend opens the link, sees who invited him, and round 1 of his match is that very round. After it: who won, and a way to answer.
(() => {
  const SITE = 'https://eretzir.app/c/'; // always the full address (there is a site with a similar name)
  const LETTERS = 'אבגדהוזחטיכלמנסעפצקרשת';
  const TIMES = [70, 90, 120, 150, 180]; // pick.js
  const NAME_MAX = 20;
  const NOTE_MAX = 60;
  const DEFAULT_NOTE = 'בא לך סיבוב? 😄';

  // ---------- the link ----------
  // one line of text, no new lines, no tags and no "|" (the separator)
  const clean = (text, max) => [...String(text ?? '').replace(/[\u0000-\u001f<>|]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();
  const toCode = (text) => {
    let binary = '';
    new TextEncoder().encode(text).forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const fromCode = (code) => {
    const binary = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, (ch) => ch.charCodeAt(0)));
  };

  function pack({ letter, score, seconds, cats, name, note, avatar }) {
    const face = Number.isInteger(avatar) && avatar >= 0 && avatar < 100 ? avatar : '';
    return toCode([1, LETTERS.indexOf(letter), score, seconds, (cats || []).join('.'), face, clean(name, NAME_MAX), clean(note, NOTE_MAX)].join('|'));
  }

  // null for anything that is not a whole, sane challenge. isCat: is this a category a round can have
  function unpack(code, isCat) {
    try {
      if (typeof code !== 'string' || !code || code.length > 600 || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
      const [v, at, points, time, list, face, name = '', note = ''] = fromCode(code).split('|');
      const whole = (text) => (/^\d{1,4}$/.test(text) ? Number(text) : NaN);
      const letter = LETTERS[whole(at)];
      const score = whole(points);
      const seconds = whole(time);
      const cats = String(list).split('.').map(whole);
      if (v !== '1' || !letter || !(score >= 0 && score <= 999) || !TIMES.includes(seconds)) return null;
      if (cats.length < 3 || cats.length > 7 || new Set(cats).size !== cats.length || !cats.every((i) => Number.isInteger(i) && isCat(i))) return null;
      const c = { letter, score, seconds, cats, name: clean(name, NAME_MAX), note: clean(note, NOTE_MAX) };
      if (face !== '' && whole(face) < 100) c.avatar = whole(face);
      return c;
    } catch {
      return null;
    }
  }

  const link = (c) => `${SITE}?d=${pack(c)}`;
  // what the friend reads: the sender's own words, the score and the letter, the link
  const message = (c, url) => [clean(c.note, NOTE_MAX), `עשיתי ${c.score} באות ${c.letter}`, url].filter(Boolean).join('\n');
  // the round that is sent: the best one of the match
  const best = (rounds) => rounds.filter((r) => r && r.score > 0).sort((a, b) => b.score - a.score)[0] || null;
  // after the friend's round. The words fit a boy and a girl, and the game speaks to "you" in the plural
  function verdict(mine, theirs, name) {
    const who = name || 'החבר';
    if (mine > theirs) return { title: `ניצחתם את ${who}!`, reply: 'עקפתי אותך 😄' };
    if (mine < theirs) return { title: `הפעם ${who} לפניכם`, reply: 'הפעם ניצחת 😅 עוד סיבוב?' };
    return { title: `תיקו עם ${who}!`, reply: 'תיקו! 😄 עוד סיבוב?' };
  }

  // the words that go with the rival's video (Guy, 26.12.2026): the rival names the sender, and dares the one who gets it.
  // "I lost to Mia" fits a boy and a girl. outcome: the sender's match against this rival: won, lost, or anything else
  function videoText({ rival, she, name, outcome }, url) {
    const who = clean(name, NAME_MAX);
    const sure = she ? 'בטוחה מנצחת' : 'בטוח מנצח';
    const body = outcome === 'won' ? `${who ? `הפסדתי ל${who}` : 'הפעם הפסדתי'}. אבל אותך אני ${sure}!`
      : outcome === 'lost' ? `${who ? `ניצחתי את ${who}` : 'שוב ניצחתי'}. גם אותך אנצח.`
        : `אותך אני ${sure}! יש לך אומץ?`;
    return `${rival}: ${body}\n${url}`;
  }

  window.Challenge = { pack, unpack, link, message, best, verdict, videoText };
  if (typeof document === 'undefined' || !document.getElementById?.('invite')) return; // the tests stop here

  // ---------- the game ----------
  const results = document.getElementById('results');
  const inviteScreen = document.getElementById('invite');
  const card = results.querySelector('.dare');
  const isCat = (i) => Boolean(window.CATEGORIES?.[i]) && !window.Bonus?.isBonus(i);
  const myName = () => window.Profile?.me?.().name || '';
  const myAvatar = () => window.Profile?.me?.().avatar;

  let armed = null; // the friend's challenge, waiting for round 1 of the match that is about to start
  let playing = null; // the challenge whose round is being played, or whose result is on the screen
  const rounds = []; // this match, by round number: { letter, score, seconds, cats }
  const live = () => (playing && window.Match?.round() === 1 && !window.RoomPlay?.active && !window.Wheel?.quiet ? playing : null);

  // match.js asks before every round: the categories of the friend's round, or nothing
  function round(number) {
    playing = number === 1 ? armed : null;
    armed = null;
    card.hidden = true;
    return playing;
  }

  // every score of a round, also after an appeal: kept for sending, and compared with the friend's
  window.addEventListener('scoreLocked', ({ detail }) => {
    if (!detail.first && results.hidden) return; // a late answer after the player moved on
    if (detail.first && detail.round === 1) rounds.length = 0;
    const letter = document.querySelector('#wheel .chosen')?.textContent || '';
    rounds[detail.round] = { letter, score: detail.mine, seconds: live()?.seconds || window.Picked.seconds(), cats: [...window.Picked.list()] };
    drawCard();
  });

  function drawCard() {
    const dare = live();
    card.hidden = !dare;
    if (!dare) return;
    const mine = rounds[1].score;
    const said = verdict(mine, dare.score, dare.name);
    card.dataset.won = String(mine > dare.score);
    card.querySelector('.dare-title').textContent = said.title;
    card.querySelector('.me b').textContent = mine;
    card.querySelector('.him small').textContent = dare.name || 'החבר';
    card.querySelector('.him b').textContent = dare.score;
    card.querySelector('.dare-reply').textContent = dare.name ? `לשלוח ל${dare.name} תשובה` : 'לשלוח תשובה';
  }
  card.querySelector('.dare-reply').addEventListener('click', () => {
    const dare = live();
    if (dare) send(rounds[1], verdict(rounds[1].score, dare.score, dare.name).reply);
  });
  card.querySelector('.dare-more').addEventListener('click', () => { if (rounds[1]) send(rounds[1], DEFAULT_NOTE); });

  // the green button at the end of a match (results.js): false when there is no round to send
  function offer() {
    const round = best(rounds);
    if (!round || !LETTERS.includes(round.letter)) return false;
    send(round, DEFAULT_NOTE);
    return true;
  }

  // a few words of the sender's own, then WhatsApp. ✕, Esc or a tap outside closes it
  function send(round, note) {
    document.querySelector('.sharebox')?.remove();
    const box = document.createElement('div');
    box.className = 'sharebox darebox';
    box.innerHTML = `<div class="share-card" role="dialog" aria-modal="true" aria-label="אתגרו חבר">
      <button class="share-close" type="button" aria-label="סגירה">✕</button>
      <h2>מה לכתוב לחבר?</h2>
      <textarea class="dare-note" rows="2" maxlength="${NOTE_MAX}" aria-label="כמה מילים לחבר"></textarea>
      <p class="dare-auto"></p>
      <button class="share-wa" type="button">שליחה בוואטסאפ</button>
      <button class="share-copy" type="button">העתקת ההודעה</button>
      <p class="share-msg" role="status"></p></div>`;
    const inside = box.querySelector('.share-card');
    const field = inside.querySelector('.dare-note');
    field.value = note;
    inside.querySelector('.dare-auto').textContent = `נוסיף לבד: ${round.score} נקודות באות ${round.letter}, והקישור`;
    const opener = document.activeElement;
    const close = () => { document.removeEventListener('keydown', keys, true); box.remove(); opener?.focus?.({ preventScroll: true }); };
    const keys = (event) => { if (event.key === 'Escape') { event.preventDefault(); close(); } };
    const text = () => {
      const c = { ...round, name: myName(), avatar: myAvatar(), note: field.value };
      return message(c, link(c));
    };
    box.addEventListener('pointerdown', (event) => { if (event.target === box) close(); });
    inside.querySelector('.share-close').addEventListener('click', close);
    inside.querySelector('.share-wa').addEventListener('click', () => {
      const touch = matchMedia('(pointer: coarse)').matches;
      window.open(`${touch ? 'https://wa.me/?text=' : 'https://web.whatsapp.com/send?text='}${encodeURIComponent(text())}`, '_blank', 'noopener');
    });
    inside.querySelector('.share-copy').addEventListener('click', async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(text()); ok = true; } catch {
        const area = document.createElement('textarea'); // an old browser, or no permission: the old way
        area.value = text(); area.style.cssText = 'position:fixed;opacity:0';
        document.body.append(area); area.select();
        try { ok = document.execCommand('copy'); } catch {}
        area.remove();
      }
      inside.querySelector('.share-msg').textContent = ok ? 'ההודעה הועתקה ✓' : 'לא הצלחנו להעתיק';
    });
    document.addEventListener('keydown', keys, true);
    document.body.append(box);
    field.focus({ preventScroll: true });
    field.select();
  }

  // ---------- the friend opens the link ----------
  const SEEN_KEY = 'eretz-ir-dare-seen'; // once he started to play it, a reload of the same tab does not invite again
  function invite() {
    const code = new URLSearchParams(location.search).get('c');
    const dare = unpack(code, isCat);
    if (!dare) return;
    try {
      if (sessionStorage.getItem(SEEN_KEY) === code) return;
    } catch {}
    const face = inviteScreen.querySelector('.face');
    face.replaceChildren();
    if (Number.isInteger(dare.avatar)) {
      const img = document.createElement('img');
      img.alt = '';
      img.onerror = () => img.remove();
      img.src = `characters/avatars/avatar-${String(dare.avatar + 1).padStart(2, '0')}.webp`;
      face.append(img);
    }
    inviteScreen.querySelector('h1').textContent = dare.name ? `הזמנה מ${dare.name}` : 'הזמנה מחבר';
    const say = inviteScreen.querySelector('.say');
    say.textContent = dare.note;
    say.hidden = !dare.note;
    inviteScreen.querySelector('.letter').textContent = dare.letter;
    inviteScreen.querySelector('.whose').textContent = dare.name ? `הניקוד של ${dare.name}` : 'הניקוד של החבר';
    inviteScreen.querySelector('.num').textContent = dare.score;
    inviteScreen.querySelector('.in').textContent = `באות ${dare.letter}`;
    inviteScreen.querySelector('.go').onclick = () => {
      armed = dare;
      try { sessionStorage.setItem(SEEN_KEY, code); } catch {}
      window.Match.start();
    };
    show('invite');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', invite);
  else invite();

  // the link that goes with the rival's video: the best round of this match as a challenge, or nothing when there is none
  function url() {
    const round = best(rounds);
    return round && LETTERS.includes(round.letter) ? link({ ...round, name: myName(), avatar: myAvatar(), note: DEFAULT_NOTE }) : '';
  }

  Object.assign(window.Challenge, { round, offer, url, letter: () => live()?.letter || '', seconds: () => live()?.seconds || 0 });
})();
