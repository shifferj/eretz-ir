// An objection is settled by Hebrew Wikipedia: is there an article by this name, in this category?
(() => {
  const API = 'https://he.wikipedia.org/w/api.php';

  // tried on the article's short description and on each of its categories
  const FITS = {
    'ארץ': /^ה?(מדינה|רפובליקה|ממלכה)|(^|: )מדינות/,
    'עיר': /^ה?(עיר|בירת)|(^|: )(ערים|ערי )/,
    'חי': /יונק|עופות|ציפור|דגים|זוחל|דו-חיים|חרק|רכיכ|סרטנאים|עכביש|בעלי חיים|בעל חיים|מכרסמ/,
    'צומח': /צמח|(^|\s)(עץ|עצי|עצים|שיח)(\s|$)|פרחים|פירות|ירקות|פטרי/,
    'מקצוע': /מקצוע|בעל מלאכה|בעלי מלאכה|תפקיד|עיסוק|^(אדם|מי) (ש|או|ה|המ)|עוסק|^בעל (מקצוע|מלאכה)/,
    'מאכל': /מאכל|מזון|תבשיל|מטבח|קינוח|מאפ|לחם|לחמים|גבינ|משקאות|משקה|פירות|ירקות|ממתק|סלטים|מרקים|בשר|גלידה|גלידות|חטיף|חטיפים|מעדן|עוגה|עוגות|עוגיות|קינוח|ארוחה|אוכל|בשר|דגים מבושלים|סלט|רוטב|מרק/,
    'מקום בטבע': /(^|\s)ה?(הר|הרי|הרים|נהר|נהרות|נחל|נחלים|אגם|אגמים|ים|ימים|מדבר|מדבריות|עמק|עמקים|מפרץ|מפרצים|מפל|מפלים|איים|מצר)(\s|$)|שמורות טבע/,
    'ענף ספורט': /ספורט|אומנות(יות)? לחימה/,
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
    if (!FITS[category]) return null; // a bonus question: Wikipedia cannot tell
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

  // a short explanation from Hebrew Wikipedia, so a player can learn what a word is; null when nothing is found
  async function explain(word) {
    const get = async (params) => {
      const query = new URLSearchParams({
        action: 'query', format: 'json', formatversion: '2', redirects: '1', origin: '*',
        prop: 'extracts|description', exintro: '1', explaintext: '1', exsentences: '2', ...params,
      });
      const response = await fetch(`${API}?${query}`, { signal: AbortSignal.timeout(6000) });
      if (!response.ok) throw new Error(`Wikipedia ${response.status}`);
      return (await response.json()).query?.pages ?? [];
    };
    const usable = (page) => !page.missing && (page.extract || page.description) && !/פירושונים|עשוי להתייחס|יכול להתייחס/.test(`${page.description ?? ''} ${page.extract ?? ''}`);
    let page = (await get({ titles: word })).find(usable);
    if (!page) {
      const found = (await get({ generator: 'search', gsrsearch: word, gsrlimit: '5' })).sort((a, b) => a.index - b.index);
      const parts = word.trim().split(/\s+/).map(bare);
      page = found.find((p) => usable(p) && parts.every((part) => bare(p.title).includes(part)));
    }
    if (!page) return null;
    const text = (page.extract || page.description).replace(/\s+/g, ' ').trim();
    return { title: page.title, text: text.length > 280 ? `${text.slice(0, 277)}...` : text };
  }

  window.checkWord = check;
  window.explainWord = explain;
})();
