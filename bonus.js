// The bonus question (Guy's idea, 19.12.2026): who presses "סיימתי" before the time is up may take one bonus question,
// with its own short clock. Each time a different kind, one only. Right adds 10 to 20 points; wrong or no answer costs 10 (Guy, 19.12).
// The kinds are hidden categories: the results judge them like any row (rules here, the AI for the rest), and objections work.
// "משפט משיר": there is no list of song lines in the game (the lyrics belong to their writers); the AI checks each line.
// Loaded after basics.js.
(() => {
  const KINDS = [
    { name: 'משפט משיר', icon: '🎵', seconds: 30, ask: (l) => `משפט משיר שמתחיל ב־${l}`, help: 'שורה אמיתית משיר שמכירים' },
    { name: 'מתחילה ונגמרת באות', icon: '🔁', seconds: 20, ask: (l) => `מילה שמתחילה ונגמרת ב־${l}`, help: 'למשל: ש → שמש' },
    { name: 'שלוש מילים', icon: '🎯', seconds: 25, ask: (l) => `משפט של 3 מילים שכולן מתחילות ב־${l}`, help: 'למשל: ג → גמד גידל גמבה' },
    { name: 'דאבל', icon: '✌️', seconds: 20, ask: (l) => `דאבל ${l}: מילה שמתחילה ב־${l} ויש בה ${l} לפחות פעמיים`, help: 'למשל: שמש, בובה, שרשרת, ברבור' },
    { name: 'רגש או תחושה', icon: '💗', seconds: 20, ask: (l) => `רגש או תחושה שמתחילים ב־${l}`, help: 'למשל: א → אהבה (רגיל), אופוריה (נדיר)' },
    { name: 'שם תואר', icon: '✨', seconds: 15, ask: (l) => `שם תואר שמתחיל ב־${l}`, help: 'מילה שמתארת. ג → גדול (רגיל), גחמני (נדיר)' },
  ];
  // a word that starts and ends with the letter: common (10), then regular (15); anything else right is checked by the AI
  const BOTH_WORDS = {
    'א': ['אבא,אמא', 'אלפא'], 'ב': ['בקבוק', 'בוב'], 'ג': ['גג', ''], 'ד': ['דוד', 'דד'],
    'ה': ['הפתעה,הצגה,הגנה,הודעה', 'הלכה,הבטחה,הרצאה,השקעה,הלוואה,הכנה,הפסקה,היסטוריה,הגדה'],
    'ו': ['וו', 'ואו'], 'ז': ['זז,זוז', 'זיז'], 'ח': ['חוח', 'חח'], 'ט': ['טקסט', 'טיט,טקט,טוויסט'],
    'י': ['יוני,יולי,יפני,יהודי', 'ישראלי,יומי,ידני,ירושלמי,יבשתי'], 'כ': ['כך', 'כוך,כרך'],
    'ל': ['לול', 'ליל,לבלבל,לגלגל,לצלצל,לסלסל,לטלטל'], 'מ': ['מים,מקום,משקפיים,מכנסיים', 'מדים,מחסום,מספריים,מילים'],
    'נ': ['נגן,נתן', 'ניסן,ניסיון,נאמן,נמען'], 'ס': ['סוס', 'סטטוס,סינוס'], 'פ': ['פרצוף', 'פוף'], 'צ': ['צץ', ''],
    'ק': ['קליק', 'קלאסיק'], 'ר': ['רדאר', 'רוקר,ראפר,רוטר'], 'ש': ['שמש,שש,שלוש', 'שורש'],
    'ת': ['תות,תכלת,תוכנית', 'תרבות,תקשורת,תלבושת,תספורת,תחפושת,תשתית'],
  };

  // feelings: common (10), regular (15), rare (20); anything else right is checked by the AI
  const FEELINGS = {
    'א': ['אהבה,אושר,אכזבה', 'אדישות', 'אופוריה'], 'ב': ['בושה,בדידות,בהלה', 'ביטחון,בוז', 'בלבול'],
    'ג': ['גאווה,געגוע,גועל', 'גיחוך', ''], 'ד': ['דאגה,דיכאון', 'דחייה', 'דכדוך'],
    'ה': ['התרגשות,הפתעה,הקלה', 'התלהבות,השראה,הנאה', 'הכרת תודה'], 'ז': ['זעם', 'זעזוע,זלזול', ''],
    'ח': ['חרדה,חשש,חמלה', 'חיבה,חרטה', 'חדווה'], 'ט': ['טינה', 'טירוף', ''], 'י': ['ייאוש', 'יראה', 'יגון'],
    'כ': ['כעס,כאב', 'כמיהה', 'כבדות'], 'ל': ['לחץ', 'להט', 'לאות'], 'מ': ['מתח,מבוכה', 'מרמור,מועקה', 'מלנכוליה'],
    'נ': ['נחת', 'נוסטלגיה,נקמנות', 'נכאים'], 'ס': ['סקרנות,סבל', 'סיפוק,סלידה', ''],
    'ע': ['עצב,עצבנות,עלבון', 'עליזות,עייפות', 'עגמה'], 'פ': ['פחד', 'פליאה,פאניקה', ''], 'צ': ['צער', 'ציפייה', ''],
    'ק': ['קנאה', 'קורת רוח', ''], 'ר': ['רוגע,רחמים', 'רוגז', ''], 'ש': ['שמחה,שנאה,שעמום', 'שלווה,שביעות רצון', ''],
    'ת': ['תסכול,תקווה', 'תדהמה,תשוקה', 'תוגה'],
  };

  // the kinds become categories at the end of the list, never offered in a normal round
  const cats = window.CATEGORIES;
  const index = {};
  KINDS.forEach((kind) => {
    if (!cats.includes(kind.name)) {
      cats.push(kind.name);
      const at = cats.length - 1;
      Object.keys(window.WORDS).forEach((letter) => {
        const own = kind.name === 'מתחילה ונגמרת באות' ? [...(BOTH_WORDS[letter] || ['', '']), '']
          : kind.name === 'רגש או תחושה' ? FEELINGS[letter] || ['', '', ''] : ['', '', ''];
        window.WORDS[letter][at] = own;
        if (window.EASY?.[letter]) window.EASY[letter][at] = '';
      });
    }
    index[kind.name] = cats.indexOf(kind.name);
  });
  const isBonus = (category) => Object.values(index).includes(category);
  // these kinds take as many words as the player manages; the best word scores in full, each other valid word a little (scoring-config.js, bonusExtraWord)
  const MULTI = ['רגש או תחושה', 'שם תואר', 'דאבל', 'מתחילה ונגמרת באות'];
  const multi = (category) => MULTI.includes(kindOf(category)?.name);
  const kindOf = (category) => KINDS.find((k) => index[k.name] === category);
  // the categories a normal round may use
  const playable = () => cats.map((_, i) => i).filter((i) => !isBonus(i));

  // the rules a bonus answer must meet before anyone checks the words; key is the cleaned word (no spaces, final letters made plain)
  function rule(category, word, key, letter) {
    const name = kindOf(category)?.name;
    const words = word.trim().split(/\s+/).filter(Boolean);
    if (name === 'מתחילה ונגמרת באות' && key.slice(-1) !== letter) return `לא נגמרת ב־${letter}`;
    if (name === 'משפט משיר' && words.length < 2) return 'צריך משפט משיר, לא מילה אחת';
    if (name === 'שם תואר' && words.length > 2) return 'צריך שם תואר, מילה אחת';
    if (name === 'דאבל' && (words.length > 1 || key.split(letter).length - 1 < 2)) return `צריך מילה אחת עם ${letter} לפחות פעמיים`;
    if (name === 'שלוש מילים') {
      if (words.length < 3) return 'צריך משפט של שלוש מילים';
      if (!words.every((w) => w.startsWith(letter))) return `כל מילה צריכה להתחיל ב־${letter}`;
    }
    return '';
  }
  // kinds with no list at all go straight to the AI
  const askOnly = (category) => ['משפט משיר', 'שלוש מילים', 'שם תואר', 'דאבל'].includes(kindOf(category)?.name);

  // ---------- the offer, the question and its clock, on the round screen ----------
  const screen = document.querySelector('#round');
  const box = document.createElement('div');
  box.className = 'bonus';
  box.hidden = true;
  screen?.append(box);
  let pending = null; // { category, words: [...] } for the results
  let timer = 0;

  function pickKind() {
    let last = '';
    try {
      last = localStorage.getItem('eretz-ir-last-bonus') || '';
    } catch {}
    const choices = KINDS.filter((k) => k.name !== last);
    const kind = choices[Math.floor(Math.random() * choices.length)];
    try {
      localStorage.setItem('eretz-ir-last-bonus', kind.name);
    } catch {}
    return kind;
  }

  // done: called with no arguments when the player says no, answers, or the clock runs out
  function offer(letter, done) {
    pending = null;
    box.hidden = false;
    box.innerHTML = `<div class="card"><p class="gift">🎁</p><h2>שאלת בונוס?</h2><p>נכון: עד ${window.SCORING_CONFIG.tiers[3]} נקודות נוספות. טעות או בלי תשובה: ${-window.SCORING_CONFIG.bonusMiss} פחות.</p>
      <div class="row"><button type="button" class="yes">כן, תביא!</button><button type="button" class="no">לא, לתוצאות</button></div></div>`;
    box.querySelector('.no').addEventListener('click', () => close(done));
    box.querySelector('.yes').addEventListener('click', () => ask(letter, done));
  }

  function ask(letter, done) {
    const kind = pickKind();
    const many = MULTI.includes(kind.name);
    let left = kind.seconds;
    box.innerHTML = `<div class="card"><p class="kind">${kind.icon}</p><h2>${kind.ask(letter)}</h2><p class="help">${many ? 'כמה מילים שתספיק! הכי טובה בניקוד מלא, כל אחת נוספת +' + window.SCORING_CONFIG.bonusExtraWord : kind.help}</p>
      <p class="clock">${left}</p>
      <form><input type="text" maxlength="70" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="${many ? 'enter' : 'send'}" value="${letter}">
      <button type="submit">${many ? 'הוסף' : 'שלח'}</button></form>
      ${many ? '<p class="msg" role="status"></p><ul class="words" aria-label="המילים שלך"></ul><button type="button" class="finish">סיימתי</button>' : ''}</div>`;
    const input = box.querySelector('input');
    const clock = box.querySelector('.clock');
    const words = []; // the words of a category kind, in the order they were added
    input.focus();
    input.setSelectionRange(1, 1);

    // a word of a category kind: the reason it cannot be added, or ''
    const refuse = (text) => {
      const S = window.Scoring;
      const key = S.clean(text);
      if (!key.startsWith(S.norm(letter))) return `לא מתחילה ב־${letter}`;
      const broken = rule(index[kind.name], text, key, letter);
      if (broken) return broken;
      if (words.some((w) => S.clean(w) === key)) return 'כבר הוספת את זה';
      const used = [...document.querySelectorAll('#round .answers input')].map((el) => S.clean(el.value)).filter((k) => k.length > 1);
      if (used.includes(key)) return 'כבר כתבת את זה בסיבוב';
      return '';
    };
    const drawWords = () => {
      const list = box.querySelector('.words');
      list.replaceChildren(...words.map((word, i) => {
        const item = document.createElement('li');
        const label = document.createElement('span');
        label.textContent = word; // typed text goes in as text
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = '✕';
        remove.setAttribute('aria-label', `להסיר את ${word}`);
        remove.addEventListener('click', () => { words.splice(i, 1); drawWords(); input.focus(); });
        item.append(label, remove);
        return item;
      }));
    };
    // true when the word (if there is one) went into the list
    const add = () => {
      const text = input.value.trim();
      const msg = box.querySelector('.msg');
      if (text.length < 2) return false;
      const why = refuse(text);
      msg.textContent = why;
      if (why) return false;
      words.push(text);
      input.value = letter;
      input.setSelectionRange(1, 1);
      drawWords();
      return true;
    };
    const send = () => {
      clearInterval(timer);
      let text = input.value.trim();
      if (many) {
        if (text.length > 1) add(); // what is typed and not yet added still counts, if it is fine
        pending = { category: index[kind.name], words: [...words] };
      } else {
        // took the bonus: an answer, or no answer (just the letter), both go to the results; no answer costs 10
        pending = { category: index[kind.name], words: text.length > 1 ? [text] : [] };
      }
      close(done);
    };
    box.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      if (many) add(); // Enter adds a word
      else send();
    });
    box.querySelector('.finish')?.addEventListener('click', send);
    timer = setInterval(() => {
      left -= 1;
      clock.textContent = left;
      clock.classList.toggle('hurry', left <= 5);
      if (left <= 0) send();
    }, 1000);
  }

  function close(done) {
    clearInterval(timer);
    box.hidden = true;
    box.innerHTML = '';
    done?.();
  }

  // the results take the answer once
  function take() {
    const answer = pending;
    pending = null;
    return answer;
  }

  window.Bonus = { MISS: window.SCORING_CONFIG.bonusMiss, // the number lives in scoring-config.js
     offer, take, isBonus, multi, playable, rule, askOnly, kindOf, KINDS, index, cancel: () => close() };
})();
