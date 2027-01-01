// Sends what happened in a round to the owner's Google Sheet, without names, to improve the game.
// Sends only from the public site (eretzir.app, and the old github.io address), once ENDPOINT holds the sheet's web app address.
(() => {
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbwvH1BoCngdKus73rhGYpeLJzXEm3yzzFaX5SU-Em-USLqzrMOVC5XgTlFEFIAQIkqFpw/exec';
  // only the public site collects: not the claude.ai preview, not files opened from the computer
  if (!ENDPOINT || !/(^|\.)(eretzir\.app|github\.io)$/.test(location.hostname)) return;

  let player = '';
  let age = '';
  try {
    player = localStorage.getItem('eretz-ir-player') || Math.random().toString(36).slice(2, 10);
    localStorage.setItem('eretz-ir-player', player);
  } catch {}

  // the owner's own browser (visits.js, ?mine=1) is written as 'test', which the daily report leaves out
  window.report = (data) => {
    try {
      age = JSON.parse(localStorage.getItem('eretz-ir-profile'))?.age ?? '';
    } catch {}
    // a plain-text, no-cors post is what Apps Script accepts from another site
    fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', keepalive: true, body: JSON.stringify({ player: window.notCounted ? 'test' : player, age, ...data }) })
      .catch(() => {});
  };

  // players are told, on the first screens
  document.getElementById('homeBottom').insertAdjacentHTML('beforeend', '<p class="homenote">התוצאות נשמרות בלי שם, כדי לשפר את המשחק. <a href="privacy.html">פרטיות</a></p>');
  document.querySelector('#about .sub').textContent = 'כדי להתאים את המשחק. בלי שם ובלי פרטים מזהים.';

  const form = document.querySelector('#results .feedback');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = form.querySelector('textarea').value.trim();
    if (!text) return;
    window.report({ type: 'comment', text });
    form.querySelector('textarea').value = '';
    form.querySelector('[role="status"]').textContent = 'נשלח, תודה!';
  });
})();
