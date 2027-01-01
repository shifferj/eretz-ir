const PROFILE_KEY = 'eretz-ir-profile';

// the spinning logo of the dark screens: one at a time, only while its screen is shown
let stopScreenLogo = null;
function screenLogo(id) {
  if (typeof stopScreenLogo === 'function') stopScreenLogo();
  stopScreenLogo = null;
  const box = document.querySelector(`#${id} .spinlogo`);
  if (!box) return;
  box.replaceChildren();
  try {
    stopScreenLogo = window.CityPlanet.mount(box);
  } catch {
    box.innerHTML = '<img src="art/logo/logo-sticker.webp?v=97" alt="">';
  }
}

// A new screen comes up from below and the old one leaves upwards, like a reel. With reduced motion: at once.
let endMove = null; // finishes the move that is running, if any
const SLIDE = { duration: 650, easing: 'cubic-bezier(.32, .72, 0, 1)', fill: 'both' };

function show(id) {
  const next = document.getElementById(id);
  endMove?.();
  const screens = [...document.querySelectorAll('.screen')];
  const old = screens.find((screen) => !screen.hidden && screen !== next);
  if (old?.id === 'open') stopHome();
  if (id === 'open') startLoop();
  if (id === 'open' && !stopLogo) {
    try {
      stopLogo = window.CityPlanet.mount(logoBox);
    } catch {}
  }
  screenLogo(id);
  window.scrollTo(0, 0);

  if (!old || !next.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    screens.forEach((screen) => { screen.hidden = screen !== next; });
  } else {
    screens.forEach((screen) => { screen.hidden = screen !== next && screen !== old; });
    next.classList.add('entering');
    old.classList.add('leaving');
    old.inert = true;
    document.body.classList.add('sliding');
    const color = getComputedStyle(next).backgroundColor;
    if (color !== 'rgba(0, 0, 0, 0)') document.body.style.background = color;
    // a whole window of travel, also for the table, which is shorter than the window
    const far = `${window.innerHeight}px`;
    const coming = next.animate([{ transform: `translateY(${far})` }, { transform: 'translateY(0)' }], SLIDE);
    const going = old.animate([{ transform: 'translateY(0)' }, { transform: `translateY(-${far})` }], SLIDE);
    let over = false;
    endMove = () => {
      if (over) return;
      over = true;
      coming.cancel();
      going.cancel();
      old.hidden = true;
      old.inert = false;
      old.classList.remove('leaving');
      next.classList.remove('entering');
      document.body.classList.remove('sliding');
      document.body.style.background = '';
      endMove = null;
    };
    coming.finished.then(() => endMove?.(), () => endMove?.());
  }
  // inside the same tap: the phone only opens the keyboard for a focus that comes from a tap
  window.LiamMood?.[id === 'results' ? 'enter' : 'leave']?.(); // Liam's clip plays only while the results show
  next.querySelector('h1').focus({ preventScroll: true });
}

function finish(profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // private mode: the game still works, the answers are just not kept
  }
  window.Match.start();
}

const form = document.querySelector('#about form');

// no age screen: the game starts straight from the opening (the #about markup stays hidden, unused)
const loopVid = document.getElementById('loopVid');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelector('#open .play').classList.add('ready');

// Liam no longer talks here (Guy, 29.12.2026): he only moves, silently. His song introduces him, before the first match.
function startLoop() {
  if (!calm) loopVid.play().catch(() => {}); // a phone that saves battery may refuse: the still picture stays
}

// leaving the home screen: its video and its logo stop
function stopHome() {
  loopVid.pause();
  if (typeof stopLogo === 'function') stopLogo();
  stopLogo = null;
}

if (!document.getElementById(location.hash.slice(1))) startLoop();

// the spinning logo: one at a time, stopped when the home screen is left
let stopLogo = null;
const logoBox = document.getElementById('homeLogo');
try {
  stopLogo = window.CityPlanet.mount(logoBox);
} catch {
  logoBox.innerHTML = '<img src="art/logo/logo-sticker.webp?v=97" alt="" width="100" height="100">';
}

function startGame() {
  stopHome();
  if (window.Match.resume()) return; // a match that was left between rounds (match.js)
  finish({});
}
document.querySelector('#homeBottom .newgame').addEventListener('click', () => {
  stopHome();
  finish({});
});
document.querySelector('#open .play').addEventListener('click', startGame);

// a swipe up on the home screen starts the game too (only here: during a round there is no swipe)
let swipe = null;
const home = document.getElementById('open');
home.addEventListener('pointerdown', (event) => {
  if (event.isPrimary) swipe = { x: event.clientX, y: event.clientY, t: performance.now() };
});
home.addEventListener('pointerup', (event) => {
  if (!swipe) return;
  const dx = event.clientX - swipe.x;
  const dy = event.clientY - swipe.y;
  const quick = performance.now() - swipe.t < 800;
  swipe = null;
  if (quick && dy < -70 && Math.abs(dy) > Math.abs(dx)) startGame();
});
home.addEventListener('pointercancel', () => { swipe = null; });
document.querySelector('.skip').addEventListener('click', () => {
  form.reset();
  finish({});
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  finish(Object.fromEntries(new FormData(form)));
});

if (document.getElementById(location.hash.slice(1))) show(location.hash.slice(1));
