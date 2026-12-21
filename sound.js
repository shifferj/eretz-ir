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
  const draw = () => {
    button.textContent = muted ? '🔇' : '🔊';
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
})();
