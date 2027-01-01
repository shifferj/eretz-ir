// The rivals: one card for each character the player can play against (characters/*/*.md).
// A card holds everything that makes the rival who he is: name, pictures, the categories he picks,
// what he says, and his "brain" (how fast he writes, how much he fills, which words he knows).
// round.js, results.js, match.js and mood.js read the card of the rival in play; none of them names a rival.
(() => {
  const V = '?v=98';
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const between = (low, high) => low + Math.random() * (high - low);

  const LIAM = {
    id: 'liam',
    // Liam opens the game, so he has no unlockClip: his song plays once before the first match against him (match.js),
    // and can be watched again once he was beaten (profile.js)
    songFirst: true,
    // whole: his captions reach the edge of the picture, so it is never cropped (style.css)
    replayClip: { whole: true, label: 'השיר של ליאם', video: `liam/liam-song.mp4${V}`, poster: `liam/poster.jpg${V}` },
    victoryName: 'ליאם', // the card a winner shows off, sent by the share button (results.js)
    victoryVideo: `characters/liam/unlock/liam-victory.mp4${V}`,
    // sounds/sfx: after the reveal, by who wins the round: win = he wins, lose = he loses, even = a tie. No file, no sound.
    sounds: { win: `sounds/sfx/liam-raspberry.mp3${V}`, lose: `sounds/sfx/liam-sigh.mp3${V}`, even: `sounds/sfx/liam-snore.mp3${V}` },
    name: 'ליאם',
    emoji: '😈',
    media: {
      play: { still: `characters/liam/play/liam-phone-cut.webp${V}`, video: `characters/liam/play/liam-phone-45s.mp4${V}`, label: 'ליאם משחק מולך' },
      picks: { still: `characters/liam/picks/liam-picks.webp${V}`, video: `characters/liam/picks/liam-picks.mp4${V}`, label: 'ליאם בחר את הקטגוריות' },
      win: { still: `characters/liam/results/liam-win-face.webp${V}`, video: `characters/liam/results/liam-win.mp4${V}`, label: 'ליאם מרוצה' },
      sulk: { still: `characters/liam/results/liam-sulk-face.webp${V}`, video: `characters/liam/results/liam-sulk.mp4${V}`, label: 'ליאם מבואס' },
    },
    picks: ['עיר', 'מקצוע', 'מאכל', 'שם של בן', 'אישיות מפורסמת'], // what he is good at
    // the round: what he says in the strip above the table
    lines: {
      start: 'נראה אותך!!',
      timeUp: 'נגמר הזמן!! אמרתי לך.',
      early: 'כבר? נראה מה כתבת.',
      progress(done, answers) {
        if (done === answers) return `${done} אצלי! שיא אישי. כלומר, עוד שיא.`;
        if (done === 1) return 'אחת בכיס. אני גאון.';
        if (done === 3) return 'שלוש! ואפילו לא התאמצתי. טוב, קצת.';
        return '';
      },
    },
    // Liam is the easy rival: slow, never fills the whole table and never stops the round. A little stronger since
    // 27.12.2026 (Guy): 4 of 5, and when the player stops early he still hands in what he meant to write.
    catchesUp: true,
    plan({ picked, seconds, round, fill, say }) {
      // he fills 80% of the table (rounded down), spread over most of the round
      // in his own round he misses only one
      const answers = round === 3
        ? picked.length - 1
        : Math.floor(picked.length * 0.8);
      // the first answer comes after 6 to 10 seconds, the rest within the first 55% of the round
      const first = 6 + Math.random() * 4;
      const gap = Math.max(2, (seconds * 0.55 - first) / Math.max(1, answers - 1));
      let at = 0;
      const plan = Array.from({ length: answers }, (_, i) => {
        at = i === 0 ? first : at + gap * (0.8 + Math.random() * 0.4);
        return [at, () => {
          fill(i + 1);
          const line = this.lines.progress(i + 1, answers);
          if (line) say(line);
        }, true]; // true: an answer, not just talk (round.js runs the ones still waiting when the player stops early)
      });
      plan.push([plan[1][0] + 3, () => say('רגע... עיר זה כמו מדינה, רק קטנה?')]);
      plan.push([20 + Math.random() * 20, () => say('ביפ ביפ! אני כזה טוב שזה מביך.')]);
      return plan.sort((a, b) => a[0] - b[0]);
    },
    // Liam is easy, and not very bright: he only writes words everyone knows (a short list of easy words per letter).
    // Where he knows none he writes nothing. Countries fall back to the second tier of the hand-made list.
    word(letter, category, { tiers }) {
      let list = (window.EASY?.[letter]?.[category] ?? '').split(',').filter(Boolean);
      if (!list.length && window.CATEGORIES[category] === 'ארץ') list = tiers(letter, category)[1].filter(Boolean);
      return { word: list.length ? pick(list) : '' };
    },
    missed: 'לא הספיק', // a row he never reached
    // his reply at the end of every round (characters/liam/liam.md, "משפטי תגובה")
    says: {
      win: ['יאללה, תביא כאפה ותלך הביתה.', 'אפס מאמץ, אחי. אפס.', 'רוצה שאני אשחק עם עיניים סגורות בפעם הבאה?',
        'תגיד לאמא שלך שהיא יכולה לבוא לאסוף אותך.', 'וואו, איזה ניצחון קל. אפילו לא הורדתי את האוזניות.', 'נו, לפחות ניסית. בערך.'],
      lose: ['מה זה?! בטח העתקת מגוגל, יא נוכל.', 'סתם, נתתי לך לנצח. רחמתי עליך.', 'הלאג! היה לי לאג! זה לא נחשב.',
        'אמא קראה לי לאכול, לא הייתי מרוכז.', 'בסדר, בסדר... מזל של מתחילים.', 'וואי, אתה רציני? טוב, עוד סיבוב ואני מפרק אותך.',
        'השיפוט פה מכור! אין לי אמון בהחלטות של המחשב הזה.', 'התוכנה הזאת נגדי. מישהו פה קנה את השופט.',
        { text: 'איך הוא פסל לי את המילה?! אני דורש ועדת חקירה!', when: 'rejected' }], // only in a round where a word of his really was turned down (results.js, saying)
      even: ['תיקו? וואלה, הייתי עם יד אחת על השניצל.'],
    },
    // the line over the score at the end of a match: the player won, lost, or it was even
    verdict: {
      won: 'ניצחתם את ליאם, טוב, זו לא ממש חוכמה, הוא לא העיפרון הכי מחודד. נראה אתכם מנצחים את עוזי הכלב העצבני.',
      lost: 'הפסדתם לליאם, לא נורא. נסו שוב, קצת תרגול וריכוז ויש לכם את זה!',
      even: 'תיקו במשחק!',
    },
    share: {
      won: 'שיחקתי ארץ עיר מול ליאם וניצחתי 😎',
      lost: 'שיחקתי ארץ עיר מול ליאם, והוא ניצח אותי 😤 נראה אותך',
      even: 'שיחקתי ארץ עיר מול ליאם 🎡',
    },
  };

  // Uzi, the angry dog (characters/dog/dog.md): barks like a wolf, shakes inside. Floor 2, smarter than Liam.
  const UZI = {
    id: 'uzi',
    victoryName: 'עוזי', // the card a winner shows off, sent by the share button (results.js)
    victoryVideo: `characters/dog/unlock/uzi-victory.mp4${V}`,
    // sounds/sfx: after the reveal, by who wins the round: win = he wins, lose = he loses, even = a tie. No file, no sound.
    sounds: { win: `sounds/sfx/uzi-bark.mp3${V}`, lose: `sounds/sfx/uzi-growl.mp3${V}`, even: null },
    name: 'עוזי',
    emoji: '🐶',
    cta: 'שחקו מול עוזי העצבני',
    unlockAfter: 'liam', // opens after a whole match won against Liam
    unlockText: 'ניצחתם את ליאם! אבל עוזי יותר חכם... וגם עצבני. יש לכם אומץ?!!',
    // the song that plays once, when he opens (results.js, playAgainst). The files are in characters/dog/unlock. A card with `ready: false` has no clip yet: no layer, the match starts at once
    dareVideo: `characters/dog/unlock/uzi-dare.mp4${V}`, // the video a player sends to a friend at the end of a match (results.js)
    unlockClip: { label: 'השיר של עוזי', say: 'ניצחתם את ליאם? יופי. עכשיו אתם שלי! בואו, אראה לכם מי אני!!', video: `characters/dog/unlock/uzi-song.mp4${V}`, poster: `characters/dog/unlock/uzi-song-poster.jpg${V}`, card: `characters/dog/unlock/uzi-song-card.webp${V}` },
    media: {
      play: { still: `characters/dog/play/uzi-phone-cut.webp${V}`, video: `characters/dog/play/uzi-phone.mp4${V}`, label: 'עוזי משחק מולך' },
      // the last 10 seconds of a round: extreme close-ups, eye and nose by turns (clean shots, no drool)
      panic: [`characters/dog/play/uzi-panic-eye.webp${V}`, `characters/dog/play/uzi-panic-nose.webp${V}`],
      // the same 10 seconds as a clip (Magnific): nose, eye, a serious face, a snap. Plays once, to the end of the clock
      panicVideo: `characters/dog/play/uzi-panic.mp4${V}`,
      picks: { still: `characters/dog/picks/uzi-picks.webp${V}`, video: `characters/dog/picks/uzi-picks.mp4${V}`, label: 'עוזי בחר את הקטגוריות' },
      // from one Magnific clip: he barks when he wins, he cries and howls when he loses (no drool, checked frame by frame)
      win: { still: `characters/dog/results/uzi-win-face.webp${V}`, video: `characters/dog/results/uzi-win.mp4${V}`, label: 'עוזי נובח בניצחון' },
      sulk: { still: `characters/dog/results/uzi-sulk-face.webp${V}`, video: `characters/dog/results/uzi-sulk.mp4${V}`, label: 'עוזי בוכה ומיילל' },
    },
    picks: ['חי', 'ארץ', 'מאכל', 'צומח', 'מקצוע'], // animals first, and food: he thinks of bones
    lines: {
      start: 'וואף! הפעם אני לא מפחד... טוב, קצת.',
      timeUp: 'נגמר הזמן! אוווו, הלב שלי!',
      early: 'כבר? וואף! נראה מה כתבת.',
      progress(done, answers) {
        if (done === 1) return 'וואף! אחת! ...היא נכונה, נכון?';
        return '';
      },
    },
    // Uzi is fast: the first word after 3 to 5 seconds, all of them by half of the round.
    // He fills 85% to 95% of the table, and when he is done he stops the round: 10 seconds left, like a friend's "סטופ!".
    stopLine: 'עוזי עצר! נשארו 10 שניות 🐶',
    plan({ picked, seconds, fill, say, stop }) {
      const answers = Math.min(picked.length, Math.round(picked.length * between(0.85, 0.95)));
      const first = between(3, 5);
      const gap = Math.max(1.5, (seconds * 0.5 - first) / Math.max(1, answers - 1));
      let at = 0;
      const plan = Array.from({ length: answers }, (_, i) => {
        at = i === 0 ? first : Math.min(seconds * 0.5, at + gap * between(0.8, 1.2));
        return [at, () => {
          fill(i + 1);
          const line = this.lines.progress(i + 1, answers);
          if (line) say(line);
          if (i === answers - 1) stop?.(10, this.stopLine);
        }];
      });
      if (seconds > 20) plan.push([seconds - 10, () => say('תיק־תק! תיק־תק! אני לא יכול עם זה!')]);
      return plan.sort((a, b) => a[0] - b[0]);
    },
    // Uzi knows more words: 60% easy, 30% regular, 10% rare. Now and then he panics and writes a word
    // of another category (no points). judge makes sure every word he means to be right is right.
    word(letter, category, { tiers, judge }) {
      const all = tiers(letter, category);
      const easy = (window.EASY?.[letter]?.[category] ?? '').split(',').filter(Boolean);
      const shelves = [easy.length ? easy : all[0], all[1], all[2]].map((list) => (list || []).filter(Boolean));
      const roll = Math.random();
      const wanted = roll < 0.6 ? 0 : roll < 0.9 ? 1 : 2;
      // the shelf he wanted, then the easier ones, then the rarer ones
      const order = [wanted, ...[0, 1, 2].filter((i) => i !== wanted)];
      if (Math.random() < 0.08) {
        // a mix-up: a word of another category, with the right letter
        const others = window.CATEGORIES.map((name, i) => i)
          .filter((i) => i !== category && !window.Bonus?.isBonus(i) && window.WORDS[letter]?.[i]);
        const other = others.length ? pick(others) : -1;
        const wrong = other < 0 ? '' : pick(tiers(letter, other)[0].filter(Boolean) || ['']);
        if (wrong && !(judge(wrong, letter, category).points > 0)) return { word: wrong, mixup: true };
      }
      for (const shelf of order) {
        const good = shelves[shelf].filter((word) => judge(word, letter, category).points > 0);
        if (good.length) return { word: pick(good) };
      }
      return { word: '' };
    },
    missed: 'נבהל ולא כתב',
    mixup: 'עוזי התבלבל',
    // his reply at the end of every round (dog.md): 6 when he wins, 5 when he loses, one for a tie
    says: {
      win: ['וואף! עוד מילה אחת ואני מביא לך ביס!', 'האוווו! ניצחתי! ...באמת? אני?', 'גררר! מי הכלב הכי חכם פה? אני! נראה לי.',
        'ניצחתי! רק אל תכעס, טוב? אני לא אוהב שכועסים.', 'וואף וואף! היה מפחיד, אבל ניצחתי.', 'ראית? אני לא רק נובח, אני גם כותב!'],
      lose: ['אוווווווו... זרוק איזה עצם...', 'אוווווווו... זה בגלל שהשעון הלחיץ אותי.', 'כל הכבוד... באמת. (רועד)',
        'גררר... טוב, ניצחת. אבל אני לא בוכה! זה רק גשם.', 'הב הב הב! זרוק איזה עצם, אל תהיה כזה חתולה!'],
      even: ['הב הב הב! זרוק איזה עצם, אל תהיה כזה חתולה!'],
    },
    verdict: {
      won: 'ניצחתם את עוזי! הוא מיילל בפינה, אבל מפרגן. וואף!',
      lost: 'עוזי ניצח! הוא עדיין רועד, אבל מאושר. נסו שוב!',
      even: 'תיקו במשחק! עוזי דורש עוד אחד.',
    },
    share: {
      won: 'שיחקתי ארץ עיר מול עוזי הכלב העצבני וניצחתי 🐶😎',
      lost: 'שיחקתי ארץ עיר מול עוזי הכלב העצבני, והוא ניצח אותי 😤 נראה אותך',
      even: 'שיחקתי ארץ עיר מול עוזי הכלב העצבני 🐶',
    },
  };


  // Kivsat HaRash, the poor man's ewe lamb (characters.md, floor 3; lines chosen with Guy 19.12).
  // A guilt-tripping Polish mother of a sheep, says "מההה" now and then. Opens after Uzi, and is smarter than him:
  // slower and sighing, but precise, fills almost the whole table, knows rare words and never gets confused.
  const SHEEP = {
    id: 'sheep',
    victoryName: 'הכבשה', // the card a winner shows off, sent by the share button (results.js)
    victoryVideo: `characters/sheep/unlock/sheep-victory.mp4${V}`,
    // sounds/sfx: after the reveal, by who wins the round: win = he wins, lose = he loses, even = a tie. No file, no sound.
    sounds: { win: `sounds/sfx/sheep-maa.mp3${V}`, lose: `sounds/sfx/sheep-nose.mp3${V}`, even: `sounds/sfx/sheep-meh.mp3${V}` },
    name: 'כבשת הרש',
    she: true, // the game speaks of her in the feminine
    emoji: '🐑',
    cta: 'שחקו מול כבשת הרש',
    unlockAfter: 'uzi', // opens after a whole match won against Uzi
    unlockText: 'ניצחתם את עוזי! בואו נראה אתכם מולי, מול כבשת הרש!',
    // the song that plays once, when she opens (results.js, playAgainst)
    dareVideo: `characters/sheep/unlock/sheep-dare.mp4${V}`, // the video a player sends to a friend at the end of a match (results.js)
    unlockClip: { label: 'השיר של כבשת הרש', say: 'אבל קודם אתם חייבים לשמוע אותי שרה!', video: `characters/sheep/unlock/sheep-song.mp4${V}`, poster: `characters/sheep/unlock/sheep-song-poster.jpg${V}`, card: `characters/sheep/unlock/sheep-song-card.webp${V}` },
    media: {
      play: { still: `characters/sheep/play/sheep-phone-cut.webp${V}`, video: `characters/sheep/play/sheep-phone.mp4${V}`, label: 'כבשת הרש משחקת מולך' },
      // the last 10 seconds: she leans in to the lens and begs (one clip, plays once with the clock); the picture is the fallback
      panic: [`characters/sheep/play/sheep-plead.webp${V}`],
      panicVideo: `characters/sheep/play/sheep-plead.mp4${V}`,
      picks: { still: `characters/sheep/picks/sheep-picks.webp${V}`, video: `characters/sheep/picks/sheep-picks.mp4${V}`, label: 'כבשת הרש בחרה את הקטגוריות' },
      win: { still: `characters/sheep/results/sheep-win-face.webp${V}`, video: `characters/sheep/results/sheep-win.mp4${V}`, label: 'כבשת הרש גאה בעצמה' },
      sulk: { still: `characters/sheep/results/sheep-sulk-face.webp${V}`, video: `characters/sheep/results/sheep-sulk.mp4${V}`, label: 'כבשת הרש בוכה' },
    },
    picks: ['צומח', 'מאכל', 'שם של בת', 'מקצוע', 'אישיות מפורסמת'], // she eats plants, and she knows everybody
    lines: {
      // a new one every round
      get start() {
        return pick(['נו, תתחיל. אני לא אפריע. אני אף פעם לא מפריעה.',
          'יאללה, שחק. ואם אני אפסיד, לא נורא. אני כבר רגילה. מההה. אני אמשיך לפעות... זה מה שכבשה עושה, היא פועה, לא?',
          'אני פועה, תגיד לי? או שאני מדברת עברית?',
          'תתחיל, תתחיל. אני רק אגיד דבר אחד ואז אשתוק: מההה... מההה... זהו. שתקתי.']);
      },
      timeUp: 'נגמר הזמן. כמו שנגמרה לי הסבלנות. לפני עשרים שנה.',
      early: 'כבר סיימת? כבר? לא חיכית לי בכלל, נכון?',
      progress(done) {
        if (done === 1) return 'אחת. ולא אכלתי כלום מהבוקר, אבל זה לא חשוב.';
        return '';
      },
    },
    // she stops the round too, like Uzi, but later: she takes her time
    stopLine: 'כבשת הרש עצרה! נשארו 10 שניות. שלא תגידו שלא נתתי 🐑',
    plan({ picked, seconds, say, fill, stop }) {
      // 95% to 100% of the table; the first word after 6 to 8 seconds, the last by 70% of the round
      const answers = Math.min(picked.length, Math.max(1, Math.round(picked.length * between(0.95, 1))));
      const end = Math.max(10, Math.min(seconds * 0.7, seconds - 12));
      const first = Math.min(between(6, 8), end);
      const gap = Math.max(1.5, (end - first) / Math.max(1, answers - 1));
      let at = 0;
      const plan = Array.from({ length: answers }, (_, i) => {
        at = i === 0 ? first : Math.min(end, at + gap * between(0.8, 1.2));
        return [at, () => {
          fill(i + 1);
          const line = this.lines.progress(i + 1, answers);
          if (line) say(line);
          if (i === answers - 1) stop?.(10, this.stopLine);
        }];
      });
      if (seconds > 30) plan.push([first + between(8, 12), () => say('הסוודר הזה שאתה לובש? יפה לך. זה לא סתם צמר, זה היה דודה שלי יוכבד!')]);
      return plan.sort((a, b) => a[0] - b[0]);
    },
    // she knows more: 35% easy, 40% regular, 25% rare, and she never writes a word that is wrong
    word(letter, category, { tiers, judge }) {
      const all = tiers(letter, category);
      const easy = (window.EASY?.[letter]?.[category] ?? '').split(',').filter(Boolean);
      const shelves = [easy.length ? easy : all[0], all[1], all[2]].map((list) => (list || []).filter(Boolean));
      const roll = Math.random();
      const wanted = roll < 0.35 ? 0 : roll < 0.75 ? 1 : 2;
      // the shelf she wanted, then the rarer ones, then the easier ones
      const order = [wanted, ...[2, 1, 0].filter((i) => i !== wanted)];
      for (const shelf of order) {
        const good = shelves[shelf].filter((word) => judge(word, letter, category).points > 0);
        if (good.length) return { word: pick(good) };
      }
      return { word: '' };
    },
    missed: 'לא הספיקה',
    // her reply at the end of every round (characters.md, "משפטים למשחק")
    says: {
      win: ['ניצחתי! אבל אל תדאגו, אני לא אתלונן. אני אף פעם לא מתלוננת. אף פעם! אני פועה... רק פועה.',
        'ניצחתי. לא, אל תקומו, אני אביא לעצמי את הגביע. אני רגילה.',
        'ניצחתי! אולי עכשיו מישהו ישים לב שעשיתי תספורת? לא?',
        'ניצחתי. אל תתרגשו, אני לא אספר לאף אחד. רק לכל המכלאה, לשכנות ולוועד הבית...'],
      lose: ['אני כבשת הרש, לא כבשת העשיר. אצלי כל נקודה זה עוד עגלת קניות ברמי לוי. אבל לכם מה אכפת.',
        'אל תדאגו לי. אני כבר אסתובב לבד על השיפוד, ואתם בינתיים תחממו לכם לאפה.',
        'ניצחתם? יופי. רק תגידו לי עם עמבה או בלי, שאני אדע איך להתכונן.',
        'יפה. ניצחת כבשה קטנה ויתומה. אני מקווה שאתה גאה בעצמך.',
        'לקחת לי את הנקודה היחידה שהייתה לי. בדיוק כמו במשל.',
        'בסדר, תשמח. אני אבכה בשקט במכלאה.',
        'זה לא הפסד, זה כשל מערכתי.'],
      even: ['תיקו. נו, שיהיה. גם ככה אני אף פעם לא מקבלת יותר.'],
    },
    verdict: {
      won: 'ניצחתם את כבשת הרש! היא אומרת שזה בסדר. היא תסתדר. לבד. במכלאה.',
      lost: 'כבשת הרש ניצחה! עכשיו היא תספר לכל המכלאה, לשכנות ולוועד הבית.',
      even: 'תיקו במשחק! כבשת הרש לא מתלוננת. היא רק אומרת.',
    },
    share: {
      won: 'שיחקתי ארץ עיר מול כבשת הרש וניצחתי 🐑 ועכשיו אני מרגיש אשם',
      lost: 'שיחקתי ארץ עיר מול כבשת הרש, והיא ניצחה אותי 🐑 נראה אותך',
      even: 'שיחקתי ארץ עיר מול כבשת הרש 🐑',
    },
  };

  // The monk (nazir-character.html; lines chosen with Guy 25.12): twenty years in a cave, calm outside and dying to win inside.
  // He takes a New Age saying and bends it his way. Opens after the sheep, and is stronger and smarter than her:
  // fills the whole table, starts at once, knows more rare words, never writes a wrong word, and stops the round early.
  const NAZIR = {
    id: 'nazir',
    victoryName: 'הנזיר', // the card a winner shows off, sent by the share button (results.js)
    victoryVideo: `characters/nazir/unlock/nazir-victory.mp4${V}`,
    // a gong when he wins, an "om" when he loses, a singing bowl for a tie
    sounds: { win: `sounds/sfx/nazir-gong.mp3${V}`, lose: `sounds/sfx/nazir-om.mp3${V}`, even: `sounds/sfx/nazir-bowl.mp3${V}` },
    name: 'הנזיר',
    emoji: '🧘',
    cta: 'שחקו מול הנזיר',
    unlockAfter: 'sheep', // opens after a whole match won against the sheep
    unlockText: 'לנצח כבשה זה לא רוחני בכלל. בואו נראה אתכם מולי.',
    dareVideo: `characters/nazir/unlock/nazir-dare.mp4${V}`, // the video a player sends to a friend at the end of a match (results.js)
    unlockClip: { label: 'השיר של הנזיר', say: 'תקשיבו לשיר שלי. אולי תלמדו משהו.', video: `characters/nazir/unlock/nazir-song.mp4${V}`, poster: `characters/nazir/unlock/nazir-song-poster.jpg${V}` },
    media: {
      play: { still: `characters/nazir/play/nazir-phone-cut.webp${V}`, video: `characters/nazir/play/nazir-phone.mp4${V}`, label: 'הנזיר משחק מולך' },
      // the last 10 seconds: he closes his eyes, breathes, and peeks with one eye
      panic: [`characters/nazir/play/nazir-wait.webp${V}`],
      panicVideo: `characters/nazir/play/nazir-wait.mp4${V}`,
      picks: { still: `characters/nazir/picks/nazir-picks.webp${V}`, video: `characters/nazir/picks/nazir-picks.mp4${V}`, label: 'הנזיר בחר את הקטגוריות' },
      win: { still: `characters/nazir/results/nazir-win-face.webp${V}`, video: `characters/nazir/results/nazir-win.mp4${V}`, label: 'הנזיר מרוצה מעצמו' },
      sulk: { still: `characters/nazir/results/nazir-sulk-face.webp${V}`, video: `characters/nazir/results/nazir-sulk.mp4${V}`, label: 'הנזיר מנסה להישאר רגוע' },
    },
    picks: ['צומח', 'חי', 'ארץ', 'מקצוע', 'אישיות מפורסמת'], // twenty years in nature, and he still follows the famous
    lines: {
      start: 'נשימה עמוקה. עוד אחת. יופי. עכשיו תפסידו לי ברוגע.',
      timeUp: 'הזמן הוא אשליה. השעון, לצערכם, לא.',
      early: 'אצלנו אומרים שאין אחרון ואין ראשון. יש רק אחד.',
      progress(done) {
        if (done === 1) return 'אחת. תודה ליקום. ולי.';
        return '';
      },
    },
    // he stops the round too, and sooner than the sheep
    stopLine: 'הנזיר עצר! נשארו 10 שניות. חיו את הרגע, הוא קצר 🧘',
    plan({ picked, seconds, say, fill, stop }) {
      // the whole table, always; the first word after 3 to 4 seconds, the last by 55% of the round
      const answers = picked.length;
      const end = Math.max(10, Math.min(seconds * 0.55, seconds - 12));
      const first = Math.min(between(3, 4), end);
      const gap = Math.max(1.5, (end - first) / Math.max(1, answers - 1));
      let at = 0;
      const plan = Array.from({ length: answers }, (_, i) => {
        at = i === 0 ? first : Math.min(end, at + gap * between(0.85, 1.15));
        return [at, () => {
          fill(i + 1);
          const line = this.lines.progress(i + 1, answers);
          if (line) say(line);
          if (i === answers - 1) stop?.(10, this.stopLine);
        }];
      });
      if (seconds > 30) plan.push([first + between(7, 10), () => say('החיפזון מהשטן. קחו את הזמן. גם ככה הוא לא קיים.')]);
      return plan.sort((a, b) => a[0] - b[0]);
    },
    // he knows the most: 15% easy, 40% regular, 45% rare, and he never writes a word that is wrong
    word(letter, category, { tiers, judge }) {
      const all = tiers(letter, category);
      const easy = (window.EASY?.[letter]?.[category] ?? '').split(',').filter(Boolean);
      const shelves = [easy.length ? easy : all[0], all[1], all[2]].map((list) => (list || []).filter(Boolean));
      const roll = Math.random();
      const wanted = roll < 0.15 ? 0 : roll < 0.55 ? 1 : 2;
      // the shelf he wanted, then the rarer ones, then the easier ones
      const order = [wanted, ...[2, 1, 0].filter((i) => i !== wanted)];
      for (const shelf of order) {
        const good = shelves[shelf].filter((word) => judge(word, letter, category).points > 0);
        if (good.length) return { word: pick(good) };
      }
      return { word: '' };
    },
    missed: 'לא הספיק',
    says: {
      win: ['זו הקארמה שלי, להיות אלוף המשחק הזה!',
        'אני מקבל הכול באהבה. העיקר שאני מנצח.',
        'היקום רוצה שאני אהיה אלוף במשחק הזה.',
        'כולנו אחד. והעיקר שהאחד הזה, שהוא אני, ינצח.'],
      lose: ['ניצחתם נזיר. כמה לא רוחני. כמה חומרני.',
        'עשרים שנה חיפשתי הארה במערה. לא בשביל להפסיד פה. זה ממש לא רוחני.',
        'אני נושם לתוך צ\'אקרת הלב שלי. אין "אני". אז אני לא באמת הפסדתי.',
        'אין הפסדים, יש רק שיעורים. רק שהשיעור הזה לא משהו.',
        'אני שמח בשמחתכם. מבפנים. אבל עמוק מאוד בפנים.'],
      even: ['כולנו אחד. לכן גם התוצאה אחת. זה לא מוצא חן בעיניי.'],
    },
    verdict: {
      won: 'ניצחתם את הנזיר! הוא אומר שהכול לטובה. הטלפון שלו כבר מחפש משחק חוזר.',
      lost: 'הנזיר ניצח! הוא אומר שאין מקריות. עשרים שנה במערה, ובשביל זה הוא יצא.',
      even: 'תיקו במשחק! הנזיר אומר שאין מנצחים ואין מפסידים. הוא לא מאמין בזה.',
    },
    share: {
      won: 'שיחקתי ארץ עיר מול הנזיר וניצחתי 🧘 הוא אומר שהכול לטובה',
      lost: 'שיחקתי ארץ עיר מול הנזיר, והוא ניצח אותי 🧘 נראה אותך',
      even: 'שיחקתי ארץ עיר מול הנזיר 🧘',
    },
  };

  // Danit the conspiracist (characters/danit/danit-character.html): everything is a plot, the clock, the judge, the player.
  // Opens after the monk and is the hardest: she starts at once, knows the rarest words and stops the round early.
  // Her funny weak spot: in the first round she refuses one row ("that is exactly what they want me to write").
  const DANIT = {
    id: 'danit',
    victoryName: 'דנית', // the card a winner shows off, sent by the share button (results.js)
    victoryVideo: `characters/danit/unlock/danit-victory.mp4${V}`,
    sounds: { win: null, lose: null, even: null }, // no sounds yet
    name: 'דנית',
    she: true,
    emoji: '🛸',
    cta: 'שחקו מול דנית',
    unlockAfter: 'nazir', // opens after a whole match won against the monk
    unlockText: 'ניצחתם את הנזיר? צירוף מקרים? אין צירופי מקרים. בואו, אני אספר לכם את האמת.',
    dareVideo: `characters/danit/unlock/danit-dare.mp4${V}`,
    unlockClip: { label: 'השיר של דנית', say: 'נתנו לכם להגיע עד אליי. תשאלו את עצמכם למה. אבל קודם תשמעו את השיר שלי, לפני שימחקו אותו!', video: `characters/danit/unlock/danit-song.mp4${V}`, poster: `characters/danit/unlock/danit-song-poster.jpg${V}` },
    media: {
      play: { still: `characters/danit/play/danit-phone-cut.webp${V}`, video: `characters/danit/play/danit-phone.mp4${V}`, label: 'דנית משחקת מולך' },
      // the last 10 seconds: she studies the player through her binoculars
      panic: [`characters/danit/play/danit-wait.webp${V}`],
      panicVideo: `characters/danit/play/danit-wait.mp4${V}`,
      picks: { still: `characters/danit/picks/danit-picks.webp${V}`, video: `characters/danit/picks/danit-picks.mp4${V}`, label: 'דנית בחרה את הקטגוריות' },
      win: { still: `characters/danit/results/danit-win-face.webp${V}`, video: `characters/danit/results/danit-win.mp4${V}`, label: 'דנית ניצחה, וזה חשוד' },
      sulk: { still: `characters/danit/results/danit-sulk-face.webp${V}`, video: `characters/danit/results/danit-sulk.mp4${V}`, label: 'דנית בטוחה שזה מכור' },
    },
    picks: ['ארץ', 'עיר', 'חי', 'מקצוע', 'אישיות מפורסמת'], // she suspects all of them
    lines: {
      get start() {
        return pick(['מי בחר את האות הזאת? מי?! תחשבו על זה.',
          'הגלגל הזה מכור. ראיתי על זה סרטון.',
          'אני יודעת שמקליטים אותי. שלום לכם שם.']);
      },
      timeUp: 'נגמר הזמן? מי קבע? השעון עובד בשבילם.',
      early: 'סיימתם כל כך מהר? מישהו לחש לכם את התשובות.',
      progress(done) {
        if (done === 1) return 'אחת. הם לא רצו שאדע אותה.';
        return '';
      },
    },
    stopLine: 'דנית עצרה! נשארו 10 שניות. ככה הם רוצים שתחשבו 🛸',
    plan({ picked, seconds, round, say, fill, stop }) {
      // in the first round all rows but one, later the whole table; the first word after 3 to 4 seconds, the last by half of the round
      const answers = round === 1 ? Math.max(1, picked.length - 1) : picked.length;
      const end = Math.max(10, Math.min(seconds * 0.5, seconds - 12));
      const first = Math.min(between(3, 4), end);
      const gap = Math.max(1.5, (end - first) / Math.max(1, answers - 1));
      let at = 0;
      const plan = Array.from({ length: answers }, (_, i) => {
        at = i === 0 ? first : Math.min(end, at + gap * between(0.85, 1.15));
        return [at, () => {
          fill(i + 1);
          const line = this.lines.progress(i + 1, answers);
          if (line) say(line);
          if (i === answers - 1) stop?.(10, this.stopLine);
        }];
      });
      if (seconds > 30) plan.push([first + between(7, 10), () => say(pick(['תסתכלו למעלה. רואים פסים בשמיים? בדיוק.',
        'היונה בחלון שלכם? מצלמה. תנופפו לה.', 'שום דבר הוא לא כמו שהוא נראה. גם האות הזאת.']))]);
      return plan.sort((a, b) => a[0] - b[0]);
    },
    // she did her research: 5% easy, 30% regular, 65% rare, and she never writes a word that is wrong
    word(letter, category, { tiers, judge }) {
      const all = tiers(letter, category);
      const easy = (window.EASY?.[letter]?.[category] ?? '').split(',').filter(Boolean);
      const shelves = [easy.length ? easy : all[0], all[1], all[2]].map((list) => (list || []).filter(Boolean));
      const roll = Math.random();
      const wanted = roll < 0.05 ? 0 : roll < 0.35 ? 1 : 2;
      const order = [wanted, ...[2, 1, 0].filter((i) => i !== wanted)];
      for (const shelf of order) {
        const good = shelves[shelf].filter((word) => judge(word, letter, category).points > 0);
        if (good.length) return { word: pick(good) };
      }
      return { word: '' };
    },
    missed: 'לא כתבה. עוקבים אחריה',
    says: {
      win: ['ניצחתי. והם ניסו להסתיר את זה.', 'ניצחתי! תעשו צילום מסך, לפני שימחקו.',
        'ידעתי שאנצח. קראתי על זה בקבוצה.', 'ניצחתי. חשוד. למה נתנו לי לנצח?'],
      lose: ['הפסדתי? בדיוק מה שהם תכננו.', 'השופט הזה? מחשב. הוא עובד בשבילם.', 'זה לא הפסד. זו הסחת דעת.',
        'הפסדתי, כמו שנחתו על הירח. כלומר, לא באמת.', 'תעשו מחקר. אחר כך נדבר.'],
      even: ['תיקו? אין דבר כזה תיקו. מישהו סידר את זה.'],
    },
    verdict: {
      won: 'ניצחתם את דנית! היא כבר פותחת על זה קבוצה.',
      lost: 'דנית ניצחה! היא אומרת שניסו למנוע את זה, ולא הצליחו.',
      even: 'תיקו במשחק! דנית דורשת ספירה חוזרת. ביד.',
    },
    share: {
      won: 'שיחקתי ארץ עיר מול דנית וניצחתי 🛸 היא אומרת שזה מכור',
      lost: 'שיחקתי ארץ עיר מול דנית, והיא ניצחה אותי 🛸 נראה אותך',
      even: 'שיחקתי ארץ עיר מול דנית 🛸',
    },
  };

  const CARDS = { liam: LIAM, uzi: UZI, sheep: SHEEP, nazir: NAZIR, danit: DANIT };
  const KEY = 'eretz-ir-rival';
  const OPEN_KEY = 'eretz-ir-unlocked';

  const read = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
  const opened = () => read(OPEN_KEY, '').split(',').filter(Boolean);

  const isOpen = (id) => !CARDS[id]?.unlockAfter || opened().includes(id);
  let current = CARDS[read(KEY, 'liam')] && isOpen(read(KEY, 'liam')) ? read(KEY, 'liam') : 'liam';

  // the pictures that sit in the page: the picks screen and the face in the results
  function dress() {
    const card = CARDS[current];
    const stage = document.querySelector('#intro .liamstage');
    if (stage) {
      stage.setAttribute('aria-label', card.media.picks.label);
      const img = stage.querySelector('img');
      const video = stage.querySelector('video');
      if (img && img.getAttribute('src') !== card.media.picks.still) img.src = card.media.picks.still;
      if (video) {
        video.classList.remove('ready');
        if (card.media.picks.video) {
          if (video.getAttribute('src') !== card.media.picks.video) video.src = card.media.picks.video;
          video.hidden = false;
        } else {
          video.pause();
          video.removeAttribute('src');
          video.load();
          video.hidden = true;
        }
      }
    }
    const face = document.querySelector('#results .face');
    if (face) {
      face.setAttribute('aria-label', card.name);
      for (const mood of ['win', 'sulk']) {
        const img = face.querySelector(`img.${mood}`);
        const video = face.querySelector(`video.${mood}`);
        if (img && img.getAttribute('src') !== card.media[mood].still) img.src = card.media[mood].still;
        if (!video) continue;
        if (!card.media[mood].video) {
          // no clip for this rival: the picture shows, the video is out of the way
          video.pause();
          video.removeAttribute('src');
          video.load();
          video.hidden = true;
        } else {
          if (video.getAttribute('src') !== card.media[mood].video) video.src = card.media[mood].video;
          video.hidden = false;
        }
      }
    }
    document.body.dataset.rival = current;
  }

  window.Rivals = {
    cards: CARDS,
    // a word for the rival, in his or her form: Rivals.g(card, 'בחר', 'בחרה')
    g: (card, he, she) => (card?.she ? she : he),
    current: () => CARDS[current],
    isOpen,
    use(id) {
      if (!CARDS[id] || !isOpen(id)) return false;
      current = id;
      write(KEY, id);
      dress();
      return true;
    },
    // developer mode only (dev.js): this rival for now, in memory, and nothing is saved
    preview(id) {
      if (!CARDS[id]) return false;
      current = id;
      dress();
      return true;
    },
    unlock(id) {
      if (!CARDS[id] || isOpen(id)) return;
      write(OPEN_KEY, [...opened(), id].join(','));
    },
    // the rival a win against this one opens, if any
    nextAfter: (id) => Object.values(CARDS).find((card) => card.unlockAfter === id) || null,
    dress,
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', dress);
  else dress();
})();
