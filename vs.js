// A link that opens a match against Liam at once, for a post: eretzir.app/?vs=liam (Guy, 29.12.2026)
(() => {
  const params = new URLSearchParams(location.search);
  if (params.get('vs') !== 'liam' || ['c', 'room', 'group', 'one'].some((key) => params.has(key))) return;

  // the home screen stays covered (index.html) until it is really gone, so it is not seen before the song or after it
  const cover = document.querySelector('.direct-cover');
  const uncover = () => { cover?.remove(); document.documentElement.classList.remove('direct'); };
  function hold() {
    const home = document.getElementById('open');
    const still = document.querySelector('.song .song-still');
    const drop = () => cover?.remove(); // the song shows the same picture in the same place
    if (still && !still.complete) { still.addEventListener('load', drop); still.addEventListener('error', drop); } else drop();
    if (home.hidden) { uncover(); return; }
    new MutationObserver((list, watch) => {
      if (home.hidden) { watch.disconnect(); uncover(); }
    }).observe(home, { attributes: true, attributeFilter: ['hidden'] });
  }

  function open() {
    history.replaceState(null, '', location.pathname); // a reload opens the game as usual
    let kept = null;
    try { kept = JSON.parse(localStorage.getItem('eretz-ir-match')); } catch {}
    // a match left in the middle against someone else is not thrown away: the home screen offers to go on with it
    if (kept && kept.rival !== 'liam' && !document.querySelector('#homeBottom .newgame').hidden) { uncover(); return; }
    window.Rivals.preview('liam'); // for this match only: the rival the player reached stays saved
    stopHome();
    if (!window.Match.resume()) window.Match.start(); // the first time, his song comes first (match.js)
    hold();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', open);
  else open();
})();
