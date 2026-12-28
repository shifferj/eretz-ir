// "One left" (Guy, 28.12.2026): a link from a post opens a table that is full except one row. The visitor fills that row,
// sees what it is worth, and is invited to a whole round. eretzir.app/?one=p
(() => {
  // one entry for each video: the letter, the rows that are already filled, and the category left for the visitor
  const PUZZLES = {
    p: { letter: 'פ', rows: [['ארץ', 'פולין'], ['עיר', 'פתח תקווה'], ['חי', 'פיל'], ['צומח', 'פלפל']], ask: 'מקצוע' },
  };
  const key = new URLSearchParams(location.search).get('one');
  const puzzle = Object.prototype.hasOwnProperty.call(PUZZLES, key) ? PUZZLES[key] : null;
  if (!puzzle) return;

  const { letter, rows, ask } = puzzle;
  const category = window.CATEGORIES.indexOf(ask);
  const screen = document.createElement('main');
  screen.className = 'screen dark';
  screen.id = 'one';
  screen.hidden = true;
  screen.innerHTML = `
    <div class="spinlogo" role="img" aria-label="ארץ עיר"></div>
    <h1 tabindex="-1">נשארה אחת!</h1>
    <p class="sub">תשלימו אותה</p>
    <ul></ul>
    <form novalidate>
      <label><span></span><input type="text" maxlength="40" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></label>
      <p class="answer" role="status"></p>
      <button class="big check" type="submit">בדקו אותי</button>
    </form>
    <p class="meet" hidden><img src="" alt="ליאם" width="96" height="96"><b>יפה. עכשיו בואו נראה אתכם מולי!</b></p>
    <button class="big whole" type="button" hidden>לסיבוב שלם</button>
    <a class="tune" href="liam/" hidden>קודם תכירו את ליאם 🎤</a>`;
  screen.querySelector('ul').append(...rows.map(([name, word]) => {
    const row = document.createElement('li');
    row.innerHTML = '<span></span><b></b>';
    row.querySelector('span').textContent = name;
    row.querySelector('b').textContent = word;
    return row;
  }));
  screen.querySelector('label span').textContent = ask;
  document.querySelector('.screen').parentNode.append(screen);

  const form = screen.querySelector('form');
  const input = screen.querySelector('input');
  const answer = screen.querySelector('.answer');
  const check = screen.querySelector('.check');
  const whole = screen.querySelector('.whole');
  // whoever plays against Liam (every new player) meets him here, with his song if they like (Guy, 28.12.2026).
  // A player who already reached another rival gets only the plain button
  const rival = window.Rivals.current();
  const liam = rival.id === 'liam';
  if (liam) {
    screen.querySelector('.meet img').src = rival.media.win.still;
    whole.textContent = 'לסיבוב שלם מול ליאם';
  }
  input.value = letter; // already written, as in the game

  const say = (text, good) => {
    answer.textContent = text;
    answer.dataset.good = good ? '1' : '';
  };
  function solved(points) {
    say(`נכון! ${points} נקודות`, true);
    input.readOnly = true;
    input.blur();
    screen.classList.add('solved');
    check.hidden = true;
    whole.hidden = false;
    screen.querySelector('.meet').hidden = !liam;
    screen.querySelector('.tune').hidden = !liam;
  }

  let busy = false;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || input.readOnly) return;
    const word = input.value.trim();
    if (word.length < 2) return say(`כתבו ${ask} באות ${letter}`);
    const known = window.Scoring.judge(word, letter, category);
    if (known.points > 0) return solved(known.points);
    if (!known.unknown && known.mark !== '?') return say(known.why);
    // not on the list: the judge, as after a real round
    busy = true;
    check.disabled = true;
    say('בודקים...');
    let found = null;
    try {
      found = await window.checkWord(word, ask);
    } catch {}
    busy = false;
    check.disabled = false;
    if (found === null || found === undefined) return say('לא הצלחנו לבדוק, נסו שוב');
    if (found === 'none') return say('המילה לא קיימת, נסו מילה אחרת');
    if (!found) return say(`לא זוהה כ${ask}, נסו מילה אחרת`);
    const config = window.SCORING_CONFIG;
    solved(config.tiers[found === true ? config.approvedTier : found]);
  });
  input.addEventListener('input', () => say(''));
  // to the game as anyone opens it; the address no longer leads back here
  whole.addEventListener('click', () => { location.href = location.pathname; });

  const open = () => {
    show('one');
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', open);
  else open();
})();
