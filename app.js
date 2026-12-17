const PROFILE_KEY = 'eretz-ir-profile';

function show(id) {
  document.querySelectorAll('.screen').forEach((screen) => {
    screen.hidden = screen.id !== id;
  });
  window.scrollTo(0, 0);
  document.querySelector(`#${id} h1`).focus({ preventScroll: true });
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
const stage = document.getElementById('stage');
const introVid = document.getElementById('introVid');
const loopVid = document.getElementById('loopVid');
const idleVid = document.getElementById('idleVid');
const SEEN_KEY = 'eretz-ir-intro-seen';
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const playBtn = document.querySelector('#open .play');

function stageState(state) {
  stage.dataset.state = state;
  playBtn.classList.toggle('ready', state === 'loop');
}

function startLoop() {
  idleVid.pause();
  introVid.pause();
  stageState('loop');
  loopVid.currentTime = 0;
  if (!calm) loopVid.play().catch(() => {});
}

function playIntro() {
  idleVid.pause();
  loopVid.pause();
  introVid.currentTime = 0;
  introVid.muted = false;
  stageState('intro');
  introVid.play().catch(() => stageState('still'));
}

function stopMedia() {
  idleVid.pause();
  introVid.pause();
  loopVid.pause();
}

introVid.addEventListener('ended', () => {
  try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* private mode */ }
  startLoop();
});
document.getElementById('introStart').addEventListener('click', playIntro);
stage.addEventListener('click', (event) => {
  if (stage.dataset.state === 'idle' && !event.target.closest('button')) playIntro();
});
document.getElementById('introSkip').addEventListener('click', () => {
  try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* private mode */ }
  startLoop();
});
// a video that cannot load: keep the still picture, the game works as usual
introVid.addEventListener('error', () => stageState('still'));
idleVid.addEventListener('error', () => stageState('still'));
if (calm) idleVid.pause();
loopVid.addEventListener('error', () => stageState('still'));

let seen = false;
try { seen = localStorage.getItem(SEEN_KEY) === '1'; } catch { /* private mode */ }
if (seen) startLoop();

// the spinning logo: one at a time, stopped when the home screen is left
let stopLogo = null;
const logoBox = document.getElementById('homeLogo');
try {
  stopLogo = window.CityPlanet.mount(logoBox);
} catch {
  logoBox.innerHTML = '<img src="art/logo/logo-sticker.webp?v=1" alt="" width="100" height="100">';
}

document.querySelector('#open .play').addEventListener('click', () => {
  stopMedia();
  if (typeof stopLogo === 'function') stopLogo();
  stopLogo = null;
  finish({});
});
document.querySelector('.skip').addEventListener('click', () => {
  form.reset();
  finish({});
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  finish(Object.fromEntries(new FormData(form)));
});

if (document.getElementById(location.hash.slice(1))) show(location.hash.slice(1));
