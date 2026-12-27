// Rooms with friends: 2 to 6 players, by a link or a 6-letter code. No strangers, no chat.
// Step 1: open a room, share the link, see friends join in the lobby, and the host starts.
// The room lives in Firebase (Realtime Database). Without Firebase set up, the friends button stays hidden.
// For tests on one computer, ?local=1 keeps the room in this browser and shares it between its tabs.
(() => {
  const MAX = 6;
  const SHADOW = -2; // no avatar chosen yet
  const HOUR = 36e5;
  const NOT_NOW = -3; // the "avatar" of a friend who was invited and said "not now": never a player, only a line for the others
  const OUT = -4; // the host started without this friend (not ready after the wait): not a player, and their phone says so
  const WAIT_READY = 30000; // after this long the host may start without whoever is not ready yet
  // English capitals and digits, without the ones that look alike (0/O, 1/I/L)
  const local = new URLSearchParams(location.search).has('local');
  const cloudReady = Boolean(window.FIREBASE_CONFIG);
  const screen = document.querySelector('#room');
  const button = document.querySelector('#homeBottom .friendsbtn');
  if (!screen || !button) return;
  // beta: the button shows, grey, "soon"; a tap says so, and no room opens (index.html: BETA_HIDE_ROOMS)
  if (window.BETA_HIDE_ROOMS) {
    button.hidden = false;
    button.classList.add('soon');
    button.innerHTML = '👥 שחקו עם חברים<span class="sticker" aria-hidden="true">בקרוב</span>';
    button.setAttribute('aria-label', 'שחקו עם חברים, בקרוב');
    const note = document.createElement('p');
    note.className = 'soonmsg';
    note.setAttribute('role', 'status');
    note.hidden = true;
    note.textContent = 'בקרוב תוכלו לשחק מול חברים אונליין!';
    button.parentNode.after(note);
    let timer = 0;
    button.addEventListener('click', () => { note.hidden = false; clearTimeout(timer); timer = setTimeout(() => { note.hidden = true; }, 3500); });
    return;
  }
  if (!cloudReady && !local) return; // not switched on yet: the button stays hidden
  button.hidden = false;

  // three letters, then three digits, like a car plate: KRM482
  const pick = (from, count) => Array.from(crypto.getRandomValues(new Uint8Array(count)), (n) => from[n % from.length]).join('');
  const newCode = () => pick('ABCDEFGHJKMNPQRSTUVWXYZ', 3) + pick('23456789', 3);
  const cleanCode = (text) => String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const linkOf = (code) => `${location.origin}${location.pathname}?room=${encodeURIComponent(code)}`;

  // ---------- where the room is kept ----------

  // one browser, many tabs: the room is a localStorage entry, and a channel tells the other tabs it changed
  let dbCopy = null;
  const dbListeners = new Set();
  const dbChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('eretz-ir-db') : { postMessage() {} };
  dbChannel.onmessage = ({ data }) => {
    dbCopy = data;
    dbListeners.forEach((l) => l.fn(l.path.split('/').reduce((node, k) => (node == null ? null : node[k] ?? null), data)));
  };
  function localStore() {
    const myId = sessionStorage.getItem('eretz-ir-local-id') || `p${Math.random().toString(36).slice(2, 9)}`;
    sessionStorage.setItem('eretz-ir-local-id', myId);
    const key = (code) => `eretz-ir-room-${code}`;
    const channel = new BroadcastChannel('eretz-ir-rooms');
    const latest = {}; // the newest copy each tab has seen: storage between tabs can lag behind the messages
    const read = (code) => (code in latest ? latest[code] : JSON.parse(localStorage.getItem(key(code)) || 'null'));
    const write = (code, room) => {
      latest[code] = room ? JSON.parse(JSON.stringify(room)) : null;
      if (room) localStorage.setItem(key(code), JSON.stringify(room));
      else localStorage.removeItem(key(code));
      channel.postMessage({ code, room }); // the room itself: another tab may still see the old copy in storage
      listeners.forEach((l) => l.code === code && l.fn(room));
    };
    const listeners = new Set();
    channel.onmessage = ({ data }) => {
      latest[data.code] = data.room;
      listeners.forEach((l) => l.code === data.code && l.fn(data.room));
    };
    return {
      id: async () => myId,
      get: async (code) => read(code),
      create: async (code, room) => write(code, room),
      setPlayer: async (code, id, player) => {
        const room = read(code);
        if (!room) return;
        if (player) room.players = { ...room.players, [id]: player };
        else delete room.players?.[id];
        write(code, room);
      },
      setState: async (code, state) => {
        const room = read(code);
        if (room) write(code, { ...room, state });
      },
      set: async (code, path, value) => {
        const room = read(code);
        if (!room) return;
        const keys = path.split('/');
        let at = room;
        keys.slice(0, -1).forEach((k) => (at = at[k] ??= {}));
        if (value === null) delete at[keys[keys.length - 1]];
        else at[keys[keys.length - 1]] = JSON.parse(JSON.stringify(value));
        write(code, room);
      },
      remove: async (code) => write(code, null),
      watch: (code, fn) => {
        const entry = { code, fn };
        listeners.add(entry);
        fn(read(code));
        return () => listeners.delete(entry);
      },
      // any other path (the friends' groups): one shared object, kept the same way as the rooms
      dbGet: async (path) => at(db(), path),
      dbPut: async (path, value) => putDb(path, value),
      dbListen: (path, fn) => {
        const entry = { path, fn };
        dbListeners.add(entry);
        fn(at(db(), path));
        return () => dbListeners.delete(entry);
      },
    };
    function db() {
      return dbCopy ?? JSON.parse(localStorage.getItem('eretz-ir-db') || '{}');
    }
    function at(base, path) {
      return path.split('/').reduce((node, k) => (node == null ? null : node[k] ?? null), base);
    }
    function putDb(path, value) {
      const all = db();
      const keys = path.split('/');
      let node = all;
      keys.slice(0, -1).forEach((k) => (node = node[k] ??= {}));
      if (value === null) delete node[keys[keys.length - 1]];
      else node[keys[keys.length - 1]] = JSON.parse(JSON.stringify(value));
      dbCopy = all;
      localStorage.setItem('eretz-ir-db', JSON.stringify(all));
      dbChannel.postMessage(all);
      dbListeners.forEach((l) => l.fn(at(all, l.path)));
    }
  }

  // Firebase: anonymous sign-in, rooms/{code} in the Realtime Database
  function cloudStore() {
    const v = '12.11.0';
    // Firebase loads only when the player opens the friends screen, not for every visit
    let started = null;
    const load = () => (started ??= (async () => {
      const [{ initializeApp }, auth, db] = await Promise.all([
        import(`https://www.gstatic.com/firebasejs/${v}/firebase-app.js`),
        import(`https://www.gstatic.com/firebasejs/${v}/firebase-auth.js`),
        import(`https://www.gstatic.com/firebasejs/${v}/firebase-database.js`),
      ]);
      const app = initializeApp(window.FIREBASE_CONFIG);
      const who = auth.getAuth(app);
      if (!who.currentUser) await auth.signInAnonymously(who);
      return { uid: who.currentUser.uid, base: db.getDatabase(app), db };
    })().catch((error) => {
      started = null; // try again next time
      throw error;
    }));
    const at = async (path) => {
      const { base, db } = await load();
      return db.ref(base, path);
    };
    // times come from the server: a phone's own clock may be fast (the rules refuse a time in the future) or slow
    const timed = (db, path, value) => {
      if (value === null) return value;
      if (/^stops\//.test(path)) return db.serverTimestamp();
      return value && typeof value === 'object' && 'created' in value ? { ...value, created: db.serverTimestamp() } : value;
    };
    return {
      id: async () => (await load()).uid,
      get: async (code) => {
        const { db } = await load();
        try {
          return (await db.get(await at(`rooms/${code}`))).val();
        } catch {
          return null;
        }
      },
      create: async (code, room) => { const { db } = await load(); return db.set(await at(`rooms/${code}`), timed(db, '', room)); },
      setPlayer: async (code, id, player) => (await load()).db.set(await at(`rooms/${code}/players/${id}`), player || null),
      setState: async (code, state) => (await load()).db.set(await at(`rooms/${code}/state`), state),
      set: async (code, path, value) => { const { db } = await load(); return db.set(await at(`rooms/${code}/${path}`), timed(db, path, value)); },
      remove: async (code) => (await load()).db.remove(await at(`rooms/${code}`)),
      watch: (code, fn) => {
        let stop = () => {};
        let gone = false;
        load().then(async ({ db }) => {
          if (gone) return;
          stop = db.onValue(await at(`rooms/${code}`), (snap) => fn(snap.val()), () => fn(null));
        }).catch(() => {});
        return () => {
          gone = true;
          stop();
        };
      },
      dbGet: async (path) => {
        const { db } = await load();
        try {
          return (await db.get(await at(path))).val();
        } catch {
          return null;
        }
      },
      dbPut: async (path, value) => { const { db } = await load(); return db.set(await at(path), timed(db, '', value)); },
      dbListen: (path, fn) => {
        let stop = () => {};
        let gone = false;
        load().then(async ({ db }) => {
          if (!gone) stop = db.onValue(await at(path), (snap) => fn(snap.val()), () => fn(null));
        }).catch(() => {});
        return () => {
          gone = true;
          stop();
        };
      },
    };
  }

  const store = local ? localStore() : cloudStore();

  // ---------- the screen ----------

  const startBox = screen.querySelector('.choose');
  const lobby = screen.querySelector('.lobby');
  const codeBox = screen.querySelector('.joincode');
  const note = screen.querySelector('.note');
  const list = screen.querySelector('.players');
  const go = screen.querySelector('.go');
  const readyBtn = screen.querySelector('.ready');
  const skipBtn = screen.querySelector('.without');
  let room = null; // (until: when the lobby closes) { code, host, id, stop }

  const profile = () => window.Profile?.me?.() || {};
  function meAsPlayer() {
    const me = profile();
    // a player who has not chosen yet comes in as a shadow, until they pick an avatar
    const player = { name: me.name || 'שחקן', avatar: me.name && !me.shadow && Number.isInteger(me.avatar) ? me.avatar : SHADOW, at: Date.now() };
    if (me.avatar === -1 && me.photo && me.sharePhoto) player.photo = me.photo; // only if the player said so
    return player;
  }
  // a friend's circle: their own picture if they share it, else the avatar they chose, else their first letter
  function face(p) {
    const colors = window.Profile?.COLORS || ['#FFC400'];
    if (p.avatar === SHADOW) return '<span class="avatar md shadow"><img src="characters/avatars/shadow.svg" alt=""></span>';
    // it came from another player: only a real picture, and never as HTML
    if (/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(p.photo || '')) return `<span class="avatar md" style="--c:#fff"><img src="${safe(p.photo)}" alt=""></span>`;
    const i = Number.isInteger(p.avatar) && p.avatar >= 0 && p.avatar < colors.length ? p.avatar : -1;
    const img = i >= 0 ? `<img src="characters/avatars/avatar-${String(i + 1).padStart(2, '0')}.webp" alt="" onerror="this.remove()">` : '';
    return `<span class="avatar md" style="--c:${colors[Math.max(i, 0) % colors.length]}">${img}<b>${safe(String(p.name || '?').charAt(0))}</b></span>`;
  }
  const safe = (text) => String(text || '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  // who said "not now" is taken out before anything else sees the room
  const isIn = (p) => p?.avatar !== NOT_NOW && p?.avatar !== OUT;
  function onlyPlayers(data) {
    if (!data?.players) return data;
    const all = Object.entries(data.players);
    return {
      ...data,
      players: Object.fromEntries(all.filter(([, p]) => isIn(p))),
      notNow: all.filter(([, p]) => p?.avatar === NOT_NOW).map(([, p]) => p.name),
      out: all.filter(([, p]) => p?.avatar === OUT).map(([id]) => id),
    };
  }

  // an invitation waits for an hour. After that, or when the game began, the way in is the ordinary one: the home screen
  const gone = screen.querySelector('.gone');
  function invitationOver(why, leftOut = false) {
    leave();
    startBox.hidden = true;
    gone.hidden = false;
    gone.classList.toggle('leftout', leftOut); // the game began without this player: "play now" and "back home"
    gone.querySelector('.homebtn').hidden = !leftOut;
    gone.querySelector('p').textContent = why;
    heading.textContent = 'משחק עם חברים';
    show('room');
  }
  // an old invitation is an ordinary link to the game: straight to the home screen, with no message (Guy, 22.12.2026)
  const OLD = 'ההזמנה כבר נסגרה';
  function linkOver(why) {
    if (why !== OLD) return invitationOver(why);
    leave();
    show('open');
  }
  const whyClosed = (data, id) => {
    const mine = Boolean(data?.players?.[id]);
    if (!data || (Date.now() - data.created > HOUR && !mine)) return OLD;
    if (data.state !== 'lobby' && !mine) return 'המשחק כבר התחיל';
    if (Object.keys(data.players || {}).length >= MAX && !mine) return 'החדר מלא';
    return '';
  };
  let lobbyEnd = 0;
  function closeInAnHour(data) {
    clearTimeout(lobbyEnd);
    if (data.state !== 'lobby') return;
    room.until ??= Date.now() + (room.host ? HOUR : Math.min(HOUR, Math.max(6e4, HOUR - (Date.now() - data.created))));
    lobbyEnd = setTimeout(() => { if (room) invitationOver('עברה שעה והחדר נסגר'); }, Math.max(0, room.until - Date.now()));
  }

  let readyTimer = 0;
  let lastRaw = null;
  // not ready: a friend who is not the host and has not pressed "יאללה, מוכנים!"
  const notReady = (data) => Object.entries(data.players || {}).filter(([id, p]) => id !== data.host && p.ready !== true);

  function drawLobby(raw) {
    if (!room) return;
    lastRaw = raw;
    clearTimeout(readyTimer);
    const data = onlyPlayers(raw);
    if (!data) {
      // the host left after the last round: the friends stay on the podium until they leave by themselves
      if (!room.host && window.RoomGame?.hostLeft()) {
        room.stop();
        room = null;
        cleanUrl();
        return;
      }
      const closed = !room.host;
      room.closed = true;
      if (closed) invitationOver('המארח סגר את החדר');
      else leave();
      return;
    }
    // the host started without this player
    if (!room.host && data.out?.includes(room.id)) {
      room.closed = true;
      room.keepRecord = true; // the "out" mark stays in the room: a reload of this phone says the same, and nothing here writes over the host's game
      invitationOver('המשחק התחיל בלעדיכם', true);
      return;
    }
    const players = Object.entries(data.players || {}).sort((a, b) => a[1].at - b[1].at);
    if (!data.players?.[room.id] && !room.host) {
      leave('יצאת מהחדר');
      return;
    }
    const missing = notReady(data);
    const readyCount = players.length - missing.length;
    const mine = data.players?.[room.id];
    lobby.querySelector('.code').textContent = room.code.split('').join(' ');
    list.innerHTML = players.map(([id, p]) =>
      `<li class="${id === room.id ? 'me' : ''}">${face(p)}<span>${safe(p.name)}${id === room.id ? ' (אני)' : ''}</span>${id === data.host ? '<em>👑 מארח</em>' : ''}${
        id === data.host || p.ready === true ? '<b class="tag ok" aria-label="מוכן">✓</b>' : '<b class="tag soon">עוד רגע...</b>'}${
        id === room.id && data.state !== 'started' ? `<button class="pickme" type="button">${p.avatar === SHADOW ? 'בחרו דמות' : 'החליפו'}</button>` : ''}</li>`).join('')
      + (players.length < MAX ? `<li class="empty"><span class="avatar md"></span><span>מחכים לחבר… (עד ${MAX} שחקנים)</span></li>` : '');
    if (data.notNow?.length && data.state === 'lobby') {
      list.insertAdjacentHTML('beforeend', data.notNow.map((name) => `<li class="notnow"><span>${safe(name)}: לא עכשיו</span></li>`).join(''));
    }
    closeInAnHour(data);

    // the friend: choose an avatar, then "ready"
    const iAmReady = room.host || mine?.ready === true;
    readyBtn.hidden = iAmReady || data.state === 'started';
    readyBtn.disabled = mine?.avatar === SHADOW;

    // the host: starts when everybody is ready, or after the wait without whoever is not
    room.seen ??= {};
    Object.keys(room.seen).forEach((id) => { if (!missing.some(([m]) => m === id)) delete room.seen[id]; });
    missing.forEach(([id]) => { room.seen[id] ??= Date.now(); });
    const left = missing.length ? Math.min(...missing.map(([id]) => WAIT_READY - (Date.now() - room.seen[id]))) : 0;
    const waited = missing.length > 0 && left <= 0;
    const canSkip = room.host && waited && readyCount >= 2 && data.state === 'lobby';
    go.hidden = !room.host || canSkip;
    go.disabled = missing.length > 0 || players.length < 2;
    skipBtn.hidden = !canSkip;
    skipBtn.textContent = missing.length === 1 ? `להתחיל בלי ${missing[0][1].name}` : 'להתחיל בלי מי שחסר';
    if (room.host && missing.length && !waited && data.state === 'lobby') readyTimer = setTimeout(() => room && drawLobby(lastRaw), left + 60);

    const names = missing.map(([, p]) => p.name).join(', ');
    lobby.querySelector('.wait').textContent = data.state === 'started'
      ? 'יוצאים לדרך! 🎡'
      : room.host
        ? (players.length < 2
          ? 'שלחו את הקישור לחברים. אפשר להתחיל משני שחקנים.'
          : missing.length
            ? (waited && readyCount < 2 ? `מחכים ל${names}… צריך לפחות שני שחקנים מוכנים כדי להתחיל` : `מחכים ל${names}…`)
            : `${players.length} שחקנים מוכנים. אפשר להתחיל!`)
        : mine?.avatar === SHADOW
          ? 'בוחרים דמות, ואז לוחצים על "יאללה, מוכנים!"'
          : iAmReady ? 'מחכים שהמארח יתחיל…' : 'לוחצים על "יאללה, מוכנים!" כשמוכנים';
    if (data.state === 'started') started(data);
    window.RoomGame?.update(data, room);
  }

  async function enter(code, host) {
    const id = await store.id();
    room = { code, host, id, stop: () => {}, seen: {} };
    heading.textContent = 'משחק עם חברים';
    startBox.hidden = true;
    lobby.hidden = false;
    room.stop = store.watch(code, drawLobby);
    // a lost connection does not close the room or take a player out: a phone drops it as soon as the player
    // goes to WhatsApp to send the invitation. Only "leave" does, and a room expires after an hour.
    const url = new URL(location.href);
    url.searchParams.set('room', code);
    history.replaceState(null, '', url);
  }

  // a host who closed the app without leaving left a room behind: it is deleted when they open the next one
  const MY_ROOM = 'eretz-ir-my-room';
  function dropOldRoom() {
    try {
      const old = localStorage.getItem(MY_ROOM);
      if (old) store.remove(old).catch(() => {});
    } catch {}
  }

  async function openRoom() {
    if (!takeName()) return;
    note.textContent = 'פותח חדר…';
    try {
      const id = await store.id();
      const code = newCode();
      dropOldRoom();
      await store.create(code, { host: id, created: Date.now(), state: 'lobby', players: { [id]: meAsPlayer() } });
      try { localStorage.setItem(MY_ROOM, code); } catch {}
      note.textContent = '';
      await enter(code, true);
      return code;
    } catch (error) {
      console.log('room', error);
      note.textContent = 'לא הצלחנו לפתוח חדר. בדקו שיש אינטרנט ונסו שוב.';
    }
  }

  // a friend who came by a link and has no name yet writes one first
  const nameRow = screen.querySelector('.myname');
  const needName = () => !profile().name;
  function takeName() {
    if (!needName()) return true;
    const checked = window.Profile?.checkName?.(nameRow.querySelector('input').value) || { ok: false, why: 'כתבו שם' };
    if (!checked.ok) {
      note.textContent = checked.why === 'כתבו שם' ? 'כתבו איך יקראו לכם' : checked.why;
      nameRow.querySelector('input').focus();
      return false;
    }
    window.Profile.setName(checked.name);
    nameRow.hidden = true;
    screen.classList.remove('invited');
    return true;
  }

  async function joinRoom(code) {
    if (!takeName()) return;
    code = cleanCode(code);
    if (code.length !== 6) {
      note.textContent = 'הקוד הוא 6 אותיות';
      return;
    }
    note.textContent = 'נכנס…';
    try {
      const id = await store.id();
      const data = onlyPlayers(await store.get(code));
      const why = whyClosed(data, id);
      if (why && byLink) linkOver(why);
      else if (!data) note.textContent = 'לא מצאנו חדר עם הקוד הזה. אולי הוא כבר נסגר?';
      else if (why) note.textContent = why;
      else {
        await store.setPlayer(code, id, meAsPlayer());
        note.textContent = '';
        await enter(code, data.host === id);
      }
    } catch (error) {
      console.log('room', error);
      note.textContent = 'לא הצלחנו להיכנס. בדקו שיש אינטרנט ונסו שוב.';
    }
  }

  const notNow = () => ({ name: profile().name || 'מישהו', avatar: NOT_NOW, at: Date.now() });
  function cleanUrl() {
    const url = new URL(location.href);
    url.searchParams.delete('room');
    history.replaceState(null, '', url);
  }

  async function leave(why = '') {
    clearTimeout(lobbyEnd);
    clearTimeout(readyTimer);
    gone.hidden = true;
    window.RoomGame?.stop();
    screen.classList.remove('invited');
    if (room) {
      const { code, id, host, stop, closed, keepRecord } = room;
      const inLobby = !closed && !lobby.hidden && !window.RoomPlay?.active && !screen.hidden; // left before the game began: the others see it
      room = null;
      stop();
      // not waited for: with no connection the button would look dead
      Promise.resolve(host ? store.remove(code) : keepRecord ? null : store.setPlayer(code, id, inLobby ? notNow() : null)).catch(() => {});
    }
    cleanUrl();
    lobby.hidden = true;
    startBox.hidden = false;
    note.textContent = why;
  }

  // the shared game itself is the next step; for now everyone sees that it started together
  function started() {
    window.Rooms.onStart?.(room);
  }

  let byLink = false; // came by an invitation, not by typing a code
  function open(code) {
    byLink = Boolean(code);
    note.textContent = '';
    gone.hidden = true;
    if (!room) {
      lobby.hidden = true;
      startBox.hidden = false;
    }
    codeBox.value = code || '';
    nameRow.hidden = !needName();
    // came by a friend's link: only the way into that room, not "open a new room"
    screen.querySelector('.open').hidden = Boolean(code);
    screen.querySelector('.or').hidden = Boolean(code);
    // a friend who came by a link and has no name yet: a personal invitation, without the code
    const invited = Boolean(code && !room && needName());
    screen.classList.toggle('invited', invited);
    heading.textContent = invited ? 'הוזמנת לשחק ארץ עיר!' : 'משחק עם חברים';
    joinButton.textContent = invited ? 'יאללה, נכנסים!' : 'היכנסו';
    show('room');
    if (code && !room && !needName()) joinRoom(code);
    else if (invited) {
      store.get(cleanCode(code)).then(async (raw) => {
        const data = onlyPlayers(raw);
        const why = whyClosed(data, await store.id());
        if (why && screen.classList.contains('invited')) { linkOver(why); return; } // before asking for a name
        const host = data?.players?.[data.host]?.name;
        if (host && screen.classList.contains('invited')) heading.textContent = `${host} מזמין אתכם לשחק איתו ארץ עיר!`;
      }).catch(() => {});
    }
  }
  const heading = screen.querySelector('h1');
  const joinButton = screen.querySelector('.join button');

  // the one who invites needs a face and a name first; a friend who was invited does not wait for it
  button.addEventListener('click', () => {
    const me = profile();
    if (!me.name || me.shadow) window.Profile.open({ then: () => open() });
    else open();
  });

  // choosing an avatar while waiting in the lobby: the friends see it change at once
  const faces = lobby.querySelector('.faces');
  list.addEventListener('click', (event) => {
    if (!event.target.closest('.pickme')) return;
    const colors = window.Profile?.COLORS || [];
    faces.innerHTML = colors.map((c, i) => `<button type="button" data-i="${i}" aria-label="דמות ${i + 1}"><span class="avatar md" style="--c:${c}"><img src="characters/avatars/avatar-${String(i + 1).padStart(2, '0')}.webp" alt=""></span></button>`).join('');
    faces.hidden = !faces.hidden;
  });
  faces.addEventListener('click', async (event) => {
    const tap = event.target.closest('button[data-i]');
    if (!tap || !room) return;
    window.Profile.setAvatar(Number(tap.dataset.i));
    faces.hidden = true;
    const { photo, ...player } = { ...meAsPlayer(), at: Date.now() };
    const mine = (await store.get(room.code))?.players?.[room.id];
    await store.setPlayer(room.code, room.id, { ...player, at: mine?.at || player.at, ...(mine?.ready ? { ready: true } : {}) }); // keep the place in the list, and being ready
  });
  screen.querySelector('.open').addEventListener('click', openRoom);
  screen.querySelector('.join').addEventListener('submit', (event) => {
    event.preventDefault();
    joinRoom(codeBox.value);
  });
  codeBox.addEventListener('input', () => {
    const clean = cleanCode(codeBox.value);
    if (clean !== codeBox.value) codeBox.value = clean;
  });
  let starting = false;
  // the host starts: with everyone ready, or (skipMissing, after the wait) without whoever is not
  async function startGame(skipMissing) {
    if (!room?.host || starting) return;
    starting = true; // a second tap would deal other categories
    try {
      const data = onlyPlayers(await store.get(room.code));
      if (!data || data.state !== 'lobby') return;
      const missing = notReady(data);
      const readyCount = Object.keys(data.players || {}).length - missing.length;
      if (readyCount < 2 || (missing.length && !skipMissing)) return; // a room game needs two ready players
      // first they are marked "out", so their phones say so; only then does the game start
      await Promise.all(missing.map(([id, p]) => store.setPlayer(room.code, id, { ...p, avatar: OUT })));
      await store.setState(room.code, 'started');
      window.RoomGame?.begin();
    } finally {
      starting = false;
    }
  }
  go.addEventListener('click', () => startGame(false));
  skipBtn.addEventListener('click', () => startGame(true));
  readyBtn.addEventListener('click', async () => {
    if (!room || room.host) return;
    const mine = (await store.get(room.code))?.players?.[room.id];
    if (!mine || mine.avatar === SHADOW || mine.avatar === OUT) return;
    readyBtn.hidden = true;
    await store.setPlayer(room.code, room.id, { ...mine, ready: true });
  });
  screen.querySelector('.share').addEventListener('click', async () => {
    if (!room) return;
    const name = profile().name;
    const text = `${name ? `${name} מזמין אותך לשחק איתו` : 'בוא לשחק איתי'} ארץ עיר! 🌍\nהקוד: ${room.code}\n${linkOf(room.code)}`;
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {}
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  });
  screen.querySelector('.copy').addEventListener('click', async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(linkOf(room.code));
      note.textContent = 'הקישור הועתק';
    } catch {
      note.textContent = linkOf(room.code);
    }
  });
  gone.querySelector('.big').addEventListener('click', () => {
    const play = gone.classList.contains('leftout');
    gone.hidden = true;
    show('open');
    if (play) setTimeout(() => document.querySelector('#homeBottom .play')?.click(), 0); // "play now": straight into a game
  });
  gone.querySelector('.homebtn').addEventListener('click', () => { gone.hidden = true; show('open'); });
  // "not now": the one who invited sees it, and does not wait
  screen.querySelector('.notnowbtn').addEventListener('click', () => {
    const code = cleanCode(codeBox.value);
    const typed = window.Profile?.checkName?.(nameRow.querySelector('input').value);
    store.id().then((id) => store.setPlayer(code, id, { ...notNow(), ...(typed?.ok ? { name: typed.name } : {}) })).catch(() => {});
    leave();
    show('open');
  });
  screen.querySelector('.leave').addEventListener('click', async () => {
    await leave();
    show('open');
  });

  window.Rooms = { open, leave, openRoom, current: () => room, face, store, profile, takeName, newCode, safe,
    set: (path, value) => room && store.set(room.code, path, value) };

  // came in by a friend's link
  const fromLink = cleanCode(new URLSearchParams(location.search).get('room'));
  if (fromLink && !window.BETA_HIDE_ROOMS) setTimeout(() => open(fromLink), 400);
})();
