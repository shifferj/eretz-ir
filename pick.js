// Choosing the categories. The clock follows from how many were picked.
(() => {
  const MIN = 5;
  const MAX = 7;
  const KEY = 'eretz-ir-categories';
  const screen = document.querySelector('#pick');
  const chips = screen.querySelector('.chips');
  const button = screen.querySelector('.big');

  // the player chooses the time, up to three minutes, for every round. 70 seconds unless chosen otherwise.
  const TIME_KEY = 'eretz-ir-seconds';
  const TIME_OPTIONS = [70, 90, 120, 150, 180];
  const clockOf = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  let seconds = TIME_OPTIONS[0];
  try {
    const saved = Number(localStorage.getItem(TIME_KEY));
    if (TIME_OPTIONS.includes(saved)) seconds = saved;
  } catch {
    // nothing saved: 70 seconds
  }
  const current = () => seconds;

  let chosen = [0, 1, 2, 3, 4];
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved) && saved.length >= MIN && saved.length <= MAX && saved.every((i) => window.CATEGORIES[i])) {
      const kept = saved.filter((i) => !window.RETIRED?.has(i)); // a saved choice may still hold a category that left
      if (kept.length >= MIN) chosen = kept;
    }
  } catch {
    // nothing saved: the five base categories
  }

  chips.append(...window.CATEGORIES.map((name, i) => [name, i]).filter(([, i]) => !window.Bonus?.isBonus(i) && !window.RETIRED?.has(i)).map(([name, i]) => {
    const label = document.createElement('label');
    label.innerHTML = `<input type="checkbox" value="${i}"><span>${name}</span>`;
    label.firstChild.checked = chosen.includes(i);
    return label;
  }));

  function update() {
    chosen = [...chips.querySelectorAll('input:checked')].map((input) => Number(input.value));
    button.disabled = chosen.length < MIN;
    // at the maximum, the rest wait until one is unticked
    chips.querySelectorAll('input').forEach((input) => (input.disabled = !input.checked && chosen.length >= MAX));
    const missing = MIN - chosen.length;
    button.textContent = missing === 1 ? 'חסרה עוד אחת' : missing > 1 ? `חסרות עוד ${missing}` : 'יאללה לגלגל';
  }

  chips.addEventListener('change', update);

  // the manual time, on the choosing screen and on the screen before rounds 1 and 3
  const timeBoxes = [...document.querySelectorAll('.timepick')];
  timeBoxes.forEach((select) => {
    select.replaceChildren(...TIME_OPTIONS.map((s) => new Option(clockOf(s), s)));
    select.value = seconds;
  });
  timeBoxes.forEach((select) => select.addEventListener('change', () => {
    seconds = Number(select.value);
    timeBoxes.forEach((other) => (other.value = select.value));
    try {
      localStorage.setItem(TIME_KEY, String(seconds));
    } catch {}
  }));
  screen.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    try {
      localStorage.setItem(KEY, JSON.stringify(chosen));
    } catch {}
    window.Match.toWheel();
  });

  window.Picked = {
    list: () => chosen,
    seconds: current,
    // categories someone else picked, for this round only
    set: (list) => (chosen = list),
    open: () => {
      update(); // back to the player's own ticks
      show('pick');
    },
  };
  update();
})();
