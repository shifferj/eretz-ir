// The rival's mood in the results: one of two clips, chosen only by the score (see design/LIAM-RESULTS.md).
// set(mood) is called on every redraw of the results; the same mood again does nothing.
(() => {
  const face = document.querySelector('#results .face');
  if (!face) return;
  const clips = { win: face.querySelector('video.win'), sulk: face.querySelector('video.sulk') };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let current = null; // the mood that shows
  let wanted = null; // the mood waiting its half second
  let timer = 0;
  let seen = false; // the results screen is on
  let last = null; // the mood the screen had when it was left, for coming back without a redraw

  let held = false; // the drumroll: the clip waits for the reveal (hold / release)
  const play = (mood) => {
    const clip = clips[mood];
    if (!clip || calm.matches || held) return;
    clip.currentTime = 0;
    clip.play?.().catch(() => {});
  };

  // the new mood shows now; the old clip stops after the fade
  function apply(mood) {
    const old = current;
    current = mood;
    wanted = null;
    face.dataset.mood = mood;
    face.setAttribute('aria-label', window.Rivals?.current().media[mood]?.label || '');
    if (!seen) return;
    play(mood);
    if (old && old !== mood) setTimeout(() => { if (current !== old) clips[old]?.pause?.(); }, calm.matches ? 0 : 280);
  }

  function set(mood) {
    if (mood === current && !wanted) return;
    if (mood === wanted) return;
    clearTimeout(timer);
    // the first mood of a round, or a screen that is not on: no waiting
    if (!current || !seen || calm.matches) return apply(mood);
    if (mood === current) { wanted = null; return; } // it went back before the wait ended
    wanted = mood;
    timer = setTimeout(() => apply(mood), 500);
  }

  // on entering, the right clip shows at once; on leaving, both stop and the next round starts clean
  function enter() {
    seen = true;
    if (wanted) { clearTimeout(timer); apply(wanted); }
    else if (current) play(current);
    else if (last) apply(last);
  }
  function leave() {
    if (!seen) return;
    seen = false;
    held = false;
    clearTimeout(timer);
    wanted = null;
    last = current || last;
    current = null;
    Object.values(clips).forEach((clip) => clip?.pause?.());
  }

  // hold: the face stays still until release (the reveal after the drumroll), which starts the clip of the mood that shows
  function hold() { held = true; }
  function release() {
    if (!held) return;
    held = false;
    if (seen && current) play(current);
  }
  window.LiamMood = { set, enter, leave, hold, release };
})();
