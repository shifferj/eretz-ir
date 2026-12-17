// Slot-machine letter reel: press to spin, press to stop, press to go back to alef.
(() => {
  const LETTERS = [
    ['א', 'אָלֶף'], ['ב', 'בֵּית'], ['ג', 'גִּימֵל'], ['ד', 'דָּלֶת'], ['ה', 'הֵא'], ['ו', 'וָו'],
    ['ז', 'זַיִן'], ['ח', 'חֵית'], ['ט', 'טֵית'], ['י', 'יוֹד'], ['כ', 'כָּף'], ['ל', 'לָמֶד'],
    ['מ', 'מֵם'], ['נ', 'נוּן'], ['ס', 'סָמֶךְ'], ['ע', 'עַיִן'], ['פ', 'פֵּא'], ['צ', 'צָדִי'],
    ['ק', 'קוֹף'], ['ר', 'רֵישׁ'], ['ש', 'שִׁין'], ['ת', 'תָּו'],
  ];
  const COUNT = LETTERS.length;
  const STEP = 360 / COUNT;
  const SPEED = 22; // letters per second while spinning

  const screen = document.querySelector('#wheel');
  const drum = screen.querySelector('.drum');
  const button = screen.querySelector('.spin');
  const result = screen.querySelector('.result');

  drum.append(...LETTERS.map(([letter], i) => {
    const face = document.createElement('span');
    face.append(Object.assign(document.createElement('b'), { textContent: letter }));
    face.style.transform = `rotateX(${-i * STEP}deg) translateZ(var(--radius))`;
    return face;
  }));

  let state = 'idle'; // idle (at alef) | starting | spinning | stopping | again | landed
  let position = 0;   // in letters, keeps growing
  let last = 0;
  let stop = null;
  let audio = null;

  function render() {
    drum.style.transform = `translateZ(calc(-1 * var(--radius))) rotateX(${position * STEP}deg)`;
  }

  function beep(frequency, delay, length, volume) {
    if (!audio) return;
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'square';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start + length);
  }

  // Phones only let sound start from a tap, so this runs inside the press.
  function unlockSound() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    // iPhone: play even when the silent switch is on
    if (window.navigator?.audioSession) window.navigator.audioSession.type = 'playback';
    audio ??= new Context();
    audio.resume();
    const silence = audio.createBufferSource();
    silence.buffer = audio.createBuffer(1, 1, 22050);
    silence.connect(audio.destination);
    silence.start();
  }

  const tick = () => beep(900, 0, 0.04, 0.2);
  const jingle = () => [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.09, 0.25, 0.18));

  // The announcer (sounds/01 is alef): your own recording (.wav, from record.html) wins
  // over the temporary one (.mp3). Resolves when the call is over.
  // Online it plays through the AudioContext opened by the first tap, because iPhones
  // block a new <audio> that starts on its own. A page opened from disk cannot fetch.
  async function load(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(url);
    return audio.decodeAudioData(await response.arrayBuffer());
  }

  function playFile(url) {
    const element = () => {
      const clip = new Audio(url);
      return clip.play().then(() => new Promise((done) => (clip.onended = done)));
    };
    if (location.protocol === 'file:' || !audio) return element();
    // if the file cannot be fetched or decoded, try a plain <audio> before giving up
    return load(url).catch(() => null).then((buffer) => (buffer ? new Promise((done) => {
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.connect(audio.destination);
      source.onended = done;
      source.start();
    }) : element()));
  }

  function announce(index) {
    const base = `sounds/${String(index + 1).padStart(2, '0')}`;
    const spoken = playFile(`${base}.wav`)
      .catch(() => playFile(`${base}.mp3`))
      .catch(() => {
        say(LETTERS[index][1]);
        return new Promise((done) => setTimeout(done, 800));
      });
    // never leave the reel stuck
    return Promise.race([spoken, new Promise((done) => setTimeout(done, 2500))]);
  }

  // The festive opening call when the spin starts (alef itself stays short at the stop).
  function opening() {
    const spoken = playFile('sounds/opening.mp3').catch(() => announce(0));
    return Promise.race([spoken, new Promise((done) => setTimeout(done, 3000))]);
  }

  function frame(now) {
    const before = Math.round(position);
    if (state === 'spinning') {
      position += SPEED * Math.min((now - last) / 1000, 0.05);
      last = now;
    } else {
      const t = Math.min((now - stop.start) / stop.duration, 1);
      position = stop.from + stop.distance * (1 - (1 - t) ** 3);
      screen.classList.toggle('blur', t < 0.3);
      if (t === 1) return land();
    }
    if (Math.round(position) !== before) tick();
    render();
    requestAnimationFrame(frame);
  }

  // The letter of the previous round is kept, also after a reload.
  const LAST_KEY = 'eretz-ir-last-letter';
  let previous = null;
  try {
    previous = localStorage.getItem(LAST_KEY);
  } catch {
    // private mode: only this visit is remembered
  }

  function land() {
    position = Math.round(position);
    render();
    state = 'landed';
    screen.classList.remove('blur');
    screen.classList.add('landed');
    const [letter, name] = LETTERS[position % COUNT];
    if (letter === previous) {
      // same letter as last round: show it, then spin again
      result.textContent = `שוב ${name}! עוד סיבוב`;
      beep(200, 0, 0.4, 0.2);
      state = 'again';
      setTimeout(() => {
        button.disabled = false;
        reset();
        press();
      }, 1500);
      return;
    }
    previous = letter;
    try {
      localStorage.setItem(LAST_KEY, letter);
    } catch {}
    drum.children[position % COUNT].classList.add('chosen');
    result.textContent = `${name}!`;
    button.textContent = 'עוד פעם';
    button.disabled = false;
    drum.setAttribute('aria-label', letter);
    jingle();
    setTimeout(() => announce(position % COUNT), 450);
  }

  // Silent: back to alef, waiting for the next press.
  function reset() {
    state = 'idle';
    position = 0;
    render();
    screen.classList.remove('landed');
    drum.querySelector('.chosen')?.classList.remove('chosen');
    result.textContent = '';
    button.textContent = 'סובבו';
  }

  function press() {
    if (state === 'landed') {
      reset();
    } else if (state === 'idle') {
      unlockSound();
      // the announcer calls alef, and only then the reel runs
      state = 'starting';
      result.textContent = 'אלף…';
      button.textContent = 'עצור!';
      button.disabled = true;
      opening().then(() => {
        state = 'spinning';
        button.disabled = false;
        last = performance.now();
        screen.classList.add('blur');
        requestAnimationFrame(frame);
      });
    } else if (state === 'spinning') {
      state = 'stopping';
      button.disabled = true;
      // land exactly on a letter, 14 to 35 letters further on
      // while the word list covers only some letters, land on one of those
      const open = LETTERS.map(([l], i) => i).filter((i) => window.WORDS?.[LETTERS[i][0]]?.length === window.CATEGORIES?.length && LETTERS[i][0] !== previous);
      let target = Math.ceil(position + 14 + Math.random() * COUNT);
      if (open.length) {
        const wanted = open[Math.floor(Math.random() * open.length)];
        while (target % COUNT !== wanted) target += 1;
      }
      const distance = target - position;
      stop = {
        from: position,
        distance,
        start: performance.now(),
        duration: (3 * distance / SPEED) * 1000, // starts at the current speed
      };
    }
  }

  button.addEventListener('click', press);
  // a tap on the reel does the same as the button
  screen.querySelector('.window').addEventListener('click', () => {
    if (!button.disabled) press();
  });
  document.addEventListener('keydown', (event) => {
    if (event.code !== 'Space' || screen.hidden) return;
    event.preventDefault();
    if (!event.repeat) press();
  });
  document.addEventListener('keyup', (event) => {
    if (event.code === 'Space' && !screen.hidden) event.preventDefault();
  });

  window.speechSynthesis?.getVoices(); // voices load lazily
  render();
})();
