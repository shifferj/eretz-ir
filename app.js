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
    box.innerHTML = '<img src="art/logo/logo-sticker.webp?v=5" alt="">';
  }
}

function show(id) {
  document.querySelectorAll('.screen').forEach((screen) => {
    screen.hidden = screen.id !== id;
  });
  screenLogo(id);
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
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const playBtn = document.querySelector('#open .play');

function stageState(state) {
  stage.dataset.state = state;
  playBtn.classList.toggle('ready', state === 'loop');
}

function startLoop() {
  introVid.pause();
  stageState('loop');
  loopVid.currentTime = 0;
  if (!calm) loopVid.play().catch(() => {});
}

// Liam starts talking by himself. A phone blocks sound until the first tap:
// then he plays silently with a speaker sign, and the tap starts him over with sound.
let heard = false;

function playWithSound() {
  heard = true;
  loopVid.pause();
  introVid.muted = false;
  introVid.currentTime = 0;
  stage.dataset.sound = 'on';
  stageState('intro');
  return introVid.play();
}

function autoStart() {
  if (calm) {
    stage.dataset.sound = 'off';
    return;
  }
  playWithSound().catch(() => {
    if (!introVid.paused) return; // a tap already started him
    heard = false;
    stage.dataset.sound = 'off';
    introVid.muted = true;
    introVid.play().catch(() => {});
  });
}

function stopMedia() {
  introVid.pause();
  loopVid.pause();
}

introVid.addEventListener('ended', startLoop);
document.getElementById('introSkip').addEventListener('click', startLoop);
document.getElementById('open').addEventListener('click', (event) => {
  if (heard || event.target.closest('.play, .introskip')) return;
  playWithSound().catch(() => {});
});
// a video that cannot load: keep the still picture, the game works as usual
introVid.addEventListener('error', () => stageState('still'));
loopVid.addEventListener('error', () => stageState('still'));

if (!document.getElementById(location.hash.slice(1))) autoStart();

// the spinning logo: one at a time, stopped when the home screen is left
let stopLogo = null;
const logoBox = document.getElementById('homeLogo');
try {
  stopLogo = window.CityPlanet.mount(logoBox);
} catch {
  logoBox.innerHTML = '<img src="art/logo/logo-sticker.webp?v=5" alt="" width="100" height="100">';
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
