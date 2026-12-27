// "Save the game": puts the game's icon on the phone's home screen, or on the computer (Guy, 23.12.2026).
// Where the browser can install by itself (Chrome, Edge, Samsung): one tap. Everywhere else: a small card with the steps.
// Nothing shows once the game already runs from its icon.
(() => {
  // which steps fit this browser (pure, also run in tests)
  function stepsFor(ua, touchPoints = 0) {
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1); // an iPad says it is a Mac
    const inApp = /FBAN|FBAV|FB_IAB|Instagram|Messenger|TikTok|musical_ly|BytedanceWebview|\bLine\/|Snapchat|LinkedInApp|; wv\)/.test(ua);
    if (inApp) return 'app';
    if (ios) return 'ios';
    if (/Android/.test(ua)) return 'android';
    return /Macintosh/.test(ua) ? 'mac' : 'pc';
  }
  if (typeof module !== 'undefined') module.exports = { stepsFor };
  if (typeof document === 'undefined') return;

  const kind = stepsFor(navigator.userAgent, navigator.maxTouchPoints);
  const onPhone = kind !== 'mac' && kind !== 'pc';
  const saved = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  if (saved()) return;

  const SHARE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="שיתוף"><path d="M12 15V3m0 0L8 7m4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
  const DOTS = '<b class="key" dir="ltr">⋮</b>';
  const CARDS = {
    app: { title: 'קודם פותחים בדפדפן', steps: [
      'לחצו על שלוש הנקודות בפינת המסך',
      'בחרו "פתיחה בדפדפן"',
      'שם לחצו שוב על "הוספה למסך הבית"'], copy: true },
    ios: { title: 'הוספה למסך הבית', steps: [
      `לחצו על כפתור השיתוף ${SHARE}<small>לא רואים אותו? לחצו קודם על שלוש הנקודות</small>`,
      'גללו למטה ובחרו "הוספה למסך הבית"',
      'לחצו "הוסף"'], note: 'באייקון החדש מתחילים מאפס, אז כדאי לשמור כבר עכשיו.' },
    android: { title: 'הוספה למסך הבית', steps: [
      `לחצו על תפריט הדפדפן ${DOTS}`,
      'בחרו "הוספה למסך הבית"',
      'אשרו, והאייקון מחכה לכם'] },
    pc: { title: 'שמירה במחשב', steps: ['לחצו יחד <b class="key" dir="ltr">Ctrl</b> <b class="key" dir="ltr">D</b>', 'אשרו, והמשחק נשמר במועדפים'] },
    mac: { title: 'שמירה במחשב', steps: ['לחצו יחד <b class="key" dir="ltr">⌘</b> <b class="key" dir="ltr">D</b>', 'אשרו, והמשחק נשמר במועדפים'] },
  };

  // the browser's own install window, kept until the player asks for it
  let ready = null;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    ready = event;
  });
  const buttons = [];
  window.addEventListener('appinstalled', () => {
    ready = null;
    buttons.forEach((button) => button.remove());
    document.querySelector('.savebox')?.remove();
  });

  async function save(event) {
    event.stopPropagation(); // on the home screen a tap on the page starts Liam talking
    if (!ready) { card(); return; }
    const prompt = ready;
    ready = null; // the browser lets each one be used once
    try { await prompt.prompt(); } catch { card(); }
  }

  function card() {
    document.querySelector('.savebox')?.remove();
    const { title, steps, note, copy } = CARDS[kind];
    const box = document.createElement('div');
    box.className = 'sharebox savebox';
    box.innerHTML = `<div class="share-card" role="dialog" aria-modal="true" aria-label="${title}">
      <button class="share-close" type="button" aria-label="סגירה">✕</button>
      <img src="art/icons/icon-192.png" alt="" width="72" height="72">
      <h2>${title}</h2>
      <ol>${steps.map((step) => `<li><span>${step}</span></li>`).join('')}</ol>
      ${note ? `<p class="savenote">${note}</p>` : ''}
      ${copy ? '<button class="share-copy" type="button">העתיקו קישור</button><p class="share-msg" role="status"></p>' : ''}
      <button class="gotit" type="button">הבנתי</button></div>`;
    const inside = box.querySelector('.share-card');
    const opener = document.activeElement;
    const close = () => { document.removeEventListener('keydown', keys, true); box.remove(); opener?.focus?.({ preventScroll: true }); };
    const keys = (event) => {
      if (!box.isConnected) { document.removeEventListener('keydown', keys, true); return; }
      if (event.key === 'Escape') { event.preventDefault(); close(); return; }
      if (event.key !== 'Tab') return;
      const items = [...inside.querySelectorAll('button')];
      const at = items.indexOf(document.activeElement);
      event.preventDefault();
      items[(at + (event.shiftKey ? -1 : 1) + items.length) % items.length].focus();
    };
    box.addEventListener('pointerdown', (event) => { if (event.target === box) close(); });
    inside.querySelector('.share-close').addEventListener('click', close);
    inside.querySelector('.gotit').addEventListener('click', close);
    inside.querySelector('.share-copy')?.addEventListener('click', async () => {
      let ok = false;
      try { await navigator.clipboard.writeText('https://eretzir.app/'); ok = true; } catch {}
      inside.querySelector('.share-msg').textContent = ok ? 'הועתק ✓ הדביקו אותו בדפדפן' : 'כתבו בדפדפן: eretzir.app';
    });
    document.addEventListener('keydown', keys, true);
    document.body.append(box);
    inside.querySelector('.gotit').focus();
  }

  const label = onPhone ? 'הוספה למסך הבית' : 'שמירה במחשב';
  function make(className, html) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.innerHTML = html;
    button.addEventListener('click', save);
    buttons.push(button);
    return button;
  }
  // one small button on the home screen, and nothing else (Guy, 23.12.2026)
  const links = document.querySelector('#homeBottom .homelinks');
  if (links) links.after(make('savelink', `<img src="art/icons/icon-192.png" alt="" width="24" height="24">${label}`));
})();
