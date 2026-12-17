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

  // a slower player may set the time by hand: it then replaces the automatic time, for every round
  const TIME_KEY = 'eretz-ir-seconds';
  const TIME_OPTIONS = [90, 120, 150, 180, 240, 300];
  const clockOf = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  let manual = null;
  try {
    const saved = Number(localStorage.getItem(TIME_KEY));
    if (TIME_OPTIONS.includes(saved)) manual = saved;
  } catch {
    // nothing saved: the automatic time
  }
  const current = () => manual ?? secondsFor(chosen.length);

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
    const clock = clockOf(current());
    button.disabled = chosen.length < MIN;
    // at the maximum, the rest wait until one is unticked
    chips.querySelectorAll('input').forEach((input) => (input.disabled = !input.checked && chosen.length >= MAX));
    time.textContent = button.disabled
      ? `חסרות עוד ${MIN - chosen.length}`
      : `${chosen.length} קטגוריות, ${clock} דקות`;
  }

  chips.addEventListener('change', update);

  // the manual time, on the choosing screen and on the screen before rounds 1 and 3
  const timeBoxes = [screen, document.querySelector('#intro')].map((where) => {
    const label = document.createElement('label');
    label.className = 'timepick';
    label.innerHTML = `<span>זמן לסיבוב</span><select><option value="">לפי הקטגוריות</option>${TIME_OPTIONS.map((s) => `<option value="${s}">${clockOf(s)} דקות</option>`).join('')}</select>`;
    label.querySelector('select').value = manual ?? '';
    where.querySelector('.time').after(label);
    return label.querySelector('select');
  });
  timeBoxes.forEach((select) => select.addEventListener('change', () => {
    manual = select.value ? Number(select.value) : null;
    timeBoxes.forEach((other) => (other.value = select.value));
    try {
      if (manual) localStorage.setItem(TIME_KEY, String(manual));
      else localStorage.removeItem(TIME_KEY);
    } catch {}
    update();
    document.querySelector('#intro .time').textContent = `${clockOf(current())} דקות`;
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
