// A standing group of friends, with one link that never changes ("החבר'ה של גיא").
// The one who made it is its manager: only they open a game for the group, rename it, take a friend out, or delete it.
// A friend opens the group's link at any time: when the manager has a game open, one tap takes them into its room.
(() => {
  const screen = document.querySelector('#group');
  const roomScreen = document.querySelector('#room');
  if (!screen || !roomScreen || !window.Rooms) return;
  const R = window.Rooms;
  const MINE = 'eretz-ir-groups'; // the groups this phone belongs to: [{ id, name }]
  const HOUR = 36e5;

  const title = screen.querySelector('h1');
  const status = screen.querySelector('.status');
  const enterBtn = screen.querySelector('.enter');
  const startBtn = screen.querySelector('.start');
  const members = screen.querySelector('.members');
  const adminBox = screen.querySelector('.admin');
  const joinBox = screen.querySelector('.joingroup');
  const note = screen.querySelector('.note');
  const myList = roomScreen.querySelector('.mygroups');

  let group = null; // { id, data, stop }
  let myId = null;

  const newId = () => R.newCode() + R.newCode().slice(4); // 8: three letters, then digits and letters
  const linkOf = (id) => `${location.origin}${location.pathname}?group=${encodeURIComponent(id)}`;
  const cleanId = (text) => String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  const mine = () => {
    try {
      return JSON.parse(localStorage.getItem(MINE) || '[]');
    } catch {
      return [];
    }
  };
  const keepMine = (list) => {
    try {
      localStorage.setItem(MINE, JSON.stringify(list));
    } catch {}
    drawMine();
  };
  const remember = (id, name) => keepMine([{ id, name }, ...mine().filter((g) => g.id !== id)].slice(0, 10));
  const forget = (id) => keepMine(mine().filter((g) => g.id !== id));

  function meAsMember() {
    const me = R.profile();
    return { name: me.name || 'שחקן', avatar: me.name && !me.shadow && Number.isInteger(me.avatar) && me.avatar >= 0 ? me.avatar : -2, at: Date.now() };
  }

  // ---------- on the friends screen: my groups, and a new one ----------

  function drawMine() {
    if (!myList) return;
    const list = mine();
    myList.innerHTML = `${list.length ? '<p class="label">הקבוצות שלי</p>' : ''}${list.map((g) =>
      `<button class="groupbtn" type="button" data-id="${g.id}">👥 ${R.safe(g.name)}</button>`).join('')}
      <button class="newgroup" type="button">＋ צרו קבוצה קבועה</button>`;
  }
  myList?.addEventListener('click', (event) => {
    const tap = event.target.closest('button');
    if (!tap) return;
    if (tap.dataset.id) openGroup(tap.dataset.id);
    else if (tap.classList.contains('newgroup')) createGroup();
  });

  async function createGroup() {
    const me = R.profile();
    // the manager needs a face and a name, like anyone who invites
    if (!me.name || me.shadow) {
      window.Profile.open({ then: () => { show('room'); createGroup(); } });
      return;
    }
    const roomNote = roomScreen.querySelector('.note');
    roomNote.textContent = 'יוצר קבוצה…';
    try {
      myId = await R.store.id();
      const id = newId();
      const name = `החבר'ה של ${me.name}`.slice(0, 30);
      await R.store.dbPut(`groups/${id}`, { name, admin: myId, created: Date.now(), room: '', members: { [myId]: meAsMember() } });
      roomNote.textContent = '';
      remember(id, name);
      openGroup(id);
    } catch (error) {
      console.log('group', error);
      roomNote.textContent = 'לא הצלחנו ליצרו קבוצה. בדקו שיש אינטרנט ונסו שוב.';
    }
  }

  // ---------- the group's own screen ----------

  async function openGroup(id) {
    id = cleanId(id);
    group?.stop();
    note.textContent = '';
    title.textContent = 'קבוצת חברים';
    status.textContent = 'טוען…';
    members.innerHTML = '';
    enterBtn.hidden = startBtn.hidden = adminBox.hidden = joinBox.hidden = true;
    show('group');
    try {
      myId = await R.store.id();
    } catch {
      status.textContent = 'אין חיבור לאינטרנט. נסו שוב.';
      return;
    }
    group = { id, data: null, stop: () => {} };
    group.stop = R.store.dbListen(`groups/${id}`, (data) => draw(id, data));
  }

  let roomCheck = 0;
  async function draw(id, data) {
    if (!group || group.id !== id) return;
    group.data = data;
    if (!data) {
      title.textContent = 'קבוצת חברים';
      status.textContent = 'הקבוצה הזאת לא קיימת יותר.';
      members.innerHTML = '';
      enterBtn.hidden = startBtn.hidden = adminBox.hidden = joinBox.hidden = true;
      forget(id);
      return;
    }
    const admin = data.admin === myId;
    const member = Boolean(data.members?.[myId]);
    title.textContent = data.name;
    if (member) remember(id, data.name);
    const list = Object.entries(data.members || {}).sort((a, b) => a[1].at - b[1].at);
    members.innerHTML = list.map(([uid, p]) =>
      `<li class="${uid === myId ? 'me' : ''}">${R.face(p)}<span>${R.safe(p.name)}${uid === myId ? ' (אני)' : ''}</span>${
        uid === data.admin ? '<em>⭐ מנהל</em>' : admin ? `<button class="out" type="button" data-uid="${R.safe(uid)}" aria-label="הוצא את ${R.safe(p.name)}">✕</button>` : ''}</li>`).join('');
    adminBox.hidden = !admin;
    joinBox.hidden = member;
    joinBox.querySelector('.myname').hidden = Boolean(R.profile().name);
    screen.querySelector('.quit').hidden = !member || admin;

    // is the manager's game still open?
    const check = ++roomCheck;
    let open = false;
    if (data.room) {
      const room = await R.store.get(data.room);
      open = Boolean(room && room.state === 'lobby' && Date.now() - room.created < HOUR);
    }
    if (check !== roomCheck) return;
    enterBtn.hidden = !(open && member && !admin);
    startBtn.hidden = !admin;
    startBtn.textContent = open ? 'חזרה לחדר הפתוח' : 'פתחו משחק לקבוצה';
    const boss = data.members?.[data.admin]?.name || 'המנהל';
    status.textContent = !member
      ? `${boss} מזמין אתכם להצטרף לקבוצה`
      : open
        ? (admin ? 'החדר פתוח. החברים יכולים להיכנס מהקישור של הקבוצה.' : `${boss} פתח משחק! 🎉`)
        : (admin ? 'שלחו לחברים את הקישור פעם אחת. בכל פעם שתפתחו משחק, הם ייכנסו מאותו קישור.' : `אין משחק פתוח עכשיו. כש${boss} יפתח, תוכלו להיכנס מכאן.`);
  }

  // join the group (by its link)
  joinBox.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!group?.data) return;
    if (!R.profile().name) {
      const checked = window.Profile.checkName(joinBox.querySelector('.myname input').value);
      if (!checked.ok) {
        note.textContent = checked.why === 'כתבו שם' ? 'כתבו איך יקראו לכם' : checked.why;
        return;
      }
      window.Profile.setName(checked.name);
    }
    try {
      await R.store.dbPut(`groups/${group.id}/members/${myId}`, meAsMember());
      note.textContent = '';
    } catch {
      note.textContent = 'לא הצלחנו להצטרף. נסו שוב.';
    }
  });

  enterBtn.addEventListener('click', () => group?.data?.room && R.open(group.data.room));

  // the manager opens a game for the group: a new room, and the group's link leads to it
  startBtn.addEventListener('click', async () => {
    if (!group?.data || group.data.admin !== myId) return;
    const current = R.current();
    if (current && current.code === group.data.room) {
      show('room');
      return;
    }
    // came back after closing the page: the open room is still there, with the friends in it
    const open = group.data.room && (await R.store.get(group.data.room));
    if (open && open.host === myId && Date.now() - open.created < 60 * 60 * 1000) {
      R.open(group.data.room);
      return;
    }
    show('room');
    const code = await R.openRoom();
    if (code) await R.store.dbPut(`groups/${group.id}/room`, code);
  });

  members.addEventListener('click', async (event) => {
    const out = event.target.closest('.out');
    if (!out || !group) return;
    const name = out.closest('li').querySelector('span').textContent;
    if (!window.confirm(`להוציא את ${name} מהקבוצה?`)) return;
    await R.store.dbPut(`groups/${group.id}/members/${out.dataset.uid}`, null);
  });

  screen.querySelector('.rename').addEventListener('click', async () => {
    if (!group?.data) return;
    const name = window.prompt('השם החדש של הקבוצה:', group.data.name);
    const clean = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    if (!clean) return;
    if (/https?:|www\.|\d{4,}/i.test(clean)) {
      note.textContent = 'בלי קישורים ומספרים ארוכים בשם';
      return;
    }
    await R.store.dbPut(`groups/${group.id}/name`, clean);
  });

  screen.querySelector('.delete').addEventListener('click', async () => {
    if (!group?.data) return;
    if (!window.confirm(`למחוק את "${group.data.name}"? הקישור יפסיק לעבוד לכל החברים.`)) return;
    const id = group.id;
    await R.store.dbPut(`groups/${id}`, null);
    forget(id);
    leaveScreen();
  });

  screen.querySelector('.quit').addEventListener('click', async () => {
    if (!group?.data) return;
    if (!window.confirm(`לצאת מ"${group.data.name}"?`)) return;
    await R.store.dbPut(`groups/${group.id}/members/${myId}`, null);
    forget(group.id);
    leaveScreen();
  });

  async function share() {
    if (!group?.data) return;
    const name = R.profile().name;
    const text = `${name ? `${name} מזמין אותך` : 'בוא'} לקבוצה "${group.data.name}" בארץ עיר! 🌍\nזה הקישור הקבוע של הקבוצה. שמור אותו, וכל פעם שנשחק תיכנס ממנו:\n${linkOf(group.id)}`;
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {}
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  }
  screen.querySelector('.share').addEventListener('click', share);
  screen.querySelector('.copy').addEventListener('click', async () => {
    if (!group) return;
    try {
      await navigator.clipboard.writeText(linkOf(group.id));
      note.textContent = 'הקישור הועתק';
    } catch {
      note.textContent = linkOf(group.id);
    }
  });

  function leaveScreen() {
    group?.stop();
    group = null;
    const url = new URL(location.href);
    url.searchParams.delete('group');
    history.replaceState(null, '', url);
    R.open();
  }
  screen.querySelector('.back').addEventListener('click', leaveScreen);

  drawMine();
  window.Groups = { open: openGroup };

  // came by the group's link
  const fromLink = cleanId(new URLSearchParams(location.search).get('group'));
  if (fromLink && !window.BETA_HIDE_ROOMS && !new URLSearchParams(location.search).get('room')) setTimeout(() => openGroup(fromLink), 400);
})();
