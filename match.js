// A match is 3 rounds against the rival (rivals.js): the computer picks the categories, then you, then the rival.
// The winner is whoever has more points over all three.
(() => {
  const ROUNDS = 3;

  const screen = document.querySelector('#intro');
  let round = 1;
  let total = { mine: 0, his: 0 };

  // the strips at the top: how many of the rounds are behind us, this one included
  function strips() {
    document.querySelectorAll('.strips').forEach((box) => {
      box.setAttribute('aria-label', `סיבוב ${round} מתוך ${ROUNDS}`);
      box.replaceChildren(...Array.from({ length: ROUNDS }, (_, i) => {
        const strip = document.createElement('i');
        strip.className = i < round ? 'on' : '';
        return strip;
      }));
    });
  }

  // round 3 is the rival's: his screen has him in it, as a video once the file is there
  const liamVideo = screen.querySelector('.liamstage video');
  liamVideo.addEventListener('playing', () => liamVideo.classList.add('ready'));
  function liamStage(on) {
    screen.classList.toggle('liams', on);
    if (on && !matchMedia('(prefers-reduced-motion: reduce)').matches) liamVideo.play().catch(() => {});
    else liamVideo.pause();
  }

  function toWheel() {
    liamVideo.pause();
    window.Wheel.reset(); // after a round it still shows the last letter
    show('wheel');
  }

  function intro(line, picked) {
    window.Picked.set(picked);
    screen.querySelector('h1').textContent = `סיבוב ${round}`;
    screen.querySelector('.lead').textContent = line;
    screen.querySelector('ul').replaceChildren(...picked.map((category) => {
      const item = document.createElement('li');
      item.textContent = window.CATEGORIES[category];
      item.className = item.textContent.length > 10 ? 'long' : '';
      return item;
    }));
    liamStage(round === ROUNDS);
    show('intro');
  }

  function begin() {
    strips();
    window.Wheel.prepare();
    if (round === 1) {
      const all = (window.Bonus?.playable() ?? window.CATEGORIES.map((name, i) => i)).sort(() => Math.random() - 0.5);
      intro('ואלה הקטגוריות שהמחשב בחר', all.slice(0, 5).sort((a, b) => a - b));
    } else if (round === 2) {
      window.Picked.open();
    } else {
      const rival = window.Rivals.current();
      intro(`ואלה הקטגוריות ש${rival.name} ${window.Rivals.g(rival, 'בחר', 'בחרה')}`, rival.picks.map((name) => window.CATEGORIES.indexOf(name)).filter((i) => i >= 0));
    }
  }

  screen.querySelector('.big').addEventListener('click', toWheel);

  window.Match = {
    toWheel,
    round: () => round,
    rounds: ROUNDS,
    total: () => total,
    start() {
      round = 1;
      total = { mine: 0, his: 0 };
      begin();
    },
    // called from the results, with the points of the round that just ended
    next(mine, his) {
      if (round === ROUNDS) return this.start();
      total = { mine: total.mine + mine, his: total.his + his };
      round += 1;
      begin();
    },
  };
})();
