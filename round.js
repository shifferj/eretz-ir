// The writing round: the chosen categories, a clock that fits them, and Liam in a strip above the table.
// At the end the strip opens into the big view.
(() => {
  let seconds = 70;
  let picked = [];
  const inRoom = () => Boolean(window.RoomPlay?.active); // with friends: no Liam and no hints

  const screen = document.querySelector('#round');
  const list = screen.querySelector('.answers');
  const clock = screen.querySelector('.clock');
  const rival = screen.querySelector('.rival');
  const dots = screen.querySelector('.dots');
  const counter = screen.querySelector('.liamcount');
  const bubble = screen.querySelector('.bubble');
  const done = screen.querySelector('.done');
  const again = screen.querySelector('.again');
  const listBox = screen.querySelector('.list');
  const thumb = screen.querySelector('.scrollbar i');
  const fmt = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

  // The rival behind the table: the short video if it exists, otherwise the picture. Never blocks the game.
  const liamBox = screen.querySelector('#roundLiam');
  const rivalCard = () => window.Rivals.current();
  const warmed = new Map(); // a rival's last-seconds clip, fetched ahead once: its address -> the video that holds it
  // the last seconds: a rival with close-ups shows them by turns, every 2 seconds
  function panic(left) {
    const { panic: list, panicVideo } = rivalCard().media;
    if (inRoom()) return;
    // the clip, once, from the moment the 10 seconds start; the pictures stay as the fallback
    if (panicVideo && !liamBox.dataset.panicFailed && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (liamBox.dataset.panic === 'video') return;
      liamBox.dataset.panic = 'video';
      liamBox.querySelector('video')?.pause();
      const clip = document.createElement('video');
      clip.className = 'panic';
      clip.src = panicVideo;
      clip.muted = true;
      clip.playsInline = true;
      clip.setAttribute('aria-label', `${rivalCard().name} בלחץ`);
      clip.addEventListener('loadedmetadata', () => { clip.currentTime = Math.max(0, 10 - left); }, { once: true });
      clip.addEventListener('error', () => { liamBox.dataset.panicFailed = '1'; delete liamBox.dataset.panic; panic(left); }, { once: true });
      liamBox.replaceChildren(clip);
      clip.play?.().catch(() => {});
      return;
    }
    if (!list?.length) return;
    const src = list[Math.floor((10 - left) / 2) % list.length];
    if (liamBox.dataset.panic === src) return;
    liamBox.dataset.panic = src;
    liamBox.querySelector('video')?.pause();
    liamBox.innerHTML = `<img class="panic" src="${src}" alt="${rivalCard().name} בלחץ">`;
  }
  function showLiam() {
    delete liamBox.dataset.panic;
    delete liamBox.dataset.panicFailed;
    (rivalCard().media.panic || []).forEach((src) => { new Image().src = src; }); // ready before the last seconds
    const panicClip = rivalCard().media.panicVideo;
    if (panicClip && !warmed.has(panicClip)) { // the clip too, once: a video kept off the page (browsers do not preload a video from a <link>)
      const early = document.createElement('video');
      early.muted = true; early.preload = 'auto'; early.src = panicClip;
      warmed.set(panicClip, early);
    }
    const { still, video: clip, label } = rivalCard().media.play;
    liamBox.innerHTML = `<img src="${still}" alt="${label}">`;
    if (!clip) return;
    const video = document.createElement('video');
    video.src = clip;
    video.muted = true;
    video.loop = true;
    video.autoplay = true;
    video.playsInline = true;
    video.setAttribute('aria-label', label);
    video.addEventListener('loadeddata', () => liamBox.replaceChildren(video));
    video.addEventListener('error', () => {});
    video.load();
    video.play?.().catch(() => {});
  }

  // one spinning logo at a time
  let stopLogo = null;
  function showLogo() {
    stopLogo?.();
    const box = screen.querySelector('#roundLogo');
    box.replaceChildren();
    try {
      stopLogo = window.CityPlanet.mount(box);
    } catch {
      stopLogo = null;
      box.innerHTML = '<img src="art/logo/logo-sticker.webp?v=87" alt="">';
    }
  }
  function hideLogo() {
    if (typeof stopLogo === 'function') stopLogo();
    stopLogo = null;
  }

  // the scroll bar that is always visible when the list scrolls
  function bar() {
    const { scrollTop, scrollHeight, clientHeight } = list;
    thumb.style.height = `${(clientHeight / scrollHeight) * 100}%`;
    thumb.style.top = `${(scrollTop / scrollHeight) * 100}%`;
  }
  list.addEventListener('scroll', bar, { passive: true });
  new ResizeObserver(bar).observe(list);

  // Temporary Liam: a copy of the opening art. The pattern needs its own id,
  // because a pattern inside a hidden screen does not paint.
  const art = document.querySelector('#open .liam').outerHTML.replace(/plaid/g, 'plaid-round');
  screen.querySelector('.rival').insertAdjacentHTML('beforeend', art);
  const liam = screen.querySelector('.rival .liam');
  const crop = (small) => liam.setAttribute('viewBox', small ? '80 0 200 215' : '0 0 360 300');

  let inputs = [];
  let written = []; // for each row, the second of the round its answer was last changed
  let hinted = []; // rows that took a hint
  let hintLen = []; // for each row, how many letters the hint has opened so far
  const HINTS = 2; // rows per round that may take one

  // a row that still holds only what the game put there counts as empty
  const filled = (input) => input.value.trim().length > (hintLen[inputs.indexOf(input)] || 1);
  const caretToEnd = (input) => input.setSelectionRange(input.value.length, input.value.length);

  // the price is on the button, before the tap (scoring-config.js)
  const hintButton = (name) => `<button type="button">${name} <bdi dir="ltr">-${window.SCORING_CONFIG.hint.perLetter}</bdi></button>`;

  // open the second letter of an easy word, right in the row
  function takeHint(tap) {
    const row = tap.closest('label');
    const i = [...list.children].indexOf(row);
    const box = row.querySelector('.hint');
    const letter = screen.querySelector('.badge').textContent;
    // a row that already has a hint opens one more letter of the same word, for 3 more points off
    const opened = typeof hinted[i] === 'string' ? { word: hinted[i] } : window.Scoring.hint(letter, picked[i]);
    const length = hintLen[i] ? hintLen[i] + 1 : 2;
    if (!opened || length >= opened.word.length) {
      box.textContent = 'אין'; // nothing more to open here, and nothing is charged
      return;
    }
    const prefix = opened.word.slice(0, length);
    hinted[i] = opened.word; // a word, so the results can show it if the hint did not help
    hintLen[i] = length;
    // one more letter is possible while the word still has a letter left to keep hidden
    box.innerHTML = length + 1 < opened.word.length ? hintButton('עוד אות') : '';
    if (!inputs[i].value.startsWith(prefix)) inputs[i].value = prefix;
    inputs[i].focus();
    caretToEnd(inputs[i]);
    checkFull();
    if (hinted.filter(Boolean).length >= HINTS) {
      // no new rows get a hint, rows that already have one may still ask for a letter
      list.querySelectorAll('.hint').forEach((slot, j) => { if (!hinted[j]) slot.textContent = ''; });
    }
  }

  // finishing early is always allowed: every empty row costs points, so stopping is a tactic
  const checkFull = () => {
    // in a room the button is "סטופ!", and only a full table may stop
    done.disabled = inRoom() && !(inputs.length > 0 && inputs.every(filled));
    inputs.forEach((input, i) => list.children[i]?.classList.toggle('empty', !filled(input)));
    // a word that does not start with the letter shows orange at once (and only that: nothing else says if an answer is right)
    const letter = screen.querySelector('.badge').textContent;
    inputs.forEach((input, i) => list.children[i]?.classList.toggle('wrongstart',
      Boolean(input.value.trim()) && !window.Scoring.startsRight(input.value, letter, picked[i])));
    screen.classList.toggle('full', inputs.length > 0 && inputs.every(filled));
  };

  // the table and Liam's dots are rebuilt for every round
  function build() {
    picked = window.Picked.list();
    seconds = inRoom() ? window.RoomPlay.seconds : window.DEV?.seconds || window.Challenge?.seconds?.() || window.Picked.seconds(); // DEV: dev.js, a short clock
    list.replaceChildren(...picked.map((category, i) => {
      const row = document.createElement('label');
      row.innerHTML = `<span${window.CATEGORIES[category].length > 10 ? ' class="long"' : ''}>${window.CATEGORIES[category]}</span>
        <input type="text" maxlength="40" autocomplete="off" autocorrect="off" spellcheck="false"
               enterkeyhint="${i === picked.length - 1 ? 'done' : 'next'}">
        <i class="hint">${inRoom() ? '' : hintButton('רמז')}</i>`;
      return row;
    }));
    inputs = [...list.querySelectorAll('input')];
    listBox.classList.toggle('more', picked.length > 5);
    list.scrollTop = 0;
    dots.replaceChildren(...picked.map(() => document.createElement('i')));
  }

  let timer = null;
  let end = 0;
  let hurried = false; // a rival has already stopped the round
  let stoppedFirst = false; // the player pressed "סיימתי" first, before the clock and before any rival
  let shown = 0;
  let audio = null;

  function beep() {
    if (!audio || window.Sound?.muted) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.25, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.12);
  }

  // Placeholder lines, until the real ones are written.
  let plan = []; // [seconds into the round, what Liam does]

  function say(line) {
    bubble.textContent = line;
    rival.classList.remove('talk');
    void rival.offsetWidth; // restart the little jump
    rival.classList.add('talk');
  }

  function fillDots(count) {
    [...dots.children].forEach((dot, i) => dot.classList.toggle('full', i < count));
    dots.setAttribute('aria-label', `${rivalCard().name} ${window.Rivals.g(rivalCard(), 'מילא', 'מילאה')} ${count} מתוך ${picked.length}`);
    // the same count on the rival's circle, so the player sees him playing
    counter.textContent = `${count}/${picked.length}`;
    counter.setAttribute('aria-label', `${rivalCard().name} ${window.Rivals.g(rivalCard(), 'מילא', 'מילאה')} ${count} מתוך ${picked.length}`);
    counter.classList.remove('bump');
    void counter.offsetWidth;
    if (count) counter.classList.add('bump');
  }

  // the rival's own card decides how fast he writes and how much he fills (rivals.js)
  function planRival() {
    plan = rivalCard().plan({ picked, seconds, round: window.Match?.round(), fill: fillDots, say, stop: hurry });
  }

  function tick() {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    if (left === shown) return;
    shown = left;
    clock.textContent = fmt(left);
    while (plan.length && plan[0][0] <= seconds - left) plan.shift()[1]();
    if (left > 0 && left <= 10) {
      screen.classList.add('hurry');
      panic(left);
      navigator.vibrate?.(60);
      beep();
    }
    if (left === 0) finish(inRoom() ? 'נגמר הזמן!' : rivalCard().lines.timeUp);
  }

  function finish(line) {
    clearInterval(timer);
    screen.classList.remove('hurry');
    screen.classList.add('over');
    crop(false);
    inputs.forEach((input) => (input.readOnly = true));
    document.activeElement?.blur();
    say(line);
    window.scrollTo(0, 0);
    // in a room the answers go to the friends by themselves
    if (inRoom()) sending = setTimeout(() => window.RoomPlay.finished(collect()), 900);
    else window.Scoring?.precheck?.(screen.querySelector('.badge').textContent, picked, collect().answers);
  }
  const collect = () => ({
    letter: screen.querySelector('.badge').textContent,
    picked,
    answers: inputs.map((input) => (filled(input) ? input.value : '')),
    written,
  });
  // a friend (or a rival who has finished) pressed "סטופ!": a few seconds left, whatever the clock said
  function hurry(left, line) {
    if (screen.classList.contains('over')) return;
    hurried = true;
    end = Math.min(end, Date.now() + left * 1000);
    say(line);
    // a big sign over the table, for a moment
    const sign = document.createElement('p');
    sign.className = 'stopsign';
    sign.setAttribute('role', 'alert');
    sign.textContent = line;
    screen.append(sign);
    setTimeout(() => sign.remove(), 2600);
  }
  // the room moved on without this phone: its round is over, and nothing of it may reach the next one
  let sending = 0;
  const cancel = () => {
    clearInterval(timer);
    clearTimeout(sending);
  };
  window.Round = { hurry, cancel };

  let againText = '';
  function start(letter) {
    again.disabled = false;
    if (againText) again.textContent = againText;
    screen.querySelector('.badge').textContent = letter;
    build();
    inputs.forEach((input) => {
      input.value = letter; // already written, the player only completes it
      input.readOnly = false;
    });
    screen.classList.remove('over', 'hurry');
    hurried = stoppedFirst = false;
    written = [];
    hinted = [];
    hintLen = [];
    checkFull();
    crop(true);
    screen.classList.toggle('room', inRoom());
    done.textContent = inRoom() ? 'סטופ!' : 'סיימתי';
    delete done.dataset.sure;
    if (inRoom()) {
      plan = [];
      say('');
      window.RoomPlay.drawRivals(liamBox);
    } else {
      say(rivalCard().lines.start);
      fillDots(0);
      planRival();
      showLiam();
    }
    shown = seconds;
    clock.textContent = fmt(seconds);
    end = Date.now() + seconds * 1000;
    clearInterval(timer);
    timer = setInterval(tick, 200);
    if (inRoom()) window.RoomPlay.writing();
  }

  // A tap, so the phone agrees to open the keyboard.
  document.querySelector('#wheel .go').addEventListener('click', () => {
    const Context = window.AudioContext || window.webkitAudioContext;
    audio ??= Context ? new Context() : null;
    audio?.resume();
    start(document.querySelector('#wheel .chosen').textContent);
    show('round');
    showLogo();
    bar();
    inputs[0].focus({ preventScroll: true }); // the screen is still sliding in: do not let the phone scroll to it
    caretToEnd(inputs[0]);
  });

  list.addEventListener('input', (event) => {
    written[inputs.indexOf(event.target)] = seconds - (end - Date.now()) / 1000;
    if (done.dataset.sure) {
      delete done.dataset.sure;
      done.textContent = 'סיימתי';
    }
    checkFull();
    if (inRoom()) window.RoomPlay.progress(inputs.filter(filled).length);
  });

  // a tap on a hint must not close the keyboard
  list.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button')) event.preventDefault();
  });
  list.addEventListener('click', (event) => {
    const tap = event.target.closest('button');
    if (!tap) return;
    event.preventDefault();
    if (!screen.classList.contains('over')) takeHint(tap);
  });

  // Enter moves on without closing the keyboard.
  list.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const i = inputs.indexOf(event.target);
    // the next empty row after this one, wrapping to the first empty one
    const after = [...inputs.slice(i + 1), ...inputs.slice(0, i)];
    after.find((input) => !filled(input))?.focus();
  });
  list.addEventListener('focusin', (event) => {
    // only the list scrolls: keep the whole active row in view, and a part of the next one
    const row = event.target.closest('label');
    requestAnimationFrame(() => {
      const peek = 26;
      const top = row.offsetTop - peek;
      const bottom = row.offsetTop + row.offsetHeight + peek;
      if (top < list.scrollTop) list.scrollTo({ top, behavior: 'smooth' });
      else if (bottom > list.scrollTop + list.clientHeight) list.scrollTo({ top: bottom - list.clientHeight, behavior: 'smooth' });
      bar();
    });
    // after the tap has placed the cursor, move it past the letter
    if (event.target.matches('input')) setTimeout(() => caretToEnd(event.target));
  });

  done.addEventListener('click', () => {
    if (inRoom()) {
      window.RoomPlay.stop();
      finish('סטופ!');
      return;
    }
    // an empty table goes only on a second tap: a slip of the finger costs a whole round
    if (!screen.classList.contains('over') && !inputs.some(filled) && !done.dataset.sure) {
      done.dataset.sure = '1';
      done.textContent = 'ריק. לשלוח?';
      return;
    }
    stoppedFirst = !hurried && !screen.classList.contains('over');
    if (stoppedFirst && rivalCard().catchesUp) plan.splice(0).forEach(([, run, answer]) => answer && run());
    finish(rivalCard().lines.early);
    // finished before the clock: one bonus question, if the player wants it
    if (window.Bonus) window.Bonus.offer(screen.querySelector('.badge').textContent, () => again.click());
  });
  again.addEventListener('click', () => {
    hideLogo();
    liamBox.querySelector('video')?.pause();
    window.Bonus?.cancel();
    const answers = inputs.map((input) => (filled(input) ? input.value : ''));
    let rows = picked;
    let times = written;
    // the bonus answer is one more row (a category kind: one row for each word), only for the player, with no speed bonus
    const bonus = window.Bonus?.take();
    if (bonus) {
      const words = bonus.words.length ? bonus.words : ['']; // no answer is a row too
      rows = [...picked, ...words.map(() => bonus.category)];
      times = [...written];
      words.forEach((word, k) => {
        answers.push(word);
        times[picked.length + k] = 999;
      });
    }
    // the judge may need a moment: the button says so, and never looks stuck
    againText ||= again.textContent;
    again.disabled = true;
    again.textContent = 'בודקים מילים...';
    window.showResults(
      screen.querySelector('.badge').textContent,
      rows,
      answers,
      dots.querySelectorAll('.full').length,
      times,
      hinted,
      hintLen,
      stoppedFirst,
    );
  });
})();
