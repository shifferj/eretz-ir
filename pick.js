// Choosing the categories. The clock follows from how many were picked.
(() => {
  const MIN = 5;
  const MAX = 7;
  const KEY = 'eretz-ir-categories';
  const screen = document.querySelector('#pick');
  const chips = screen.querySelector('.chips');
  const time = screen.querySelector('.time');
  const button = screen.querySelector('.play');

  // 70 seconds for five, and 15 more for every extra category
  const secondsFor = (count) => 70 + 15 * (count - MIN);

  let chosen = [0, 1, 2, 3, 4];
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved) && saved.length >= MIN && saved.length <= MAX && saved.every((i) => window.CATEGORIES[i])) chosen = saved;
  } catch {
    // nothing saved: the five base categories
  }

  chips.append(...window.CATEGORIES.map((name, i) => {
    const label = document.createElement('label');
    label.innerHTML = `<input type="checkbox" value="${i}"><span>${name}</span>`;
    label.firstChild.checked = chosen.includes(i);
    return label;
  }));

  function update() {
    chosen = [...chips.querySelectorAll('input:checked')].map((input) => Number(input.value));
    const seconds = secondsFor(chosen.length);
    const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    button.disabled = chosen.length < MIN;
    // at the maximum, the rest wait until one is unticked
    chips.querySelectorAll('input').forEach((input) => (input.disabled = !input.checked && chosen.length >= MAX));
    time.textContent = button.disabled
      ? `חסרות עוד ${MIN - chosen.length}`
      : `${chosen.length} קטגוריות, ${clock} דקות`;
  }

  chips.addEventListener('change', update);
  screen.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    try {
      localStorage.setItem(KEY, JSON.stringify(chosen));
    } catch {}
    window.Match.toWheel();
  });

  window.Picked = {
    list: () => chosen,
    seconds: () => secondsFor(chosen.length),
    // categories someone else picked, for this round only
    set: (list) => (chosen = list),
    open: () => {
      update(); // back to the player's own ticks
      show('pick');
    },
  };
  update();
})();
