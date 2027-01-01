// Who comes in, from where, what they did and for how long (Guy, 1.1.2027). Anonymous: no name, no address, no place.
// Sent to the owner's Google Sheet (collect.gs, tab "visits"), which puts it in the daily report.
//   ?from=liam-fb   the post the link was in: a link of its own for every post
//   ?mine=1         this browser is the owner's (or a test): from now on it is not counted. ?mine=0 counts it again
// Loaded before stats.js on the game, and alone on the song pages (liam, danit). One visit goes on from a song page into the game.
(() => {
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbwvH1BoCngdKus73rhGYpeLJzXEm3yzzFaX5SU-Em-USLqzrMOVC5XgTlFEFIAQIkqFpw/exec';
  const MINE = 'eretz-ir-mine';
  const VISIT = 'eretz-ir-visit';
  const params = new URLSearchParams(location.search);
  const read = (store, key) => { try { return window[store].getItem(key); } catch { return null; } };
  const write = (store, key, value) => { try { window[store].setItem(key, value); } catch {} };

  if (params.get('mine') === '1' || params.get('mine') === '0') {
    const mine = params.get('mine') === '1';
    write('localStorage', MINE, mine ? '1' : '0');
    const note = document.createElement('p');
    note.setAttribute('role', 'status');
    note.style.cssText = 'position:fixed;z-index:2000;top:70px;left:16px;right:16px;margin:0 auto;max-width:360px;padding:14px;border-radius:16px;background:#22E06B;color:#14131A;text-align:center;font:700 18px/1.3 Rubik,Arial,sans-serif';
    note.textContent = mine ? 'מעולה, המכשיר הזה לא נספר יותר' : 'המכשיר הזה נספר שוב';
    document.body.append(note);
    setTimeout(() => note.remove(), 12000);
  }
  // the owner's browser, and a browser that a program drives
  window.notCounted = read('localStorage', MINE) === '1' || navigator.webdriver === true;

  if (!/(^|\.)(eretzir\.app|github\.io)$/.test(location.hostname)) return; // only the public site, as in stats.js
  if (window.notCounted || /bot|crawl|spider|externalhit|preview/i.test(navigator.userAgent)) return;

  // where from: the post's own name, a friend's link, or the site they came from (its name only, never the whole address)
  function source() {
    const from = (params.get('from') || '').toLowerCase();
    if (/^[a-z0-9_-]{1,40}$/.test(from)) return from;
    if (['c', 'room', 'group'].some((key) => params.has(key))) return 'קישור מחבר';
    let host = '';
    try { host = new URL(document.referrer).hostname.replace(/^(www|m|l|lm)\./, ''); } catch {}
    if (params.has('fbclid') || /(^|\.)facebook\.com$/.test(host)) return 'פייסבוק, בלי לדעת איזה פוסט';
    if (/(^|\.)instagram\.com$/.test(host)) return 'אינסטגרם';
    if (/(^|\.)google\./.test(host)) return 'חיפוש בגוגל';
    return host && !/(^|\.)eretzir\.app$/.test(host) ? host.slice(0, 40) : 'לא ידוע';
  }
  const page = () => (/\/liam\//.test(location.pathname) ? 'השיר של ליאם' : /\/danit\//.test(location.pathname) ? 'השיר של דנית'
    : params.has('vs') ? 'ישר מול ליאם' : params.has('one') ? 'נשארה אחת' : 'המשחק');
  const code = () => Math.random().toString(36).slice(2, 10);

  let visit = null;
  try { visit = JSON.parse(read('sessionStorage', VISIT)); } catch {}
  const named = params.get('from') && visit && visit.from !== source(); // another post, in the same tab
  if (!visit?.id || !Array.isArray(visit.path) || Date.now() - visit.last > 30 * 60000 || named) {
    const known = read('localStorage', 'eretz-ir-player');
    const player = known || code();
    if (!known) write('localStorage', 'eretz-ir-player', player); // the same random number stats.js uses
    visit = { id: code(), player, from: source(), page: page(), fresh: !known, path: [], secs: 0, rounds: 0, full: false, last: Date.now() };
  }

  // the time the page was really in front of them: not while it is hidden, and not after 3 minutes without a touch or a step
  let touched = Date.now();
  let tick = Date.now();
  function count() {
    const now = Date.now();
    if (!document.hidden && now - touched < 180000) visit.secs += Math.min(now - tick, 5000) / 1000;
    tick = now;
    visit.last = now;
    write('sessionStorage', VISIT, JSON.stringify(visit));
  }
  setInterval(count, 2000);
  ['pointerdown', 'keydown', 'input'].forEach((name) => addEventListener(name, () => { touched = Date.now(); }, { capture: true, passive: true }));

  let sent = '';
  function send() {
    if (window.DEV) return;
    count();
    const now = `${visit.path.length}|${Math.round(visit.secs / 5)}`;
    if (now === sent) return;
    sent = now;
    const { id, player, from, page: entry, fresh, path, secs, rounds, full } = visit;
    fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', keepalive: true, body: JSON.stringify({
      type: 'visit', visit: id, player, from, page: entry, fresh, path: path.join(' > ').slice(0, 400), last: path[path.length - 1] || '',
      secs: Math.round(secs), rounds, full, device: /iPhone|iPad/.test(navigator.userAgent) ? 'אייפון' : /Android/.test(navigator.userAgent) ? 'אנדרואיד' : 'מחשב',
    }) }).catch(() => {});
  }
  function step(name) {
    if (!name || visit.path[visit.path.length - 1] === name || visit.path.length >= 40) return;
    visit.path.push(name);
    touched = Date.now();
    count();
  }

  // the screens, by the order they are really seen
  const NAMES = { open: 'בית', intro: 'קטגוריות', pick: 'בחירת קטגוריות', wheel: 'גלגל', round: 'סיבוב', results: 'תוצאות', me: 'השחקן שלי', songs: 'השירים', room: 'חדר',
    group: 'קבוצה', roomres: 'תוצאות בחדר', invite: 'אתגר מחבר', practice: 'סולו', practiceover: 'סוף סולו', one: 'נשארה אחת' };
  let screen = '';
  function look() {
    if (document.querySelector('.song')) { screen = 'song'; step('שיר'); return; }
    const now = [...document.querySelectorAll('.screen')].filter((one) => !one.hidden && !one.inert).pop()?.id || '';
    if (now === screen || (now === 'open' && document.documentElement.classList.contains('direct'))) return; // covered by the song's picture (vs.js)
    screen = now;
    const against = (now === 'round' || now === 'results') && !window.Rooms?.current?.();
    const number = against ? window.Match?.round?.() : 0;
    step(NAMES[now] && (number ? `${NAMES[now]} ${number}` : NAMES[now]));
    if (now === 'results' || now === 'roomres' || now === 'practiceover') {
      visit.rounds += 1;
      if (now === 'results' && number === window.Match?.rounds) visit.full = true;
      send();
    }
  }
  const song = document.querySelector('body > video');
  if (document.querySelector('.screen')) {
    let soon = 0;
    new MutationObserver(() => { soon ||= setTimeout(() => { soon = 0; look(); }, 60); })
      .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'inert'] });
    addEventListener('load', look);
  } else if (song) {
    step('דף השיר');
    song.addEventListener('play', () => step('שיר'));
  }

  setTimeout(send, 1500); // came in, even if they leave at once
  document.addEventListener('visibilitychange', () => { if (document.hidden) send(); else { tick = Date.now(); touched = Date.now(); } });
  addEventListener('pagehide', send);
})();
