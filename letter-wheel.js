// The 3D letter wheel: a real curved drum drawn on a canvas, no library and no WebGL.
// const w = LetterWheel.mount(canvas, { letters, onTick, onLand });
// w.charge()  sets off slowly, while the announcer speaks      w.spin()  full speed
// w.stop(index, least)  lands on letters[index], at least that many letters further on
// w.reset()  back to the first letter      w.destroy()
// w.stop(index, least, landAt)  the same, but lands at that moment (performance.now()): a room's drums land together
// onStop(index, seconds): the letter is now known, and the drum lands on it in that many seconds. fixed(): a stopping drum may not be caught again
// By hand: a finger on the drum stops it, a drag turns it, and the speed of the swipe decides how far it goes on.
// Options for that: allowed(index) says which letters may come out, onGrab(), onRelease(), onTap().
(() => {
  const INK = '#14131A';
  const TILES = [['#22E06B', '#0B8A3C', '#A8FBC7'], ['#FFC400', '#B97F00', '#FFE995'], ['#FFFFFF', '#A9ACB9', '#FFFFFF']];
  const ARC = 176;      // height of one letter along the drum, at 390 wide
  const RADIUS = 300;
  const EYE = 820;      // distance of the eye from the front of the drum
  const WIDTH = 392;    // drum width at its front
  const SPEED = 19;     // letters per second at full speed
  const SETTLE = 0.62;  // seconds of the small swing after the braking, before the letter is called
  const FONT = (px) => `400 ${px}px "Varela Round", Rubik, "Arial Hebrew", Arial, sans-serif`;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const colorOf = (i, n) => (i === n - 1 ? 1 : i % 3);

  function box(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function glyph(c, letter, x, y, px) {
    c.font = FONT(px);
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    const m = c.measureText(letter);
    // optical centre of this letter itself, so yod and lamed sit right too
    const up = Math.min(m.actualBoundingBoxAscent, px * 0.72);
    c.fillText(letter, x, y + up / 2 - Math.max(0, m.actualBoundingBoxDescent) / 4);
  }

  // all the letters in one long strip, sharp, and two smeared copies for the speed
  function strips(letters, scale) {
    const make = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
    const n = letters.length;
    const sharp = make(WIDTH * scale, ARC * n * scale);
    const c = sharp.getContext('2d');
    c.scale(scale, scale);
    c.fillStyle = INK;
    c.fillRect(0, 0, WIDTH, ARC * n);
    letters.forEach((letter, i) => {
      const [face, side, light] = TILES[colorOf(i, n)];
      const y = i * ARC;
      c.fillStyle = side;
      box(c, 24, y + 6, WIDTH - 48, ARC - 10, 26);
      c.fill();
      c.fillStyle = light;
      box(c, 24, y + 5, WIDTH - 48, ARC - 22, 26);
      c.fill();
      c.fillStyle = face;
      box(c, 24, y + 10, WIDTH - 48, ARC - 27, 24);
      c.fill();
      c.fillStyle = INK;
      glyph(c, letter, WIDTH / 2, y + ARC / 2 - 3, 186);
      // bulbs on the two rims
      for (const x of [12, WIDTH - 12]) for (const k of [0, 0.5]) {
        c.fillStyle = k ? '#FFFFFF' : '#FFC400';
        c.beginPath();
        c.arc(x, y + ARC * k + (k ? 0 : 1), 5.5, 0, 7);
        c.fill();
      }
    });
    // each pass averages the strip with itself, moved twice as far: six passes make 64 steps
    const smear = (reach, passes) => {
      let from = make(WIDTH * scale / 2, ARC * n * scale / 2);
      let to = make(from.width, from.height);
      from.getContext('2d').drawImage(sharp, 0, 0, from.width, from.height);
      const unit = 2 * reach * ARC * scale / 2 / 2 ** passes;
      for (let k = 0; k < passes; k++) {
        const d = to.getContext('2d');
        const half = unit * 2 ** k / 2;
        for (const [shift, alpha] of [[-half, 1], [half, 0.5]]) {
          d.globalAlpha = alpha;
          for (const wrap of [0, shift < 0 ? from.height : -from.height]) d.drawImage(from, 0, shift + wrap);
        }
        [from, to] = [to, from];
      }
      return from;
    };
    return [sharp, smear(0.1, 4), smear(0.36, 6)];
  }

  function mount(canvas, options = {}) {
    const letters = options.letters ?? [...'אבגדהוזחטיכלמנסעפצקרשת'];
    const n = letters.length;
    const ctx = canvas.getContext('2d');
    let strip = null;
    let rows = [];
    let shade = null;
    let W = 0, H = 0, ratio = 1, unit = 1, middle = 0;
    let mode = 'idle', position = 0, speed = 0, clock = 0, raf = 0, last = 0, kick = 0, pop = 0, popSpeed = 0, sparks = [], stopping = null, pace = 0.016, coarse = false, lighter = false, base = 0, started = 0, push = 0, queued = null, dead = false, pxPerLetter = ARC;

    function measure() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const light = coarse && (mode === 'spin' || mode === 'stop');
      if (!w || !h || (w === W && h === H && light === lighter)) return;
      // a phone's address bar comes and goes and changes the height: the drum keeps its place and shape
      if (w !== W || Math.abs(h - base) > 160) base = h;
      W = w; H = h; lighter = light;
      ratio = Math.min(window.devicePixelRatio || 1, light ? 1.25 : 2);
      canvas.width = Math.round(W * ratio);
      canvas.height = Math.round(H * ratio);
      middle = base * (options.middle ?? 0.43);
      // as wide as the screen, and tall enough to fill it
      unit = Math.min(W / 390, 1.25);
      const reach = Math.max(middle, (base - middle) * 0.9) / 283;
      const tall = Math.max(1, Math.min(reach / unit, 1.2));
      pxPerLetter = ARC * unit * tall; // how far a finger moves for one letter, at the middle of the drum
      // for every screen row: which point of the drum is seen there
      rows = [];
      const step = light ? 3 : 1.5;
      let angle = -1.5;
      const yOf = (a) => RADIUS * Math.sin(a) * EYE / (EYE + RADIUS * (1 - Math.cos(a))) * unit * tall;
      const top = yOf(-1.4), bottom = yOf(1.4);
      for (let y = top; y < bottom; y += step) {
        while (yOf(angle) < y) angle += 0.0008;
        rows.push({ y: y + middle, arc: angle * RADIUS / ARC, size: EYE / (EYE + RADIUS * (1 - Math.cos(angle))), angle });
      }
      rows.forEach((row, i) => { row.next = (rows[i + 1] ?? row).arc; });
      rows.step = step;
      shade = ctx.createLinearGradient(0, top + middle, 0, bottom + middle);
      for (let i = 0; i <= 24; i++) {
        const a = rows[Math.round((i / 24) * (rows.length - 1))].angle;
        const lit = Math.max(0, Math.cos(a * 1.02)) ** 1.3 * (1 - Math.abs(i / 12 - 1) ** 5);
        shade.addColorStop(i / 24, `rgba(20,19,26,${(1 - lit).toFixed(3)})`);
      }
    }

    function surface(image, alpha) {
      const tile = image.height / n;
      ctx.globalAlpha = alpha;
      for (const row of rows) {
        let from = (position + 0.5 + row.arc) % n;
        if (from < 0) from += n;
        const high = Math.max(1, (row.next - row.arc) * tile);
        const wide = WIDTH * row.size * unit;
        const at = Math.min(from * tile, image.height - high);
        ctx.drawImage(image, 0, at, image.width, high, (W - wide) / 2, row.y, wide, rows.step + 0.6);
      }
      ctx.globalAlpha = 1;
    }

    function arrow(side) {
      // the two pointers flick when a letter passes
      ctx.save();
      ctx.translate(side > 0 ? W : 0, middle);
      ctx.scale(side * unit, unit);
      ctx.rotate(-kick * 0.35);
      const shape = (dx) => { ctx.beginPath(); ctx.moveTo(6, -30 + dx); ctx.lineTo(-34, dx); ctx.lineTo(6, 30 + dx); ctx.closePath(); };
      ctx.lineJoin = 'round';
      ctx.lineWidth = 10;
      ctx.fillStyle = ctx.strokeStyle = INK; ctx.lineWidth = 18; shape(3); ctx.stroke(); ctx.fill();
      ctx.fillStyle = ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 5; shape(0); ctx.stroke(); ctx.fill();
      ctx.restore();
    }

    function card(i) {
      const [face, side, light] = TILES[colorOf(i, n)];
      const grow = 0.62 + 0.38 * pop;
      const size = Math.min(W - 44, 330) * grow;
      const tilt = calm() || options.calmLanding?.() ? 0 : Math.sin(clock * 1.6) * 0.035;
      ctx.fillStyle = `rgba(20,19,26,${0.78 * Math.min(1, Math.max(0, pop))})`;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.translate(W / 2, middle);
      ctx.rotate(tilt);
      const deep = 26 * grow;
      ctx.fillStyle = side;
      for (let k = deep; k > 0; k -= 1) { box(ctx, -size / 2, -size / 2 + k, size, size, 54 * grow); ctx.fill(); }
      ctx.fillStyle = light;
      box(ctx, -size / 2, -size / 2, size, size, 54 * grow); ctx.fill();
      ctx.fillStyle = face;
      box(ctx, -size / 2, -size / 2 + 7 * grow, size, size - 7 * grow, 52 * grow); ctx.fill();
      ctx.fillStyle = INK;
      glyph(ctx, letters[i], 0, 3 * grow, 300 * size / 330);
      ctx.restore();
    }

    function paint() {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = INK;
      ctx.fillRect(0, 0, W, H);
      if (!strip || !rows.length) return;
      const fast = Math.abs(speed) / SPEED;
      if (fast < 0.12) surface(strip[0], 1);
      else if (fast < 0.5) { surface(strip[0], 1); surface(strip[1], Math.min(1, (fast - 0.12) / 0.2)); if (fast > 0.32) surface(strip[2], (fast - 0.32) / 0.18); }
      else surface(strip[2], 1);
      ctx.fillStyle = shade;
      ctx.fillRect(0, rows[0].y - 3, W, rows[rows.length - 1].y - rows[0].y + 8);
      // a thin gloss, where the light meets the drum
      const gloss = ctx.createLinearGradient(0, middle - 150 * unit, 0, middle - 70 * unit);
      gloss.addColorStop(0, 'rgba(255,255,255,0)'); gloss.addColorStop(0.5, 'rgba(255,255,255,.2)'); gloss.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gloss;
      ctx.fillRect(28 * unit, middle - 150 * unit, W - 56 * unit, 80 * unit);
      if (mode !== 'landed') { arrow(1); arrow(-1); }
      else {
        card(((Math.round(position) % n) + n) % n);
        for (const s of sparks) {
          ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.r); ctx.fillStyle = s.c;
          ctx.fillRect(-s.w / 2, -s.h / 2 * Math.cos(s.f), s.w, s.h * Math.cos(s.f)); ctx.restore();
        }
      }
    }

    function land() {
      position = ((Math.round(position) % n) + n) % n;
      speed = 0;
      mode = 'landed';
      pop = calm() ? 1 : 0; popSpeed = calm() ? 0 : 9;
      sparks = calm() || options.calmLanding?.() ? [] : Array.from({ length: 46 }, (_, k) => {
        const a = (k / 46) * Math.PI * 2 + Math.random() * 0.3, v = 330 + Math.random() * 420;
        return { x: W / 2 + Math.cos(a) * 120, y: middle + Math.sin(a) * 120, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 220, r: a, vr: Math.random() * 10 - 5, f: 0, vf: 6 + Math.random() * 8, w: 9 + Math.random() * 8, h: 16 + Math.random() * 12, c: TILES[k % 3][0] };
      });
      options.onLand?.(position, letters[position]);
    }

    function move(dt) {
      const before = Math.round(position);
      if ((mode === 'charge' || mode === 'spin') && calm()) {
        speed = 0; // reduced motion: the drum waits, and the letter simply appears
      } else if (mode === 'charge' || mode === 'spin') {
        // one smooth pull: slowly while the announcer speaks, and then up to full speed
        started += dt;
        const ease = Math.min(1, started / (mode === 'charge' ? 0.8 : 1)) ** 2;
        speed = push + ((mode === 'charge' ? 1.1 : SPEED) - push) * ease;
        position += speed * dt;
        if (queued && mode === 'spin' && started >= 1) { const ask = queued; queued = null; api.stop(...ask); }
      } else if (mode === 'stop') {
        const s = stopping;
        s.t += dt;
        // a given landing time is kept by the clock, also on a phone that draws slowly or was asleep
        if (s.landAt) s.t = Math.max(s.t, s.time + SETTLE - (s.landAt - performance.now()) / 1000);
        const was = position;
        if (s.t < s.time) {
          // the same speed at the start of the braking, a little past the letter at its end
          position = s.from + s.way * (1 - (1 - s.t / s.time) ** 3);
        } else {
          const t = s.t - s.time;
          position = s.to + (s.dir ?? 1) * 0.13 * Math.exp(-7 * t) * Math.cos(13 * t);
          if (t > SETTLE) return land();
        }
        speed = (position - was) / dt;
      } else if (mode === 'drag') {
        speed *= Math.exp(-9 * dt); // the drum is in the hand: it blurs only as fast as the hand moves
      } else if (mode === 'landed') {
        popSpeed += ((1 - pop) * 190 - popSpeed * 15) * dt;
        pop += popSpeed * dt;
        sparks = sparks.filter((s) => s.y < H + 40);
        for (const s of sparks) { s.vy += 1100 * dt; s.vx *= 1 - 1.2 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt; s.f += s.vf * dt; }
      }
      if (Math.round(position) !== before && mode !== 'idle' && mode !== 'landed') { kick = 1; options.onTick?.(); }
      kick *= Math.exp(-16 * dt);
    }

    function frame(now) {
      if (dead) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - (last || now)) / 1000, 0.05);
      last = now;
      // a slow phone gets a lighter drum, once
      if (mode === 'spin' && dt) {
        pace += (dt - pace) * 0.08;
        if (pace > 0.025 && !coarse) coarse = true;
      }
      if (!canvas.clientWidth) return; // the screen is hidden
      clock += dt;
      measure();
      // small steps keep the springs steady on a slow phone
      for (let left = dt; left > 0; left -= 1 / 120) move(Math.min(left, 1 / 120));
      paint();
    }

    const build = () => { if (!dead) strip = strips(letters, Math.min(window.devicePixelRatio || 1, 2) > 1 ? 1.5 : 1); };
    Promise.resolve(document.fonts?.load(FONT(100), 'א')).catch(() => {}).then(build);
    raf = requestAnimationFrame(frame);

    // The finger: it stops a spinning drum, turns it by hand, and a fast swipe sends it on its way.
    const touch = { id: null, y0: 0, from: 0, grabbed: false, samples: [] };
    const wrap = (p) => ((Math.round(p) % n) + n) % n;
    const okLetter = (p) => !options.allowed || options.allowed(wrap(p));

    function setPosition(p) {
      const before = Math.round(position);
      position = p;
      if (Math.round(position) !== before) { kick = 1; options.onTick?.(); }
    }

    // let go: a slow release settles on the nearest allowed letter, a swipe goes as far as its speed asks
    function release() {
      const now = performance.now();
      const recent = touch.samples.filter((s) => now - s.t < 110);
      let v = 0;
      if (recent.length >= 2) {
        const a = recent[0], b = recent[recent.length - 1];
        if (b.t > a.t) v = (b.p - a.p) / ((b.t - a.t) / 1000);
      }
      v = Math.max(-40, Math.min(40, v));
      const strong = Math.abs(v) >= 3;
      const dir = v >= 0 ? 1 : -1;
      const reach = Math.abs(v) * 0.75; // letters it would travel at this speed
      const here = Math.round(position);
      let best = null;
      for (let p = here - 45; p <= here + 45; p++) {
        if (!okLetter(p)) continue;
        const way = p - position;
        if (strong && way * dir < 0.5) continue;
        const score = strong ? Math.abs(Math.abs(way) - reach) : Math.abs(way);
        if (!best || score < best.score) best = { p, way, score };
      }
      if (!best) best = { p: here, way: here - position };
      const side = strong ? dir : (Math.sign(best.way) || 1);
      const way = best.p + side * 0.13 - position;
      const pace = Math.max(Math.abs(v), 4);
      stopping = { from: position, to: best.p, way, dir: side, t: 0, time: Math.min(4.5, Math.max(0.4, 3 * Math.abs(way) / pace)) };
      speed = v;
      mode = 'stop';
      options.onRelease?.();
      options.onStop?.(wrap(best.p), stopping.time + SETTLE);
    }

    function grab(event) {
      touch.grabbed = true;
      touch.y0 = event.clientY;
      touch.from = position;
      touch.samples = [];
      mode = 'drag';
      speed = 0;
      queued = null;
      options.onGrab?.();
    }

    canvas.addEventListener('pointerdown', (event) => {
      if (touch.id !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
      if (mode === 'charge' || mode === 'landed' || (mode === 'stop' && options.fixed?.())) return;
      touch.id = event.pointerId;
      touch.y0 = event.clientY;
      touch.grabbed = false;
      try { canvas.setPointerCapture(event.pointerId); } catch { /* the finger is already gone */ }
      // a turning drum is caught right away; a still one waits to see if this is a tap or a swipe
      if (!calm() && (mode === 'spin' || mode === 'stop')) grab(event);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (event.pointerId !== touch.id || calm()) return;
      if (!touch.grabbed) {
        if (Math.abs(event.clientY - touch.y0) < 6) return;
        grab(event);
        return;
      }
      setPosition(touch.from - (event.clientY - touch.y0) / pxPerLetter);
      touch.samples.push({ t: performance.now(), p: position });
      if (touch.samples.length > 8) touch.samples.shift();
      const [a, b] = [touch.samples[Math.max(0, touch.samples.length - 3)], touch.samples[touch.samples.length - 1]];
      if (b.t > a.t) speed = Math.max(-SPEED * 1.5, Math.min(SPEED * 1.5, (b.p - a.p) / ((b.t - a.t) / 1000)));
    });
    const lift = (event) => {
      if (event.pointerId !== touch.id) return;
      touch.id = null;
      try { canvas.releasePointerCapture(event.pointerId); } catch { /* nothing to release */ }
      if (touch.grabbed) { touch.grabbed = false; release(); }
      else if (event.type === 'pointerup') options.onTap?.();
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);

    const api = {
      get mode() { return mode; },
      get letter() { return letters[((Math.round(position) % n) + n) % n]; },
      charge() { if (mode === 'idle') { mode = 'charge'; started = 0; push = 0; } },
      spin() {
        if (mode === 'spin' || mode === 'stop') return;
        if (mode === 'landed') position = ((position % n) + n) % n;
        push = mode === 'charge' ? speed : 0; // goes on from the speed it already has
        started = 0; queued = null; sparks = []; mode = 'spin';
      },
      stop(index, least = 10, landAt = 0) {
        if (mode !== 'spin') return;
        const left = Math.max(0, (landAt - performance.now()) / 1000);
        if (calm()) {
          const now = () => { if (mode !== 'spin') return; position = index; land(); };
          if (landAt) { setTimeout(now, left * 1000); return; }
          options.onStop?.(index, 0);
          return now();
        }
        if (started < 1) { queued = [index, least, landAt]; return; } // pressed while still picking up speed
        let to = Math.ceil(position) + least;
        while (((to % n) + n) % n !== index) to += 1;
        let time = 3 * (to + 0.13 - position) / speed;
        if (landAt) {
          // the time is given: of the turns that end on the letter, the one closest to the speed it already has
          time = Math.max(0.4, left - SETTLE);
          while (Math.abs(to + n - position - speed * time / 3) < Math.abs(to - position - speed * time / 3)) to += n;
        }
        const way = to + 0.13 - position;
        stopping = { from: position, to, way, t: 0, time, landAt };
        mode = 'stop';
        options.onStop?.(index, time + SETTLE);
      },
      reset() { mode = 'idle'; position = 0; speed = 0; sparks = []; touch.id = null; touch.grabbed = false; },
      destroy() { dead = true; cancelAnimationFrame(raf); },
    };
    return api;
  }
  window.LetterWheel = { mount };
})();
