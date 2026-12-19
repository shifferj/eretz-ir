// Hand-made fixes on top of the big list. Survives a rebuild of bigwords.js.
// Each line: letter, category, tier (1 common, 2 regular, 3 rare), words. A word listed here moves to that tier.
(() => {
  const EXTRA = [
    ['ל', 'שם של בת', 1, 'ליאת,לימור,ליהי,לינוי,לאה,ליאור,לירון,ליאל'],
    ['ל', 'שם של בת', 2, 'לירית,לילה,לירז,לורן,לנה,לילך,לבנה,לוסי,ליסה,ליאורה'],
    ['ל', 'שם של בן', 1, 'ליאור,לירון,לירן,ליאם,לוי,ליאל'],
    ['ל', 'שם של בן', 2, 'לביא,לאון,לואיס,לב,ליאו,לוטן,לירז,ליעד,לידור'],
    ['ל', 'אישיות מפורסמת', 1, 'לינקולן'],
    ['מ', 'אישיות מפורסמת', 2, 'מני בגר'],
    ['ק', 'מקצוע', 3, 'קולה,קולה קפה,קולה גרעינים,קלאי'], // מי שקולה קפה או גרעינים (קלייה), 19.12 // זמר רוק ישראלי ("זה היה ביתי"); לא זוהה במשחק, 19.12
    ['ל', 'מאכל', 2, 'לאפה עם שיפוד,לאפה עם שווארמה,לאפה עם פלאפל,לאפה עם קבב,לאפה עם חומוס'],
    ['ח', 'מקצוע', 2, 'חשב שכר,חשבת שכר'],
    ['ב', 'שם של בת', 2, 'בלהה,בילהה'],
    ['ט', 'צומח', 2, 'טוליפ'],
    ['ט', 'מקצוע', 2, 'טלפנאי,טלפנית,טלפן'],
    ['ט', 'מקצוע', 2, 'טלר'],
    ['ס', 'עיר', 2, 'סיביר,סנט פטרסבורג,סן פטרסבורג'],
    ['ט', 'עיר', 2, 'טיבליסי'],
    ['ד', 'עיר', 2, 'דליית אל כרמל,דלית אל כרמל'],
    ['ט', 'אישיות מפורסמת', 2, 'טל פרידמן'],
    ['י', 'צומח', 2, 'יקינתון'],
    ['י', 'עיר', 3, 'ייבסקילה'],
    ['כ', 'חי', 1, 'כלב'],
    ['ע', 'מקצוע', 2, 'עבד'],
    ['י', 'חי', 1, 'יעל'],
    ['י', 'חי', 2, 'יעלה'],
    ['פ', 'מקצוע', 2, 'פיזיותרפיסט,פיזיותרפיסטית'],
    ['ש', 'צומח', 2, 'שיבולת,שבולת,שיבולת שועל,שבולת שועל'],
  ];
  // words the automatic list got wrong (not a profession): taken out
  const REMOVE = [
    ['פ', 'מקצוע', 'פיתיה,פיזיותרפיה,פסיכודינמיקה,פודיאטריה,פוליטרוק,פרינקיפים,פרוונות,פיתום,פסיכולוגיית העצמי,פחלוץ'],
    ['א', 'מאכל', 'אנזים הגבנה,איירן'],
    ['ט', 'צומח', 'טיגריס'],
    ['ט', 'מקצוע', 'טיפול מונע לפני חשיפה,טכיקרדיה על-חדרית,טיפול זוגי,טקמיני גיטרות'],
  ];
  for (const [letter, name, words] of REMOVE) {
    const lists = window.WORDS[letter]?.[window.CATEGORIES.indexOf(name)];
    if (!lists) continue;
    const gone = words.split(',');
    for (let i = 0; i < 3; i++) lists[i] = lists[i].split(',').filter((w) => w && !gone.includes(w)).join(',');
  }
  // words Liam must not pick (too odd, too obscure, or not really the category), though they stay valid answers
  const NOT_EASY = {
    'חי': 'שחרור,שפיריות,שרקן,שנבוב,שלך,לטאות,חלזונות,עופות,רכיכות,צדפות,ברכייה,ברווזן,חדשן,דג-חרב,מנעלן,לבנתן,ניבתן,פנק,קאק,קרקיר,קאקאפו,קטלן,קזואר,גרגרן,אונדטרה',
    'צומח': 'טיגריס',
    'עיר': 'במקו,דורס,לובז,אדירנה,בנג\'ול,ביסאו,ברזוויל,טמפרה,טהימפהו,לומה,לוסקה,לואנדה,הארארה,וינדהוק,נג\'מנה,יאונדה,קמפלה,קיטו,קישינב,גלאזגו,בריזבן,טשקנט,מנאמה',
    'מאכל': 'איירן,גולש',
    'מקצוע': 'אריגה,קדרות,אביר,גיישה,לייקה,נינג\'ה,סמוראי,אחיות',
  };
  for (const [name, words] of Object.entries(NOT_EASY)) {
    const at = window.CATEGORIES.indexOf(name);
    const gone = words.split(',');
    for (const letter of Object.keys(window.EASY ?? {})) {
      window.EASY[letter][at] = window.EASY[letter][at].split(',').filter((w) => w && !gone.includes(w)).join(',');
    }
  }
  // other ways to write the same answer
  Object.assign(window.ALIASES ??= {}, { 'לינקולין': 'לינקולן', 'לינקוליין': 'לינקולן', 'ליקולן': 'לינקולן', 'פיזורתרפיסט': 'פיזיותרפיסט', 'יקינטון': 'יקינתון', 'פיזיוטרפיסט': 'פיזיותרפיסט' });

  for (const [letter, name, tier, words] of [...(window.NAME_ROWS ?? []), ...EXTRA]) {
    const lists = window.WORDS[letter]?.[window.CATEGORIES.indexOf(name)];
    if (!lists) continue;
    const added = words.split(',');
    for (let i = 0; i < 3; i++) lists[i] = lists[i].split(',').filter((w) => w && !added.includes(w)).join(',');
    lists[tier - 1] = [lists[tier - 1], ...added].filter(Boolean).join(',');
    // a hand-made common word is one Liam may pick
    if (tier === 1 && window.EASY?.[letter]) {
      const at = window.CATEGORIES.indexOf(name);
      window.EASY[letter][at] = [window.EASY[letter][at], ...added].filter(Boolean).join(',');
    }
  }
})();
