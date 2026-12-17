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
document.querySelector('#open .play').addEventListener('click', () => finish({}));
document.querySelector('.skip').addEventListener('click', () => {
  form.reset();
  finish({});
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  finish(Object.fromEntries(new FormData(form)));
});

if (document.getElementById(location.hash.slice(1))) show(location.hash.slice(1));
