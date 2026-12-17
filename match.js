// A match is 3 rounds against Liam: the computer picks the categories, then you, then Liam.
// The winner is whoever has more points over all three.
(() => {
  const ROUNDS = 3;
  const LIAM_PICKS = ['עיר', 'מקצוע', 'מאכל', 'שם של בן', 'אישיות מפורסמת']; // what he is good at

  const screen = document.querySelector('#intro');
  let round = 1;
  let total = { mine: 0, his: 0 };

  function toWheel() {
    show('wheel');
    // after a round the wheel still shows the last letter: this press takes it back to alef
    const wheel = document.querySelector('#wheel');
    if (wheel.classList.contains('landed')) wheel.querySelector('.spin').click();
  }

  function intro(title, line, picked) {
    window.Picked.set(picked);
    const seconds = window.Picked.seconds();
    screen.querySelector('h1').textContent = `סיבוב ${round} מתוך ${ROUNDS}`;
    screen.querySelector('.sub').textContent = title;
    screen.querySelector('.bubble').textContent = line;
    screen.querySelector('ul').replaceChildren(...picked.map((category) => {
      const item = document.createElement('li');
      item.textContent = window.CATEGORIES[category];
      return item;
    }));
    screen.querySelector('.time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} דקות`;
    show('intro');
  }

  function begin() {
    if (round === 1) {
      const all = window.CATEGORIES.map((name, i) => i).sort(() => Math.random() - 0.5);
      intro('המחשב בחר את הקטגוריות', 'היריב שלכם הוא ליאם הגיימר. בהצלחה!', all.slice(0, 5).sort((a, b) => a - b));
    } else if (round === 2) {
      window.Picked.open();
    } else {
      intro('ליאם בחר את הקטגוריות', 'עכשיו זה המגרש שלי!', LIAM_PICKS.map((name) => window.CATEGORIES.indexOf(name)));
    }
  }

  screen.querySelector('.play').addEventListener('click', toWheel);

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
