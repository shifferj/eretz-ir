// One switch for every sound in the game (the speaker button, saved on this phone), and the result sounds.
//   Sound.muted / Sound.toggle() / Sound.onChange(fn)   the switch
//   Sfx.ready(url) / Sfx.play(url) / Sfx.stop()          short sound files, volume 0.6, through the Web Audio context
(() => {
  const KEY = 'eretz-ir-muted';
  let muted = false;
  try { muted = localStorage.getItem(KEY) === '1'; } catch {}
  const listeners = new Set();

  window.Sound = {
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch {}
      listeners.forEach((fn) => fn(muted));
      return muted;
    },
    // returns the way to stop listening
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };

  // ---- the speaker button: inside the phone frame, upper left ----
  const button = document.createElement('button');
  button.id = 'soundBtn';
  button.type = 'button';
  // white filled icons (not emoji), the same on every phone and computer
  const SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.5v5h4l5.5 4.6V4.9L7 9.5H3z"/>';
  const ICONS = {
    on: `${SPEAKER}<path d="M15.6 8.6a4.6 4.6 0 0 1 0 6.8M18.2 5.9a8.4 8.4 0 0 1 0 12.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    off: `${SPEAKER}<path d="M16 9.6l5 4.8M21 9.6l-5 4.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  };
  const draw = () => {
    button.innerHTML = `<span class="ico">${muted ? ICONS.off : ICONS.on}</span>`;
    button.setAttribute('aria-label', muted ? 'להפעיל צלילים' : 'להשתיק את כל הצלילים');
    button.setAttribute('aria-pressed', String(muted));
  };
  draw();
  button.addEventListener('click', () => window.Sound.toggle());
  window.Sound.onChange(draw);
  document.body.append(button);

  // ---- result sounds ----
  const VOLUME = 0.6;
  const Context = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  const buffers = new Map(); // url -> decoded sound, or null when it could not be loaded
  const loading = new Map();
  let playing = []; // the sounds that are playing now

  const context = () => {
    if (!Context) return null;
    if (!ctx) {
      try { ctx = new Context(); } catch { return null; }
    }
    return ctx;
  };
  // a phone lets sound start only after a touch: the first touch anywhere opens it
  const unlock = () => {
    if (window.navigator?.audioSession) window.navigator.audioSession.type = 'playback'; // iPhone: also with the silent switch on
    context()?.resume();
  };
  ['pointerdown', 'touchend', 'keydown', 'click'].forEach((type) => document.addEventListener(type, unlock, { capture: true, passive: true }));

  function load(url) {
    if (buffers.has(url)) return Promise.resolve(buffers.get(url));
    if (loading.has(url)) return loading.get(url);
    const audio = context();
    if (!audio || location.protocol === 'file:') { buffers.set(url, null); return Promise.resolve(null); }
    const job = fetch(url)
      .then((response) => { if (!response.ok) throw new Error(url); return response.arrayBuffer(); })
      .then((data) => new Promise((resolve, reject) => audio.decodeAudioData(data, resolve, reject)))
      .catch(() => null)
      .then((buffer) => { buffers.set(url, buffer); loading.delete(url); return buffer; });
    loading.set(url, job);
    return job;
  }

  function stop() {
    playing.forEach((entry) => entry.stop());
    playing = [];
  }
  window.Sound.onChange((now) => { if (now) stop(); });

  window.Sfx = {
    // load ahead, so the sound is there at the moment it is needed
    preload(urls) { urls.filter(Boolean).forEach(load); },
    // true when this file can play right now (loaded, sound on, the context is running)
    ready(url) { return !muted && Boolean(url) && Boolean(buffers.get(url)) && ctx?.state === 'running'; },
    duration(url) { return buffers.get(url)?.duration || 0; },
    // plays once; resolves when it ends (or at once if it cannot play). force: also when muted (developer menu)
    play(url, { force = false } = {}) {
      if (!url || (muted && !force)) return Promise.resolve(false);
      return load(url).then((buffer) => {
        const audio = ctx;
        if (!buffer || !audio) return false;
        audio.resume?.();
        return new Promise((resolve) => {
          const source = audio.createBufferSource();
          const gain = audio.createGain();
          gain.gain.value = VOLUME;
          source.buffer = buffer;
          source.connect(gain).connect(audio.destination);
          const entry = { stop: () => { try { source.stop(); } catch {} resolve(false); } };
          source.onended = () => { playing = playing.filter((e) => e !== entry); resolve(true); };
          playing.push(entry);
          source.start();
        });
      });
    },
    stop,
  };

  // ---- background music: a quiet loop on the home screen, "השחקן שלי" and the results; never in a round, the wheel, the picks or the bonus ----
  // Web Audio (a looping buffer source), so the loop has no gap. It fades in and out, never cuts. The speaker button silences it too.
  // It also waits while the opening video talks, while a character's song plays, and (results) until the drumroll and the character's sound are over.
  // volume: the one number to tune (0 to 1)
  const MUSIC = { url: 'sounds/music/bg-loop.mp3', volume: 0.15, fadeIn: 1.2, fadeOut: 0.8, fadeMute: 0.25 };
  const SCREENS = new Set(['open', 'me', 'results']);
  const holds = new Set();
  let song = null; // { source, gain }
  let starting = false;
  let stopTimer = 0;

  const wanted = () => {
    if (muted || holds.size) return false;
    const visible = [...document.querySelectorAll('.screen:not([hidden])')];
    if (!visible.length || !visible.every((screen) => SCREENS.has(screen.id))) return false;
    if (document.querySelector('#open:not([hidden]) #stage[data-state="intro"]')) return false; // Liam is talking
    return !document.querySelector('.song'); // a character's song is playing
  };
  const ramp = (to, seconds) => {
    const gain = song.gain.gain;
    const now = ctx.currentTime;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(to, now + seconds);
  };
  function refresh() {
    if (!Context) return;
    if (muted && song) { // the speaker button: silence at once, no fade and no timer that a busy screen could keep pushing back
      clearTimeout(stopTimer);
      const gone = song;
      song = null;
      try { gone.gain.gain.cancelScheduledValues(0); gone.gain.gain.value = 0; } catch {}
      try { gone.source.stop(); } catch {}
      try { gone.gain.disconnect(); } catch {}
      return;
    }
    if (wanted()) {
      clearTimeout(stopTimer);
      if (song) { ramp(MUSIC.volume, MUSIC.fadeIn); return; }
      if (starting || !ctx || ctx.state !== 'running') return; // retried after the first touch (unlock) and on every change
      starting = true;
      load(MUSIC.url).then((buffer) => {
        starting = false;
        if (!buffer || song || !wanted() || ctx.state !== 'running') return;
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        gain.gain.value = 0;
        source.buffer = buffer;
        source.loop = true;
        source.connect(gain).connect(ctx.destination);
        song = { source, gain };
        source.start();
        ramp(MUSIC.volume, MUSIC.fadeIn);
      });
    } else if (song) {
      ramp(0, MUSIC.fadeOut);
      const gone = song;
      clearTimeout(stopTimer);
      stopTimer = setTimeout(() => { // after the fade the source stops, and starts again from the beginning
        try { gone.source.stop(); } catch {}
        if (song === gone) song = null;
      }, MUSIC.fadeOut * 1000 + 80);
    }
  }
  window.Music = {
    // another part of the game asks for quiet (name) until it lets go: hold('reveal', true) ... hold('reveal', false)
    hold(name, on = true) { if (on) holds.add(name); else holds.delete(name); refresh(); },
    refresh,
    get playing() { return Boolean(song); },
  };
  window.Sound.onChange(refresh);
  ['pointerdown', 'touchend', 'keydown', 'click'].forEach((type) => document.addEventListener(type, () => setTimeout(refresh, 60), { capture: true, passive: true }));
  new MutationObserver(refresh).observe(document.body, { attributes: true, attributeFilter: ['hidden', 'data-state'], subtree: true }); // a screen changes, the opening changes
  new MutationObserver(refresh).observe(document.body, { childList: true }); // a song layer opens or closes
  setTimeout(refresh, 0);
})();
