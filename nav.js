// The way home from every screen (Guy, 23.12.2026): one small 🏠 next to the speaker, and the phone's "back" does the same.
//   - "my player", the preparation, the wheel and the results: straight home
//   - in the middle of a round: "לעצור את המשחק?" first (the round starts again from the beginning)
//   - in a room with friends: "לצאת מהחדר?" first (the others carry on)
//   - the home screen has none: there "back" leaves the site, as always
//   - "back" while the question is open only closes the question, and the game goes on
// Window.Nav: toast(text), notice({ title, text, button, onClick }), request()
(() => {
  const NO_HOME = new Set(['open', 'about']);
  const button = document.createElement('button');
  button.id = 'homeBtn';
  button.type = 'button';
  button.hidden = true;
  button.innerHTML = '<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 3 2 12h3v9h14v-9h3L12 3zM10 21v-6h4v6h-4z"/></svg></span>';
  button.setAttribute('aria-label', 'חזרה לדף הבית');
  button.dataset.tip = 'לדף הבית'; // shown on a computer when the mouse is over it
  document.body.append(button);

  const screenNow = () => [...document.querySelectorAll('.screen')].filter((s) => !s.hidden && !s.inert).pop()?.id || '';
  const room = () => window.Rooms?.current?.() || null;
  const goHome = () => {
    window.Round?.cancel?.();
    window.Bonus?.cancel?.();
    show('open');
  };

  // ---------- the question ----------
  let dialog = null;
  let opener = null;
  function closeDialog() {
    if (!dialog) return;
    document.removeEventListener('keydown', onKey, true);
    dialog.remove();
    dialog = null;
    opener?.focus?.({ preventScroll: true });
  }
  function onKey(event) {
    if (event.key === 'Escape') { event.preventDefault(); closeDialog(); }
  }
  // buttons: [{ text, kind: 'stay' | 'stop', run }]; the first one is the safe one
  function open({ title, text, buttons, blocking = false }) {
    closeDialog();
    opener = document.activeElement;
    dialog = document.createElement('div');
    dialog.className = 'navdlg';
    dialog.innerHTML = '<div class="card" role="alertdialog" aria-modal="true"><h2></h2><p></p><div class="btns"></div></div>';
    const card = dialog.firstChild;
    card.querySelector('h2').textContent = title;
    card.querySelector('p').textContent = text || '';
    card.querySelector('p').hidden = !text;
    buttons.forEach(({ text: label, kind, run }) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = kind;
      b.textContent = label;
      b.addEventListener('click', () => { closeDialog(); run?.(); });
      card.querySelector('.btns').append(b);
    });
    dialog.dataset.blocking = blocking ? '1' : '';
    document.body.append(dialog);
    if (!blocking) document.addEventListener('keydown', onKey, true);
    card.querySelector('button').focus({ preventScroll: true });
  }

  // ---------- what the 🏠 does here ----------
  function leaveRoom() {
    if (window.RoomGame?.quit) window.RoomGame.quit();
    else { window.Rooms?.leave?.(); show('open'); }
  }
  function request() {
    const id = screenNow();
    if (!id || NO_HOME.has(id)) return;
    const mine = room();
    if (mine) {
      if (id === 'roomres' && window.RoomGame?.finished?.()) { leaveRoom(); return; } // the last table: nothing is lost
      const lobby = id === 'room';
      open({
        title: 'לצאת מהחדר?',
        text: mine.host ? 'אם תצאו, החדר ייסגר לכולם' : lobby ? 'תוכלו להיכנס שוב עם הקישור' : 'החברים ימשיכו לשחק בלעדיכם',
        buttons: [{ text: lobby ? 'להישאר בחדר' : 'להמשיך לשחק', kind: 'stay' }, { text: 'לצאת מהחדר', kind: 'stop', run: leaveRoom }],
      });
      return;
    }
    if (id === 'round') {
      open({
        title: 'לעצור את המשחק?',
        text: 'הסיבוב הזה יתחיל מחדש',
        buttons: [{ text: 'להמשיך לשחק', kind: 'stay' }, { text: 'לעצור', kind: 'stop', run: goHome }],
      });
      return;
    }
    // the screens that already have their own way out: it is hidden, and this button does what it did
    const own = { practice: '.leave', practiceover: '.leave', group: '.back', room: '.leave', wheel: document.querySelector('#wheel.quiet') ? '.quit' : '' }[id]; // the solo practice wheel has its own exit
    const old = own && document.querySelector(`#${id} ${own}`);
    if (old) { old.click(); return; }
    goHome();
  }
  button.addEventListener('click', request);

  // ---------- the phone's "back" ----------
  // one extra step in the history while a screen other than home is open, so "back" lands here and not outside the game
  let pushed = false;
  let skip = 0; // popstates that we made ourselves
  function sync() {
    const want = !NO_HOME.has(screenNow());
    button.hidden = !want;
    if (want && !pushed) {
      history.pushState({ eretz: 1 }, '');
      pushed = true;
    } else if (!want && pushed) {
      pushed = false;
      skip += 1;
      history.back();
    }
  }
  window.addEventListener('popstate', () => {
    if (skip > 0) { skip -= 1; return; }
    pushed = false; // the step was used
    if (dialog) {
      if (dialog.dataset.blocking) { /* a notice that cannot be skipped: it stays */ } else closeDialog(); // the question closes and the game goes on
    } else request();
    sync();
  });
  let queued = 0;
  const later = () => { cancelAnimationFrame(queued); queued = requestAnimationFrame(sync); };
  new MutationObserver(later).observe(document.body, { attributes: true, attributeFilter: ['hidden', 'inert'], subtree: true });
  later();

  // ---------- small messages ----------
  let toastTimer = 0;
  function toast(text, seconds = 4) {
    document.querySelector('.navtoast')?.remove();
    const note = document.createElement('p');
    note.className = 'navtoast';
    note.setAttribute('role', 'status');
    note.textContent = text;
    document.body.append(note);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => note.remove(), seconds * 1000);
  }
  // a message with one button that the player must answer
  function notice({ title, text, button: label, onClick }) {
    open({ title, text, blocking: true, buttons: [{ text: label, kind: 'stay', run: onClick }] });
  }
  window.Nav = { toast, notice, request, goHome, closeDialog };
})();
