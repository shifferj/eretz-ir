// The letter wheel: press to spin, press to stop. The drum itself is drawn by letter-wheel.js,
// and here are the presses, the sounds and the choice of the letter.
(() => {
  const LETTERS = [
    ['א', 'אָלֶף'], ['ב', 'בֵּית'], ['ג', 'גִּימֵל'], ['ד', 'דָּלֶת'], ['ה', 'הֵא'], ['ו', 'וָו'],
    ['ז', 'זַיִן'], ['ח', 'חֵית'], ['ט', 'טֵית'], ['י', 'יוֹד'], ['כ', 'כָּף'], ['ל', 'לָמֶד'],
    ['מ', 'מֵם'], ['נ', 'נוּן'], ['ס', 'סָמֶךְ'], ['ע', 'עַיִן'], ['פ', 'פֵּא'], ['צ', 'צָדִי'],
    ['ק', 'קוֹף'], ['ר', 'רֵישׁ'], ['ש', 'שִׁין'], ['ת', 'תָּו'],
  ];

  const screen = document.querySelector('#wheel');
  const canvas = screen.querySelector('.reel');
  const button = screen.querySelector('.spin');
  const result = screen.querySelector('.result');
  const chosen = screen.querySelector('.chosen'); // the round reads its letter from here

  let autoGo = 0; // the timer that starts the round after landing
  let state = 'idle'; // idle (at alef) | starting | spinning | dragging (in the hand) | stopping | landed
  let audio = null;
  let reel = null;

  // drawn only once it is needed, while the player reads the categories
  function prepare() {
    reel ??= window.LetterWheel.mount(canvas, {
      letters: LETTERS.map(([letter]) => letter),
      onTick: tick,
      onLand: land,
      onStop: (index, seconds) => window.Wheel.onStop?.(LETTERS[index][0], seconds),
      calmLanding: () => window.Wheel.quiet, // no confetti in "משחקי אימון"
      fixed: () => Boolean(window.RoomPlay?.active), // the friends' drums already know the letter
      // by hand: the letters that may come out, a finger on the drum, letting go, and a plain tap
      allowed: (index) => choices().includes(index),
      onGrab: () => {
        unlockSound();
        state = 'dragging';
        screen.classList.add('moving');
        button.textContent = 'עצרו!';
        button.disabled = true;
      },
      onRelease: () => {
        unlockSound();
        state = 'stopping';
        button.disabled = true;
      },
      onTap: () => { if (!button.disabled) press(); },
    });
  }

  function beep(frequency, delay, length, volume) {
    if (!audio || window.Sound?.muted) return;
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

  // The announcer (sounds/01 is alef): one .mp3 for each letter. Resolves when the call is over.
  // (A recording from record.html is a .wav: turn it into .mp3 before it goes into the folder.)
  // Online it plays through the AudioContext opened by the first tap, because iPhones
  // block a new <audio> that starts on its own. A page opened from disk cannot fetch.
  async function load(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(url);
    return audio.decodeAudioData(await response.arrayBuffer());
  }

  // what the announcer is saying now: the speaker button cuts it at once
  const voices = new Set();
  window.Sound?.onChange((muted) => {
    if (!muted) return;
    [...voices].forEach((stop) => stop());
    window.speechSynthesis?.cancel();
  });

  function playFile(url) {
    if (window.Sound?.muted) return Promise.resolve(); // the speaker button: all sounds off
    const element = () => {
      const clip = new Audio(url);
      return clip.play().then(() => new Promise((done) => {
        const stop = () => { voices.delete(stop); clip.pause(); done(); };
        voices.add(stop);
        clip.onended = () => { voices.delete(stop); done(); };
      }));
    };
    if (location.protocol === 'file:' || !audio) return element();
    // if the file cannot be fetched or decoded, try a plain <audio> before giving up
    return load(url).catch(() => null).then((buffer) => (buffer ? new Promise((done) => {
      if (window.Sound?.muted) { done(); return; } // muted while the file was loading
      const source = audio.createBufferSource();
      const stop = () => { voices.delete(stop); try { source.stop(); } catch {} done(); };
      source.buffer = buffer;
      source.connect(audio.destination);
      source.onended = () => { voices.delete(stop); done(); };
      voices.add(stop);
      source.start();
    }) : element()));
  }

  // the phone's own voice, only when the recording cannot be played
  function say(text) {
    if (!window.speechSynthesis || window.Sound?.muted) return;
    const words = new SpeechSynthesisUtterance(text);
    words.lang = 'he-IL';
    window.speechSynthesis.speak(words);
  }

  function announce(index) {
    const base = `sounds/${String(index + 1).padStart(2, '0')}`;
    // only the .mp3 is in the folder: asking for a .wav first cost two failed requests on every spin (26.12.2026)
    const spoken = playFile(`${base}.mp3`)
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

  // The letter of the previous round is kept, also after a reload.
  const LAST_KEY = 'eretz-ir-last-letter';
  let previous = null;
  try {
    previous = localStorage.getItem(LAST_KEY);
  } catch {
    // private mode: only this visit is remembered
  }

  function land(index) {
    state = 'landed';
    screen.classList.remove('moving');
    screen.classList.add('landed');
    const [letter, name] = LETTERS[index];
    previous = letter;
    try {
      localStorage.setItem(LAST_KEY, letter);
    } catch {}
    chosen.textContent = letter;
    result.textContent = `${name}!`;
    window.Wheel.onLand?.(letter);
    canvas.setAttribute('aria-label', letter);
    button.disabled = false;
    if (window.Wheel.quiet) beep(523, 0, 0.12, 0.12); // one short sound, no jingle and no announcer
    else {
      jingle();
      setTimeout(() => announce(index), 450);
    }
    // no time to think: the round starts by itself, right after the letter is called
    clearTimeout(autoGo);
    autoGo = setTimeout(() => {
      if (state === 'landed' && !screen.hidden && !screen.inert) screen.querySelector('.go').click(); // not while the screen is already leaving
    }, window.Wheel.quiet ? 1200 : 1800);
  }

  // Silent: back to alef, waiting for the next press.
  function reset() {
    clearTimeout(autoGo);
    prepare();
    reel.reset();
    state = 'idle';
    screen.classList.remove('landed', 'moving');
    chosen.textContent = '';
    result.textContent = '';
    canvas.setAttribute('aria-label', 'גלגל אותיות');
    button.disabled = false;
    button.textContent = 'סובבו';
  }

  // a letter that has words, and never the one of the previous round
  function choices() {
    const dare = LETTERS.findIndex(([letter]) => letter === window.Challenge?.letter?.()); // a friend's challenge: his letter
    if (dare >= 0) return [dare];
    const all = LETTERS.map((_, i) => i).filter((i) => LETTERS[i][0] !== previous);
    const only = window.Wheel.only; // "משחקי אימון": the letters that fit its categories
    if (only?.length) return LETTERS.map((_, i) => i).filter((i) => only.includes(LETTERS[i][0]));
    const open = all.filter((i) => window.WORDS?.[LETTERS[i][0]]?.length === window.CATEGORIES?.length);
    return open.length ? open : all;
  }

  function press() {
    if (window.Wheel.locked) return; // in a room only the host spins
    if (state === 'idle') {
      window.Wheel.onSpin?.();
      prepare();
      unlockSound();
      // the announcer calls alef, and only then the drum runs
      state = 'starting';
      screen.classList.add('moving');
      button.textContent = 'עצרו!';
      button.disabled = true;
      reel.charge();
      (window.Wheel.quiet ? new Promise((done) => setTimeout(done, 500)) : opening()).then(() => {
        if (state !== 'starting') return; // the player left the wheel meanwhile
        state = 'spinning';
        button.disabled = false;
        reel.spin();
      });
    } else if (state === 'spinning') {
      state = 'stopping';
      button.disabled = true;
      const from = choices();
      reel.stop(from[Math.floor(Math.random() * from.length)], 10 + Math.floor(Math.random() * 6));
    }
  }

  button.addEventListener('click', press);
  // another letter instead of the one that came out
  screen.querySelector('.respin').addEventListener('click', () => {
    reset();
    press();
  });
  // a tap on the drum does the same as the button (the drum itself reports it, with the swipes)
  document.addEventListener('keydown', (event) => {
    if (event.code !== 'Space' || screen.hidden || screen.inert || state === 'landed') return;
    event.preventDefault();
    if (!event.repeat) press();
  });
  document.addEventListener('keyup', (event) => {
    if (event.code === 'Space' && !screen.hidden && !screen.inert && state !== 'landed') event.preventDefault();
  });

  window.speechSynthesis?.getVoices(); // voices load lazily
  // in a room: the friends' drums follow the host's
  function remoteSpin() {
    prepare();
    if (state !== 'idle') return;
    state = 'spinning';
    screen.classList.add('moving');
    reel.charge();
    reel.spin();
  }
  // seconds: how long until the host's drum lands, so all land (and start to write) together
  function remoteLand(letter, seconds) {
    const landAt = performance.now() + (seconds || 0) * 1000;
    const index = LETTERS.findIndex(([l]) => l === letter);
    if (index < 0) return;
    if (state === 'idle') remoteSpin();
    state = 'stopping';
    if (seconds === undefined) setTimeout(() => reel.stop(index, 6), 400);
    else reel.stop(index, 3, landAt);
  }

  window.Wheel = { prepare, reset, remoteSpin, remoteLand, locked: false, quiet: false, only: null, onSpin: null, onStop: null, onLand: null };
})();
