// Habin Paik 웹 버전. 폰 앱과 같은 구글 계정 데이터를 써요.
//  - 과목/섹션/체크리스트: Google Tasks
//  - News 링크, 공부 기록, 목표·D-day: 구글 드라이브의 앱 전용 숨김 폴더 (news.json, records.json, plan.json)
//  - 캘린더: Google Calendar (읽기)
'use strict';

const SCOPES = [
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/calendar.readonly',
].join(' ');
const TASKS = 'https://tasks.googleapis.com/tasks/v1';
const DRIVE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UP = 'https://www.googleapis.com/upload/drive/v3';
const CAL = 'https://www.googleapis.com/calendar/v3';
const CHECK_LIST = '체크리스트';
const CHECK_NOTE = '✓ 체크리스트';
const OLD_DATA_LIST = 'Habin Paik';
const CATS = ['오피니언', '뉴스', '지면보기'];

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = {
  get: (k, d) => { try { const v = localStorage.getItem('hp.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => localStorage.setItem('hp.' + k, JSON.stringify(v)),
};
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

const ICON = {
  news: 'M280-280h280v-80H280v80Zm0-160h400v-80H280v80Zm0-160h400v-80H280v80Zm-80 480q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h560q33 0 56.5 23.5T840-760v560q0 33-23.5 56.5T760-120H200Zm0-80h560v-560H200v560Zm0-560v560-560Z',
  timer: 'M360-840v-80h240v80H360Zm80 440h80v-240h-80v240Zm40 320q-74 0-139.5-28.5T226-186q-49-49-77.5-114.5T120-440q0-74 28.5-139.5T226-694q49-49 114.5-77.5T480-800q62 0 119 20t107 58l56-56 56 56-56 56q38 50 58 107t20 119q0 74-28.5 139.5T734-186q-49 49-114.5 77.5T480-80Zm0-80q116 0 198-82t82-198q0-116-82-198t-198-82q-116 0-198 82t-82 198q0 116 82 198t198 82Zm0-280Z',
  cal: 'M200-80q-33 0-56.5-23.5T120-160v-560q0-33 23.5-56.5T200-800h40v-80h80v80h320v-80h80v80h40q33 0 56.5 23.5T840-720v560q0 33-23.5 56.5T760-80H200Zm0-80h560v-400H200v400Zm0-480h560v-80H200v80Zm0 0v-80 80Z',
  play: 'M320-200v-560l440 280-440 280Z',
  pause: 'M520-200v-560h240v560H520Zm-320 0v-560h240v560H200Z',
  stop: 'M240-240v-480h480v480H240Z',
  check: 'M382-240 154-468l57-57 171 171 367-367 57 57-424 424Z',
  more: 'M480-160q-33 0-56.5-23.5T400-240q0-33 23.5-56.5T480-320q33 0 56.5 23.5T560-240q0 33-23.5 56.5T480-160Zm0-240q-33 0-56.5-23.5T400-480q0-33 23.5-56.5T480-560q33 0 56.5 23.5T560-480q0 33-23.5 56.5T480-400Zm0-240q-33 0-56.5-23.5T400-720q0-33 23.5-56.5T480-800q33 0 56.5 23.5T560-720q0 33-23.5 56.5T480-640Z',
  add: 'M440-440H200v-80h240v-240h80v240h240v80H520v240h-80v-240Z',
  left: 'M560-240 320-480l240-240 56 56-184 184 184 184-56 56Z',
  right: 'M504-480 320-664l56-56 240 240-240 240-56-56 184-184Z',
  sync: 'M160-160v-80h110l-16-14q-52-46-73-105t-21-119q0-111 66.5-197.5T400-790v84q-72 26-116 88.5T240-478q0 45 17 87.5t53 78.5l10 10v-98h80v240H160Zm400-10v-84q72-26 116-88.5T720-482q0-45-17-87.5T650-648l-10-10v98h-80v-240h240v80H690l16 14q49 49 71.5 106.5T800-482q0 111-66.5 197.5T560-170Z',
};
const icon = (n) => `<svg viewBox="0 -960 960 960"><path d="${ICON[n]}"/></svg>`;

// ── 상태 ────────────────────────────────────────────────
const S = {
  tab: ls.get('tab', 0),
  token: null, tokenExp: 0,
  groups: ls.get('groups', []),       // [{task, sections, done}]
  checks: ls.get('checks', []),
  checkListId: ls.get('checkListId', null),
  news: ls.get('news', null),          // [{id, cat, name, url}]
  plan: ls.get('plan', { goal: 0, ddays: [] }),
  records: ls.get('records', []),      // [{t, s, a, b, ms, seg, id}]
  deleted: ls.get('deleted', []),
  active: ls.get('active', null),
  editorials: ls.get('editorials', {}), // 폰 앱이 받아서 올린 사설 제목 {chosun: [{t, u, time}]}      // {task, section, listId, taskId, seg: [[s, e]]}
  calStart: null, calEvents: [], calLoaded: null,
  openDone: {},
};

// ── 시간 도우미 ─────────────────────────────────────────
const DAY = 86400000;
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const hms = (ms) => {
  const t = Math.floor(ms / 1000), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return h > 0 ? `${h}시간 ${m}분 ${s}초` : m > 0 ? `${m}분 ${s}초` : `${s}초`;
};
const hm = (ms) => { const m = Math.floor(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`; };
const clock = (ms) => { const t = Math.floor(ms / 1000); return [Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60].map((n) => String(n).padStart(2, '0')).join(':'); };
const hhmm = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const dateLabel = (t) => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})`; };
const elapsed = (a, now = Date.now()) => a.seg.reduce((s, [x, y]) => s + ((y || now) - x), 0);
const dayTotal = (day0, now = Date.now()) => {
  let s = S.records.filter((r) => startOfDay(r.a) === day0).reduce((x, r) => x + r.ms, 0);
  if (S.active && startOfDay(S.active.seg[0][0]) === day0) s += elapsed(S.active, now);
  return s;
};
const dueLabel = (due) => {
  if (!due) return '';
  const d = new Date(due + 'T00:00:00').getTime(), today = startOfDay(Date.now());
  const n = Math.round((d - today) / DAY);
  if (n === 0) return '오늘까지';
  if (n === 1) return '내일까지';
  if (n < 0) return `${-n}일 지남`;
  const x = new Date(d); return `${x.getMonth() + 1}/${x.getDate()}까지`;
};

// ── 구글 로그인 ─────────────────────────────────────────
let tokenClient = null, tokenWait = null;
function clientId() { return ls.get('clientId', ''); }

function initAuth() {
  if (!window.google?.accounts?.oauth2) { setTimeout(initAuth, 200); return; }
  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: clientId(), scope: SCOPES,
    callback: (r) => {
      if (r.error) { tokenWait?.reject(new Error(r.error)); tokenWait = null; return; }
      S.token = r.access_token; S.tokenExp = Date.now() + (r.expires_in - 60) * 1000;
      sessionStorage.setItem('hp.token', JSON.stringify([S.token, S.tokenExp]));
      ls.set('connected', true);
      tokenWait?.resolve(S.token); tokenWait = null;
    },
    error_callback: (e) => { tokenWait?.reject(new Error(e.type || 'popup')); tokenWait = null; },
  });
  const saved = JSON.parse(sessionStorage.getItem('hp.token') || 'null');
  if (saved && saved[1] > Date.now()) { S.token = saved[0]; S.tokenExp = saved[1]; }
  render();
  if (S.token) refreshAll();
}

function getToken(interactive = false) {
  if (S.token && Date.now() < S.tokenExp) return Promise.resolve(S.token);
  // 팝업은 버튼을 눌렀을 때만 띄울 수 있어서, 그 밖에는 '다시 연결'을 보여줘요.
  if (!tokenClient || !interactive) return Promise.reject(new Error('need-login'));
  return new Promise((resolve, reject) => {
    tokenWait = { resolve, reject };
    tokenClient.requestAccessToken({ prompt: ls.get('connected', false) ? '' : 'consent' });
  });
}

async function connect() {
  try { await getToken(true); render(); await refreshAll(); }
  catch (e) { snack('연결이 취소됐어요. 다시 눌러 주세요.'); }
}

async function api(method, url, body, raw) {
  const t = await getToken();
  const opt = { method, headers: { Authorization: 'Bearer ' + t } };
  if (body !== undefined) {
    opt.headers['Content-Type'] = raw ? 'application/json' : 'application/json; charset=utf-8';
    opt.body = raw ? body : JSON.stringify(body);
  }
  const r = await fetch(url, opt);
  if (r.status === 401) { S.token = null; sessionStorage.removeItem('hp.token'); throw new Error('401'); }
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
  const text = await r.text();
  if (raw === 'text') return text;
  return text ? JSON.parse(text) : {};
}

// ── 드라이브 앱 폴더 (폰 앱과 같은 파일) ──────────────────
async function findBlob(name) {
  const q = encodeURIComponent(`name = '${name}'`);
  const r = await api('GET', `${DRIVE}/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)`);
  const f = (r.files || [])[0];
  return f ? { id: f.id, time: Date.parse(f.modifiedTime) } : null;
}
async function readBlob(name) {
  const f = await findBlob(name);
  if (!f) return null;
  return { text: await api('GET', `${DRIVE}/files/${f.id}?alt=media`, undefined, 'text'), time: f.time };
}
async function writeBlob(name, text) {
  let f = await findBlob(name);
  const id = f ? f.id : (await api('POST', `${DRIVE}/files`, { name, parents: ['appDataFolder'] })).id;
  const out = await api('PATCH', `${DRIVE_UP}/files/${id}?uploadType=media&fields=modifiedTime`, text, true);
  return Date.parse(out.modifiedTime) || Date.now();
}

// 마지막에 고친 쪽이 이겨요 (News 링크, 목표·D-day).
async function syncLww(name, key, apply) {
  const remote = await readBlob(name);
  const dirty = ls.get('dirty:' + name, false), pulled = ls.get('pulled:' + name, 0);
  if (remote && !dirty && remote.time > pulled) {
    apply(JSON.parse(remote.text));
    ls.set('pulled:' + name, remote.time);
    return true;
  } else if ((dirty || !remote) && S[key] != null) {
    const body = key === 'plan' ? JSON.stringify(S.plan) : JSON.stringify(S[key]);
    const t = await writeBlob(name, body);
    ls.set('dirty:' + name, false); ls.set('pulled:' + name, t);
  }
  return false;
}

// 공부 기록은 합쳐요: 양쪽 기록을 모으고, 어느 쪽에서든 지운 건 빼요.
async function syncRecords() {
  const remote = await readBlob('records.json');
  const r = remote ? JSON.parse(remote.text) : null;
  const rRecs = (r?.records || []).map(normRecord), rDel = new Set(r?.deleted || []);
  const del = new Set([...S.deleted, ...rDel]);
  const map = new Map();
  [...S.records, ...rRecs].forEach((x) => map.set(x.id, x));
  const merged = [...map.values()].filter((x) => !del.has(x.id)).sort((a, b) => a.a - b.a);
  const ids = (l) => l.map((x) => x.id).sort().join(',');
  const changedLocal = ids(merged) !== ids(S.records);
  S.records = merged; S.deleted = [...del].slice(-20000);
  ls.set('records', S.records); ls.set('deleted', S.deleted);
  if (!r || ids(merged) !== ids(rRecs) || del.size !== rDel.size) {
    await writeBlob('records.json', JSON.stringify({ records: merged, deleted: S.deleted }));
  }
  return changedLocal;
}
function normRecord(o) {
  const seg = (o.seg && o.seg.length) ? o.seg : [[o.a, o.b]];
  return { t: o.t, s: o.s || '', a: o.a, b: o.b, ms: o.ms, seg, id: o.id || `${o.a}|${o.b}|${o.t}|${o.s || ''}` };
}

let syncTimer = null, syncing = false;
function syncSoon() { clearTimeout(syncTimer); syncTimer = setTimeout(syncAll, 1500); }
async function syncAll() {
  if (!ls.get('connected', false) || syncing) return;
  syncing = true;
  try {
    let changed = false;
    changed = (await syncLww('news.json', 'news', (v) => { S.news = v; ls.set('news', v); })) || changed;
    changed = (await syncLww('plan.json', 'plan', (v) => { S.plan = { goal: v.goal || 0, ddays: v.ddays || [] }; ls.set('plan', S.plan); })) || changed;
    changed = (await syncRecords()) || changed;
    // 사설 제목은 폰 앱이 신문사에서 받아 올려요(브라우저는 신문사 사이트를 직접 못 읽어요).
    const ed = await readBlob('editorials.json').catch(() => null);
    if (ed) { const v = JSON.parse(ed.text); if (JSON.stringify(v) !== JSON.stringify(S.editorials)) { S.editorials = v; ls.set('editorials', v); changed = true; } }
    if (changed) render();
  } catch (e) { reportError(e); } finally { syncing = false; }
}
function markDirty(name) { ls.set('dirty:' + name, true); syncSoon(); }

// ── Google Tasks ───────────────────────────────────────
async function fetchTasks() {
  const lists = (await api('GET', `${TASKS}/users/@me/lists?maxResults=100`)).items || [];
  const all = [], checks = [];
  let checkListId = null;
  for (const l of lists) {
    if (l.title === OLD_DATA_LIST) continue;
    const isCheck = l.title === CHECK_LIST;
    if (isCheck) checkListId = l.id;
    let page = '';
    do {
      const r = await api('GET', `${TASKS}/lists/${encodeURIComponent(l.id)}/tasks?showCompleted=true&showHidden=true&maxResults=100${page ? '&pageToken=' + encodeURIComponent(page) : ''}`);
      for (const o of r.items || []) {
        const title = (o.title || '').trim();
        if (!title) continue;
        (isCheck ? checks : all).push({
          id: o.id, listId: l.id, title, due: o.due ? o.due.slice(0, 10) : null,
          parent: o.parent || null, pos: o.position || '', done: o.status === 'completed',
          check: (o.notes || '').trim() === CHECK_NOTE,
        });
      }
      page = r.nextPageToken || '';
    } while (page);
  }
  const byDue = (a, b) => (a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : a.pos < b.pos ? -1 : 1;
  const kids = {};
  all.filter((t) => t.parent).forEach((t) => (kids[t.parent] ||= []).push(t));
  S.groups = all.filter((t) => !t.parent && !t.done).sort((a, b) => (a.pos < b.pos ? -1 : 1)).map((t) => {
    const subs = (kids[t.id] || []).sort((a, b) => (a.pos < b.pos ? -1 : 1));
    return {
      task: t,
      sections: subs.filter((x) => !x.check && !x.done),
      done: subs.filter((x) => !x.check && x.done),
      checks: subs.filter((x) => x.check && !x.done).sort(byDue),
    };
  });
  S.checks = [
    ...checks.filter((t) => !t.done && !t.parent),
    ...S.groups.flatMap((g) => g.checks), // 예전에 과목 안에 만든 체크 항목도 함께 보여줘요
  ].sort(byDue);
  S.checkListId = checkListId;
  ls.set('groups', S.groups); ls.set('checks', S.checks); ls.set('checkListId', checkListId);
}
const tpath = (t) => `${TASKS}/lists/${encodeURIComponent(t.listId)}/tasks/${encodeURIComponent(t.id)}`;
async function taskOp(fn, msg) {
  try { await fn(); await fetchTasks(); render(); if (msg) snack(msg); }
  catch (e) { reportError(e); }
}
const completeTask = (t) => api('PATCH', tpath(t), { status: 'completed' });
const reopenTask = (t) => api('PATCH', tpath(t), { status: 'needsAction', completed: null });
async function deleteTask(t) {
  const g = S.groups.find((x) => x.task.id === t.id);
  if (g) for (const k of [...g.sections, ...g.done, ...g.checks]) await api('DELETE', tpath(k));
  await api('DELETE', tpath(t));
}
const renameTask = (t, title) => api('PATCH', tpath(t), { title });
const addSubject = (title) => api('POST', `${TASKS}/lists/%40default/tasks`, { title });
function addSection(g, title) {
  const last = g.sections[g.sections.length - 1];
  return api('POST', `${TASKS}/lists/${encodeURIComponent(g.task.listId)}/tasks?parent=${encodeURIComponent(g.task.id)}${last ? '&previous=' + encodeURIComponent(last.id) : ''}`, { title });
}
async function addCheck(title, due) {
  let id = S.checkListId;
  if (!id) { id = (await api('POST', `${TASKS}/users/@me/lists`, { title: CHECK_LIST })).id; S.checkListId = id; }
  const body = { title };
  if (due) body.due = due + 'T00:00:00.000Z';
  await api('POST', `${TASKS}/lists/${encodeURIComponent(id)}/tasks`, body);
}

// ── 타이머 ──────────────────────────────────────────────
function saveActive() { ls.set('active', S.active); }
function startTimer(target) {
  if (S.active) finishTimer();
  S.active = { ...target, seg: [[Date.now(), 0]] };
  saveActive(); render();
}
function pauseTimer() {
  const a = S.active; if (!a) return;
  const last = a.seg[a.seg.length - 1]; if (last[1] === 0) last[1] = Date.now();
  saveActive(); render();
}
function resumeTimer() { const a = S.active; if (!a) return; a.seg.push([Date.now(), 0]); saveActive(); render(); }
function finishTimer() {
  const a = S.active; if (!a) return null;
  const now = Date.now();
  const seg = a.seg.map(([x, y]) => [x, y || now]);
  const ms = seg.reduce((s, [x, y]) => s + y - x, 0);
  let rec = null;
  if (ms >= 1000) {
    rec = { t: a.task, s: a.section || '', a: seg[0][0], b: seg[seg.length - 1][1], ms, seg, id: uuid() };
    S.records.push(rec); ls.set('records', S.records); syncSoon();
  }
  S.active = null; saveActive();
  return rec;
}
// 정지: 공부 기록만 남겨요. 섹션 체크는 직접 ✓를 눌러서 해요.
function stopTimer() {
  const a = S.active; if (!a) return;
  const rec = finishTimer();
  render();
  snack(rec ? `기록했어요 · ${hms(rec.ms)}` : '정지했어요');
}

function addRecord(task, section, a, b) {
  S.records.push({ t: task, s: section || '', a, b, ms: b - a, seg: [[a, b]], id: uuid() });
  S.records.sort((x, y) => x.a - y.a); ls.set('records', S.records); syncSoon();
}
function updateRecord(old, task, section, a, b) {
  const same = old.a === a && old.b === b;
  const rec = { t: task, s: section || '', a, b, ms: same ? old.ms : b - a, seg: same ? old.seg : [[a, b]], id: uuid() };
  S.records = S.records.map((r) => (r.id === old.id ? rec : r));
  S.deleted.push(old.id); ls.set('records', S.records); ls.set('deleted', S.deleted); syncSoon();
}
function deleteRecord(r) {
  S.records = S.records.filter((x) => x.id !== r.id);
  S.deleted.push(r.id); ls.set('records', S.records); ls.set('deleted', S.deleted); syncSoon();
}

// ── 전체 새로고침 ───────────────────────────────────────
let refreshing = false;
async function refreshAll() {
  if (refreshing) return;
  refreshing = true;
  try {
    await getToken();
    await Promise.all([fetchTasks().catch(reportError), syncAll()]);
    if (S.tab === 2) await loadCalendar(true);
    render();
  } catch (e) { reportError(e); } finally { refreshing = false; }
}
function reportError(e) {
  console.error(e);
  const m = String(e?.message || e);
  if (m === '401' || m === 'need-login' || m.includes('popup')) { S.token = null; render(); return; }
  if (m.startsWith('403')) snack('권한이 없어요. 구글 클라우드에서 해당 API(Tasks, Drive, Calendar)를 켰는지 확인해 주세요.');
  else snack('구글 연결 오류: ' + m.slice(0, 80));
}

// ── 화면 ────────────────────────────────────────────────
function render() {
  const tabs = [['news', 'News'], ['timer', 'Task'], ['cal', 'Calendar']];
  $('#rail').innerHTML = tabs.map(([i, l], n) => `<button class="rail-item ${S.tab === n ? 'on' : ''}" data-tab="${n}"><span class="pill">${icon(i)}</span>${l}</button>`).join('');
  const v = $('#view');
  const keep = v.scrollTop;
  if (!clientId()) { v.innerHTML = setupView(); return; }
  if (!S.token) {
    if (!ls.get('connected', false) || !S.groups.length) { v.innerHTML = connectView(); return; }
  }
  v.innerHTML = [newsView, taskView, calView][S.tab]();
  if (!S.token) v.insertAdjacentHTML('afterbegin', `<div class="top" style="height:auto;padding:12px 16px"><span class="muted" style="flex:1">구글 연결이 끊겼어요(1시간마다 다시 연결해요).</span><button class="btn tonal" data-act="connect">다시 연결</button></div>`);
  v.scrollTop = keep;
  if (S.tab === 2) afterCal();
}

function setupView() {
  const origin = location.origin;
  return `<div class="setup"><h1>Habin Paik 웹</h1>
  <p>폰 앱과 같은 구글 계정 데이터를 PC에서 써요. 처음 한 번만 설정하면 돼요.</p>
  <ol>
    <li>Google Cloud 콘솔 → 폰 앱에 쓰던 프로젝트 선택</li>
    <li>API 및 서비스 → 라이브러리에서 <b>Google Drive API</b>, <b>Google Calendar API</b> 사용 설정 (Tasks API는 이미 켜져 있어요)</li>
    <li>사용자 인증 정보 → 사용자 인증 정보 만들기 → OAuth 클라이언트 ID → 유형 <b>웹 애플리케이션</b></li>
    <li>승인된 자바스크립트 원본에 <code>${esc(origin)}</code> 추가 → 만들기</li>
    <li>나온 <b>클라이언트 ID</b>를 아래에 붙여넣기</li>
  </ol>
  <label class="field"><span>클라이언트 ID</span><input id="cid" placeholder="....apps.googleusercontent.com"></label>
  <button class="btn filled" data-act="saveCid">저장</button>
  <p class="muted">클라이언트 ID는 비밀번호가 아니에요. 이 브라우저에만 저장돼요.</p></div>`;
}
function connectView() {
  return `<div class="setup"><h1>Habin Paik</h1><p>폰 앱과 같은 구글 계정으로 연결해 주세요. 경고 화면이 나오면 "계속" → 모두 허용을 눌러 주세요.</p>
  <button class="btn filled" data-act="connect">구글 계정 연결</button>
  <p class="muted" style="margin-top:32px"><a href="#" data-act="resetCid">클라이언트 ID 다시 넣기</a></p></div>`;
}

// News
function newsView() {
  const links = S.news || [];
  const host = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
  const PAPERS = { 'chosun.com': 'chosun', 'joongang.co.kr': 'joongang', 'donga.com': 'donga', 'khan.co.kr': 'khan', 'hani.co.kr': 'hani', 'hankookilbo.com': 'hankook', 'hankyung.com': 'hankyung' };
  const paper = (u) => { const h = host(u); const k = Object.keys(PAPERS).find((d) => h === d || h.endsWith('.' + d)); return k && PAPERS[k]; };
  const eds = (x) => (S.editorials[paper(x.url)] || []).map((e) => {
    const old = Date.now() - e.time > 24 * 3600000; // 사설은 전날 저녁에 올라와서, 하루 넘게 지난 것만 흐리게
    return `<div class="ed ${old ? 'old' : ''}">${esc(e.t)}</div>`;
  }).join('');
  const paperTitle = (n) => n.replace(/\s*지면\s*보기\s*$/, '') || n;
  // 지면보기는 고정이에요(누르면 열리기만). 로고는 넣어 둔 제호 → 사이트 아이콘 → 이름 글자 순서.
  const BUNDLED = { nytimes: 'logos/nyt.png', 'wsj.com': 'logos/wsj.png', 'chosun.com': 'logos/chosun.png', 'joongang.co.kr': 'logos/joongang.png', 'donga.com': 'logos/donga.png', 'khan.co.kr': 'logos/khan.png', 'hani.co.kr': 'logos/hani.png', 'hankookilbo.com': 'logos/hankook.png', 'hankyung.com': 'logos/hankyung.png' };
  // 로고 글자 높이를 u에 맞춰요(칸보다 길면 줄여요). 프레스리더 칸(stacked)은 넓이가 비슷해 보이게 맞춰요.
  const LETTER = { 'joongang.co.kr': 0.47, nytimes: 0.8 };
  const one = (site, name, u = 20, stacked = false) => {
    const b = Object.keys(BUNDLED).find((k) => site.includes(k));
    const f = LETTER[Object.keys(LETTER).find((k) => site.includes(k))] || 1;
    const want = stacked ? `${u}*Math.sqrt(4/r)` : `${u / f}`;
    if (b) return `<div class="lg"><img class="word" src="${BUNDLED[b]}" alt="${esc(name)}" onload="const r=this.naturalWidth/this.naturalHeight;this.style.height=Math.min(${want},this.parentNode.clientHeight,this.parentNode.clientWidth/r)+'px'"></div>`;
    return `<div class="lg"><b>${esc(name)}</b><img class="ico" src="https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${esc(site)}&size=256" alt="" onload="this.parentNode.classList.add('ok')" onerror="this.remove()"></div>`;
  };
  const logoOf = (x) => {
    const h = host(x.url);
    if (h.includes('pressreader.com') && !h.includes('nytimes')) return [['www.donga.com', '동아'], ['www.khan.co.kr', '경향'], ['www.hani.co.kr', '한겨레']].map(([s, n]) => one(s, n, 18, true)).join('');
    return one(h.includes('hankyung') ? 'www.hankyung.com' : h, paperTitle(x.name));
  };
  const col = (c) => {
    const l = links.filter((x) => x.cat === c);
    const locked = c === CATS[0]; // 오피니언은 고정이에요.
    if (c === CATS[2]) { // 지면보기는 타일
      return `<div><div class="col-title">${esc(c)}</div><div class="tiles">${l.map((x) => `
        <div class="tile" data-link="${x.id}">
          <div class="logo">${logoOf(x)}</div>
          <div class="title">${esc(paperTitle(x.name))}</div>
        </div>`).join('') || '<div class="empty">링크 없음</div>'}</div></div>`;
    }
    return `<div><div class="col-title">${esc(c)}</div><div class="seg" data-cat="${esc(c)}">${l.map((x) => `
      <div class="row click" ${locked ? '' : 'draggable="true"'} data-link="${x.id}">
        <span class="fav"><img src="https://www.google.com/s2/favicons?domain=${esc(host(x.url))}&sz=64" alt="" onerror="this.replaceWith(document.createTextNode('${esc(x.name.slice(0, 1))}'))"></span>
        <div class="text"><div class="title">${esc(x.name)}</div>${locked ? eds(x) : ''}</div>
        ${locked ? '' : `<button class="icon-btn" data-menu="link:${x.id}" aria-label="메뉴">${icon('more')}</button>`}
      </div>`).join('') || '<div class="empty">링크 없음</div>'}</div></div>`;
  };
  return `<div class="top"><h1>News</h1></div>
    ${S.news == null ? '<div class="empty" style="padding:16px">폰 앱의 링크를 불러오는 중… (폰 앱을 1.8 이상으로 업데이트하고 한 번 열어 주세요)</div>' : ''}
    <div class="cols news">${CATS.map(col).join('')}</div>
    <button class="fab" data-act="addLink" aria-label="추가">${icon('add')}</button>`;
}
function saveNews() { ls.set('news', S.news); markDirty('news.json'); render(); }
function linkDialog(link) {
  const cats = [CATS[1]]; // 오피니언·지면보기는 고정이라 링크는 뉴스에만 넣어요.
  let cat = cats.includes(link?.cat) ? link.cat : cats[0];
  openDialog(`<h2>${link ? '링크 편집' : '링크 추가'}</h2>
    <div class="chips" hidden>${cats.map((c) => `<button type="button" class="chip ${c === cat ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <label class="field"><span>이름</span><input name="name" required value="${esc(link?.name || '')}"></label>
    <label class="field"><span>주소</span><input name="url" required type="url" value="${esc(link?.url || 'https://')}"></label>
    <div class="actions"><button class="btn text" value="cancel" formnovalidate>취소</button><button class="btn text" value="ok">저장</button></div>`, (f) => {
    const name = f.name.value.trim(), url = f.url.value.trim();
    if (!name || !/^https?:\/\/.{4,}/.test(url)) return false;
    if (link) Object.assign(link, { name, url, cat });
    else S.news = [...(S.news || []), { id: Math.max(0, ...(S.news || []).map((x) => x.id)) + 1, cat, name, url }];
    saveNews();
  }, (dlg) => dlg.querySelectorAll('[data-cat]').forEach((b) => b.onclick = () => {
    cat = b.dataset.cat; dlg.querySelectorAll('[data-cat]').forEach((x) => x.classList.toggle('on', x === b));
  }));
}

// Task (왼쪽: 오늘, 오른쪽: 기록)
function taskView() {
  const now = Date.now(), today = startOfDay(now);
  const total = dayTotal(today, now), goal = S.plan.goal * 60000;
  const week = [...Array(7)].map((_, i) => today - (6 - i) * DAY).map((d) => [d, dayTotal(d, now)]);
  const max = Math.max(goal, ...week.map((w) => w[1]), 1);
  const ddays = (S.plan.ddays || []).filter((d) => new Date(d.date + 'T00:00:00').getTime() >= today).sort((a, b) => (a.date < b.date ? -1 : 1));
  const dlabel = (d) => { const n = Math.round((new Date(d.date + 'T00:00:00').getTime() - today) / DAY); return n === 0 ? 'D-DAY' : 'D-' + n; };
  const a = S.active;
  const subjTotal = (t, s) => S.records.filter((r) => r.t === t && (s == null || r.s === s)).reduce((x, r) => x + r.ms, 0) + (a && a.task === t && (s == null || a.section === s) ? elapsed(a, now) : 0);

  const left = `
    <div class="chips">${ddays.map((d) => `<button class="chip" data-dday="${esc(d.id)}"><b>${dlabel(d)}</b>${esc(d.name)}</button>`).join('')}
      <button class="chip" data-act="addDday">${icon('add')}추가</button></div>
    <div class="card"><div class="week">${week.map(([d, v]) => `<div><i><b style="height:${Math.round(v / max * 100)}%"></b></i>${WD[new Date(d).getDay()]}</div>`).join('')}</div>
      <div class="label">오늘 공부</div><div class="big" id="todayTotal">${hm(total)}</div>
      <div class="line" data-act="editGoal" style="cursor:pointer"><span>${goal ? '목표 ' + hm(goal) : '목표 정하기'}</span><span>${goal ? `${Math.min(100, Math.floor(total / goal * 100))}% · ${total >= goal ? '달성!' : hm(goal - total) + ' 남음'}` : ''}</span></div>
      ${goal ? `<div class="bar"><div style="width:${Math.min(100, total / goal * 100)}%"></div></div>` : ''}</div>
    ${a ? `<div class="active"><div>${esc(a.section ? `${a.task} · ${a.section}` : a.task)}</div>
      <div class="clock" id="clock">${clock(elapsed(a, now))}</div>
      <div style="display:flex;gap:8px">${a.seg[a.seg.length - 1][1] === 0
        ? `<button class="btn tonal" data-act="pause">${icon('pause')}일시정지</button>`
        : `<button class="btn tonal" data-act="resume">${icon('play')}다시 시작</button>`}
        <button class="btn filled" data-act="stop">${icon('stop')}정지</button></div></div>` : ''}
    ${S.groups.map((g0) => {
      // 오늘 탭은 매일 새로 시작해요: 기한이 오늘이거나 없는 섹션만. 지난 건 기록에 남아요.
      const tk = dayKey(Date.now()), vis = (x) => !x.due || x.due === tk;
      const g = { ...g0, sections: g0.sections.filter(vis), done: g0.done.filter(vis) };
      const open = S.openDone[g.task.id];
      const st = subjTotal(g.task.title);
      return `<div class="subject"><div class="col-title"><span class="grow">${esc(g.task.title)}</span><span class="meta">${st ? hm(st) : ''}</span>
        <button class="icon-btn" data-menu="subj:${g.task.id}">${icon('more')}</button></div>
        ${g.sections.length ? `<div class="seg">${g.sections.map((s) => {
          const on = a && a.taskId === s.id;
          const due = dueLabel(s.due), t = subjTotal(g.task.title, s.title);
          return `<div class="row"><div class="text"><div class="title">${esc(s.title)}</div>${due || t ? `<div class="sub ${due.includes('지남') ? 'overdue' : ''}">${[due, t ? hm(t) : ''].filter(Boolean).join(' · ')}</div>` : ''}</div>
            ${on ? '' : `<button class="icon-btn filled" data-start="${s.id}" aria-label="시작">${icon('play')}</button>`}
            <button class="icon-btn tonal" data-done="${s.id}" aria-label="완료">${icon('check')}</button>
            <button class="icon-btn" data-menu="sec:${s.id}">${icon('more')}</button></div>`;
        }).join('')}</div>` : ''}
        <div class="subj-foot"><span></span>
          ${g.done.length ? `<button class="btn text" style="color:var(--on-surface-variant)" data-toggledone="${g.task.id}">완료됨 ${g.done.length} ${open ? '▴' : '▾'}</button>` : ''}</div>
        ${open ? `<div class="seg">${g.done.map((s) => `<div class="row done"><div class="text"><div class="title">${esc(s.title)}</div></div>
          <button class="icon-btn" data-reopenstart="${s.id}" aria-label="다시 시작">${icon('play')}</button>
          <button class="icon-btn" data-menu="donesec:${s.id}">${icon('more')}</button></div>`).join('')}</div>` : ''}
      </div>`;
    }).join('')}
    ${S.checks.length ? '<div class="col-title" style="margin-top:28px">체크리스트</div>' : ''}
    ${S.checks.length ? `<div class="seg">${S.checks.map((c) => {
      const due = dueLabel(c.due);
      return `<div class="row"><button class="checkbox" data-check="${c.id}" aria-label="완료"></button>
        <div class="text"><div class="title" style="font-size:15px">${esc(c.title)}</div>${due ? `<div class="sub ${due.includes('지남') ? 'overdue' : ''}">${due}</div>` : ''}</div>
        <button class="icon-btn" data-menu="check:${c.id}">${icon('more')}</button></div>`;
    }).join('')}</div>` : ''}`;

  return `<div class="top"><h1>Task</h1><button class="icon-btn" data-act="refresh" title="새로고침">${icon('sync')}</button></div>
    <div class="cols task"><div>${left}</div><div>${recordsView(now)}</div></div>
    <button class="fab" data-act="add" aria-label="추가">${icon('add')}</button>`;
}

function recordsView(now) {
  const today = startOfDay(now);
  const weekStart = today - ((new Date(today).getDay() + 6) % 7) * DAY;
  const sum = (from) => S.records.filter((r) => r.a >= from).reduce((x, r) => x + r.ms, 0) + (S.active && S.active.seg[0][0] >= from ? elapsed(S.active, now) : 0);
  const all = S.records.reduce((x, r) => x + r.ms, 0);
  const bySubj = {};
  S.records.forEach((r) => { const o = (bySubj[r.t] ||= { ms: 0, secs: {} }); o.ms += r.ms; if (r.s) o.secs[r.s] = (o.secs[r.s] || 0) + r.ms; });
  const subj = Object.entries(bySubj).sort((a, b) => b[1].ms - a[1].ms);
  const top = subj[0]?.[1].ms || 1;
  const days = {};
  [...S.records].reverse().forEach((r) => (days[startOfDay(r.a)] ||= []).push(r));
  const dayKeys = Object.keys(days).map(Number).sort((a, b) => b - a).slice(0, 30);
  return `<div class="col-title">기록</div>
    <div class="stats"><div class="stat"><div class="k">오늘</div><div class="v">${hm(sum(today))}</div></div>
      <div class="stat"><div class="k">이번 주</div><div class="v">${hm(sum(weekStart))}</div></div>
      <div class="stat"><div class="k">전체</div><div class="v">${hm(all)}</div></div></div>
    <div class="col-title" style="margin-top:20px">과목별</div>
    ${subj.map(([t, o]) => `<div class="hbar"><div class="n"><span>${esc(t)}</span><span>${hms(o.ms)}</span></div><div class="t"><div style="width:${o.ms / top * 100}%"></div></div>
      ${Object.keys(o.secs).length ? `<div class="secs">${Object.entries(o.secs).sort((a, b) => b[1] - a[1]).map(([s, ms]) => `${esc(s)} ${hms(ms)}`).join(' · ')}</div>` : ''}</div>`).join('') || '<div class="empty">아직 기록이 없어요</div>'}
    <div class="col-title" style="margin-top:20px">날짜별</div>
    ${dayKeys.map((d) => `<div class="day-head"><span>${dateLabel(d)}</span><span>${hms(days[d].reduce((x, r) => x + r.ms, 0))}</span></div>
      <div class="seg">${days[d].map((r) => `<div class="row click" data-rec="${esc(r.id)}"><div class="text"><div class="title" style="font-size:15px">${esc(r.s ? `${r.t} · ${r.s}` : r.t)}</div>
        <div class="sub">${hhmm(r.a)}–${hhmm(r.b)} · ${hms(r.ms)}</div></div></div>`).join('')}</div>`).join('')}`;
}

// 공부 기록 넣기/고치기 (기록 목록과 캘린더에서 같이 써요)
function sectionOptions() {
  const opts = [];
  S.groups.forEach((g) => {
    opts.push([g.task.title, '']);
    [...g.sections, ...g.done].forEach((s) => opts.push([g.task.title, s.title]));
  });
  S.records.forEach((r) => opts.push([r.t, r.s || '']));
  const seen = new Set();
  return opts.filter(([t, s]) => { const k = t + '\u0000' + s; if (seen.has(k)) return false; seen.add(k); return true; });
}
function recordDialog(rec, start, end) {
  const opts = sectionOptions();
  const cur = rec ? rec.t + '\u0000' + (rec.s || '') : null;
  const a = rec ? rec.a : start, b = rec ? rec.b : end;
  const dval = dayKey(a);
  openDialog(`<h2>${rec ? '공부 기록' : '공부 기록 추가'}</h2>
    <label class="field"><span>날짜</span><input name="day" type="date" value="${dval}"></label>
    <div class="timepair"><label class="field"><span>시작</span><input name="a" type="time" value="${hhmm(a)}"></label>
      <label class="field"><span>끝</span><input name="b" type="time" value="${hhmm(b)}"></label></div>
    ${rec ? `<div class="muted">${hms(rec.ms)} 공부</div>` : ''}
    <div class="radios">${opts.map(([t, s], i) => `<label class="radio"><input type="radio" name="sec" value="${i}" ${(t + '\u0000' + s) === cur || (!cur && i === 0) ? 'checked' : ''}>${esc(s ? `${t} · ${s}` : t)}</label>`).join('') || '<div class="empty">과목이 없어요</div>'}</div>
    <div class="actions">${rec ? '<button class="btn text left" value="trash" formnovalidate style="color:var(--error)">삭제</button>' : ''}
      <button class="btn text" value="cancel" formnovalidate>취소</button><button class="btn text" value="ok">저장</button></div>`, (f, act) => {
    if (act === 'trash') { if (confirm('이 기록을 삭제할까요?')) { deleteRecord(rec); render(); } return; }
    const pick = opts[+(f.sec?.value || 0)];
    if (!pick) return false;
    const base = new Date(f.day.value + 'T00:00:00').getTime();
    const toMs = (v) => { const [h, m] = v.split(':').map(Number); return base + (h * 60 + m) * 60000; };
    let na = toMs(f.a.value), nb = toMs(f.b.value);
    if (nb <= na) nb += DAY;
    if (rec) {
      const keepTime = Math.floor(rec.a / 60000) === Math.floor(na / 60000) && Math.floor(rec.b / 60000) === Math.floor(nb / 60000);
      updateRecord(rec, pick[0], pick[1], keepTime ? rec.a : na, keepTime ? rec.b : nb);
    } else addRecord(pick[0], pick[1], na, nb);
    render();
  });
}

// Calendar (주간)
const HOUR = 48, H0 = 0;
function calView() {
  if (S.calStart == null) { const t = startOfDay(Date.now()); S.calStart = t - new Date(t).getDay() * DAY; }
  const days = [...Array(7)].map((_, i) => S.calStart + i * DAY);
  const today = startOfDay(Date.now());
  const d0 = new Date(S.calStart), d6 = new Date(days[6]);
  const title = d0.getMonth() === d6.getMonth() ? `${d0.getFullYear()}년 ${d0.getMonth() + 1}월` : `${d0.getMonth() + 1}월 – ${d6.getMonth() + 1}월`;
  if (S.calLoaded !== S.calStart) loadCalendar();
  const evs = S.calEvents;
  const allday = (d) => evs.filter((e) => e.allDay && e.start < d + DAY && e.end > d);
  const timed = (d) => {
    const list = [
      ...evs.filter((e) => !e.allDay && e.start < d + DAY && e.end > d),
      ...S.records.filter((r) => r.b > d && r.a < d + DAY).map((r) => ({ study: true, rec: r, title: r.s ? `${r.t} · ${r.s}` : r.t, start: r.a, end: r.b })),
    ].sort((a, b) => a.start - b.start || b.end - a.end);
    // 겹치면 나란히
    const cols = [];
    list.forEach((e) => { let c = cols.findIndex((end) => end <= e.start); if (c < 0) { c = cols.length; cols.push(0); } cols[c] = e.end; e.col = c; });
    list.forEach((e) => { e.cols = Math.max(1, ...list.filter((x) => x.start < e.end && x.end > e.start).map((x) => x.col + 1)); });
    return list;
  };
  const block = (e, d) => {
    const s = Math.max(e.start, d), en = Math.min(e.end, d + DAY);
    const top = (s - d) / 3600000 * HOUR, h = Math.max(18, (en - s) / 3600000 * HOUR - 2);
    const w = 100 / e.cols;
    return `<div class="ev ${e.study ? 'study' : ''}" ${e.study ? `data-rec="${esc(e.rec.id)}"` : ''} style="top:${top}px;height:${h}px;left:calc(${e.col * w}% + 1px);width:calc(${w}% - 3px);${e.study ? '' : `background:${esc(e.color)}`}" title="${esc(e.title)}">
      <b>${esc(e.title)}</b><br>${hhmm(e.start)}–${hhmm(e.end)}</div>`;
  };
  return `<div class="top"><h1>${title}</h1>
      <button class="btn outlined" data-act="calToday" style="height:36px;padding:0 16px">오늘</button>
      <button class="icon-btn" data-act="calPrev">${icon('left')}</button><button class="icon-btn" data-act="calNext">${icon('right')}</button></div>
    <div class="cal">
      <div class="cal-grid cal-head"><div></div>${days.map((d) => `<div class="d ${d === today ? 'today' : ''}">${WD[new Date(d).getDay()]}<b>${new Date(d).getDate()}</b></div>`).join('')}
        <div></div><div class="allday">${days.map((d) => `<div>${allday(d).map((e) => `<div class="ev" style="background:${esc(e.color)}" title="${esc(e.title)}">${esc(e.title)}</div>`).join('')}</div>`).join('')}</div></div>
      <div class="cal-grid hours" id="calHours">
        <div>${[...Array(24)].map((_, h) => `<div class="hour-label" style="height:${HOUR}px">${h ? h + '시' : ''}</div>`).join('')}</div>
        ${days.map((d) => `<div class="day-col" data-day="${d}" style="height:${24 * HOUR}px">${[...Array(24)].map(() => `<div class="hline" style="height:${HOUR}px"></div>`).join('')}
          ${d === today ? `<div class="now-line" style="top:${(Date.now() - d) / 3600000 * HOUR}px"></div>` : ''}
          ${timed(d).map((e) => block(e, d)).join('')}</div>`).join('')}
      </div>
      <p class="muted">빈 칸을 누르면 공부 기록을 넣을 수 있어요. 파란 칸은 공부 기록이에요.</p>
    </div>`;
}
let calScrolled = false;
function afterCal() {
  if (!calScrolled) { const v = $('#view'); v.scrollTop = 7 * HOUR; calScrolled = true; }
}
async function loadCalendar(force) {
  if (!S.token && !ls.get('connected', false)) return;
  const from = S.calStart; if (!force && S.calLoaded === from) return;
  S.calLoaded = from;
  try {
    const cals = (await api('GET', `${CAL}/users/me/calendarList?maxResults=250`)).items || [];
    const tMin = new Date(from).toISOString(), tMax = new Date(from + 7 * DAY).toISOString();
    const out = [];
    await Promise.all(cals.map(async (c) => {
      try {
        const r = await api('GET', `${CAL}/calendars/${encodeURIComponent(c.id)}/events?singleEvents=true&orderBy=startTime&maxResults=250&timeMin=${tMin}&timeMax=${tMax}`);
        (r.items || []).forEach((e) => {
          if (e.status === 'cancelled') return;
          if ((e.attendees || []).some((x) => x.self && x.responseStatus === 'declined')) return;
          const allDay = !!e.start?.date;
          const start = allDay ? new Date(e.start.date + 'T00:00:00').getTime() : Date.parse(e.start?.dateTime);
          const end = allDay ? new Date(e.end.date + 'T00:00:00').getTime() : Date.parse(e.end?.dateTime);
          out.push({ title: e.summary || '(제목 없음)', start, end, allDay, color: c.backgroundColor || '#435e91' });
        });
      } catch (e) { console.warn(c.id, e); }
    }));
    if (S.calStart === from) { S.calEvents = out; if (S.tab === 2) render(); }
  } catch (e) { S.calLoaded = null; reportError(e); }
}

// ── 대화상자 / 메뉴 / 알림 ─────────────────────────────
function openDialog(html, onSubmit, setup) {
  const dlg = $('#dlg'), form = $('#dlgForm');
  form.innerHTML = html;
  form.onsubmit = (ev) => {
    const act = ev.submitter?.value;
    if (act === 'cancel') return;
    const res = onSubmit(form.elements, act);
    if (res === false) { ev.preventDefault(); }
  };
  setup?.(form);
  dlg.showModal();
  form.querySelector('input:not([type=radio]):not([type=hidden])')?.focus();
}
function textDialog(title, value, label, onOk, extra = '') {
  openDialog(`<h2>${esc(title)}</h2><label class="field"><span>${esc(label)}</span><input name="v" value="${esc(value || '')}" required></label>${extra}
    <div class="actions"><button class="btn text" value="cancel" formnovalidate>취소</button><button class="btn text" value="ok">저장</button></div>`, (f) => {
    const v = f.v.value.trim(); if (!v) return false; onOk(v, f);
  });
}
function confirmDialog(title, text, onOk) {
  openDialog(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="actions"><button class="btn text" value="cancel">취소</button><button class="btn text" value="ok">삭제</button></div>`, () => onOk());
}
function showMenu(btn, items) {
  const m = $('#menu');
  m.innerHTML = items.map(([l], i) => `<button data-i="${i}">${esc(l)}</button>`).join('');
  m.hidden = false;
  const r = btn.getBoundingClientRect();
  m.style.top = Math.min(r.bottom, innerHeight - m.offsetHeight - 8) + 'px';
  m.style.left = Math.min(r.left, innerWidth - m.offsetWidth - 8) + 'px';
  m.onclick = (e) => { const i = e.target.dataset.i; m.hidden = true; if (i != null) items[+i][1](); };
}
let snackT = null;
function snack(text) { const s = $('#snack'); s.textContent = text; s.hidden = false; clearTimeout(snackT); snackT = setTimeout(() => (s.hidden = true), 3500); }

const findSec = (id) => { for (const g of S.groups) { const s = [...g.sections, ...g.done].find((x) => x.id === id); if (s) return [g, s]; } return []; };

// ── 이벤트 ──────────────────────────────────────────────
document.addEventListener('click', (e) => {
  const m = $('#menu');
  if (!m.hidden && !m.contains(e.target)) { m.hidden = true; if (!e.target.closest('[data-menu]')) return; }
  const el = e.target.closest('[data-tab],[data-act],[data-menu],[data-start],[data-done],[data-toggledone],[data-reopenstart],[data-check],[data-dday],[data-rec],[data-link],.day-col');
  if (!el) return;
  const d = el.dataset;
  if (d.tab != null) { S.tab = +d.tab; ls.set('tab', S.tab); calScrolled = false; $('#view').scrollTop = 0; render(); return; }
  if (d.menu) { e.stopPropagation(); return menuFor(el, d.menu); }
  if (d.act) return action(d.act);
  if (d.start) { const [g, s] = findSec(d.start); if (s) startTimer({ task: g.task.title, section: s.title, listId: s.listId, taskId: s.id }); return; }
  if (d.done) { const [, s] = findSec(d.done); if (s) taskOp(() => completeTask(s), `${s.title} 완료`); return; }
  if (d.toggledone) { S.openDone[d.toggledone] = !S.openDone[d.toggledone]; render(); return; }
  if (d.reopenstart) {
    const [g, s] = findSec(d.reopenstart);
    if (s) { startTimer({ task: g.task.title, section: s.title, listId: s.listId, taskId: s.id }); taskOp(() => reopenTask(s)); }
    return;
  }
  if (d.check) { const c = S.checks.find((x) => x.id === d.check); if (c) taskOp(() => completeTask(c), `${c.title} 완료`); return; }
  if (d.dday) return ddayDialog(S.plan.ddays.find((x) => x.id === d.dday));
  if (d.rec) { const r = S.records.find((x) => x.id === d.rec); if (r) recordDialog(r); return; }
  if (d.link) { const l = (S.news || []).find((x) => String(x.id) === d.link); if (l) window.open(l.url, '_blank', 'noopener'); return; }
  if (d.day && !e.target.closest('.ev')) {
    const r = el.getBoundingClientRect();
    const min = Math.floor(((e.clientY - r.top) / HOUR * 60) / 30) * 30;
    const a = +d.day + min * 60000;
    recordDialog(null, a, a + 3600000);
  }
});

function action(act) {
  switch (act) {
    case 'saveCid': { const v = $('#cid').value.trim(); if (!/\.apps\.googleusercontent\.com$/.test(v)) { snack('클라이언트 ID 형식이 아니에요'); return; } ls.set('clientId', v); location.reload(); return; }
    case 'resetCid': ls.set('clientId', ''); ls.set('connected', false); location.reload(); return;
    case 'connect': return connect();
    case 'refresh': return refreshAll().then(() => snack('새로 불러왔어요'));
    case 'addLink': return linkDialog(null);
    case 'pause': return pauseTimer();
    case 'resume': return resumeTimer();
    case 'stop': return stopTimer();
    case 'add': return addDialog();
    case 'addDday': return ddayDialog(null);
    case 'editGoal': return openDialog(`<h2>하루 목표</h2><div class="timepair">
        <label class="field"><span>시간</span><input name="h" type="number" min="0" max="24" value="${Math.floor(S.plan.goal / 60)}"></label>
        <label class="field"><span>분</span><input name="m" type="number" min="0" max="59" step="5" value="${S.plan.goal % 60}"></label></div>
        <div class="actions"><button class="btn text" value="cancel" formnovalidate>취소</button><button class="btn text" value="ok">저장</button></div>`, (f) => {
        S.plan.goal = (+f.h.value || 0) * 60 + (+f.m.value || 0); ls.set('plan', S.plan); markDirty('plan.json'); render();
      });
    case 'calPrev': S.calStart -= 7 * DAY; return render();
    case 'calNext': S.calStart += 7 * DAY; return render();
    case 'calToday': S.calStart = null; calScrolled = false; return render();
  }
}

// + 하나로 섹션·과목·체크리스트를 넣어요.
function addDialog() {
  let kind = S.groups.length ? 'sec' : 'subj';
  let subj = S.groups[0]?.task.id;
  const kinds = [['sec', '섹션'], ['subj', '과목'], ['check', '체크리스트']];
  openDialog(`<h2>추가</h2>
    <div class="chips" id="kinds">${kinds.map(([k, l]) => `<button type="button" class="chip" data-kind="${k}" ${k === 'sec' && !S.groups.length ? 'disabled' : ''}>${l}</button>`).join('')}</div>
    <label class="field"><span id="nameLabel"></span><input name="v" required></label>
    <div id="secBox"><div class="muted" style="margin:4px">어느 과목에?</div>
      <div class="chips">${S.groups.map((g) => `<button type="button" class="chip" data-subj="${g.task.id}">${esc(g.task.title)}</button>`).join('')}</div></div>
    <label class="field" id="dueBox"><span>기한 (없어도 돼요)</span><input name="due" type="date"></label>
    <div class="actions"><button class="btn text" value="cancel" formnovalidate>취소</button><button class="btn text" value="ok">추가</button></div>`, (f) => {
    const v = f.v.value.trim(); if (!v) return false;
    if (kind === 'subj') taskOp(() => addSubject(v));
    else if (kind === 'check') taskOp(() => addCheck(v, f.due.value || null));
    else { const g = S.groups.find((x) => x.task.id === subj); if (!g) return false; taskOp(() => addSection(g, v)); }
  }, (form) => {
    const sync = () => {
      form.querySelectorAll('[data-kind]').forEach((b) => b.classList.toggle('on', b.dataset.kind === kind));
      form.querySelectorAll('[data-subj]').forEach((b) => b.classList.toggle('on', b.dataset.subj === subj));
      $('#nameLabel', form).textContent = { sec: '섹션 이름 (예: 1단원)', subj: '과목 이름', check: '할 일' }[kind];
      $('#secBox', form).hidden = kind !== 'sec';
      $('#dueBox', form).hidden = kind !== 'check';
    };
    form.querySelectorAll('[data-kind]').forEach((b) => b.onclick = () => { kind = b.dataset.kind; sync(); form.v.focus(); });
    form.querySelectorAll('[data-subj]').forEach((b) => b.onclick = () => { subj = b.dataset.subj; sync(); });
    sync();
  });
}

function ddayDialog(dd) {
  openDialog(`<h2>${dd ? 'D-day' : 'D-day 추가'}</h2>
    <label class="field"><span>이름</span><input name="name" required value="${esc(dd?.name || '')}"></label>
    <label class="field"><span>날짜</span><input name="date" type="date" required value="${esc(dd?.date || dayKey(Date.now() + 7 * DAY))}"></label>
    <div class="actions">${dd ? '<button class="btn text left" value="del" formnovalidate style="color:var(--error)">삭제</button>' : ''}
      <button class="btn text" value="cancel" formnovalidate>취소</button><button class="btn text" value="ok">저장</button></div>`, (f, act) => {
    if (act === 'del') S.plan.ddays = S.plan.ddays.filter((x) => x.id !== dd.id);
    else {
      const name = f.name.value.trim(), date = f.date.value;
      if (!name || !date) return false;
      if (dd) Object.assign(dd, { name, date }); else S.plan.ddays.push({ id: uuid(), name, date });
    }
    S.plan.ddays.sort((a, b) => (a.date < b.date ? -1 : 1));
    ls.set('plan', S.plan); markDirty('plan.json'); render();
  });
}

function menuFor(btn, key) {
  const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  if (kind === 'link') {
    const l = S.news.find((x) => String(x.id) === id);
    return showMenu(btn, [['편집', () => linkDialog(l)], ['삭제', () => { S.news = S.news.filter((x) => x !== l); saveNews(); }]]);
  }
  if (kind === 'subj') {
    const g = S.groups.find((x) => x.task.id === id);
    return showMenu(btn, [
      ['이름 바꾸기', () => textDialog('이름 바꾸기', g.task.title, '과목 이름', (v) => taskOp(() => renameTask(g.task, v)))],
      ['삭제', () => confirmDialog('삭제', `'${g.task.title}' 과목과 섹션을 모두 지울까요?`, () => taskOp(() => deleteTask(g.task)))],
    ]);
  }
  if (kind === 'sec' || kind === 'donesec') {
    const [, s] = findSec(id);
    const items = [
      ['이름 바꾸기', () => textDialog('이름 바꾸기', s.title, '섹션 이름', (v) => taskOp(() => renameTask(s, v)))],
      ['삭제', () => confirmDialog('삭제', `'${s.title}'을(를) 지울까요?`, () => taskOp(() => deleteTask(s)))],
    ];
    if (kind === 'donesec') items.unshift(['다시 열기', () => taskOp(() => reopenTask(s))]);
    return showMenu(btn, items);
  }
  if (kind === 'check') {
    const c = S.checks.find((x) => x.id === id);
    return showMenu(btn, [
      ['이름 바꾸기', () => textDialog('이름 바꾸기', c.title, '할 일', (v) => taskOp(() => renameTask(c, v)))],
      ['삭제', () => confirmDialog('삭제', `'${c.title}'을(를) 지울까요?`, () => taskOp(() => deleteTask(c)))],
    ]);
  }
}

// News 끌어서 순서 바꾸기
let dragLink = null;
document.addEventListener('dragstart', (e) => {
  const r = e.target.closest?.('[data-link]'); if (!r) return;
  dragLink = r.dataset.link; r.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move';
});
document.addEventListener('dragover', (e) => {
  const r = e.target.closest?.('[data-link]'); if (!r || dragLink == null) return;
  e.preventDefault();
  document.querySelectorAll('.drop').forEach((x) => x.classList.remove('drop'));
  if (r.dataset.link !== dragLink) r.classList.add('drop');
});
document.addEventListener('dragend', () => { document.querySelectorAll('.dragging,.drop').forEach((x) => x.classList.remove('dragging', 'drop')); dragLink = null; });
document.addEventListener('drop', (e) => {
  const r = e.target.closest?.('[data-link]'); if (!r || dragLink == null) return;
  e.preventDefault();
  const from = S.news.findIndex((x) => String(x.id) === dragLink), to = S.news.findIndex((x) => String(x.id) === r.dataset.link);
  if (from < 0 || to < 0 || from === to) return;
  if ([CATS[0], CATS[2]].includes(S.news[from].cat) || [CATS[0], CATS[2]].includes(S.news[to].cat)) return; // 오피니언·지면보기는 고정
  const [item] = S.news.splice(from, 1);
  item.cat = S.news[to > from ? to - 1 : to]?.cat ?? item.cat;
  S.news.splice(S.news.findIndex((x) => String(x.id) === r.dataset.link), 0, item);
  saveNews();
});

// 1초마다 시계, 다시 보면 새로고침, 2분마다 동기화
setInterval(() => {
  if (!S.active) return;
  const c = $('#clock'); if (c) c.textContent = clock(elapsed(S.active));
  const t = $('#todayTotal'); if (t) t.textContent = hm(dayTotal(startOfDay(Date.now())));
}, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.token) refreshAll(); });
setInterval(() => { if (S.token && !document.hidden) syncAll(); }, 120000);
window.addEventListener('storage', (e) => { if (e.key === 'hp.active') { S.active = ls.get('active', null); render(); } });

render();
if (clientId()) initAuth();
