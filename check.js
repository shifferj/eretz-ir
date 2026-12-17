// An objection is settled by Hebrew Wikipedia: is there an article by this name, in this category?
(() => {
  const API = 'https://he.wikipedia.org/w/api.php';

  // tried on the article's short description and on each of its categories
  const FITS = {
    'ארץ': /^ה?(מדינה|רפובליקה|ממלכה)|(^|: )מדינות/,
    'עיר': /^ה?(עיר|בירת)|(^|: )(ערים|ערי )/,
    'חי': /יונק|עופות|ציפור|דגים|זוחל|דו-חיים|חרק|רכיכ|סרטנאים|עכביש|בעלי חיים|בעל חיים|מכרסמ/,
    'צומח': /צמח|(^|\s)(עץ|עצי|עצים|שיח)(\s|$)|פרחים|פירות|ירקות|פטרי/,
    'מקצוע': /מקצוע|בעל מלאכה|בעלי מלאכה|תפקיד|עיסוק/,
    'מאכל': /מאכל|מזון|תבשיל|מטבח|קינוח|מאפ|לחם|לחמים|גבינ|משקאות|משקה|פירות|ירקות|ממתק|סלטים|מרקים|בשר/,
    'מקום בטבע': /(^|\s)ה?(הר|הרי|הרים|נהר|נהרות|נחל|נחלים|אגם|אגמים|ים|ימים|מדבר|מדבריות|עמק|עמקים|מפרץ|מפרצים|מפל|מפלים|איים|מצר)(\s|$)|שמורות טבע/,
    'סרט או סדרה': /^(סרט|סרטי|סדרה|סדרת|סדרות)|(^|: )(סרטים|סדרות)/,
    'שם של בן': /שמות (פרטיים )?(זכריים|גבריים|של זכרים)|שם (פרטי )?(זכרי|גברי)|שם פרטי/,
    'שם של בת': /שמות (פרטיים )?(נשיים|נקביים|של נשים)|שם (פרטי )?(נשי|נקבי)|שם פרטי/,
    'אישיות מפורסמת': /אישים|שנולדו|ילידי|שנפטרו|אנשי |שחקנ|זמרי|קומיקאי|מלכי|סופרים|פוליטיקאים|דמויות/,
  };

  const bare = (text) => text.replace(/\s*\(.*?\)/g, '').replace(/[\s'"׳״’‘”“\-–־.]/g, '').replace(/יי/g, 'י').replace(/וו/g, 'ו');

  async function ask(params) {
    const query = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', redirects: '1', origin: '*',
      prop: 'categories|description', cllimit: 'max', clshow: '!hidden', ...params,
    });
    const response = await fetch(`${API}?${query}`, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error(`Wikipedia ${response.status}`);
    return (await response.json()).query?.pages ?? [];
  }

  const fits = (page, category) =>
    [page.description ?? '', ...(page.categories ?? []).map((c) => c.title.replace('קטגוריה:', ''))]
      .some((text) => FITS[category].test(text));

  // true or false; throws when Wikipedia cannot be reached
  async function check(word, category) {
    const exact = await ask({ titles: word });
    if (exact.some((page) => !page.missing && fits(page, category))) return true;
    // a fuller or slightly different title: every word the player wrote must be in it
    const parts = word.trim().split(/\s+/).map(bare);
    const found = await ask({ generator: 'search', gsrsearch: word, gsrlimit: '10' });
    return found.some((page) => {
      const title = bare(page.title);
      const same = parts.length > 1 ? parts.every((part) => title.includes(part)) : title === parts[0];
      return same && fits(page, category);
    });
  }

  window.checkWord = check;
})();
