// The songs page (Guy, 1.1.2027): the songs of the characters the player has met, to hear again.
// Only one locked shadow follows, so the page never tells how many rivals there are.
// The list comes from rivals.js: a new rival with a song shows up here by itself. Also opens from eretzir.app/#songs
(() => {
  const screen = document.querySelector('#songs');
  if (!screen || !window.Rivals) return;
  const list = screen.querySelector('.songlist');
  const clipOf = (card) => card.unlockClip || card.replayClip;
  // card: the first picture of the song without the letters and the logo (Guy, 1.1.2027)
  const withSong = () => Object.values(window.Rivals.cards).filter((card) => window.Results.hasClip(clipOf(card)));

  function draw() {
    const open = withSong().filter((card) => window.Rivals.isOpen(card.id));
    const next = withSong().find((card) => !window.Rivals.isOpen(card.id));
    const before = next && window.Rivals.cards[next.unlockAfter];
    list.innerHTML = open.map((card) => `<li><button type="button" class="songcard" data-song="${card.id}">
        <span class="pic"><img src="${clipOf(card).card || clipOf(card).poster}" alt=""><i aria-hidden="true">▶</i></span>
        <span class="songname">${clipOf(card).label}</span></button></li>`).join('')
      + (next ? `<li class="songcard shut"><span class="pic"><img src="${next.media.play.still}" alt=""><i aria-hidden="true">🔒</i></span>
        <span class="songname">נצחו את ${before.name} כדי לשמוע</span></li>` : '');
  }

  function openSongs() {
    draw();
    show('songs');
    screen.querySelector('.scroll').scrollTop = 0;
  }

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-song]');
    if (!button) return;
    const card = window.Rivals.cards[button.dataset.song];
    // heard here: it does not play again by itself before the first match (match.js), as on its own page (liam/index.html)
    if (card.songFirst) { try { localStorage.setItem(`eretz-ir-song-${card.id}`, '1'); } catch {} }
    window.Results.playSong({ ...clipOf(card), say: '' }, () => button.focus({ preventScroll: true }), 'סגירה ✕');
  });
  screen.querySelector('.songs-go').addEventListener('click', () => startGame());
  document.querySelector('#homeBottom .songsbtn').addEventListener('click', openSongs);
  if (!screen.hidden) draw(); // came in by #songs (app.js)
})();
