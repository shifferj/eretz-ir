// "Keep my player": an email and a code of 6 digits bring the player back on any phone or computer (Guy, 23.12.2026).
// Never a must: the game works the same without it. The server is a Google script of its own (login.gs); nothing secret is here.
(() => {
  const ENDPOINT = window.ACCOUNT_URL || '';
  const KEY = 'eretz-ir-account';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
  const write = (v) => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch {} };
  const mailOk = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length < 100;
  if (!ENDPOINT || !window.Profile) return;

  async function ask(body) {
    // text/plain: a Google script does not answer the browser's check before a JSON request
    const response = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    return response.json();
  }

  // ---------- the player, here and in the cloud ----------
  // what goes up: the profile without the photo (it never leaves the phone), and the rivals that are open
  const OPEN = 'eretz-ir-unlocked';
  const opened = () => { try { return (localStorage.getItem(OPEN) || '').split(',').filter(Boolean); } catch { return []; } };
  const mine = () => { const { photo, ...me } = window.Profile.me(); return { v: 1, me, open: opened() }; };
  const good = (d) => Boolean(d && d.me && typeof d.me === 'object' && Array.isArray(d.me.games) && d.me.totals && Number.isFinite(d.me.played) && Number.isFinite(d.me.xp));
  let bringing = false; // the cloud's player is being put in place: not a change to send back
  function bring(data) {
    bringing = true;
    const open = [...new Set([...opened(), ...(Array.isArray(data.open) ? data.open : [])])].filter((id) => window.Rivals.cards[id]);
    try { localStorage.setItem(OPEN, open.join(',')); } catch {}
    window.Profile.replace(data.me);
    bringing = false;
  }
  // the player who played more goes on; the same number of games: the later one
  const ahead = (a, b) => a.played > b.played || (a.played === b.played && (a.lastPlayed || 0) >= (b.lastPlayed || 0));
  let timer = 0;
  let working = null;
  function changed() {
    const account = read();
    if (!account || bringing || window.DEV) return;
    if (!account.dirty) write({ ...account, dirty: true });
    clearTimeout(timer);
    timer = setTimeout(sync, 4000);
  }
  function sync() {
    clearTimeout(timer);
    working ??= run().catch(() => {}).finally(() => { working = null; }); // no connection: it stays "dirty" and goes up next time
    return working;
  }
  async function run() {
    let account = read();
    if (!account || window.DEV) return;
    const same = () => read()?.token === account.token; // signed out while waiting
    let answer = await ask({ a: 'load', token: account.token });
    if (!same()) return;
    if (answer.gone) { write(null); draw(); return; } // deleted from another phone
    if (!answer.ok) return;
    for (let i = 0; i < 3; i++) {
      if (answer.rev !== account.rev && good(answer.data) && !(read().dirty && ahead(window.Profile.me(), answer.data.me))) {
        bring(answer.data);
        write({ ...account, rev: answer.rev, dirty: false });
        return;
      }
      if (!read().dirty && answer.rev === account.rev) return;
      write({ ...read(), dirty: false }); // a change from here on marks it again
      const sent = await ask({ a: 'save', token: account.token, rev: answer.rev, data: mine() }).catch(() => ({}));
      if (!same()) return;
      if (sent.ok) { write({ ...read(), rev: sent.rev }); return; }
      write({ ...read(), dirty: true });
      if (!sent.newer) return;
      answer = { ok: true, rev: sent.rev, data: sent.data };
      account = read();
    }
  }

  // ---------- the button in "my player" ----------
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'keepme';
  const draw = () => {
    const account = read();
    button.classList.toggle('on', Boolean(account));
    markHome?.();
    button.innerHTML = account ? `<b>✓ השחקן שלכם שמור</b><small dir="ltr">${account.shown}</small>`
      : '<b>לשמור את השחקן שלי</b><small>כדי להמשיך בכל טלפון ומחשב</small>';
  };
  document.querySelector('#me .card').before(button); // at the top: a player on a new phone sees it at once
  // the home screen: a player who is kept sees a small picture, the name and a tick on "השחקן שלי". Never the email.
  const homeBtn = document.querySelector('#homeBottom .mebtn');
  const markHome = () => {
    if (!homeBtn) return;
    if (!read()) {
      if (homeBtn.classList.contains('signed')) { homeBtn.classList.remove('signed'); homeBtn.textContent = 'השחקן שלי'; homeBtn.removeAttribute('aria-label'); }
      return;
    }
    const me = window.Profile.me();
    homeBtn.classList.add('signed');
    homeBtn.innerHTML = `${window.Profile.avatarHtml()}<span class="nm"></span><b class="ck" aria-hidden="true">✓</b>`;
    homeBtn.querySelector('.nm').textContent = me.name || 'השחקן שלי';
    homeBtn.setAttribute('aria-label', `השחקן שלי, ${me.name || ''}, השחקן שמור`);
  };
  new MutationObserver(markHome).observe(document.querySelector('#open'), { attributes: true, attributeFilter: ['hidden'] }); // back on the home screen: the name may have changed
  draw();

  // ---------- the card: email, code, done ----------
  function open() {
    let mail = '';
    let news = false; // never ticked for the player
    const box = document.createElement('div');
    box.className = 'sharebox keepbox';
    box.innerHTML = '<div class="share-card" role="dialog" aria-modal="true" aria-label="שמירת השחקן"></div>';
    const card = box.firstChild;
    const opener = document.activeElement;
    const close = () => { document.removeEventListener('keydown', keys, true); box.remove(); opener?.focus?.({ preventScroll: true }); };
    const keys = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); close(); return; }
      if (event.key !== 'Tab') return;
      const items = [...card.querySelectorAll('button:not(:disabled), input, a')];
      const at = items.indexOf(document.activeElement);
      event.preventDefault();
      items[(at + (event.shiftKey ? -1 : 1) + items.length) % items.length]?.focus();
    };
    const page = (html) => {
      card.innerHTML = `<button class="share-close" type="button" aria-label="סגירה">✕</button>${html}`;
      card.querySelector('.share-close').addEventListener('click', close);
      (card.querySelector('input') || card.querySelector('.gotit')).focus();
    };
    const say = (text) => { card.querySelector('.share-msg').textContent = text; };
    const busy = (on) => { const b = card.querySelector('.gotit'); b.disabled = on; b.dataset.say ??= b.textContent; b.textContent = on ? 'רגע...' : b.dataset.say; };

    function askMail() {
      page(`<h2>לשמור את השחקן שלי</h2><p>נשלח לך קוד במייל. בלי סיסמה.</p>
        <form novalidate><input class="mail" type="email" inputmode="email" autocomplete="email" dir="ltr" maxlength="99" aria-label="אימייל" placeholder="name@gmail.com">
        <label class="news"><input type="checkbox"> <span>ספרו לי כשיש משהו חדש במשחק (מגיל 18)</span></label>
        <p class="share-msg" role="status"></p><button class="gotit" type="submit">שלחו לי קוד</button></form>
        <p class="small">ילדים: השתמשו באימייל של הורה, באישור שלו.<br>המייל משמש לשמירת השחקן, ולעדכונים רק אם סימנתם. <a href="privacy.html">פרטיות</a></p>`);
      const input = card.querySelector('.mail');
      input.value = mail;
      const tick = card.querySelector('.news input');
      tick.checked = news;
      card.querySelector('form').addEventListener('submit', async (event) => {
        event.preventDefault();
        mail = input.value.trim().toLowerCase();
        news = tick.checked;
        if (!mailOk(mail)) { say('בדקו שהאימייל כתוב נכון'); input.focus(); return; }
        busy(true);
        const answer = await ask({ a: 'code', email: mail }).catch(() => ({}));
        if (answer.ok) askCode(); else { busy(false); say(answer.why || 'לא הצלחנו לשלוח. נסו שוב עוד רגע'); }
      });
    }
    function askCode() {
      page(`<h2>מה הקוד?</h2><p>שלחנו 6 ספרות אל<br><b dir="ltr"></b></p>
        <form novalidate><input class="code" type="text" inputmode="numeric" autocomplete="one-time-code" dir="ltr" maxlength="6" aria-label="קוד בן 6 ספרות" placeholder="••••••">
        <p class="share-msg" role="status"></p><button class="gotit" type="submit">אישור</button></form>
        <p class="small">לא הגיע? בדקו גם בספאם.</p><button class="other" type="button">לשנות אימייל או לשלוח שוב</button>`);
      card.querySelector('b').textContent = mail;
      const input = card.querySelector('.code');
      card.querySelector('.other').addEventListener('click', askMail);
      input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, ''); if (input.value.length === 6) card.querySelector('form').requestSubmit(); });
      let sending = false;
      card.querySelector('form').addEventListener('submit', async (event) => {
        event.preventDefault();
        if (sending) return;
        if (input.value.length !== 6) { say('הקוד הוא 6 ספרות'); return; }
        sending = true;
        busy(true);
        const answer = await ask({ a: 'check', email: mail, code: input.value, news }).catch(() => ({}));
        sending = false;
        if (!answer.ok) { busy(false); input.value = ''; input.focus(); say(answer.why || 'אין חיבור. נסו שוב'); return; }
        signedIn(answer);
      });
    }
    // the player that is kept, the one on this phone, or a choice between them
    function signedIn(answer) {
      const base = { token: answer.token, news: answer.news === true, shown: mail.replace(/^(.{1,2})[^@]*@/, '$1•••@') };
      const here = window.Profile.me();
      const keep = (cloud) => {
        if (cloud) bring(answer.data);
        write({ ...base, rev: answer.rev, dirty: !cloud });
        draw();
        done(cloud);
        if (!cloud) sync();
      };
      if (!good(answer.data)) { keep(false); return; }
      if (!here.played || (here.created === answer.data.me.created && ahead(answer.data.me, here))) { keep(true); return; }
      page(`<h2>יש כאן שני שחקנים</h2><p>עם מי ממשיכים? השני יימחק.</p>
        <button class="who gotit" type="button"></button><button class="who here" type="button"></button>`);
      const name = (me, where) => `<b></b><small>${where} · ${me.played === 1 ? 'משחק אחד' : `${me.played} משחקים`}</small>`;
      const [a, b] = card.querySelectorAll('.who');
      a.innerHTML = name(answer.data.me, 'השמור');
      b.innerHTML = name(here, 'מהמכשיר הזה');
      a.firstChild.textContent = answer.data.me.name || 'בלי שם';
      b.firstChild.textContent = here.name || 'בלי שם';
      a.addEventListener('click', () => keep(true));
      b.addEventListener('click', () => keep(false));
    }
    function kept() {
      page(`<h2>השחקן שלכם שמור</h2><p><b dir="ltr"></b></p><button class="gotit" type="button">סגירה</button>
        ${read().news ? '<button class="other quiet" type="button">להפסיק לקבל עדכונים במייל</button>' : ''}<button class="other out" type="button">להתנתק במכשיר הזה</button><button class="other del" type="button">למחוק את השמירה</button><p class="share-msg" role="status"></p>`);
      card.querySelector('p b').textContent = read().shown;
      card.querySelector('.gotit').addEventListener('click', close);
      card.querySelector('.out').addEventListener('click', async () => { await sync(); write(null); draw(); close(); });
      card.querySelector('.quiet')?.addEventListener('click', async (event) => {
        event.target.disabled = true;
        const answer = await ask({ a: 'quiet', token: read()?.token }).catch(() => ({}));
        if (!answer.ok) { event.target.disabled = false; say('אין חיבור. נסו שוב'); return; }
        write({ ...read(), news: false });
        event.target.remove();
        say('הוסרת מרשימת העדכונים');
        card.querySelector('.gotit').focus();
      });
      const del = card.querySelector('.del');
      let sure = false;
      del.addEventListener('click', async () => {
        if (!sure) { sure = true; del.textContent = 'בטוח? לחצו שוב למחיקה'; say('השחקן יישאר רק במכשיר הזה'); return; }
        del.disabled = true;
        const answer = await ask({ a: 'delete', token: read()?.token }).catch(() => ({}));
        if (answer.ok || answer.gone) { write(null); draw(); close(); } else { del.disabled = false; say('אין חיבור. נסו שוב'); }
      });
    }
    function done(back) {
      page(`<div class="tick" aria-hidden="true">✓</div><h2>${back ? 'השחקן שלכם חזר!' : 'השחקן שלכם שמור!'}</h2>
        <p>${back ? 'הרמה, הניצחונות והיריבים שלכם כאן.' : 'בטלפון אחר? היכנסו ל"השחקן שלי" עם אותו אימייל, והכול יחכה שם.'}</p><button class="gotit" type="button">יאללה, לשחק</button>`);
      card.querySelector('.gotit').addEventListener('click', close);
    }
    box.addEventListener('pointerdown', (event) => { if (event.target === box) close(); });
    document.addEventListener('keydown', keys, true);
    document.body.append(box);
    if (read()) kept(); else askMail();
  }
  button.addEventListener('click', open);
  window.Account = { changed };
  document.addEventListener('visibilitychange', () => { if (document.hidden && read()?.dirty) sync(); });
  if (read()) sync(); // another phone may have played since
})();
