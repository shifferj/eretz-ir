// The bonus question (Guy's idea, 19.12.2026): who presses "סיימתי" before the time is up may take one bonus question,
// with its own short clock. Each time a different kind, one only. Right adds 10 to 20 points; wrong or no answer costs 10 (Guy, 19.12).
// The kinds are hidden categories: the results judge them like any row (rules here, the AI for the rest), and objections work.
// Only kinds that can be checked by a clear rule stay (decided 21.12.2026): the song line and the three-word sentence were taken out.
// Two kinds have a word list inside the game (bonus-words.js): "מתחילה ונגמרת באות" and "דאבל". A word on the list scores 15 at once
// (10 with a spelling mistake, see results.js); a word that is not on it goes to the AI, as every other kind. Guy, 24.12.2026.
// Loaded after basics.js.
(() => {
  const KINDS = [
    { name: 'מתחילה ונגמרת באות', icon: '🔁', seconds: 20, ask: (l) => `מילה שמתחילה ונגמרת ב־${l}`, help: 'למשל: ש → שמש' },
    { name: 'דאבל', icon: '✌️', seconds: 20, ask: (l) => `דאבל ${l}: מילה שמתחילה ב־${l} ויש בה ${l} לפחות פעמיים`, help: 'למשל: שמש, בובה, שרשרת, ברבור' },
    { name: 'רגש או תחושה', icon: '💗', seconds: 20, ask: (l) => `רגש או תחושה שמתחילים ב־${l}`, help: 'למשל: א → אהבה (רגיל), אופוריה (נדיר)' },
    { name: 'מותג', icon: '🏷️', seconds: 20, ask: (l) => `מותגים שמתחילים ב־${l}`, help: 'למשל: נייקי, נטפליקס', best: 'המותג הכי נדיר', more: 'כל מותג נוסף' },
    { name: 'ענף ספורט', icon: '⚽', seconds: 20, ask: (l) => `ענפי ספורט שמתחילים ב־${l}`, help: 'למשל: טניס, שחייה', best: 'הענף הכי נדיר', more: 'כל ענף נוסף' },
  ];
  // the kinds with a word list: every right word is worth the same (scoring-config.js, bonusWord)
  const LISTED = { 'מתחילה ונגמרת באות': 'ends', 'דאבל': 'double' };
  // the letters that have enough known words (15 or more) to offer "מתחילה ונגמרת"; bonus-words.js says the same, this is for when it did not load
  const ENDS_OFFERED = 'אהטימנספקרשת';
  // the word lists load when the first bonus is offered (a few dozen KB), not with the page
  function load() {
    if (window.BONUS_WORDS || typeof document === 'undefined' || document.querySelector('script[data-bonus-words]')) return;
    const mine = [...document.scripts].find((el) => /bonus\.js/.test(el.src));
    const tag = document.createElement('script');
    tag.dataset.bonusWords = '1';
    tag.src = `bonus-words.js${/\?.*/.exec(mine?.src ?? '')?.[0] ?? ''}`;
    document.head.append(tag);
  }
  // the listed words of one letter in one kind, as a Map(cleaned word -> { word }); null when the kind has no list or the list did not load
  const shelves = {};
  function words(category, letter) {
    const group = LISTED[kindOf(category)?.name];
    const text = group && window.BONUS_WORDS?.[group]?.[letter];
    if (!text) return null;
    const name = group + letter;
    if (!shelves[name]) {
      shelves[name] = new Map();
      for (const word of text.split(',')) {
        const key = window.Scoring.clean(word);
        if (!shelves[name].has(key)) shelves[name].set(key, { word });
      }
    }
    return shelves[name];
  }
  const listed = (category) => Boolean(LISTED[kindOf(category)?.name]);
  // sport is asked only on the letters that have enough of them (Guy, 28.12.2026)
  const SPORT_OFFERED = 'אבגדהטכמספקר';
  const offered = (kind, letter) => {
    if (kind.name === 'ענף ספורט') return SPORT_OFFERED.includes(letter);
    return kind.name !== 'מתחילה ונגמרת באות' || (window.BONUS_WORDS?.endsOffered ?? ENDS_OFFERED).includes(letter);
  };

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
    'ה': ['התרגשות,הפתעה,הקלה', 'התלהבות,השראה,הנאה', 'הכרת תודה'], 'ז': ['זעם', 'זעזוע,זלזול', 'זחיחות'],
    'ח': ['חרדה,חשש,חמלה', 'חיבה,חרטה', 'חדווה'], 'ט': ['טינה', 'טירוף', ''], 'י': ['ייאוש', 'יראה', 'יגון'],
    'כ': ['כעס,כאב', 'כמיהה', 'כבדות'], 'ל': ['לחץ', 'להט', 'לאות'], 'מ': ['מתח,מבוכה', 'מרמור,מועקה', 'מלנכוליה'],
    'נ': ['נחת', 'נוסטלגיה,נקמנות', 'נכאים,נימול'], 'ס': ['סקרנות,סבל', 'סיפוק,סלידה', ''],
    'ע': ['עצב,עצבנות,עלבון', 'עליזות,עייפות', 'עגמה'], 'פ': ['פחד', 'פליאה,פאניקה', ''], 'צ': ['צער', 'ציפייה', ''],
    'ק': ['קנאה', 'קורת רוח', ''], 'ר': ['רוגע,רחמים', 'רוגז', ''], 'ש': ['שמחה,שנאה,שעמום', 'שלווה,שביעות רצון', ''],
    'ת': ['תסכול,תקווה', 'תדהמה,תשוקה,תיעוב', 'תוגה'],
  };

  // brands: common (10), regular (15), rare (20); from eretz-ir-words.json, cleaned and re-ranked by hand (22.12.2026).
  // Alcohol brands are fine (Guy, 22.12.2026). A brand that is not here is checked by the AI, which must know it as a real brand.
  // sports by first letter: common, regular, rare. The letters with only a few still count when a player types one
  const SPORTS = {
    'א': ['אתלטיקה,אגרוף,אופניים,איגרוף', 'אקרובטיקה,אופני הרים,אירוביקה', 'איקידו,אולטימט,אקוויאתלון'],
    'ב': ['בייסבול,באולינג', 'בדמינטון,ביליארד,בניית גוף', 'ברידג\',ביאתלון,בולדרינג,ברייקדאנס,ברייקינג,בובסליי,בוצ\'ה'],
    'ג': ['גלישה,ג\'ודו,גולף,גודו', 'גלגיליות,גלישת רוח,גלישת גלים,ג\'ימנסטיקה,ג\'יו ג\'יטסו', 'גלישה אווירית'],
    'ד': ['', 'דאייה,דארטס', ''],
    'ה': ['התעמלות', 'הוקי,הרמת משקולות,הליכה,היאבקות,החלקה על קרח,הטלת דיסקוס', 'הטלת כידון,הדיפת כדור ברזל,הוקי קרח,הטלת פטיש,הוקי שדה,הרמות כוח'],
    'ו': ['', 'ושו,ויקבורד', 'וינגסרפינג'],
    'ז': ['', 'זריקת כידון,זריקת דיסקוס', ''],
    'ח': ['', 'חץ וקשת,חתירה', ''],
    'ט': ['טניס,טניס שולחן', 'טאקוונדו,טריאתלון,טיפוס,טרמפולינה,תריאתלון', 'טיפוס הרים'],
    'י': ['', '', 'יאכטינג'],
    'כ': ['כדורגל,כדורסל,כדורעף', 'כדוריד,כדורמים,כדורשת,כדורעף חופים', 'כדורת,כדורבסיס,כדורשער'],
    'ל': ['', '', 'לאקרוס'],
    'מ': ['מרתון', 'מטקות,מחניים,משיכת חבל', 'מואי תאי'],
    'נ': ['', 'ניווט,נינג\'ה', 'נטבול'],
    'ס': ['סקי', 'סקווש,סנובורד,סיוף,סקייטבורד,סנוקר,סקי מים', 'סומו,סאפ,סופטבול,סנפלינג'],
    'ע': ['', 'עשרקרב', ''],
    'פ': ['פינג פונג,פוטבול', 'פארקור', 'פטאנק,פטנק,פולו'],
    'צ': ['צלילה', 'צניחה,צניחה חופשית', ''],
    'ק': ['קראטה,קפוארה,קיקבוקסינג', 'קריקט,קיאק,קפיצה לגובה,קפיצה לרוחק,קרוספיט,קליעה,קרב מגע,קטרגל,קפיצה למים,קייטסרפינג', 'קרלינג,קפיצה במוט,קפיצה משולשת,קארטינג,קנו'],
    'ר': ['ריצה,ראגבי,רוגבי', 'רכיבה,רכיבה על סוסים,רכיבה על אופניים', 'ראפטינג,רולרבליידס,ריצת משוכות,ריצת שדה'],
    'ש': ['שחייה,שחמט', 'שייט,שיט', ''],
    'ת': ['', 'תריאתלון', ''],
  };
  const BRANDS = {
    'א': ["אדידס,אפל,איקאה,אמזון,אוסם,אל על,אגד,אייס,אוריאו,אינסטגרם", "אאודי,אופל,אדובי,אקטיביה,אולסטאר,אייץ' אנד אם,אורנג',אקסבוקס,ארקיע,איסתא,אופטיקנה,אמישרגז,אלפא רומיאו,אסוס,אייסר,אינטל,ארמאני,אנדרואיד", "אהבה,אפריל,אבסולוט,אסטון מרטין"],
    'ב': ["במבה,ביסלי,בזק,במוו,ברבי,בורגר קינג,בנק הפועלים", "בוש,בנטון,בילבונג,בואינג,בנטלי,ברילה,בן אנד ג'ריס,בורגראנץ',בנדיקט,בוקינג,בוס,בראון,ביק,בלאקברי", "בולגרי,ברברי,בלנסיאגה,בוגאטי,בלומינגדיילס,בקרדי,בייליס"],
    'ג': ["גוגל,ג'יפ,גולף,גולדה,ג'ילט,ג'ימייל", "גאפ,ג'ונסון אנד ג'ונסון,גוצ'י,ג'ק דניאלס,ג'וני ווקר,גארמין,ג'יי בי אל,גו פרו,ג'קוזי,ג'נרל מוטורס,גינס", "ג'יבנשי,ג'ימי צ'ו,ג'אגואר,ג'יימסון,גלנפידיך,גודייר,ג'נרל אלקטריק"],
    'ד': ["דיסני,דומינוס,דנונה,דלתא,דוריטוס", "דלק,דייסון,דולצ'ה וגבאנה,דיזל,דקתלון,דל,דיור,דאב,דיסקונט,דן,דיסקורד,דוראסל", "דאצ'יה,דוקאטי,דופונט,דה בירס,דלונגי,דור אלון,דטול"],
    'ה': ["היינץ,הונדה,הוט,הום סנטר", "הייניקן,הוגו בוס,האגן דאז,הילטון,הרמס,הארלי דיווידסון,הרץ,הודיס,הוניגמן,הוליסטר,הוט ווילס,האסברו,הייסנס", "הובלוט,הייר,האש פאפיס,הרשיס"],
    'ו': ["וולט,וולוו,ויזה,וואטסאפ,ויקיפדיה,ווייז", "וולמארט,ורסאצ'ה,וורדפרס,וואווי,וודאפון,ויקטורי,ויקטוריה'ס סיקרט", "ווסטינגהאוס,וולגרינס,ווג,ויקטורינוקס,וולס פארגו,וובר"],
    'ז': ["זארה,זום,זאפ", "זיפו,זינגר,זירוקס,זול סטוק,זוגלובק,זנוסי", "זלנדו,זייס,זניט"],
    'ח': ["חברת החשמל,חצי חינם", "חוגלה,חמת,חרסה,חומוס אליהו,חומוס אבו חסן", "חיפה כימיקלים"],
    'ט': ["טויוטה,טיקטוק,טסלה,טלגרם,טוויטר", "טבע,טמבור,טושיבה,טארגט,טומי הילפיגר,טימברלנד,טופשופ,טויס אר אס,טמפו,טרה,טיב טעם", "טאג הויר,טיפאני,טאפרוור,טקסאקו,טייד"],
    'י': ["יוטיוב,יונדאי,יס", "יטבתה,יד מרדכי,ישרכארט,יוניליוור,יפאורה,יגואר,ימאהה,יינות ביתן,יוחננוף,ישרוטל,יבמ,יוניקלו,יקבי כרמל,יקבי רמת הגולן,יאהו", "יוקוהמה,יקבי בנימינה,יקבי טפרברג,יקבי רקנאטי,יקבי ברקן"],
    'כ': ["כתר,כללית", "כפר השעשועים,כימיקלים לישראל,כרמל,כרמל מזרחי,כנרת זמורה,כאל,כלמוביל,כלל ביטוח", "כיתן,כרמל אולפינים,כפרית"],
    'ל': ["לגו,ליוויס,למבורגיני,לאומי", "לוריאל,לקסוס,לופטהנזה,לינקולן,לנד רובר,לנובו,לוג'יטק,ליפטון,לואי ויטון,ללין,לי קופר,לינקדאין", "לורד קיטש,לנקום,לונג'ין,לינדט,לורו פיאנה"],
    'מ': ["מקדונלד'ס,מרצדס,מיקרוסופט,מאסטרקארד,מזדה,מילקי,מקס סטוק", "מיצובישי,מוטורולה,מחסני חשמל,מיני,מישלן,מובילאיי,מאנדיי,מאק,מייבלין,מריוט,מחסני השוק,מולר,מזראטי,מגנום,מטרנה", "מונטבלאן,מקלארן,מואט,מוסקינו,מונקלר,מארק ג'ייקובס,מידאה,מרטיני"],
    'נ': ["נייקי,נטפליקס,נסטלה,ניסאן,נוקיה,נינטנדו,נוטלה", "ניו באלאנס,נאוטיקה,נירלט,נביעות,נורטון,נאמן פורצלן,ניופאן,נטורל פורמולה,נספרסו,נעמן,ניוואה", "ניו אירא,ניו לוק,נורדסטרום,ניימן מרקוס"],
    'ס': ["סמסונג,סוני,סופר פארם,סלקום,ספרייט,סובארו,סנו", "סקודה,סיאט,סימנס,סיטרואן,סוזוקי,סקצ'רס,ספוטיפיי,סנאפצ'ט,סקייפ,סודהסטרים,סוגת,סטימצקי,סלטי צבר,סאבווי,סטארבקס", "סאפ,סיילספורס,סווארובסקי,סלבטורה פרגמו,סאן מיגל,סאפורו,סמירנוף"],
    'ע': ["עלית,עוף טוב,עמינח", "עין גדי,עוף הגליל,עמידר,עזריאלי,עדיקה", "עמיגור"],
    'פ': ["פוקס,פומה,פפסי,פיצה האט,פלאפון,פרטנר,פייסבוק,פרארי,פאנטה,פרינגלס", "פיאט,פורד,פיליפס,פולקסווגן,פורשה,פנאסוניק,פנדורה,פילה,פריימרק,פוראבר 21,פול אנד בר,פאפא ג'ונס,פסק זמן,פיג'ו,פראדה,פלייסטיישן", "פוג'י,פטק פיליפ,פיאג'ו,פולארויד,פאפאיה"],
    'צ': ["צ'יטוס,צומת ספרים", "צבר,צים,צ'יריוס,צ'יקו,צ'יטה,צ'יבו,צור שמיר,צ'מפיון,צ'מפיון מוטורס", "צ'ארלס אנד קית',צמח תערובות"],
    'ק': ["קוקה קולה,קסטרו,קולגייט,קלוגס,קינדר,קיה,קינלי,קרוקס,קיט קט", "קנון,קופיקס,קדילק,קרייזלר,קוואסאקי,קטרפילר,קוואקר,קורונה,קרלסברג,קפה קפה,קפה ג'ו,קלווין קליין,קונברס,קלארקס", "קמפרי,קרטייה,קנזו,קלואה"],
    'ר': ["רמי לוי,ריבוק,רולדין,רנו,רד בול", "רולקס,רנואר,רייבאן,ריינג' רובר,רולס רויס,רייזר,רב קו,רב בריח,ראלף לורן", "רוקפורט,רוברטו קוואלי,ריצ'רד מיל,ריביאן,רוג'ר ויווייה"],
    'ש': ["שטראוס,שופרסל,שיאומי,שילב,שיין", "שאנל,שברולט,שארפ,שוופס,שוורצקופף,שוקולד השחר,שסטוביץ,שקם אלקטריק", "שופארד,שיבאס ריגל,של"],
    'ת': ["תנובה,תמי 4,תדיראן,תלמה,תפוצ'יפס", "תה ויסוצקי,תפוגן", "תומאס סאבו,תומאס קוק,תומסון רויטרס"],
  };
  // more feelings and brands (25.12.2026), so the game itself decides most answers and fewer go to the AI, which errs (Guy: "הכול מדויק").
  // Feelings include bodily sensations (רעב, קור). Words players typed and were approved are here too (חשק, אקסטזה, אוקלי, דיאדורה).
  const MORE_FEELINGS = {
    'א': ['אשמה,אמון', 'אימה,אמפתיה,אי שקט,אי נוחות,אופטימיות,אהדה,אומללות,אכפתיות', 'אקסטזה'],
    'ב': ['', 'בעתה,בחילה,ביטחון עצמי,ביישנות', ''], 'ג': ['געגועים', 'גירוד', 'גיל'],
    'ד': ['דכאון', 'דריכות,דגדוג', 'דחק,דחיפות'],
    'ה': ['התאהבות', 'התפעלות,השפלה,הלם,הזדהות,היסוס,הערצה,הערכה', 'התרוממות רוח,התעלות,התמרמרות'],
    'ו': ['', 'ודאות', ''], 'ז': ['', 'זרות,זוועה', 'זעף'],
    'ח': ['חום,חולשה', 'חוסר אונים,חוסר ביטחון,חשדנות,חשק,חמימות,חוסר שקט', 'חרון,חלחלה,חנק'],
    'ט': ['', 'טראומה', 'טרדה'], 'י': ['', 'ייסורים,ידידות', 'ייסורי מצפון'],
    'כ': ['כיף', 'כבוד', 'כיסופים,כלימה'], 'ל': ['', 'לב שבור', 'להיטות,לגלוג'],
    'מ': ['', 'מצוקה,מרירות,מוטיבציה,משיכה,מיאוס,מרץ', 'מורא,מחנק'],
    'נ': ['נוחות', 'נועם,נינוחות,נחמה,נחישות,נקיפות מצפון', 'נרגנות'],
    'ס': ['', 'סערת רגשות,סחרחורת,סבלנות,סימפטיה,ספק', ''],
    'ע': ['', 'עונג,עוינות,עצבות,עליצות,ערנות', 'ערגה,עקצוץ'],
    'פ': ['', 'פרפרים בבטן,פגיעות,פסימיות', 'פיוס,פורקן'],
    'צ': ['צמא', 'צמרמורת,ציפיה', 'צביטה בלב,צהלה'],
    'ק': ['קור', 'קרבה,קוצר רוח', 'קדרות,קהות חושים'],
    'ר': ['רעב', 'רוך,רגיעה,ריגוש,רתיעה,רעד,ריקנות,רצון', ''],
    'ש': ['שקט', 'ששון,שייכות,שובע', 'שכול,שיממון,שאננות,שפלות'],
    'ת': ['', 'תענוג,תשישות,תמיהה', 'תאווה,תימהון,תלות,תרעומת'],
  };
  // feelings from the lists Guy sent (26.12.2026): only the ones that were missing; doubtful ones wait for him
  const GUY_FEELINGS = {
    'א': ['', 'אומץ,איבה,אפתיה,אסירות תודה,אי ודאות,אבל', ''],
    'ב': ['', 'באסה,ביאוס', ''],
    'ג': ['', 'גירוי,גודש,גל חום', ''],
    'ד': ['', 'דחף,דאבון,דבקות', ''],
    'ה': ['', 'היסטריה,השלמה,התלבטות,התמסרות,היקסמות,הוקרה,הרמוניה,התכווצות', ''],
    'ז': ['', 'זיעה קרה', ''],
    'ח': ['', 'חיוניות,חופש,חוסר סבלנות,חוסר נוחות,חוסר ודאות', ''],
    'ט': ['', 'טשטוש,טלטלה', ''],
    'י': ['', 'יובש', ''],
    'כ': ['', 'כיווץ', ''],
    'מ': ['', 'מסירות,מתיחות,מסוגלות,מלאות,מסכנות', ''],
    'נ': ['', 'נאמנות,ניכור,נלהבות,נבגדות,נעימות,נחיתות,נמנום,נוקשות,נרגשות', ''],
    'ס': ['', 'סלחנות,סולידריות,סגירות,סערה פנימית', ''],
    'ע': ['', 'עוצמה,עומס,עוררות,עגמומיות', ''],
    'פ': ['', 'פרנויה,פיתוי,פלצות', ''],
    'צ': ['', 'צריבה,צרות עין,צביטה,צינה', ''],
    'ק': ['', 'קלילות,קבלה,קיפאון,קהות', ''],
    'ר': ['', 'רגישות,רפיון,רכושנות,רוויה,רוממות רוח,רגשות אשם', ''],
    'ש': ['', 'שוק,שחרור,שחיקה,שברון לב,שאט נפש,שקט נפשי,שקט פנימי,שיכרון חושים,שיכרון', ''],
    'ת': ['', 'תמימות,תוקפנות,תחושת בטן,תסיסה פנימית', ''],
  };
  const MORE_BRANDS = {
    'א': ['', 'אמדוקס,אלביט,אובר,אמריקן איגל,אנדר ארמור,אלקטרה,אורבניקה,אוקלי,אסתי לאודר,איביי,אירבנב,אלי אקספרס,אחלה', ''],
    'ב': ['', 'בנק לאומי,בנק דיסקונט,בייגל בייגל,ביטוח ישיר', 'בריטיש איירווייז'],
    'ג': ['גולדסטאר', 'גט,גלי', 'ג\'ורג\'יו ארמני'],
    'ד': ['', 'דואר ישראל,דקה 90,דורקס', 'דיאדורה,די אייץ\' אל,דרופבוקס,דודג\''],
    'ה': ['', 'הראל,הפניקס,הוואי,המשביר לצרכן,הולמס פלייס', ''],
    'ו': ['ויסוצקי', 'וואלה,וויקס,ורדינון,ואנס', ''],
    'ז': ['', 'זר פור יו,זאפה', ''],
    'ט': ['', 'טרמינל איקס', ''],
    'י': ['יד 2,יופלה', 'יוניברסל,ישראייר', ''],
    'כ': ['כיף כף', 'כלל,כתר פלסטיק,כרמית,כאן,כביש 6', ''],
    'ל': ['', 'לייף,לילית,לקוסט', 'ליימן שליסל,לי'],
    'מ': ['מכבי,מי עדן,מנטוס,מילקה', 'מגה,מאוחדת,מעדנות,מאמא עוף,מנורה מבטחים,מגדל,מזרחי טפחות,מרס', ''],
    'נ': ['', 'נטוויז\'ן,נשר,נקה 7,ניקול', ''],
    'ס': ['', 'סנפרוסט,ספרינג', 'סאקס,סופר יודה'],
    'ע': ['', 'עץ הזית', 'עמישב'],
    'פ': ['פז', 'פנגו,פייפאל,פתאל,פרי גליל,פנטן,פיניש,פרסיל,פלמוליב', 'פרוקטר אנד גמבל'],
    'צ': ['צ\'ופה צ\'ופס', '', ''],
    'ק': ['קליק', 'קרולינה למקה,קנור,קרביץ,קפולסקי,קשת', 'קל גב'],
    'ר': ['', 'רשת 13,רב חן,רכבת ישראל,ריטר ספורט', 'רויאל קנין'],
    'ש': ['', 'שלמה סיקסט,שקם,שוקובו', ''],
    'ת': ['תפוזינה', 'תמנון,תדהר,תעשייה אווירית', ''],
  };
  // doubtful feelings Guy approved (27.12.2026): items 75-104 in design/words-doubts.html
  const GUY_APPROVED = {
    'ב': ['', 'ביקורתיות,ביטול עצמי,בערה פנימית', ''],
    'ה': ['', 'התנשאות,הכחשה', ''],
    'ח': ['', 'חמדנות', ''],
    'ט': ['', 'טוב לב', ''],
    'י': ['', 'יהירות,יציבות', ''],
    'כ': ['', 'כפיות טובה,כישלון,כניעה', ''],
    'ל': ['', 'לבביות', ''],
    'ע': ['', 'ענווה,עמימות', ''],
    'צ': ['', 'צדקנות,צניעות,צורך', ''],
    'ק': ['', 'קנאות,קשיחות,קושי,קלות', ''],
    'ר': ['', 'רצינות', ''],
    'א': ['', 'אובדן,אמונה', ''],
    'ז': ['', 'זרימה', ''],
    'מ': ['', 'מנוחה', ''],
    'נ': ['', 'נטישה,נקמה', ''],
    'פ': ['', 'פינוק', ''],
  };
  // passed QC (28.12.2026), see design/words-candidates.json
  const QC_FEELINGS = {
    'ב': ['', 'ברוגז,ביעותים', ''],
    'ג': ['', 'גועל נפש,גילה,גועל עצמי,גרד', ''],
    'ח': ['', 'חיפזון', ''],
    'ז': ['', 'זדון,זהירות', ''],
    'ע': ['', 'עדינות,עוגמת נפש', ''],
    'ו': ['', 'ותרנות,ויתור,ורטיגו', ''],
    'י': ['', 'ישנוניות,יראת כבוד', ''],
    'ק': ['', 'קבס,קדחתנות,קוצר נשימה', ''],
    'ת': ['', 'תחושת החמצה,תזזית', ''],
    'א': ['', 'אשליה,אין אונים', ''],
    'ד': ['', 'דאגנות,דעיכה', ''],
    'ה': ['', 'התמוגגות,הדחקה,היסח דעת', ''],
    'ט': ['', 'טרדנות,טלטלה פנימית', ''],
    'כ': ['', 'כעסנות,כאב לב', ''],
    'מ': ['', 'מורת רוח', ''],
    'נ': ['', 'נוחם,נפעמות', ''],
    'ס': ['', 'סיוט', ''],
    'פ': ['', 'פיק ברכיים', ''],
    'צ': ['', 'צימאון', ''],
    'ר': ['', 'רווחה,רטט', ''],
    'ש': ['', 'שלוות נפש,שפל רוח', ''],
  };
  // passed QC (28.12.2026), see design/words-candidates.json
  const QC_BRANDS = {
    'ב': ['', 'ברשקה,ברינקס', ''],
    'ג': ['', 'גרוק,גרמין,גרבר', ''],
    'ז': ['', 'זברה,זנלכל,זארה הום', ''],
    'ל': ['', 'לולולמון,לוטוס', ''],
    'פ': ['', 'פיירי', ''],
    'ר': ['', 'רושה,רייבנד', ''],
    'ה': ['', 'האגיס,הרשי,היטאצ\'י,האוויאנס', ''],
    'ו': ['', 'ורסצ\'ה,ויקטוריה סיקרט,ויטמינצ\'יק,ולנטינו,וספה,וויסקס,ווראנגלר,וריזון', ''],
    'ט': ['', 'טלמה,טופמן,טריומף,טמפקס,טאקי,טבסקו,טסקו,טרופיקנה,טריוואגו', ''],
    'י': ['', 'ידיעות אחרונות,ירדן', ''],
    'מ': ['', 'מנגו', ''],
    'ע': ['', 'עוף העמק', ''],
  };
  // sports from the list Guy sent (28.12.2026): only the ones that were missing
  const GUY_SPORTS = {
    'א': ['', 'אגרוף תאילנדי,אומנויות לחימה משולבות,אופני כביש,אולטרה מרתון,אנדורו', 'אופני מסלול,איירסופט,אירובי תחרותי,אווירובטיקה,אפניאה'],
    'ב': ['', '', 'באנג\'י,בייס ג\'אמפינג,בנדי,ברום בול'],
    'ג': ['', 'גלישת קייט,גלישת סאפ,גלישת שלג,ג\'יו ג\'יטסו ברזילאי,גו', 'גלישת מצוקים,ג\'ימקאנה,גולבול'],
    'ד': ['', 'דואתלון,דמקה,דאון היל,דיג ספורטיבי', 'דיסק גולף,דודג\'בול,דראג רייסינג,דריפטינג,דרסאז\',דרגון בואט,דקאתלון'],
    'ה': ['', 'הוקי גלגיליות,היאבקות חופשית,היאבקות סומו,התעמלות מכשירים,התעמלות אמנותית,התעמלות קרקע,החלקה אמנותית,החלקה מהירה,הרמת כוח,הליכה תחרותית', 'הוקי רולר,הוקי תת ימי,התעמלות אקרובטית,הפטאתלון,הרלינג'],
    'ו': ['', 'ווליבול,ווינדסרפינג', 'ווייקסרף,ווינג צ\'ון,וולטינג'],
    'ז': ['', 'זריקת פטיש', 'זורבינג,זומבה'],
    'ח': ['', 'חתירה בקיאק,חתירה בקאנו,חתירה בסירות דרקון,חצים', 'חתירה בעמידה'],
    'ט': ['', 'טניס חופים', 'טניס כיסאות גלגלים,טיפוס צוקים,טיפוס קרח,טאי צ\'י,טקבול,טאצ\' ראגבי,טריאל,טיסנאות,טראפ'],
    'י': ['', 'ירי,יוגה', 'ירי מעשי,ירי בצלחות חרס,יידוי פטיש'],
    'כ': ['', 'כדורגל חופים,כדורגל אולמות,כדורסל כיסאות גלגלים,כדורנוצה', 'כדורגל גאלי,כדורסל 3 על 3,כדורעף ישיבה,כדוריד חופים,כדורת דשא,כדור רשת'],
    'ל': ['', 'לוז\',לונגבורד', 'לקרוס,לייזר ראן,לייזר טאג,לוצ\'ה ליברה'],
    'מ': ['', 'מוטוקרוס,מרוץ מכוניות,מרוץ אופנועים,מרוץ סוסים,מרוץ שליחים,מרוץ מכשולים,מיני גולף,מצנחי רחיפה', 'מרוץ שדה,מרוץ כלבי מזחלות,מזחלות שלג,מוטובול,מוטוסרף'],
    'נ': ['', 'ניווט ספורטיבי', 'נאסקאר,נינג\'יטסו,נגינטה'],
    'ס': ['', 'ספורט אלקטרוני', 'סקי אלפיני,סקי חופשי,סמבו,ספינינג,סקלטון,סלאקליין,סקיי דייבינג,סקיט,סאבאט'],
    'פ': ['', 'פוטבול אמריקאי,פולו מים,פאדל,פיקלבול,פורמולה 1,פריזבי,פיינטבול,פיתוח גוף,פילאטיס', 'פוטבול אוסטרלי,פוטבול דגלים,פוטסאל,פוטגולף,פולו קאנו,פאוורליפטינג,פנטאתלון,פלוטה באסקית,פלורבול,פול דאנס'],
    'צ': ['', 'צלילה חופשית,צעידה תחרותית', 'צ\'ירלידינג'],
    'ק': ['', 'קונג פו,קרב חמש מודרני,קרב שבע,קרב עשר,קפיצות סקי,קפיצת באנג\'י,קשתות', 'קרוקט,קליסטניקס,קנדו,קבדי,קורפבול,קמאוגי,קוואדבול'],
    'ר': ['', 'ראלי,ריקודים סלוניים', 'רולר דרבי,ריקוד על עמוד,רקטבול,רונדרים'],
    'ש': ['', 'שחייה אמנותית', 'שחייה עם סנפירים,שח אגרוף,שורט טראק'],
    'ת': ['', '', 'תעופה ספורטיבית,תופסת תחרותית'],
  };
  for (const [own, more] of [[FEELINGS, MORE_FEELINGS], [FEELINGS, GUY_FEELINGS], [FEELINGS, GUY_APPROVED], [BRANDS, MORE_BRANDS], [FEELINGS, QC_FEELINGS], [BRANDS, QC_BRANDS], [SPORTS, GUY_SPORTS]]) {
    for (const [letter, tiers] of Object.entries(more)) {
      const lists = (own[letter] ??= ['', '', '']);
      const have = new Set(lists.join(',').split(','));
      tiers.forEach((text, tier) => { lists[tier] = [lists[tier], ...text.split(',').filter((word) => word && !have.has(word))].filter(Boolean).join(','); });
    }
  }
  // two spellings of one brand are one answer
  window.ALIASES = Object.assign(window.ALIASES ?? {}, {
    'נייק': 'נייקי', 'זרה': 'זארה', 'היינז': 'היינץ', 'וולבו': 'וולוו', 'מאזדה': 'מזדה', 'שאומי': 'שיאומי', 'קאטרפילר': 'קטרפילר', 'תמי ארבע': 'תמי 4',
    'גודאיר': 'גודייר', 'חברת חשמל': 'חברת החשמל', 'זיראקס': 'זירוקס', 'ורנגלר': 'ווראנגלר', 'הוואיאנס': 'האוויאנס',
    // and of one sport
    'איגרוף': 'אגרוף', 'גודו': "ג'ודו", 'שיט': 'שייט', 'תריאתלון': 'טריאתלון', 'רוגבי': 'ראגבי', 'פטנק': 'פטאנק', 'רכיבה על סוסים': 'רכיבה', 'צניחה חופשית': 'צניחה', 'טיפוס הרים': 'טיפוס', 'ברייקינג': 'ברייקדאנס', 'בולינג': 'באולינג', 'אתלטיקה קלה': 'אתלטיקה', 'אקווטלון': 'אקוויאתלון', 'אולטימייט פריזבי': 'אולטימט', 'בודיבילדינג': 'בניית גוף', 'סייף': 'סיוף', 'קאנו': 'קנו', 'רפטינג': 'ראפטינג', 'ווייקבורד': 'ויקבורד', 'קליעה למטרה': 'קליעה',
  });

  // the kinds become categories at the end of the list, never offered in a normal round
  const cats = window.CATEGORIES;
  const index = {};
  KINDS.forEach((kind) => {
    if (!cats.includes(kind.name)) {
      cats.push(kind.name);
      const at = cats.length - 1;
      Object.keys(window.WORDS).forEach((letter) => {
        const own = kind.name === 'מתחילה ונגמרת באות' ? [...(BOTH_WORDS[letter] || ['', '']), '']
          : kind.name === 'רגש או תחושה' ? FEELINGS[letter] || ['', '', ''] : kind.name === 'מותג' ? BRANDS[letter] || ['', '', '']
          : kind.name === 'ענף ספורט' ? SPORTS[letter] || ['', '', ''] : ['', '', ''];
        window.WORDS[letter][at] = own;
        if (window.EASY?.[letter]) window.EASY[letter][at] = '';
      });
    }
    index[kind.name] = cats.indexOf(kind.name);
  });
  const isBonus = (category) => Object.values(index).includes(category);
  // these kinds take as many words as the player manages; the best word scores in full, each other valid word a little (scoring-config.js, bonusExtraWord)
  const MULTI = ['רגש או תחושה', 'מותג', 'דאבל', 'מתחילה ונגמרת באות', 'ענף ספורט'];
  const multi = (category) => MULTI.includes(kindOf(category)?.name);
  const kindOf = (category) => KINDS.find((k) => index[k.name] === category);
  // the categories a normal round may use
  const playable = () => cats.map((_, i) => i).filter((i) => !isBonus(i) && !window.RETIRED?.has(i));

  // the rules a bonus answer must meet before anyone checks the words; key is the cleaned word (no spaces, final letters made plain)
  function rule(category, word, key, letter) {
    const name = kindOf(category)?.name;
    const words = word.trim().split(/\s+/).filter(Boolean);
    if (name === 'מתחילה ונגמרת באות' && key.slice(-1) !== letter) return `לא נגמרת ב־${letter}`;
    if (name === 'דאבל' && (words.length > 1 || key.split(letter).length - 1 < 2)) return `צריך מילה אחת עם ${letter} לפחות פעמיים`;
    return '';
  }
  // a word of these kinds that is not on the list (or when the list did not load) goes straight to the AI
  const askOnly = (category) => listed(category);

  // ---------- the offer, the question and its clock, on the round screen ----------
  const screen = document.querySelector('#round');
  const box = document.createElement('div');
  box.className = 'bonus';
  box.hidden = true;
  screen?.append(box);
  let pending = null; // { category, words: [...] } for the results
  let timer = 0;

  function pickKind(letter) {
    let last = '';
    try {
      last = localStorage.getItem('eretz-ir-last-bonus') || '';
    } catch {}
    const choices = KINDS.filter((k) => k.name !== last && offered(k, letter));
    const kind = choices[Math.floor(Math.random() * choices.length)];
    try {
      localStorage.setItem('eretz-ir-last-bonus', kind.name);
    } catch {}
    return kind;
  }

  // a player who does not want bonus questions at all: the X on the offer, or the switch in "my player"
  const OFF = 'eretz-ir-bonus-off';
  const toggle = document.querySelector('#me .bonuson input');
  const isOff = () => {
    try { return localStorage.getItem(OFF) === '1'; } catch { return false; }
  };
  const setOff = (off) => {
    try { off ? localStorage.setItem(OFF, '1') : localStorage.removeItem(OFF); } catch {}
    if (toggle) toggle.checked = !off;
  };
  if (toggle) {
    toggle.checked = !isOff();
    toggle.addEventListener('change', () => setOff(!toggle.checked));
  }

  // done: called with no arguments when the player says no, answers, or the clock runs out
  function offer(letter, done) {
    pending = null;
    if (isOff()) return;
    box.hidden = false;
    load();
    const kind = pickKind(letter); // picked now, so the offer can say how much this question is worth
    showOffer(kind, letter, done);
  }

  function showOffer(kind, letter, done) {
    box.innerHTML = `<div class="card"><button type="button" class="never" aria-label="בלי שאלות בונוס בכלל">✕</button><p class="gift">🎁</p><h2>שאלת בונוס?</h2><p>אפשר להרוויח עד ${mostOf(kind)} נקודות. שימו לב: בלי אף תשובה נכונה יורדות ${-window.SCORING_CONFIG.bonusMiss} נקודות.</p><p class="many">כותבים כמה שיותר מילים: כל מילה נכונה מוסיפה נקודות.</p>
      <div class="row"><button type="button" class="yes">כן, תביא!</button><button type="button" class="no">לא, לתוצאות</button></div></div>`;
    box.querySelector('.no').addEventListener('click', () => close(done));
    box.querySelector('.yes').addEventListener('click', () => ask(kind, letter, done));
    box.querySelector('.never').addEventListener('click', () => confirmOff(kind, letter, done));
  }

  function confirmOff(kind, letter, done) {
    box.innerHTML = `<div class="card"><h2>בטוחים שלא תרצו שאלות בונוס בכלל?</h2><p>אפשר להחזיר אותן בדף השחקן שלי.</p>
      <div class="row"><button type="button" class="off">כן, בלי בונוס</button><button type="button" class="keep">לא, להשאיר</button></div></div>`;
    box.querySelector('.off').addEventListener('click', () => {
      setOff(true);
      close(done);
    });
    box.querySelector('.keep').addEventListener('click', () => showOffer(kind, letter, done));
  }

  // the best a question can give: the first word at its highest, and every extra word up to the cap
  const mostOf = (kind) => {
    const C = window.SCORING_CONFIG;
    return (LISTED[kind.name] ? C.bonusWord : C.tiers[3]) + C.bonusExtraCap * C.bonusExtraWord;
  };

  // the line under the question: how the words score (all numbers from scoring-config.js)
  function helpOf(kind) {
    const C = window.SCORING_CONFIG;
    const extra = C.bonusExtraWord === 1 ? 'עוד נקודה' : `עוד ${C.bonusExtraWord} נקודות`;
    if (LISTED[kind.name]) return `<strong>כתבו כמה שיותר מילים!</strong> מילה נכונה: ${C.bonusWord} נקודות (עם שגיאת כתיב: ${C.bonusSpelling}). כל מילה נוספת: ${extra} (עד ${C.bonusExtraCap}).`;
    return `<strong>כתבו כמה שיותר מילים!</strong> ${kind.best ?? 'המילה הכי נדירה'}: ${C.tiers[1]} עד ${C.tiers[3]} נקודות. ${kind.more ?? 'כל מילה נוספת'}: ${extra} (עד ${C.bonusExtraCap}).`;
  }

  function ask(kind, letter, done) {
    const many = MULTI.includes(kind.name);
    let left = kind.seconds;
    box.innerHTML = `<div class="card ask"><div class="top"><h2>${kind.icon} ${kind.ask(letter)}</h2><p class="clock">${left}</p></div>
      <p class="help">${many ? helpOf(kind) : kind.help}</p>
      <form><input type="text" maxlength="70" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="${many ? 'enter' : 'send'}" value="${letter}">
      <button type="submit">${many ? 'הוסיפו' : 'שלחו'}</button></form>
      ${many ? '<p class="msg" role="status"></p><ul class="words" aria-label="המילים שלכם"></ul><button type="button" class="finish">סיימתי</button>' : ''}</div>`;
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
      if (words.some((w) => S.clean(w) === key)) return 'כבר הוספתם את זה';
      const used = [...document.querySelectorAll('#round .answers input')].map((el) => S.clean(el.value)).filter((k) => k.length > 1);
      if (used.includes(key)) return 'כבר כתבתם את זה בסיבוב';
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
      msg.classList.remove('good');
      msg.textContent = why;
      if (why) return false;
      words.push(text);
      // said after every word, so it is clear that more words are welcome (Guy, 25.12.2026)
      msg.textContent = words.length === 1 ? 'יש אחת. עוד מילה?' : `יש ${words.length}. עוד מילה?`;
      msg.classList.add('good');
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

  // an iPhone lays the keyboard over the page: the question stays inside the part that is still seen
  const view = window.visualViewport;
  function fit() {
    const covered = !box.hidden && view && view.height < window.innerHeight - 80;
    box.style.top = covered ? `${view.offsetTop - screen.getBoundingClientRect().top}px` : '';
    box.style.height = covered ? `${view.height}px` : '';
    box.style.bottom = covered ? 'auto' : '';
  }
  view?.addEventListener('resize', fit);
  view?.addEventListener('scroll', fit);

  function close(done) {
    clearInterval(timer);
    box.hidden = true;
    box.innerHTML = '';
    fit();
    done?.();
  }

  // the results take the answer once
  function take() {
    const answer = pending;
    pending = null;
    return answer;
  }

  window.Bonus = { MISS: window.SCORING_CONFIG.bonusMiss, // the number lives in scoring-config.js
     offer, take, isBonus, multi, playable, rule, askOnly, listed, words, load, offered, kindOf, KINDS, index, cancel: () => close() };
})();
