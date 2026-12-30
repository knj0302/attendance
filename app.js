'use strict';
const VER = '26.12.30v25'; // 화면 버전. 파일을 새로 올릴 때마다 바꾼다
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const two = n => String(n).padStart(2, '0');
const dayOf = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const timeOf = (d = new Date()) => `${two(d.getHours())}:${two(d.getMinutes())}`;
const wait = ms => new Promise(r => setTimeout(r, ms));

// ───────── 태블릿 안 저장소: faces 얼굴 특징, photos 임시 출결 사진(둘 다 암호화), queue 시트로 보낼 기록, keys 암호 키
const box = {
  open() { return this.db ??= new Promise((ok, no) => { const q = indexedDB.open('face-attendance', 1); q.onupgradeneeded = () => ['faces', 'photos', 'queue', 'keys'].forEach(n => q.result.createObjectStore(n)); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); },
  async run(s, mode, f) { const db = await this.open(); return new Promise((ok, no) => { const t = db.transaction(s, mode), r = f(t.objectStore(s)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); },
  get(s, k) { return this.run(s, 'readonly', o => o.get(k)); }, put(s, k, v) { return this.run(s, 'readwrite', o => o.put(v, k)); },
  del(s, k) { return this.run(s, 'readwrite', o => o.delete(k)); }, clear(s) { return this.run(s, 'readwrite', o => o.clear()); },
  keys(s) { return this.run(s, 'readonly', o => o.getAllKeys()); },
};
let aes;
async function secret() { return aes ??= (async () => { let k = await box.get('keys', 'k'); if (!k) { k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await box.put('keys', 'k', k); } return k; })(); }
async function lockPut(s, k, v) { const iv = crypto.getRandomValues(new Uint8Array(12)); await box.put(s, k, { iv, data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await secret(), new TextEncoder().encode(JSON.stringify(v))) }); }
async function lockGet(s, k) { const v = await box.get(s, k); return v ? JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: v.iv }, await secret(), v.data))) : null; }

// ───────── 구글 시트 연결 (Apps Script 웹앱)
const OUT = ['결석', '인정결석', '공결'];
const conf = k => JSON.parse(localStorage.getItem('fa-' + k) || 'null'), keep = (k, v) => localStorage.setItem('fa-' + k, JSON.stringify(v));
const named = c => ({ ...c, school: !c.school || /^(얼굴인식 ?출결|방과후 ?출결)$/.test(c.school.trim()) ? '안면인식 출결시스템' : c.school }); // 시트의 ‘화면 제목’이 처음 값 그대로면 새 이름으로 보인다
let link = conf('link'), cfg = { school: '안면인식 출결시스템', late: {}, strict: .45 }, students = new Map(), server = {}, queue = [], faces = new Map(), online = null, loaded = false, today = dayOf();
// 로그인 전 화면에도 나오는 안내라 내부 구조는 적지 않고 코드로만 남긴다 (A1 접속·배포 권한, A2 Code.gs 이전 버전, A3 시트 읽기 오류, A4 처음 설정 안 함, A5 응답 지연)
const OLDCODE = '출결DB 프로그램이 이전 버전입니다. 관리자에게 알려 주세요. (A2)';
const REASON = { key: '연결 정보가 바뀌었습니다. 다시 로그인해 주세요.', pin: 'PIN이 다릅니다.', wait: '여러 번 틀렸습니다. 5분 뒤에 다시 해 주세요.', setup: '출결DB의 처음 설정이 필요합니다. (A4)', action: OLDCODE, input: '입력한 내용을 확인해 주세요.', dupno: '다른 학생이 쓰고 있는 학번입니다.', dupphone: '다른 학생이 쓰고 있는 핸드폰 번호입니다.', gone: '명단에서 이 학생을 찾지 못했습니다. ‘명단 새로 불러오기’를 눌러 주세요.', vault: '다른 태블릿에서 보관 암호를 새로 정했습니다. ‘구글 시트 보관’을 다시 눌러 새 암호를 넣어 주세요.', weak: '공용 PIN을 짐작하기 어려운 숫자 6~8자리로 바꾼 뒤 다시 로그인해 주세요.', lock: '여러 번 틀려서 30분 동안 로그인할 수 없습니다.', server: '출결DB를 읽지 못했습니다. (A3)', file: '올릴 수 없는 파일입니다. PDF, 사진, 한글, 워드 파일을 10MB까지 올릴 수 있습니다.', many: '강의계획서는 10개까지 보관합니다. 쓰지 않는 파일을 먼저 삭제해 주세요.', drive: '드라이브 권한이 필요합니다. PC의 구글 시트에서 [출결관리] → [드라이브 권한 허용]을 한 번 눌러 주세요.', nofile: '파일을 찾지 못했습니다. ‘새로 불러오기’를 눌러 주세요.', newdev: '이 기기는 처음입니다. 공용 PIN도 함께 넣어 주세요.', guest: '공용 PIN으로는 선생님 등록만 할 수 있습니다. 본인 PIN을 넣어 주세요.', duppin: '이미 등록된 PIN입니다.', dupname: '이미 등록된 이름입니다. 구분할 수 있게 넣어 주세요.', noday: '그 수업일을 찾지 못했습니다. 목록에서 다시 들어와 주세요.', dupday: '그 날짜에는 이미 이 강좌의 수업이 있습니다.', lastday: '하나뿐인 수업일은 휴강으로 뺄 수 없습니다. 날짜를 변경해 주세요.', hasrec: '이미 출결 기록이 있는 날입니다.', moved: '이미 다른 강의로 지정되었거나 지워진 출결입니다. 목록을 새로 불러와 주세요.', nocourse: '강좌를 찾지 못했습니다. 목록을 새로 불러와 주세요.', owner: '이 강좌의 강사나 관리자만 고칠 수 있습니다.', holiday: '휴일이 들어 있습니다. ‘일정과 내용 만들기’를 다시 눌러 주세요.', admin: '관리자만 할 수 있습니다.', fixed: '관리자는 고정되어 있어 바꿀 수 없습니다.', samepin: '공용 PIN은 선생님 개인 PIN과 달라야 합니다.', hours: '날짜별 시간의 합이 하루 시수·총 시수와 맞지 않습니다. 일정을 다시 만들어 주세요.' };
async function call(action, body = {}, to = link) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), /^file/.test(action) ? 180000 : 75000);
  try {
    const r = await fetch(to.url, { method: 'POST', body: JSON.stringify({ action, key: to.key, ...body }), signal: c.signal }), j = await r.json();
    if (!j.ok) throw Object.assign(new Error(j.error), { code: j.error }); return j;
  } finally { clearTimeout(t); }
}
const sno = n => /^\d0000$/.test(n) ? '선생님' : String(n ?? '');
const why = e => REASON[e?.code] || (e?.name === 'AbortError' ? '구글 시트 응답이 평소보다 많이 늦습니다. 기기나 인터넷 문제가 아니니 잠시 뒤 다시 시도해 주세요. (A5)' : '') || '출결DB에 접속하지 못했습니다. 인터넷 연결을 확인해 주세요. (A1)';
function take(j) {
  courses = j.courses || []; cfg = named(j.config); students = new Map(j.students.map(s => [s.no, s])); if (j.date === today) server = j.records;
  keep('cache', { courses, config: cfg, students: j.students, date: j.date, records: j.records }); online = loaded = true; paint();
}
// ───────── 강좌: 학생의 수강 강좌로 자동 구분하고, 알 수 없을 때만 이 태블릿에 연결한 강좌를 쓴다
const dev = conf('dev') || (() => { const id = 'T-' + crypto.randomUUID().slice(0, 8); keep('dev', id); return id; })();
let courses = [], asked = false;
keep('course', null); // 프로그램을 새로 켜면 앞서 쓰던 선생님의 수업을 지우고 PIN부터 다시 받는다
// 선생님이 오늘 고른 수업은 정한 요일이 아니어도 그대로 쓴다
const cur = () => { const c = conf('course'); return c && c.date === today && courses.find(k => k.id === c.id) || null; };
// 선생님이 일부러 ‘미지정’을 고른 상태. 이때 받은 출결은 수강생이라도 강좌에 넣지 않는다
const unset = () => { const c = conf('course'); return c?.id === '-' && c.date === today; };
const cidOf = no => recOf(no)?.cid ?? students.get(no)?.cid ?? '';
const loose = () => Object.values(server).filter(r => !r.cid && r.dev === dev).length + queue.filter(q => dayOf(new Date(q.at)) === today && !server[q.no] && !students.get(q.no)?.aid && !q.course).length;
const members = () => { const l = [...students.values()], c = cur(); if (!courses.length) return l; const m = l.filter(s => c ? cidOf(s.no) === c.id || s.cid === c.id || !recOf(s.no) && s.aid === c.id : s.cid || recOf(s.no)); return m.length ? m : l; };
let syncing = null, again = false;
function sync() { if (syncing) { again = true; return syncing; } return syncing = doSync().finally(() => { syncing = null; if (again) { again = false; sync().catch(() => {}); } }); }
async function doSync() {
  try {
    const send = queue.slice(0, 50), j = await call(send.length ? 'record' : 'sync', send.length ? { items: send } : {});
    for (const it of send) await box.del('queue', it.id);
    queue = queue.filter(q => !send.includes(q)); if (j.unknown?.length) toast(`명단에 없는 학번이라 기록하지 못했습니다: ${j.unknown.join(', ')}`);
    take(j); if (queue.length) again = true;
  } catch (e) { online = false; if (e.code === 'key') logout(); paint(); throw e; }
}
setInterval(() => { if (link && !document.hidden) sync().catch(() => {}); }, 60000);
addEventListener('online', () => link && sync().catch(() => {}));
addEventListener('hashchange', () => /^#c=/.test(location.hash) && location.reload());

// 오늘 기록 = 시트에 있는 것 + 아직 보내는 중인 것
function recOf(no) {
  if (server[no]) return server[no];
  const q = queue.find(q => q.no === no && dayOf(new Date(q.at)) === today); return q && { time: timeOf(new Date(q.at)), sec: timeOf(new Date(q.at)) + ':' + two(new Date(q.at).getSeconds()), status: judge(timeOf(new Date(q.at)), no), pending: q.method === 'phone', cid: q.course && students.get(no)?.aid !== q.course && !students.get(no)?.aid ? q.course : students.get(no)?.aid || '' };
}
// 오늘의 출석 기준시각. 시트에서 8일치를 미리 받아 두어 인터넷이 끊겨도 쓴다.
const lim = (d = today) => cfg.late?.[d] || { t: ['16:00', '17:00', '16:00', '16:00', '16:00', '17:00', '16:00'][new Date(d + 'T00:00').getDay()], base: '', note: '' };
const judge = (t, no) => t > (students.get(no)?.late || !students.get(no)?.cid && cur()?.late || lim().t) ? '지각' : '출석';
async function record(no, method) {
  const old = recOf(no); if (old) return { old };
  const d = new Date(), it = { id: crypto.randomUUID(), no, method, at: d.getTime(), dev, course: cur()?.id || (unset() ? '-' : '') };
  await box.put('queue', it.id, it); queue.push(it); paint(); sync().catch(() => {});
  return { rec: { time: timeOf(d), status: judge(timeOf(d), no), pending: method === 'phone' } };
}

// ───────── 화면 도구
let toastT; function toast(m) { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 4500); }
function ask(t, b, y) { $('at').textContent = t; $('ab').textContent = b; $('ay').textContent = y; $('ask').showModal(); return new Promise(r => { $('ay').onclick = () => { r(true); $('ask').close(); }; $('an').onclick = () => $('ask').close(); $('ask').onclose = () => { if (!$('ask').open) r(false); }; }); }
document.querySelectorAll('.x').forEach(b => b.onclick = () => b.closest('dialog').close());
let audio; addEventListener('pointerdown', () => { try { audio ??= new AudioContext(); audio.resume(); } catch {} });
// 반응 진동: 누르면 짧게, 인증되면 길게, 실패하면 두 번. 진동 모터가 없는 기기에서는 아무 일도 하지 않는다
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
// 크롬은 화면을 연 뒤 첫 터치가 끝나기 전의 진동을 막는다. 그래서 첫 터치는 손을 뗄 때(click) 울린다
const TAP = 'button:not(:disabled),select,input[type=checkbox],label.ck'; let early = false;
addEventListener('pointerdown', e => { early = navigator.userActivation?.hasBeenActive ?? true; if (early && e.target.closest?.(TAP)) sound('tap'); }, true);
addEventListener('click', e => { if (!early && e.isTrusted && e.target.closest?.(TAP)) { early = true; sound('tap'); } }, true);
addEventListener('input', e => { if (e.target.matches?.('input:not([type=checkbox]):not([type=date]):not([type=time])')) sound('tap'); }, true); // 태블릿 자판으로 넣는 칸(로그인 PIN 등)
// ───────── 소리: 진동이 없는 태블릿도 많아 누를 때마다 짧게 소리를 낸다. [높이, 시작, 길이, 크기, 모양]
const SND = {
  tap: [[1500, 0, .045, .16, 'triangle']],
  ok: [[784, 0, .16, .34], [1047, .13, .18, .34], [1319, .27, .34, .34]], // 출결 등록: 올라가는 세 음
  late: [[1047, 0, .2, .34], [784, .18, .36, .34]], // 지각으로 등록: 내려가는 두 음
  again: [[660, 0, .13, .3], [660, .2, .13, .3]], // 이미 출결함: 같은 음 두 번
  no: [[233, 0, .22, .2, 'square'], [175, .27, .42, .2, 'square']], // 등록되지 않은 얼굴: 낮은 두 음
  err: [[311, 0, .2, .16, 'square']], // 번호가 틀림
  step: [[880, 0, .2, .3]]
};
const wake = () => { try { audio ??= new AudioContext(); return audio.state === 'running' ? Promise.resolve() : audio.resume(); } catch { return Promise.reject(); } };
function sound(n) {
  buzz({ no: [120, 80, 120], again: [40, 90, 40], ok: 90, late: 90 }[n] || 40); if (navigator.userActivation?.hasBeenActive === false && !audio) return; const at = Date.now();
  wake().then(() => { if (Date.now() - at > 600) return; for (const [hz, s, d, v, w] of SND[n]) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + s + .005; o.type = w || 'sine'; o.frequency.value = hz; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + d + .03); } }, () => {});
}
let sayT = 0; function speak(m, late = 0) { clearTimeout(sayT); try { speechSynthesis.cancel(); } catch {} sayT = setTimeout(() => { try { const u = new SpeechSynthesisUtterance(m); u.lang = 'ko-KR'; u.rate = 1.1; speechSynthesis.speak(u); } catch {} }, late); }
/** 기다리는 동안 문구 뒤의 점이 . .. ... 으로 바뀐다. 다른 문구로 바뀌거나 창이 닫히면 저절로 멈춘다 */
function waiting(el, t) { el.innerHTML = `${esc(t)}<span class="wd" aria-hidden="true">.</span>`; const d = el.lastChild; let n = 1; const id = setInterval(() => { if (!d.isConnected || !d.offsetParent) return clearInterval(id); n = n % 3 + 1; d.textContent = '.'.repeat(n); }, 420); }
function paint() {
  $('school').innerHTML = `${esc(cfg.school)} <span class="ver">(${VER})</span>`; const mb = members(), n = mb.length, k = mb.filter(s => { const r = recOf(s.no); return r && !OUT.includes(r.status); }).length, lo = loaded && courses.length ? loose() : 0;
  $('cpin').hidden = !loaded; $('cpin').className = cur() ? 'set' : ''; $('cpin').innerHTML = `<span>수업명 : <b>${cur() ? `${esc(cur().title)}<wbr>(${esc(conf('course').t || cur().teachers.join('·'))}선생님)` : unset() ? '미지정' : '미확인'}</b></span><small>${cur() ? '눌러서 바꾸기' : unset() ? '수업을 선택하지 않은 상태로 출결을 관리합니다. 눌러서 바꾸기' : `눌러서 선생님 PIN 입력${lo ? ` · 미확인 출결 ${lo}건` : ''}`}</small>`;
  $('count').textContent = loaded ? `오늘 출석명단 ${k}/${n}명` : '';
  $('net').innerHTML = (online === false ? '<i class="dot no"></i>' : online ? '<i class="dot"></i>' : '') + (queue.length ? `출결DB로 보내는 중 ${queue.length}건` : online === false ? '출결DB 연결 끊김' : online ? '출결DB 연결됨' : ''); $('net').className = online === false ? 'off' : 'mute';
  if (admin) draw(); wheel(); ready();
}
// 시계: 바뀐 숫자만 살짝 밀려 올라가며 바뀐다
let shown = ''; function flip(t) {
  const c = $('clock'); if (t === shown) return; if (c.children.length !== t.length) { c.innerHTML = [...t].map(x => `<span class="${x === ':' ? 'co' : 'dg'}" aria-hidden="true"><b>${x}</b></span>`).join(''); c.setAttribute('role', 'img'); }
  else [...t].forEach((x, i) => { if (x !== shown[i]) c.children[i].innerHTML = document.hidden ? `<b>${x}</b>` : `<i>${shown[i]}</i><b class="in">${x}</b>`; });
  if (t.slice(0, 5) !== shown.slice(0, 5)) c.setAttribute('aria-label', t.slice(0, 5)); shown = t;
}
function tick() { const d = new Date(); flip(`${timeOf(d)}:${two(d.getSeconds())}`); $('date').textContent = d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }) + ` · ${lim().t}까지 출석`; if (dayOf(d) !== today) { today = dayOf(d); server = {}; if (link) sync().catch(() => {}); paint(); } if (admin && Date.now() - touched > 300000 && !$('enroll').open) leave(); }
let touched = Date.now(); addEventListener('pointerdown', () => touched = Date.now(), true); addEventListener('input', () => touched = Date.now(), true);

// ───────── 출결 원통: 위에서 아래로 시간순. 아래로 쓸면 원통이 돌며 앞서 온 학생이 내려온다.
// 맨 위는 가장 먼저 온 학생, 맨 아래는 가장 최근 학생에서 멈춘다.
const drum = $('drum'); let drumKey = '', spun = 0, rows = 0, pos = 0, gliding = 0;
const rowH = () => parseFloat(getComputedStyle(drum).getPropertyValue('--r')) || 76, last = () => Math.max(0, (rows - 1) * rowH()), clamp = y => Math.max(0, Math.min(last(), y));
function wheel() {
  const l = [...students.values()].map(s => [s, recOf(s.no)]).filter(([s, r]) => !cur() || r?.cid === cur().id || r?.dev === dev || queue.some(q => q.no === s.no)).filter(([, r]) => r?.time && !OUT.includes(r.status)).sort((a, b) => ((a[1].sec || a[1].time) + a[0].no).localeCompare((b[1].sec || b[1].time) + b[0].no)), key = JSON.stringify(l.map(([s, r]) => [s.no, s.name, r.time, r.status, r.pending]));
  if (key === drumKey) return; const first = !drumKey, more = l.length > rows; drumKey = key; rows = l.length; $('none').hidden = rows > 0;
  drum.innerHTML = l.map(([s, r]) => `<div role="listitem" class="${r.pending ? 'temp' : r.status === '지각' ? 'late' : ''}"><span class="t">(${esc(r.time)})</span><span>${esc(s.name)}</span>${r.pending ? '<em>임시</em>' : r.status !== '출석' ? `<em>${esc(r.status)}</em>` : ''}</div>`).join('');
  if (!grab) pos = clamp(pos); turn(); if (first) { pos = last(); turn(); } else if (!grab && (more || !spun)) glide(last(), 350);
}
let notch = 0;
function turn() { // 줄마다 원통 표면의 각도를 계산해 기울인다
  const H = drum.clientHeight, R = H * .5, h = rowH(); if (!H) return; const k = Math.round(clamp(pos) / h); if (k !== notch) { notch = k; if (grab || Date.now() - spun < 2500) buzz(12); } // 손으로 돌릴 때 이름마다 톡
  for (let i = 0; i < drum.children.length; i++) {
    const t = (i * h - pos) / R, s = drum.children[i].style; if (Math.abs(t) > 1.5) { s.visibility = 'hidden'; continue; }
    s.visibility = 'visible'; s.transform = `translateY(${H / 2 - h / 2 + Math.sin(t) * R}px) scale(${.72 + .28 * Math.cos(t)}) rotateX(${-t * 57.3}deg)`; s.opacity = Math.max(.12, Math.cos(t));
  }
}
function glide(to, tau) { // 처음엔 빠르고 끝으로 갈수록 느려지며 이름 한가운데서 멈춘다
  cancelAnimationFrame(gliding); to = clamp(Math.round(to / rowH()) * rowH()); const from = pos, t0 = performance.now(); if (matchMedia('(prefers-reduced-motion:reduce)').matches) { pos = to; return turn(); }
  const step = now => { const left = (to - from) * Math.exp(-Math.max(0, now - t0) / tau); if (Math.abs(left) < .6) { pos = to; return turn(); } pos = to - left; turn(); gliding = requestAnimationFrame(step); }; gliding = requestAnimationFrame(step);
}
// 양 끝을 넘겨 끌면 고무줄처럼 갈수록 뻑뻑하게 늘어나고, 놓으면 살짝 출렁이며 제자리로 돌아온다
function stretch(y) { const e = clamp(y), over = Math.abs(y - e), M = drum.clientHeight * .42; return over ? e + Math.sign(y - e) * M * (1 - 1 / (over * .6 / M + 1)) : y; }
function spring(to) { cancelAnimationFrame(gliding); const d = pos - to, t0 = performance.now(); if (matchMedia('(prefers-reduced-motion:reduce)').matches) { pos = to; return turn(); } const step = now => { const t = Math.max(0, now - t0) / 1000; if (t > .95) { pos = to; return turn(); } pos = to + d * Math.exp(-6.5 * t) * Math.cos(11 * t); turn(); gliding = requestAnimationFrame(step); }; gliding = requestAnimationFrame(step); }
const FAST = .75; // 손을 뗀 뒤 최고 속도(px/ms). 1초에 이름 10개쯤
let grab = null;
drum.onpointerdown = e => { cancelAnimationFrame(gliding); drum.setPointerCapture(e.pointerId); grab = { y: e.clientY, pos, v: 0, ly: e.clientY, lt: e.timeStamp }; spun = Date.now(); };
drum.onpointermove = e => { if (!grab) return; const dt = e.timeStamp - grab.lt; if (dt > 0) { grab.v = grab.v * .6 + (grab.ly - e.clientY) / dt * .4; grab.ly = e.clientY; grab.lt = e.timeStamp; } pos = stretch(grab.pos + grab.y - e.clientY); turn(); spun = Date.now(); };
drum.onpointerup = drum.onpointercancel = e => { if (!grab) return; const v = e.timeStamp - grab.lt > 90 ? 0 : Math.max(-FAST, Math.min(FAST, grab.v)); grab = null; spun = Date.now(); if (pos !== clamp(pos)) return spring(clamp(pos)); glide(pos + v * 1100, Math.abs(v) > .1 ? 1100 : 160); };
drum.addEventListener('wheel', e => { e.preventDefault(); spun = Date.now(); glide(pos + Math.sign(e.deltaY) * rowH(), 160); }, { passive: false });
drum.onkeydown = e => { const k = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (k) { e.preventDefault(); spun = Date.now(); glide(pos + k * rowH(), 160); } };
setInterval(() => { if (spun && !grab && Date.now() - spun > 8000) { spun = 0; glide(last(), 350); } }, 1000); // 손을 떼고 8초 뒤 가장 최근 학생으로
new ResizeObserver(turn).observe(drum);

// ───────── 얼굴 인식
let engine = false;
async function loadEngine() {
  try { await faceapi.tf.setBackend('webgl'); } catch { await faceapi.tf.setBackend('cpu'); } await faceapi.tf.ready();
  await Promise.all(['tinyFaceDetector', 'faceLandmark68Net', 'faceRecognitionNet'].map(n => faceapi.nets[n].loadFromUri('models')));
  const c = document.createElement('canvas'); c.width = c.height = 160; c.getContext('2d').fillRect(0, 0, 160, 160);
  await faceapi.detectAllFaces(c, new faceapi.TinyFaceDetectorOptions({ inputSize: 320 })); await faceapi.nets.faceRecognitionNet.computeFaceDescriptor(c); engine = true;
}
// 가장 가까운(큰) 얼굴 하나만 계산한다
async function readFace(v) {
  if (v.readyState < 2 || !v.videoWidth) return null;
  const all = await faceapi.detectAllFaces(v, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: .5 })); if (!all.length) return null;
  const big = all.sort((a, b) => b.box.area - a.box.area)[0], b = big.box, near = b.height > v.videoHeight * .24, out = { n: all.length, near, score: big.score, box: b };
  if (!near) return out;
  const [crop] = await faceapi.extractFaces(v, [b]), lm = (await faceapi.nets.faceLandmark68Net.detectLandmarks(crop)).shiftBy(Math.max(0, b.x), Math.max(0, b.y));
  const [flat] = await faceapi.extractFaces(v, [lm.align(null, { useDlibAlignment: true })]);
  out.desc = await faceapi.nets.faceRecognitionNet.computeFaceDescriptor(flat); return out;
}
const dist = (a, b) => { let s = 0; for (let i = 0; i < 128; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s); };
const hasFace = no => faces.has(no) && faces.get(no).name === students.get(no)?.name; // 학번이 다른 학생에게 넘어가면 쓰지 않는다
function rank(desc, except) { return [...faces.keys()].filter(no => no !== except && hasFace(no)).map(no => { const d = faces.get(no).d.map(x => dist(x, desc)).sort((a, b) => a - b); return [no, (d[0] + (d[1] ?? d[0])) / 2]; }).sort((a, b) => a[1] - b[1]); }
function match(desc) { const r = rank(desc); return r[0] && r[0][1] <= cfg.strict && (!r[1] || r[1][1] - r[0][1] >= .05) ? r[0][0] : null; }

// ───────── 카메라와 인증 반복
let stream = null, running = false, hold = 0, admin = false;
async function openCam() {
  if (stream?.active) return true;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } }); $('cam').srcObject = stream; await $('cam').play().catch(() => {});
    stream.getVideoTracks()[0].onended = () => { stream = null; running = false; ready(); }; return true;
  } catch (e) { const m = e?.name === 'NotFoundError' ? '카메라를 찾지 못했습니다.' : e?.name === 'NotReadableError' ? '다른 앱이 카메라를 쓰고 있습니다. 그 앱을 닫고 다시 눌러 주세요.' : '카메라 권한이 필요합니다. 주소창 왼쪽 아이콘 → 권한에서 카메라를 허용한 뒤 다시 눌러 주세요.'; $('smsg').textContent = m; if (admin) toast(m); return false; }
}
const awake = async () => { try { await navigator.wakeLock?.request('screen'); } catch {} }; document.addEventListener('visibilitychange', () => { if (!document.hidden && running) awake(); });
function say(s, m, sub = '') { $('kiosk').dataset.s = s; $('msg').textContent = m; $('sub').textContent = sub; }
const idle = () => { frame(null); say('idle', '화면을 바라봐 주세요', '얼굴을 네모 안에 맞추면 자동으로 인증됩니다.'); };
function frame(b) { // 얼굴을 따라다니는 네모 (영상은 화면에 꽉 차게 잘리고 좌우가 뒤집혀 있다)
  const x = $('box').style, v = $('cam'); if (!b) return x.cssText = '';
  const W = $('stage').clientWidth, H = $('stage').clientHeight, k = Math.max(W / v.videoWidth, H / v.videoHeight), ox = (W - v.videoWidth * k) / 2, oy = (H - v.videoHeight * k) / 2;
  x.left = W - (ox + (b.x + b.width / 2) * k) + 'px'; x.top = oy + (b.y + b.height * .46) * k + 'px'; x.width = b.width * k * 1.2 + 'px'; x.height = b.height * k * 1.3 + 'px';
}
function shot(size, b) { const v = $('cam'); if (!stream?.active || !v.videoWidth) return ''; const c = document.createElement('canvas'), s = b ? Math.max(b.width, b.height) * 1.35 : 0; c.width = size; c.height = b ? size : Math.round(size * v.videoHeight / v.videoWidth); b ? c.getContext('2d').drawImage(v, b.x + b.width / 2 - s / 2, b.y + b.height / 2 - s / 2, s, s, 0, 0, size, size) : c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .75); }
async function result(s, name, m, time, pic, voice) { say(s, m); $('face').hidden = !pic; $('card').classList.toggle('nopic', !pic); if (pic) $('face').src = pic; $('cname').textContent = name; $('cmsg').textContent = m; $('ctime').textContent = time; $('card').hidden = false; if (voice) speak(voice, 620); await wait(2600); $('card').hidden = true; $('face').removeAttribute('src'); idle(); }

async function loop() {
  let cand = null, hits = 0, miss = 0, gone = 0, done = null, warned = false;
  while (running) {
    await wait(90); if (hold || document.hidden) { cand = done = null; hits = miss = 0; continue; }
    let f; try { f = await readFace($('cam')); } catch (e) { console.warn(e); await wait(800); continue; } if (!running || hold) continue;
    if (!f) { if (++gone === 5) { done = cand = null; hits = miss = 0; warned = false; idle(); } continue; }
    gone = 0; frame(f.box);
    if (!f.near) { cand = null; hits = 0; if (!done) say('idle', '조금 더 가까이 와 주세요'); continue; }
    const no = match(f.desc); if (no && no === done) continue;
    if (!no) { cand = null; hits = 0; if (++miss === 12 && vkey && Date.now() - pulled > 60000) { say('idle', '등록된 얼굴을 찾고 있습니다'); if (await vaultPull()) { miss = 0; continue; } } if (miss >= 12) { done = null; say('bad', '얼굴이 등록되지 않았거나 기기가 변경되어 안면인식정보가 없습니다', '핸드폰 출석을 해 주기 바랍니다. 마스크나 모자를 썼다면 벗고 다시 봐 주세요.'); if (!warned) { warned = true; sound('no'); speak('안면인식정보가 없습니다. 핸드폰 출석을 해 주기 바랍니다.', 750); } } else if (!done) say('idle', '얼굴을 확인하고 있습니다'); continue; }
    hits = no === cand ? hits + 1 : 1; cand = no; if (hits < 3) { if (miss < 12) say('idle', '얼굴을 확인하고 있습니다'); continue; }
    miss = 0; const pic = shot(240, f.box), name = students.get(no).name;
    try {
      const { rec, old } = await record(no, 'face');
      if (rec) { sound(rec.status === '지각' ? 'late' : 'ok'); await result(rec.status === '지각' ? 'late' : 'ok', name, rec.status === '지각' ? '지각으로 기록되었습니다' : '출석 인증되었습니다', rec.time, pic, rec.status === '지각' ? '지각입니다.' : '인증되었습니다.'); }
      else { sound('again'); await result(old.pending ? 'temp' : 'ok', name, old.pending ? '임시 출결 상태입니다. 선생님 확인을 기다려 주세요' : `오늘은 이미 ${old.status} 처리되었습니다`, old.time || '', pic, '이미 출결하셨습니다.'); }
      done = no;
    } catch (e) { console.warn(e); say('bad', '기록하지 못했습니다', '태블릿 저장 공간을 확인해 주세요.'); await wait(3000); }
    cand = null; hits = 0;
  }
}
let engineErr = '';
function ready() {
  $('start').hidden = running; $('box').hidden = !running; if (running) return;
  $('link').hidden = !!link && loaded; const ok = link && loaded && engine; // 바로 넘어갈 화면에서는 단추를 보여 주지 않는다. PIN 창이 떠 있거나 카메라를 켜는 중, 인식 기능을 불러오는 처음 8초
  const soon = opening || $('pad').open || !asked || (!engine && !engineErr && performance.now() < 8000); $('go').hidden = !ok || soon; $('go2').hidden = !(link && loaded) || soon;
  if (engineErr) $('smsg').textContent = engineErr; else if (link && loaded) $('smsg').textContent = engine ? soon ? '출결 화면을 준비하고 있습니다.' : camErr || '버튼을 누르면 카메라가 켜지고 출결이 시작됩니다.' : '얼굴 인식 기능을 불러오는 중입니다. 처음 한 번은 시간이 걸립니다.';
}
let opening = false, camErr = '';
setTimeout(() => ready(), 8200);
async function begin() { if (opening) return; opening = true; camErr = ''; ready(); const ok = await openCam(); opening = false; if (!ok || running) { if (!running) { camErr = $('smsg').textContent; ready(); } return; } running = true; awake(); ready(); idle(); loop(); }
// 크롬은 화면을 한 번 만져야만 전체 화면을 허락한다. 태블릿에서는 인증 화면을 처음 만질 때 주소창을 숨긴다. (홈 화면 앱으로 열면 처음부터 전체 화면)
const asApp = () => ['fullscreen', 'standalone'].some(m => matchMedia(`(display-mode:${m})`).matches), wide = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); };
addEventListener('click', () => { if (matchMedia('(pointer:coarse)').matches && !admin && !asApp()) wide(); });
let inst = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; document.querySelectorAll('.inst').forEach(b => b.hidden = false); });
addEventListener('appinstalled', () => { inst = null; document.querySelectorAll('.inst').forEach(b => b.hidden = true); toast('설치했습니다. 홈 화면의 ‘안면출결’ 아이콘으로 열면 앱처럼 전체 화면으로 나옵니다.'); });
document.querySelectorAll('.inst').forEach(b => b.onclick = async () => { if (!inst) return; const e = inst; inst = null; e.prompt(); await e.userChoice.catch(() => {}); document.querySelectorAll('.inst').forEach(x => x.hidden = true); });
$('go').onclick = () => { if (matchMedia('(pointer:coarse)').matches) wide(); begin(); };

// ───────── 숫자판
const pad = { mode: '', v: '', no: null, fail: 0, until: 0 };
$('keys').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, '전체삭제', 0, '지우기'].map(k => `<button data-k="${k}"${typeof k === 'string' ? ' style="font-size:18px"' : ''}>${k}</button>`).join('');
function openPad(mode, boot) { Object.assign(pad, { mode, v: '', no: null }); hold++; $('padtitle').textContent = { phone: '핸드폰 번호로 임시 출결', course: '선생님 PIN', pin: '선생님 PIN' }[mode]; $('padmsg').textContent = { phone: '본인 번호의 010 다음 8자리를 눌러 주세요.', course: cur() ? `지금 수업명 : ${cur().title}\n다른 수업이면 선생님 PIN을 입력해 주세요.` : '수업 정보를 가져오기 위해 선생님 PIN을 입력해 주세요.', pin: '선생님 PIN을 입력해 주세요.' }[mode]; clearTimeout(padT); if (mode === 'course') padT = setTimeout(() => pad.mode === 'course' && $('pad').open && $('pad').close(), 60000); $('padin').hidden = false; $('who').hidden = true; $('padno').textContent = mode === 'course' ? boot ? '넘어가기' : '닫기' : '취소'; $('padyes').hidden = mode === 'phone'; $('padyes').disabled = false; $('padyes').textContent = '확인'; show(); $('pad').showModal(); }
let padT = 0; $('pad').onclose = () => { if (pad.mode === 'course') autoGo(); ready(); hold = Math.max(0, hold - 1); pad.v = ''; };
function show() { const v = pad.v.padEnd(8, '_'); $('disp').textContent = pad.mode === 'phone' ? `010-${v.slice(0, 4)}-${v.slice(4)}` : '●'.repeat(pad.v.length) || '\u00a0'; }
function press(k) { if ($('padin').hidden) return; pad.v = k === '지우기' ? pad.v.slice(0, -1) : k === '전체삭제' ? '' : pad.v.length < 8 ? pad.v + k : pad.v; show(); if (pad.mode === 'phone' && pad.v.length === 8) find(); }
$('keys').onclick = e => e.target.dataset.k && press(e.target.dataset.k); $('pad').addEventListener('keydown', e => { if (/^\d$/.test(e.key)) press(e.key); if (e.key === 'Backspace') press('지우기'); });
function blocked() { const s = Math.ceil((pad.until - Date.now()) / 1000); if (s <= 0) return false; pad.v = ''; show(); $('padmsg').textContent = `여러 번 틀렸습니다. ${s}초 뒤에 다시 해 주세요.`; return true; }
const mask = n => n.length < 3 ? n[0] + '*' : n[0] + '*'.repeat(n.length - 2) + n.at(-1);
function find() {
  if (blocked()) return; const hit = [...students.values()].filter(s => s.phone === '010' + pad.v);
  if (hit.length !== 1) { sound('err'); pad.v = ''; show(); $('padmsg').textContent = hit.length ? '두 학생이 같은 번호로 등록되어 있습니다. 선생님께 말씀드려 주세요.' : '등록되지 않은 번호입니다. 다시 눌러 주세요.'; if (++pad.fail >= 5) { pad.fail = 0; pad.until = Date.now() + 30000; blocked(); } return; }
  pad.no = hit[0].no; $('padin').hidden = true; $('who').hidden = false; $('who').textContent = `${mask(hit[0].name)}${hit[0].cls ? ' · ' + hit[0].cls : ''}`; $('padmsg').textContent = '본인이 맞나요?' + (stream?.active ? ' 선생님 확인용 사진 1장이 저장됩니다.' : ''); $('padno').textContent = '아니에요'; $('padyes').textContent = '네, 저예요'; $('padyes').hidden = false;
}
$('padno').onclick = () => $('pad').close();
let pin = '';
$('padyes').onclick = async () => {
  $('padyes').disabled = true;
  try {
    if (pad.mode === 'phone') {
      const no = pad.no, pic = shot(480); pad.fail = 0; const { rec, old } = await record(no, 'phone'); if (rec && pic) await lockPut('photos', today + '_' + no, pic).catch(console.warn);
      hold++; $('pad').close(); sound(rec ? rec.status === '지각' ? 'late' : 'ok' : 'again'); const need = !hasFace(no), get = need ? vaultPull(0, no) : null;
      await result(old && !old.pending ? 'ok' : 'temp', students.get(no)?.name ?? '', rec ? `임시 ${rec.status}으로 등록되었습니다` : old.pending ? '오늘은 이미 임시 출결로 등록되어 있습니다' : `오늘은 이미 ${old.status} 처리되었습니다`, (rec || old).time || '', pic, rec ? '임시 출결로 등록되었습니다.' : '이미 출결하셨습니다.');
      // 이 태블릿에 얼굴이 없던 학생: 보관함에 있으면 그 학생 얼굴만 내려받아 다음부터 얼굴로 출석하게 한다
      if (need) { await Promise.race([get, wait(6000)]); const y = hasFace(no); await result(y ? 'ok' : 'temp', students.get(no)?.name ?? '', y ? '얼굴 정보를 불러왔습니다. 다음부터는 얼굴로 출석할 수 있습니다' : '저장된 얼굴이 없습니다. 선생님께 얼굴 등록을 말씀해 주세요', '', '', y ? '다음부터는 얼굴로 출석할 수 있습니다.' : ''); }
      hold = Math.max(0, hold - 1);
    } else if (pad.mode === 'course') { const p = pad.v; waiting($('padmsg'), '접속 중입니다'); const j = await call('courses', { pin: p }); await pickCourse(p, j);
    } else { const p = pad.v; waiting($('padmsg'), '접속 중입니다'); const j = await call('pin', { pin: p }); pin = p; me = { role: j.role || 'admin', name: j.name || '', v: !!j.role }; $('pad').close(); enter(); if (me.role !== 'guest') linkMine(p); }
  } catch (e) { pad.v = ''; show(); $('padmsg').textContent = why(e); sound('err'); } finally { $('padyes').disabled = false; }
};
$('byphone').onclick = () => loaded ? openPad('phone') : toast('아직 학생 명단을 불러오지 못했습니다.'); $('teacher').onclick = $('go2').onclick = () => openPad('pin');

// 선생님 PIN으로 오늘 수업하는 강좌를 찾아 이 태블릿에 연결한다. 이미 ‘미확인’으로 쌓인 기록이 있으면 함께 넣을지 묻는다
$('cpin').onclick = () => openPad('course');
// 실행하면 가장 먼저 선생님 PIN을 묻는다. 건너뛰면 미확인 수업으로 출결을 받는다
function askCourse() { if (asked || !link || !loaded || admin) return; asked = true; openPad('course', true); ready(); }
// PIN을 넣거나 건너뛰면 [출결 시작]을 따로 누르지 않아도 바로 카메라를 켠다
function autoGo() { if (engine && loaded && !running && !admin) begin(); }
const closed = d => new Promise(r => d.addEventListener('close', r, { once: true }));
// PIN을 이미 넣은 선생님(로그인, 선생님 메뉴)은 다시 묻지 않고 본인의 오늘 수업에 바로 연결한다. 다른 수업이 연결되어 있으면 건드리지 않는다
async function linkMine(p, pick) { if (cur()) return true; try { const j = await call('courses', { pin: p }), M = own(j), L = M.filter(k => k.on); if (L.length) await joinCourse(p, L); else if (pick && M.length) await joinCourse(p, M, NOPLAN); else return false; return pick ? true : !!cur(); } catch (e) { console.warn(e); return false; } }
const NOPLAN = '현재 계획된 수업이 없습니다. 수업을 직접 선택해 주세요.';
// 본인 강좌(관리자는 본인 강좌가 없으면 전체). 오늘 수업일인 것, 기간이 가까운 것, 나머지 순서로 늘어놓는다
const own = j => { const M = j.courses.map(k => ({ ...k, on: k.days.some(d => d.d === today) })), mine = M.filter(k => j.name && k.teachers.includes(j.name)), far = k => k.on ? -1 : k.from <= today && today <= k.to ? 0 : Math.min(Math.abs(Date.parse(k.from) - Date.parse(today)), Math.abs(Date.parse(k.to) - Date.parse(today))); return (j.role === 'admin' && !mine.length ? M : mine).sort((a, b) => far(a) - far(b)); };
async function pickCourse(p, j) {
  const M = own(j), T = M.filter(k => k.on);
  if (!M.length && !cur()) { pad.v = ''; show(); $('padmsg').textContent = `${j.name ? j.name + ' 선생님의 ' : ''}등록된 수업이 없습니다. [선생님 메뉴] → [강좌·서류]에서 만들거나 넘어가 주세요.`; return; }
  // 이미 수업이 연결되어 있는데 다시 눌렀다면 바꾸려는 것이므로 모두 보여 준다
  const change = !!cur(); $('pad').close(); return change ? joinCourse(p, M, '바꿀 수업을 선택해 주세요.') : T.length ? joinCourse(p, T) : joinCourse(p, M, NOPLAN);
}
async function joinCourse(p, L, ment = '') { // ment가 있으면 수업이 하나뿐이어도 직접 고르게 한다
  hold++; const was = cur(); try {
    const k = L.length === 1 && !ment ? L[0] : await choose(L, ment); if (!k) return; if (k.none) { keep('course', { id: '-', date: today }); if (queue.length) await sync().catch(() => {}); paint(); const l = was ? recsOf(was.id) : []; if (l.length) await moveRecs(p, null, l, was); toast('미지정으로 출결을 받습니다. 다른 선생님이 [미지정 출결]에서 가져갈 수 있습니다.'); return; } keep('course', { id: k.id, date: today }); toast('수업을 연결하고 있습니다.'); const mate = await whoTeaches(p, k); if (queue.length) await sync().catch(() => {}); paint();
    const from = was && was.id !== k.id ? was : null, l = from ? recsOf(from.id) : []; if (l.length) await moveRecs(p, k, l, from); const n = recsOf(''); if (n.length) await moveRecs(p, k, n, null);
    toast(`‘${k.title}’ 수업으로 출결을 받습니다.${mate && k.teachers.length > 1 ? ` 오늘 수업: ${mate} 선생님` : ''}`);
  } catch (e) { toast(why(e)); } finally { hold = Math.max(0, hold - 1); paint(); }
}
// PIN의 주인이 오늘 이 수업을 한 선생님으로 남는다. 다른 선생님 담당일이면 누가 하는지 묻는다
async function whoTeaches(p, k) {
  try { const b = { pin: p, dev, id: k.id }; let j = await call('taught', b); if (j.ask) { const yes = await ask(`오늘은 ${j.ask} 선생님 담당일입니다`, `‘${k.title}’ 수업을 대신 하시면 [제가 수업합니다]를 눌러 주세요. 오늘 담당이 바뀌고 출석부와 출강표에도 반영됩니다. ${j.ask} 선생님 수업이면 [취소]를 누르세요.`, '제가 수업합니다'); j = await call('taught', { ...b, sure: yes }); } if (j.who) keep('course', { id: k.id, date: today, t: j.who }); return j.who || ''; } catch (e) { console.warn(e); return ''; }
}
// 이 태블릿이 오늘 그 수업(빈 값이면 미확인)으로 받은 출결
const recsOf = cid => Object.entries(server).filter(([, r]) => (r.cid || '') === cid && r.dev === dev).map(([no, r]) => ({ no, ...r })).sort((a, b) => (a.sec || a.time || '').localeCompare(b.sec || b.time || ''));
/** 수업을 바꾸면 앞 수업으로 받은 학생을 보여 주고, 함께 옮길 학생을 고르게 한다. 앞뒤로 이어지는 다른 수업일 수도 있으므로 처음에는 아무도 고르지 않는다. 미확인 출결은 모두 고른 채로 보여 준다 */
function moveRecs(p, k, L, from) {
  const inn = no => !k || !!k.roster?.includes(no); $('mvt').textContent = from ? '함께 옮길 학생을 선택해 주세요' : '미확인 출결을 옮길까요?'; $('mvx').textContent = `${from ? `오늘 ‘${from.title}’ 수업으로` : '오늘 수업을 고르지 않고'} 출결한 학생입니다. 고른 학생의 출결을 ${k ? `‘${k.title}’ 수업으로 옮깁니다.` : '미지정으로 돌립니다. 다른 선생님이 가져갈 수 있습니다.'}`; $('mvm').textContent = '';
  $('mvl').innerHTML = L.map(r => `<label><input type="checkbox" value="${esc(r.no)}"${from && k ? '' : ' checked'}><span>${esc(students.get(r.no)?.name || r.no)}<br><span class="mute" style="font-size:14px">${esc(r.time)} ${esc(r.status)}${inn(r.no) ? '' : ' · 수강생 아님'}</span></span></label>`).join('');
  const box = () => [...$('mvl').querySelectorAll('input')], sel = () => box().filter(x => x.checked).map(x => x.value), tip = () => { const l = sel(), out = l.filter(n => !inn(n)).length; $('mvg').textContent = l.length ? `${l.length}명 옮기기` : '학생을 선택해 주세요'; $('mvg').disabled = !l.length; $('mvjl').hidden = !out; $('mvjt').textContent = `수강생이 아닌 ${out}명은 이 수업의 수강생으로도 추가`; };
  $('mvj').checked = true; $('mvl').onchange = tip; $('mva').onclick = () => { box().forEach(x => x.checked = true); tip(); }; $('mvn').onclick = () => { box().forEach(x => x.checked = false); tip(); }; tip(); $('mvd').showModal();
  return new Promise(done => { $('mvd').onclose = () => done(); $('mvc').onclick = () => $('mvd').close(); $('mvg').onclick = async () => { const nos = sel(); $('mvg').disabled = true; $('mvm').textContent = '옮기고 있습니다.'; try { const j = await call('looseSet', !k ? { pin: p, date: today, dev, course: from.id, nos, back: true } : { pin: p, date: today, dev, from: from?.id || '', course: k.id, nos, join: !$('mvjl').hidden && $('mvj').checked }); await sync().catch(() => {}); $('mvd').close(); toast(`${j.n}명의 출결을 ${k ? `‘${k.title}’ 수업으로 옮겼습니다.` : '미지정으로 돌렸습니다.'}`); } catch (e) { $('mvm').textContent = why(e); $('mvg').disabled = false; } }; });
}
const wk = k => k.week ? `${[...k.week].join('·')}요일 · ` : '', md = d => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;
function choose(L, ment) { $('cdt').textContent = ment || '어느 수업인가요?'; $('cdx').textContent = cur() ? '취소' : '넘어가기'; $('cl').innerHTML = L.map((k, i) => `<button data-c="${i}" style="min-height:64px;font-size:20px">${esc(k.title)}<br><small style="font-weight:400;font-size:15px;pointer-events:none">${k.on ? '오늘 수업 · ' : ''}${esc(wk(k))}${md(k.from)}~${md(k.to)} · ${esc(k.teachers.join(', '))}</small></button>`).join('') + (cur() ? '<button data-c="-" style="min-height:64px;font-size:20px;border-style:dashed">미지정<br><small style="font-weight:400;font-size:15px;pointer-events:none">수업을 선택하지 않은 상태로 출결을 관리합니다.</small></button>' : ''); $('cdlg').showModal(); return new Promise(r => { $('cl').onclick = e => { const i = e.target.dataset.c; if (i) { r(i === '-' ? { none: true } : L[i]); $('cdlg').close(); } }; $('cdlg').onclose = () => r(null); }); }

// ───────── 선생님 메뉴
let tab = 'face', me = { role: 'admin', name: '' }, dayF = null;
const api = { call: (a, b) => call(a, { pin, ...b }), why, toast, ask, students: () => [...students.values()], changed: () => sync().catch(() => {}), me: () => me.name };
function regist(first) { $('tabs').hidden = true; document.querySelectorAll('#admin>section').forEach(s => s.hidden = true); $('p-course').hidden = false; CourseUI.register($('p-course'), { ...api, done: (p, j) => { pin = p || pin; me = j; toast(`${j.name} 선생님으로 등록했습니다. 다음부터 본인 PIN으로 로그인하세요.`); enter(true); }, later: () => { me.later = true; enter(true); } }, first); }
function enter(on) { if (!on) hold++; admin = true; $('kiosk').hidden = true; $('admin').hidden = false; $('mename').textContent = me.role === 'guest' ? '미등록 선생님' : me.name ? `${me.name} 선생님` : ''; if (me.role === 'guest') return regist(); if (me.role === 'admin' && !me.name && !me.later && me.v) return regist(true); $('tabs').hidden = false; $('tstaff').hidden = $('tdevs').hidden = me.role !== 'admin' || !me.name; go('face'); vinfo(); sync().catch(() => {}).then(() => vkey ? vaultSync() : offerVault()).catch(() => {}); }
function leave() { if (!admin) return; admin = false; pin = ''; $('p-course').replaceChildren(); $('p-staff').replaceChildren(); $('p-cal').replaceChildren(); $('p-loose').replaceChildren(); $('p-devs').replaceChildren(); papers = null; $('pdfv').replaceChildren(); $('pdfv').hidden = $('docview').hidden = true; $('docview').srcdoc = ''; hold = Math.max(0, hold - 1); document.querySelectorAll('dialog[open]').forEach(d => d.close()); $('admin').hidden = true; $('kiosk').hidden = false; $('cam').play().catch(() => {}); ready(); if (running) idle(); }
$('back').onclick = leave; function go(t, o) { tab = t; document.querySelectorAll('#tabs button').forEach(b => { b.setAttribute('aria-selected', b.dataset.t === t); $('p-' + b.dataset.t).hidden = b.dataset.t !== t; }); if (t !== 'course') $('p-course').replaceChildren(); if (t !== 'staff') $('p-staff').replaceChildren(); if (t !== 'cal') $('p-cal').replaceChildren(); if (t !== 'loose') $('p-loose').replaceChildren(); if (t !== 'devs') $('p-devs').replaceChildren(); t === 'doc' ? openDoc() : t === 'course' ? CourseUI.mount($('p-course'), api, o) : t === 'staff' ? CourseUI.staff($('p-staff'), api) : t === 'cal' ? CourseUI.calendar($('p-cal'), api) : t === 'loose' ? CourseUI.loose($('p-loose'), api) : t === 'devs' ? CourseUI.devices($('p-devs'), api, { dev }) : draw(); } $('tabs').onclick = e => e.target.dataset.t && go(e.target.dataset.t);
async function draw() {
  if (tab === 'doc' || tab === 'cal' || tab === 'course' || tab === 'staff' || me.role === 'guest') return;
  if (tab === 'face') {
    const q = $('q').value.trim(), l = [...students.values()].filter(s => !q || s.no.includes(q) || s.name.includes(q));
    $('flist').innerHTML = l.map(s => { const y = hasFace(s.no); return `<article><div><b>${esc(s.name)}</b> <span class="mute">${esc(sno(s.no))}</span><br><span class="${y ? 'on' : 'off'}">${y ? '얼굴 등록됨' : '얼굴 미등록'}</span>${s.phone ? '' : ' · <span class="off">핸드폰 번호 없음</span>'}</div><button data-i="${esc(s.no)}">정보 수정</button><button data-f="${esc(s.no)}"${y ? '' : ' class="main"'}>${y ? '다시 등록' : '얼굴 등록'}</button>${y ? `<button class="bad" data-d="${esc(s.no)}">삭제</button>` : ''}</article>`; }).join('') || '<p class="mute">학생이 없습니다. 구글 시트의 ‘학생명단’에 학번, 이름, 핸드폰 번호를 넣은 뒤 ‘명단 새로 불러오기’를 눌러 주세요.</p>';
  } else {
    const q0 = lim(); $('dlim').textContent = `오늘 ${q0.t}까지 출석${q0.base && q0.base !== q0.t ? ` (기본 ${q0.base}${q0.note ? ' · ' + q0.note : ''})` : ''}`;
    dayC = CourseUI.dayPick($('dcs'), courses, dayF, me.name, v => { dayF = v; draw(); });
    const inF = s => CourseUI.inDay(dayC, courses, s, recOf(s.no), recOf(s.no)?.cid);
    const day = today, l = [...students.values()].filter(inF).map(s => [s, recOf(s.no)]), c = k => l.filter(([, r]) => r?.status === k).length, pend = l.filter(([, r]) => r?.pending); $('dsum').textContent = `출석 ${c('출석')} · 지각 ${c('지각')}${['조퇴', '인정결석', '공결', '결석'].filter(c).map(k => ` · ${k} ${c(k)}`).join('')} · 기록 없음 ${l.filter(([, r]) => !r).length}`; $('okall').hidden = !pend.length;
    const pics = new Map(await Promise.all(pend.map(async ([s]) => [s.no, await lockGet('photos', day + '_' + s.no).catch(() => null)]))); if (!admin || tab !== 'day') return;
    const ord = r => !r ? 2 : r.pending ? 0 : 1; l.sort((a, b) => ord(a[1]) - ord(b[1]) || (a[1]?.sec || '').localeCompare(b[1]?.sec || '')); // 임시 → 기록 있음 → 기록 없음
    $('dlist').innerHTML = l.map(([s, r]) => `<article>${pics.get(s.no) ? `<img src="${esc(pics.get(s.no))}" alt="임시 출결 때 찍힌 사진">` : ''}<div><b>${esc(s.name)}</b> <span class="mute">${esc(sno(s.no))}</span><br><span class="${!r ? 'mute' : r.status === '출석' && !r.pending ? 'on' : 'off'}">${r ? `${esc(r.time)} ${esc(r.status)}${r.pending ? ' (임시)' : ''}` : '기록 없음'}</span></div>${r?.pending ? `<div style="display:grid;gap:6px"><button class="main" data-y="${esc(s.no)}">본인 확인</button><button class="bad" data-n="${esc(s.no)}">기록 취소</button></div>` : r ? `<button data-e="${esc(s.no)}">정정</button>` : `<button data-a="${esc(s.no)}">등록</button>`}</article>`).join('');
  }
}
let dayC = 'today'; $('q').oninput = draw; $('reload').onclick = () => sync().then(() => toast('명단을 새로 불러왔습니다.'), e => toast(why(e)));
async function confirmTemp(nos, yes) { try { if (queue.length) await sync(); const day = today; take(await call(yes ? 'approve' : 'reject', { pin, date: day, nos })); for (const n of nos) await box.del('photos', day + '_' + n); toast(yes ? '확인했습니다. 시트에도 반영했습니다.' : '기록을 취소했습니다.'); } catch (e) { toast(why(e)); } }
$('dlist').onclick = async e => { const { y, n, e: ed, a } = e.target.dataset; if (ed) openEdit(ed); if (a) openEdit(null, a); if (y) { e.target.disabled = true; await confirmTemp([y], true); draw(); } if (n && await ask('임시 출결을 취소할까요?', `${students.get(n).name} 학생의 오늘 기록이 시트에서 지워집니다.`, '기록 취소')) confirmTemp([n], false); };
$('okall').onclick = async () => { const nos = [...students.keys()].filter(n => recOf(n)?.pending); if (await ask(`${nos.length}명을 모두 확인할까요?`, '사진을 보고 본인이 맞는지 확인한 뒤 눌러 주세요. 확인하면 사진은 지워집니다.', '모두 확인')) confirmTemp(nos, true); };
// 수업 서류: 시트의 출력 양식을 그대로 받아 보여 준다. 얼굴 정보에 닿지 못하도록 분리된 틀(sandbox) 안에서 연다.
let papers = null, docKind = 'a';
async function openDoc(kind = docKind, fresh) {
  docKind = kind; document.querySelectorAll('#docs [data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === kind)); const f = $('docview'), m = $('docmsg');
  if (!papers || fresh) { f.hidden = $('plans').hidden = $('pdfv').hidden = true; m.textContent = '구글 시트에서 불러오고 있습니다.'; try { if (queue.length) await sync(); const r = await call('papers', { pin }); if (!admin) return; papers = r; } catch (e) { m.textContent = why(e); return; } }
  if (tab !== 'doc') return; m.textContent = '';
  $('plans').hidden = docKind !== 'p'; $('pdfv').hidden = true; if (docKind === 'p') { f.hidden = true; return planFiles(); }
  f.srcdoc = papers.html.replace('/*VIEW*/', `VIEW='${docKind}';`); f.hidden = false;
}
$('docs').onclick = e => e.target.dataset.v && openDoc(e.target.dataset.v); $('docre').onclick = () => openDoc(docKind, true);

// 강의계획서: 선생님 드라이브에 비공개로 올리고, 볼 때마다 받아 온다. 이 기기에는 남기지 않는다.
function planFiles() { $('pfl').innerHTML = papers.files.map(x => `<article><div><b style="overflow-wrap:anywhere">${esc(x.name)}</b><br><span class="mute">${esc(x.at)}</span></div><button class="main" data-fo="${esc(x.id)}">${/\.(pdf|png|jpe?g)$/i.test(x.name) ? '보기' : '내려받기'}</button>${/\.(pdf|hwpx?|docx)$/i.test(x.name) ? `<button data-fs="${esc(x.id)}">강좌 만들기</button>` : ''}<button class="bad" data-fx="${esc(x.id)}">삭제</button></article>`).join('') || '<p class="mute">올린 강의계획서가 없습니다.</p>'; }
async function planUp(file) {
  const m = $('docmsg'); if (!file) return; if (!/\.(pdf|png|jpe?g|hwpx?|docx)$/i.test(file.name) || file.size > 10 * 1048576 || !file.size) return m.textContent = REASON.file;
  $('pfbtn').disabled = true; m.textContent = `‘${file.name}’을 올리고 있습니다. 창을 닫지 말고 기다려 주세요.`;
  try { const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(file); }); const j = await call('fileUp', { pin, name: file.name, data }); if (papers) { papers.files = j.files; planFiles(); } m.textContent = '올렸습니다.'; } catch (e) { m.textContent = why(e); }
  $('pfbtn').disabled = false; $('pfile').value = '';
}
$('pfbtn').onclick = () => $('pfile').click(); $('pfile').onchange = e => planUp(e.target.files[0]);
$('drop').ondragover = e => { e.preventDefault(); $('drop').classList.add('over'); }; $('drop').ondragleave = () => $('drop').classList.remove('over'); $('drop').ondrop = e => { e.preventDefault(); $('drop').classList.remove('over'); planUp(e.dataTransfer.files[0]); };
$('pfl').onclick = async e => {
  const { fo, fx, fs } = e.target.dataset, m = $('docmsg'), x = papers?.files.find(x => x.id === (fo || fx || fs)); if (!x) return;
  if (fs) { m.textContent = '불러오고 있습니다.'; try { const j = await call('fileGet', { pin, id: fs }); if (admin) go('course', { plan: { bytes: un64(j.data), name: x.name } }); } catch (err) { m.textContent = why(err); } return; }
  if (fx) { if (!await ask('강의계획서를 삭제할까요?', `‘${x.name}’을 목록에서 빼고 드라이브 휴지통으로 옮깁니다.`, '삭제')) return; try { papers.files = (await call('fileDel', { pin, id: fx })).files; planFiles(); m.textContent = '삭제했습니다.'; } catch (err) { m.textContent = why(err); } return; }
  m.textContent = '불러오고 있습니다.';
  try {
    const j = await call('fileGet', { pin, id: fo }), bytes = un64(j.data), v = $('pdfv'); if (!admin || docKind !== 'p') return;
    if (/\.pdf$/i.test(x.name)) {
      const lib = await import('./pdf.min.mjs'); lib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.mjs'; const doc = await lib.getDocument({ data: bytes, isEvalSupported: false }).promise; v.replaceChildren(); $('plans').hidden = true; v.hidden = false; m.textContent = `${x.name} · ${doc.numPages}쪽`;
      for (let i = 1; i <= Math.min(doc.numPages, 60) && admin && !v.hidden; i++) { const p = await doc.getPage(i), b = p.getViewport({ scale: 1 }), w = Math.min(v.clientWidth - 24, 1000), vp = p.getViewport({ scale: w / b.width * Math.min(devicePixelRatio, 2) }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.style.width = w + 'px'; v.append(c); await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; }
    } else if (/\.(png|jpe?g)$/i.test(x.name)) { const im = new Image(); im.src = `data:image/${/png$/i.test(x.name) ? 'png' : 'jpeg'};base64,${j.data}`; im.alt = x.name; v.replaceChildren(im); $('plans').hidden = true; v.hidden = false; m.textContent = x.name; }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' })); a.download = x.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); m.textContent = '내려받았습니다.'; }
  } catch (err) { console.warn(err); m.textContent = err?.code ? why(err) : '파일을 열지 못했습니다. PDF로 다시 저장해 올려 주세요.'; }
};
// PC처럼 잠깐 쓰는 기기: 연결 정보와 명단 사본을 지운다. 등록한 얼굴은 남긴다.
$('logout').onclick = async () => {
  if (queue.length) { try { await sync(); } catch {} if (queue.length) return toast('아직 보내지 못한 출결이 있습니다. 인터넷을 확인한 뒤 다시 해 주세요.'); }
  if (!await ask('이 기기에서 로그아웃할까요?', `다시 쓰려면 선생님 PIN으로 로그인해야 합니다.${faces.size ? ' 이 기기에 등록한 얼굴은 지워지지 않습니다.' : ''}`, '로그아웃')) return;
  localStorage.removeItem('fa-link'); localStorage.removeItem('fa-cache'); localStorage.removeItem('fa-salt'); await box.del('keys', 'vault').catch(() => {}); location.reload();
};

// 강사·기간 설정: 강사 이름을 고쳐도 배정한 수업일이 따라가도록 화면 안에서는 번호(id)로 잇는다
let pl = null; const WD = '일월화수목금토';
$('planbtn').onclick = async () => { if (!papers) await openDoc(docKind, true); if (!papers) return; let id = 0; const T = papers.teachers.map(n => ({ id: ++id, name: n })); pl = { next: id, T, D: papers.days.map(x => ({ d: x.d, h: x.h, t: T.find(t => t.name === x.t)?.id || 0 })) }; $('pf').value = papers.from; $('pt').value = papers.to; $('pnd').value = ''; $('plmsg').textContent = ''; planDraw(); $('plan').showModal(); };
function planDraw() {
  $('ptl').innerHTML = pl.T.map(t => `<div><input data-tn="${t.id}" value="${esc(t.name)}" maxlength="20" placeholder="강사 이름" aria-label="강사 이름"><button class="bad" data-tx="${t.id}">삭제</button></div>`).join('');
  pl.D.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0); const f = $('pf').value, t = $('pt').value;
  $('pdl').innerHTML = pl.D.map((x, i) => `<div class="${(f && x.d < f) || (t && x.d > t) ? 'out' : ''}"><span class="num">${x.d.slice(5, 7)}월 ${x.d.slice(8)}일 (${WD[new Date(x.d + 'T00:00').getDay()]})</span><select data-dt="${i}" aria-label="강사"><option value="0">강사 선택</option>${pl.T.map(k => `<option value="${k.id}"${k.id === x.t ? ' selected' : ''}>${esc(k.name || '(이름 없음)')}</option>`).join('')}</select><select data-dh="${i}" aria-label="시간수">${[...new Set([1, 2, 3, 4, x.h])].sort((a, b) => a - b).map(h => `<option value="${h}"${h === x.h ? ' selected' : ''}>${h}시간</option>`).join('')}</select><button class="bad" data-dx="${i}">삭제</button></div>`).join('') || '<p class="mute">수업일이 없습니다. 아래에서 날짜를 추가하세요.</p>'; planCount();
}
function planCount() { const f = $('pf').value, t = $('pt').value, l = pl.D.filter(x => (!f || x.d >= f) && (!t || x.d <= t)); $('pcnt').textContent = pl.T.map(k => { const m = l.filter(x => x.t === k.id); return `${k.name || '(이름 없음)'} ${m.length}일 ${m.reduce((a, x) => a + x.h, 0)}시간`; }).concat(l.some(x => !x.t) ? [`강사 미정 ${l.filter(x => !x.t).length}일`] : []).join(' · '); }
$('ptl').oninput = e => { const t = pl.T.find(t => t.id == e.target.dataset.tn); if (t) { t.name = e.target.value.trim(); document.querySelectorAll(`#pdl option[value="${t.id}"]`).forEach(o => { if (o.parentNode.dataset.dt) o.textContent = t.name || '(이름 없음)'; }); planCount(); } };
$('ptl').onclick = e => { const id = Number(e.target.dataset.tx); if (!id) return; pl.T = pl.T.filter(t => t.id !== id); pl.D.forEach(x => { if (x.t === id) x.t = 0; }); planDraw(); };
$('ptadd').onclick = () => { pl.T.push({ id: ++pl.next, name: '' }); planDraw(); $('ptl').querySelector('div:last-child input').focus(); };
$('pdl').onchange = e => { const { dt, dh } = e.target.dataset; if (dt) pl.D[dt].t = Number(e.target.value); if (dh) pl.D[dh].h = Number(e.target.value); planCount(); };
$('pdl').onclick = e => { const i = e.target.dataset.dx; if (i) { pl.D.splice(i, 1); planDraw(); } };
$('pdadd').onclick = () => { const d = $('pnd').value; if (!d) return $('plmsg').textContent = '추가할 날짜를 골라 주세요.'; pl.D.push({ d, h: papers.base || 3, t: pl.T.length === 1 ? pl.T[0].id : 0 }); $('plmsg').textContent = `${d}을 추가했습니다. 강사를 골라 주세요.`; planDraw(); const i = pl.D.findIndex(x => x.d === d), r = $('pdl').children[i]; if (r) $('pdl').scrollTop = r.offsetTop - $('pdl').offsetTop - 60; };
$('pf').onchange = $('pt').onchange = planDraw;
$('psave').onclick = async () => {
  const m = x => $('plmsg').textContent = x, from = $('pf').value, to = $('pt').value, N = pl.T.map(t => t.name); if (!from || !to || from > to) return m('시작일과 종료일을 확인해 주세요.'); if (!N.length || N.some(n => !n)) return m('강사 이름을 모두 넣어 주세요.'); if (new Set(N).size < N.length) return m('같은 강사 이름이 두 번 들어 있습니다.');
  if (pl.D.some((x, i) => pl.D.some((y, j) => j < i && x.d === y.d && x.t === y.t))) return m('같은 날짜에 같은 강사가 두 번 들어 있습니다. 하나를 삭제해 주세요.');
  $('psave').disabled = true; m('구글 시트에 저장하고 있습니다.');
  try { papers = await call('plan', { pin, from, to, teachers: N, days: pl.D.map(x => ({ d: x.d, h: x.h, t: pl.T.find(t => t.id === x.t)?.name || '' })) }); $('plan').close(); openDoc(docKind === 'p' ? 'a' : docKind); toast('저장했습니다. 출석부와 출강표에 반영했습니다.'); } catch (e) { m(why(e)); } $('psave').disabled = false;
};

// 정정·직접 등록: no가 있으면 그 학생 기록을 고치고, 없으면 기록 없는 학생을 골라 등록한다
const ST = ['출석', '지각', '조퇴', '인정결석', '결석'], ed = { no: null, st: '', day: '', sel: new Set() };
$('sts').innerHTML = ST.map(s => `<button role="radio" data-s="${s}">${s}</button>`).join('');
function setSt(s) { ed.st = s; document.querySelectorAll('#sts button').forEach(b => b.setAttribute('aria-checked', b.dataset.s === s)); const off = OUT.includes(s); $('tl').hidden = off; $('edmsg').textContent = ''; }
function openEdit(no, pre) {
  const s = students.get(no), r = no && recOf(no); Object.assign(ed, { no, day: today, sel: new Set(pre ? [pre] : []) });
  $('edt').textContent = no ? `${s.name} 출결 정정` : '직접 출결 등록'; $('edsub').textContent = no ? `${sno(s.no)} · 지금 기록: ${r.time} ${r.status}` : '오늘 기록이 없는 학생만 나옵니다. 여러 명을 함께 고를 수 있습니다.';
  $('pick').hidden = !!no; $('eddel').hidden = !no; $('pq').value = $('why').value = ''; $('etime').value = r?.time || timeOf(); setSt(r?.status || judge(timeOf(), no || pre)); $('edmsg').dataset.ok = ''; $('edsave').textContent = '저장'; if (!no) picks(); $('edit').showModal();
}
const noRec = () => { const k = courses.find(k => k.id === dayC); return [...students.values()].filter(s => !recOf(s.no)).sort((a, b) => k ? !!k.roster?.includes(b.no) - !!k.roster?.includes(a.no) : 0); }, hitQ = s => { const q = $('pq').value.trim(); return !q || s.no.includes(q) || s.name.includes(q); };
function picks() { $('plist').innerHTML = noRec().filter(hitQ).map(s => `<label><input type="checkbox" value="${esc(s.no)}"${ed.sel.has(s.no) ? ' checked' : ''}><span>${esc(s.name)}<br><span class="mute" style="font-size:14px">${esc(sno(s.no))}</span></span></label>`).join('') || '<p class="mute">해당하는 학생이 없습니다.</p>'; $('edsave').textContent = ed.sel.size ? `${ed.sel.size}명 등록` : '등록'; }
$('pq').oninput = picks; $('plist').onchange = e => { e.target.checked ? ed.sel.add(e.target.value) : ed.sel.delete(e.target.value); $('edsave').textContent = ed.sel.size ? `${ed.sel.size}명 등록` : '등록'; };
$('pall').onclick = () => { const l = noRec().filter(hitQ), all = l.every(s => ed.sel.has(s.no)); l.forEach(s => all ? ed.sel.delete(s.no) : ed.sel.add(s.no)); picks(); };
$('sts').onclick = e => e.target.dataset.s && setSt(e.target.dataset.s);
async function change(action, body, done) {
  const btns = [$('edsave'), $('eddel')]; btns.forEach(b => b.disabled = true); $('edmsg').textContent = '구글 시트에 저장하고 있습니다.';
  try { if (queue.length) await sync(); const j = await call(action, { pin, date: ed.day, ...body }); take(j); for (const n of body.nos) await box.del('photos', ed.day + '_' + n); $('edit').close(); toast(done); }
  catch (e) { $('edmsg').textContent = why(e); } btns.forEach(b => b.disabled = false);
}
$('edsave').onclick = () => {
  const nos = ed.no ? [ed.no] : [...ed.sel], t = $('tl').hidden ? '' : $('etime').value;
  if (!nos.length) return $('edmsg').textContent = '학생을 골라 주세요.'; if (!$('tl').hidden && !t) return $('edmsg').textContent = '출결 시각을 넣어 주세요.';
  if (ed.st === '출석' && !students.get(nos[0])?.late && t > lim().t) { if ($('edmsg').dataset.ok !== t) { $('edmsg').dataset.ok = t; return $('edmsg').textContent = `${lim().t}이 지난 시각입니다. 그래도 출석으로 저장하려면 한 번 더 눌러 주세요.`; } }
  $('edmsg').dataset.ok = ''; change('edit', { nos, course: courses.some(k => k.id === dayC) ? dayC : cur()?.id || '', status: ed.st, time: t, why: $('why').value }, `${nos.length > 1 ? nos.length + '명을' : students.get(nos[0]).name + ' 학생을'} ${ed.st}(으)로 저장했습니다.`);
};
$('eddel').onclick = async () => { const no = ed.no; if (await ask('출결 기록을 삭제할까요?', `${students.get(no).name} 학생의 오늘 기록이 시트에서 지워지고 ‘기록 없음’이 됩니다. 다시 얼굴을 인식하면 그 시각으로 새로 기록됩니다.`, '삭제')) change('remove', { nos: [no] }, '기록을 삭제했습니다.'); };
// 날짜별 출석 기준시각
function showBase() { const d = $('ldate').value, x = cfg.late?.[d]; $('lbase').textContent = !d ? '' : x ? `기본 ${x.base}${x.t !== x.base ? `, 지금은 ${x.t}로 바뀌어 있음` : ''}` : '이 날짜는 저장하면 그 시각이 적용됩니다.'; if (x) { $('ltime').value = x.t; $('lwhy').value = x.note; } }
$('limbtn').onclick = () => { $('ldate').value = today; $('ldate').min = today; $('lwhy').value = $('limsg').textContent = ''; showBase(); $('limit').showModal(); }; $('ldate').onchange = showBase;
async function saveLimit(time) {
  const d = $('ldate').value; if (!d) return $('limsg').textContent = '날짜를 골라 주세요.'; const b = [$('lsave'), $('lreset')]; b.forEach(x => x.disabled = true); $('limsg').textContent = '구글 시트에 저장하고 있습니다.';
  try { if (queue.length) await sync(); take(await call('limit', { pin, date: d, time, why: $('lwhy').value })); tick(); $('limit').close(); toast(time ? `${d} 기준시각을 ${time}로 바꿨습니다.` : `${d} 기준시각을 요일 기본값으로 되돌렸습니다.`); } catch (e) { $('limsg').textContent = why(e); } b.forEach(x => x.disabled = false);
}
$('lsave').onclick = () => $('ltime').value ? saveLimit($('ltime').value) : $('limsg').textContent = '시각을 넣어 주세요.'; $('lreset').onclick = () => saveLimit('');
$('addrec').onclick = () => openEdit(null);
// 학생 정보 수정: 얼굴은 이름과 짝지어 저장되어 있으므로 태블릿 안의 얼굴 정보도 새 이름·학번으로 옮긴다
let stuNo = null;
function openStu(no) { const s = students.get(no); stuNo = no; $('sname').value = s.name; $('sno').value = s.no; $('scls').value = s.cls; $('sphone').value = s.phone.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1-$2-$3'); $('stmsg').textContent = ''; $('stu').showModal(); }
$('stuf').onsubmit = async e => {
  e.preventDefault(); const no = stuNo, to = { no: $('sno').value.trim(), name: $('sname').value.trim(), cls: $('scls').value.trim(), phone: $('sphone').value.replace(/\D/g, '') };
  if (!to.name || !to.no) return $('stmsg').textContent = '이름과 학번을 넣어 주세요.'; if (to.phone && !/^010\d{8}$/.test(to.phone)) return $('stmsg').textContent = '핸드폰 번호는 010으로 시작하는 11자리여야 합니다.';
  $('stsave').disabled = true; $('stmsg').textContent = '구글 시트에 저장하고 있습니다.';
  try {
    if (queue.length) await sync(); const face = hasFace(no) ? faces.get(no) : null, j = await call('student', { pin, no, to }), now = j.students.find(s => s.no === to.no);
    if (face) { const v = { ...face, name: now?.name ?? to.name, at: Date.now() }; await lockPut('faces', to.no, v); faces.set(to.no, v); }
    if (to.no !== no) { await dropFace(no); const k = today + '_', pic = await box.get('photos', k + no); if (pic) { await box.put('photos', k + to.no, pic); await box.del('photos', k + no); } }
    take(j); $('stu').close(); toast(`${to.name} 학생 정보를 저장했습니다.`); vaultSync();
  } catch (x) { console.warn(x); $('stmsg').textContent = why(x); } $('stsave').disabled = false;
};
const mark = (no, on) => call('face', { pin, no, on }).catch(e => toast('얼굴은 태블릿에 반영했지만 시트의 ‘얼굴등록일’은 바꾸지 못했습니다.'));
$('flist').onclick = async e => { const { f, d, i } = e.target.dataset; if (i) openStu(i); if (f) await findOrEnroll(f, e.target); if (d && await ask('얼굴 정보를 삭제할까요?', `${students.get(d).name} 학생은 다시 등록할 때까지 핸드폰 번호로 출결합니다.`, '삭제')) { await dropFace(d); draw(); mark(d, false); vaultSync(); } };
$('wipe').onclick = async () => { if (!await ask('얼굴 정보를 모두 삭제할까요?', `${faces.size}명의 얼굴 정보와 임시 출결 사진을 이 태블릿${vkey ? '과 구글 시트 보관함' : ''}에서 지웁니다. 되돌릴 수 없습니다.`, '모두 삭제')) return; for (const n of [...faces.keys()]) await dropFace(n); await box.clear('faces'); await box.clear('photos'); draw(); vaultSync(); toast('모두 삭제했습니다.'); mark('*', false); };

// ───────── 얼굴 정보 구글 시트 보관: 보관 암호로 만든 열쇠로 태블릿 안에서 잠근 뒤 올린다. 암호와 열쇠는 밖으로 나가지 않는다.
let vkey = null, vbusy = null, vagain = false;
const b64 = u => { let s = ''; new Uint8Array(u).forEach(c => s += String.fromCharCode(c)); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), enc = s => new TextEncoder().encode(s);
async function vaultKey(pass, salt) { const k = await crypto.subtle.importKey('raw', enc(pass.normalize('NFC')), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: un64(salt), iterations: 600000 }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
// 학번을 함께 묶어 잠그므로 시트에서 다른 학생 줄로 바꿔 넣으면 열리지 않는다
async function seal(key, no, v) { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + '.' + b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc(no) }, key, enc(JSON.stringify(v)))); }
async function unseal(key, no, t) { const [iv, d] = t.split('.'); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(iv), additionalData: enc(no) }, key, un64(d)))); }
const faceAt = f => f ? f.at || Date.parse(f.consentAt) || 1 : 0;
async function dropFace(no) { if (faces.has(no) && vkey) keep('dead', { ...conf('dead'), [no]: Date.now() }); await box.del('faces', no); faces.delete(no); }
function vinfo(m) { $('vinfo').textContent = m || (vkey ? '얼굴 정보는 암호화되어 이 태블릿과 구글 시트에 보관됩니다.' : '얼굴 정보는 암호화되어 이 태블릿에만 저장됩니다. 태블릿이 고장 나면 다시 등록해야 하니 [얼굴 정보 구글 시트 보관]을 켜 두세요.'); $('cwhere').textContent = vkey ? '암호화해서 이 태블릿과 구글 시트에' : '이 태블릿에'; }
function vaultSync() { if (!vkey || !pin) return Promise.resolve(); if (vbusy) { vagain = true; return vbusy; } return vbusy = vaultRun().finally(() => { vbusy = null; if (vagain) { vagain = false; vaultSync(); } }); }
async function absorb(rows) { // 보관함에서 받은 얼굴 가운데 더 나중 것을 이 태블릿에 넣는다
  let got = 0, bad = 0; const dead = conf('dead') || {};
  for (const x of rows) { if (x.at <= Math.max(faceAt(faces.get(x.no)), dead[x.no] || 0)) continue; if (!x.data) { await box.del('faces', x.no); faces.delete(x.no); continue; } try { const f = await unseal(vkey, x.no, x.data); f.at = x.at; await lockPut('faces', x.no, f); faces.set(x.no, f); got++; } catch { bad++; } }
  return { got, bad };
}
// 이 태블릿에 없는 얼굴을 보관함에서 찾아온다. PIN 없이도 되며, 새로 받은 학생 수를 돌려준다. 너무 자주 묻지 않는다.
let pulled = 0;
async function vaultPull(gap = 60000, no) { // no를 주면 그 학생 얼굴만
  if (!vkey || !link || (!no && Date.now() - pulled < gap)) return 0; if (!no) pulled = Date.now();
  try { const have = { ...conf('dead') }; for (const [n, f] of faces) have[n] = Math.max(have[n] || 0, faceAt(f)); const { got } = await absorb((await call('vaultPull', { salt: conf('salt'), have, no })).rows); if (got && admin) draw(); return got; } catch (e) { console.warn(e); return 0; }
}
setInterval(() => { if (!document.hidden) vaultPull(); }, 600000);
// 새 태블릿: 보관함이 있으면 로그인하자마자 보관 암호를 물어 얼굴을 모두 불러온다. PC에는 권하지 않는다.
let vasked = false;
async function offerVault(force) {
  if (vkey || (!force && (vasked || !matchMedia('(pointer:coarse)').matches))) return false; const r = await call('vaultGet', { pin }), n = r.rows.filter(x => x.data).length; if (!r.meta || !n) return false;
  vasked = true; vmeta = r.meta; vmode(false); $('vtext').textContent = `구글 시트에 보관된 얼굴이 ${n}명 있습니다. 보관 암호를 넣으면 이 태블릿으로 불러와 다시 등록하지 않아도 됩니다. 암호는 태블릿마다 처음 한 번만 넣습니다.`; if (!$('vault').open) $('vault').showModal(); return true;
}
$('vault').addEventListener('close', () => { if (!admin) pin = ''; });
async function vaultRun() { // 학생마다 더 나중에 바뀐 쪽을 따른다. 삭제도 전달한다.
  const p = pin; let bad = 0, got = 0;
  try {
    const r = await call('vaultGet', { pin: p }), salt = conf('salt'); if (r.meta?.salt !== salt) { vkey = null; await box.del('keys', 'vault'); localStorage.removeItem('fa-salt'); vinfo(); toast(REASON.vault); return; }
    const far = new Map(r.rows.map(x => [x.no, x.at])), dead = conf('dead') || {}; ({ got, bad } = await absorb(r.rows));
    const up = []; for (const [no, f] of faces) if (faceAt(f) > (far.get(no) || 0)) up.push({ no, at: faceAt(f), data: await seal(vkey, no, f) });
    for (const no in dead) if (!faces.has(no) && dead[no] > (far.get(no) || 0) && far.has(no)) up.push({ no, at: dead[no], data: '' });
    for (let i = 0; i < up.length; i += 20) await call('vaultPut', { pin: p, salt, items: up.slice(i, i + 20) });
    const left = conf('dead') || {}; for (const no in dead) if (left[no] === dead[no]) delete left[no]; keep('dead', left);
    vinfo(); if (got) toast(`구글 시트에서 얼굴 정보 ${got}명을 가져왔습니다.`); if (bad) toast(`얼굴 정보 ${bad}건은 열 수 없었습니다. 해당 학생은 다시 등록해 주세요.`); if (admin) draw();
  } catch (e) { console.warn(e); vinfo('구글 시트 보관함과 맞추지 못했습니다. 선생님 메뉴에 다시 들어오면 이어서 합니다.'); }
}
let vmeta = null, vnew = true;
function vmode(isNew, m = '') {
  vnew = isNew; $('vl2').hidden = $('vlc').hidden = !isNew; $('vreset').hidden = isNew || !vmeta; $('vok').textContent = isNew ? '보관 시작' : '보관함 열기'; $('vmsg').textContent = m; $('vp1').value = $('vp2').value = ''; $('vck').checked = false;
  $('vtext').textContent = isNew ? '암호화한 얼굴 정보를 구글 시트에 함께 보관합니다. 태블릿을 바꾸거나 여러 대를 쓸 때 이 암호로 불러옵니다. 암호는 어디에도 저장되지 않으니 따로 적어 두세요. 구글 시트에는 적지 마세요.' : '이미 보관된 얼굴 정보가 있습니다. 처음에 정한 보관 암호를 넣으면 이 태블릿으로 불러옵니다.';
}
$('vbtn').onclick = async () => { $('vbtn').disabled = true; try { const r = await call('vaultGet', { pin }); vmeta = r.meta; if (vkey && vmeta?.salt === conf('salt')) { await vaultSync(); toast(`보관 중입니다. 이 태블릿의 얼굴 ${faces.size}명을 구글 시트와 맞췄습니다.`); } else { vmode(!vmeta); $('vault').showModal(); } } catch (e) { toast(why(e)); } $('vbtn').disabled = false; };
$('vreset').onclick = async () => { if (await ask('보관 암호를 새로 정할까요?', `지금 보관함은 비워지고, 이 태블릿에 있는 ${faces.size}명의 얼굴만 새 암호로 다시 보관합니다. 다른 태블릿에만 있던 얼굴은 다시 등록해야 할 수 있습니다.`, '새로 정하기')) vmode(true); };
$('vform').onsubmit = async e => {
  e.preventDefault(); const p = $('vp1').value.trim(), say = m => $('vmsg').textContent = m;
  if (vnew) { if (p.length < 10 || /^\d+$/.test(p) || new Set(p).size < 5) return say('10자 이상으로, 숫자만으로는 만들 수 없습니다. 예: 단어 서너 개를 이어 쓰기'); if (p !== $('vp2').value.trim()) return say('두 암호가 다릅니다.'); if (!$('vck').checked) return say('학생 동의를 확인하고 체크해 주세요.'); } else if (!p) return say('보관 암호를 넣어 주세요.');
  $('vok').disabled = true; say('열쇠를 만들고 있습니다. 몇 초 걸립니다.');
  try {
    let salt, key;
    if (vnew) { salt = b64(crypto.getRandomValues(new Uint8Array(16))); key = await vaultKey(p, salt); await call('vaultPut', { pin, salt, reset: !!vmeta, meta: { salt, check: await seal(key, '_설정', 'ok') } }); keep('dead', {}); }
    else { salt = vmeta.salt; key = await vaultKey(p, salt); try { await unseal(key, '_설정', vmeta.check); } catch { $('vok').disabled = false; return say('보관 암호가 다릅니다.'); } }
    await box.put('keys', 'vault', key); keep('salt', salt); vkey = key; $('vault').close(); vinfo(); await vaultSync(); toast(`구글 시트 보관을 켰습니다. 얼굴 ${faces.size}명`);
  } catch (x) { console.warn(x); say(why(x)); } $('vok').disabled = false; $('vp1').value = $('vp2').value = '';
};

// 얼굴 등록
const POSE = ['정면을 봐 주세요', '고개를 왼쪽으로 조금만 돌려 주세요', '고개를 오른쪽으로 조금만 돌려 주세요', '고개를 조금만 들어 주세요', '정면을 보고 살짝 웃어 주세요']; let en = null;
// 등록 전에 먼저 보관함에서 찾아보고, 없을 때만 새로 등록한다
async function findOrEnroll(no, b) {
  if (!hasFace(no)) {
    b.disabled = true; b.textContent = '찾는 중…'; let shown = false; try { if (vkey) await vaultPull(0); else shown = await offerVault(true); } catch (e) { console.warn(e); } if (!admin) return; draw();
    if (shown) return; if (hasFace(no)) return toast(`${students.get(no).name} 학생의 얼굴을 보관함에서 찾아 불러왔습니다. 다시 등록하지 않아도 됩니다.`);
  }
  openEnroll(no);
}
let vtold = false; // 보관을 켜지 않은 채 등록하면 한 번 권한다
async function nudge() { if (vkey || vtold || !faces.size || !admin) return; vtold = true; if (await ask('얼굴을 구글 시트에도 보관할까요?', '지금은 이 태블릿에만 있어 고장 나거나 바꾸면 모두 다시 등록해야 합니다. 보관을 켜면 새 태블릿에서 암호만 넣어 불러올 수 있습니다.', '보관 켜기')) $('vbtn').click(); }
function openEnroll(no) { en = { no, run: 0 }; $('etitle').textContent = `${students.get(no).name} 얼굴 등록`; $('eck').checked = false; $('ego').disabled = true; $('cons').hidden = false; $('cap').hidden = true; $('enroll').showModal(); }
$('eck').onchange = () => $('ego').disabled = !$('eck').checked;
$('ego').onclick = async () => { if (!engine) return toast('얼굴 인식 기능을 아직 불러오는 중입니다.'); if (!await openCam()) return; $('cons').hidden = true; $('cap').hidden = false; $('ecam').srcObject = stream; $('ecam').play().catch(() => {}); capture(); };
$('again').onclick = () => capture(); $('enroll').onclose = () => { en = null; nudge(); $('ecam').srcObject = null; if (!running && stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } draw(); };
async function capture() {
  const me = en, run = ++me.run, got = [], live = () => en === me && me.run === run, tell = m => $('emsg').textContent = m, dots = () => $('dots').innerHTML = POSE.map((_, i) => `<i class="${i < got.length ? 'y' : ''}"></i>`).join(''); dots(); $('again').hidden = true;
  while (live() && got.length < POSE.length) {
    const p = POSE[got.length]; tell(p); speak(p); await wait(1500); let ok = 0, last;
    while (live() && ok < 2) {
      await wait(90); touched = Date.now(); let f; try { f = await readFace($('ecam')); } catch (e) { console.warn(e); await wait(600); continue; } if (!live()) return;
      const h = !f ? '얼굴이 보이지 않습니다. 마스크를 벗고 화면을 봐 주세요.' : f.n > 1 ? '한 명만 화면에 나오게 해 주세요.' : !f.near ? '조금 더 가까이 와 주세요.' : f.score < .6 ? '조금 더 밝은 곳에서 봐 주세요.' : got[0] && dist(got[0], f.desc) > .55 ? '고개를 너무 돌렸습니다. 정면에 가깝게 봐 주세요.' : ''; tell(h || p); ok = h ? 0 : ok + 1; last = f?.desc;
    }
    if (!live()) return; got.push(last); dots(); sound('step');
  }
  if (!live()) return; const twin = rank(got[0], me.no)[0];
  if (twin && twin[1] < .42 && !await ask('이미 등록된 학생과 비슷합니다', `${students.get(twin[0]).name} 학생의 얼굴과 아주 비슷합니다. 같은 사람을 두 번 등록하는 것은 아닌지 확인해 주세요.`, '그래도 등록')) { if (live()) { tell('등록하지 않았습니다.'); $('again').hidden = false; } return; } if (!live()) return;
  const v = { name: students.get(me.no).name, d: got.map(d => Array.from(d, x => +x.toFixed(5))), consentAt: new Date().toISOString(), at: Date.now() };
  try { await lockPut('faces', me.no, v); faces.set(me.no, v); tell('등록했습니다. 이제 얼굴로 출결할 수 있습니다.'); speak('등록되었습니다.'); mark(me.no, true); vaultSync(); } catch (e) { console.warn(e); tell('얼굴 정보를 저장하지 못했습니다. 시크릿 모드가 아닌지, 저장 공간이 남았는지 확인해 주세요.'); }
  $('again').hidden = false; draw();
}

// ───────── 시작
// PIN이 맞으면 연결 코드를 받아 이 태블릿에 저장한다. 한 번 로그인하면 다시 묻지 않는다.
function logout() { link = null; loaded = running = false; localStorage.removeItem('fa-link'); $('smsg').textContent = REASON.key; }
const tell = (m, busy) => { $('lmsg').textContent = m; $('lgo').disabled = !!busy; $('lgo').textContent = busy ? '접속 중' : '로그인'; };
$('link').onsubmit = async e => {
  e.preventDefault(); $('lpin').blur(); // 화면 키보드를 내려 안내가 가려지지 않게 한다
  const p = $('lpin').value.trim(); if (!/^\d{4,8}$/.test(p)) return tell('PIN은 숫자 4~8자리입니다.');
  tell('', true); waiting($('lmsg'), '접속 중입니다');
  try { const j = await call('login', { pin: p, dev, trust: conf('trust') || '', reg: $('lreg').value.trim() }, { url: WEBAPP }); link = { url: WEBAPP, key: j.key }; await sync(); keep('link', link); if (j.trust) keep('trust', j.trust); $('lpin').value = $('lreg').value = ''; $('lregl').hidden = true; tell('');
    if (j.role === 'guest' && await ask('선생님으로 등록할까요?', '이름과 본인 PIN을 등록하면 다음부터 본인 핸드폰 번호로 들어갑니다. 출결만 받을 때는 취소를 눌러도 됩니다.', '등록하기')) { pin = p; me = { role: 'guest', name: '' }; asked = true; enter(); }
    else (async () => {
      const got = j.name ? await linkMine(p, true) : false;
      if (j.role !== 'guest' && !vkey) { pin = p; try { if (await offerVault()) await closed($('vault')); } catch (e) { console.warn(e); } if (!admin) pin = ''; }
      if (got) { asked = true; autoGo(); } else askCourse();
    })(); }
  catch (x) { console.warn(x); link = null; if (x.code === 'newdev') { $('lregl').hidden = false; $('lreg').focus(); } tell(x.code === 'key' ? OLDCODE : why(x)); }
};
document.querySelectorAll('p.vtext').forEach(x => x.textContent = `안면인식 출결시스템 (${VER})`);
(function beat() { tick(); setTimeout(beat, 1005 - Date.now() % 1000); })();
(async () => {
  navigator.serviceWorker?.register('sw.js').catch(() => {}); navigator.storage?.persist?.().catch(() => {});
  loadEngine().catch(e => { console.error(e); engineErr = '얼굴 인식 기능을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.'; }).then(async () => { paint(); try { if (engine && loaded && !running && asked && !$('pad').open && !admin && (await navigator.permissions.query({ name: 'camera' })).state === 'granted') begin(); } catch {} });
  try {
    for (const k of await box.keys('faces')) { const v = await lockGet('faces', k).catch(() => null); if (v) faces.set(k, v); }
    vkey = await box.get('keys', 'vault') || null; vinfo();
    for (const k of await box.keys('queue')) queue.push(await box.get('queue', k)); queue.sort((a, b) => a.at - b.at);
    const old = dayOf(new Date(Date.now() - 7 * 864e5)); for (const k of await box.keys('photos')) if (k.slice(0, 10) < old) box.del('photos', k);
  } catch (e) { console.warn(e); toast('이 브라우저에는 얼굴 정보를 저장할 수 없습니다. 시크릿 모드가 아닌지 확인해 주세요.'); }
  const h = location.hash.match(/^#c=(.+)$/); if (h) { try { const [url, key] = JSON.parse(decodeURIComponent(escape(atob(h[1])))); if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) throw 0; history.replaceState(null, '', location.pathname); if (!link || (link.url === url && link.key === key) || await ask('다른 출결DB에 연결할까요?', '지금 연결된 곳 대신 새 출결DB에 기록합니다.', '새로 연결')) { link = { url, key }; keep('link', link); } } catch { toast('연결 주소가 잘못되었습니다.'); } }
  const c = conf('cache'); if (link && c) { courses = c.date === today ? c.courses || [] : []; cfg = named(c.config); students = new Map(c.students.map(s => [s.no, s])); if (c.date === today) server = c.records; loaded = true; }
  paint(); if (!link) { $('smsg').textContent = '선생님 PIN으로 로그인해 주세요.'; return; }
  askCourse(); // 저장해 둔 명단이 있으면 서버 응답을 기다리지 않고 바로 묻는다
  try { await sync(); } catch (e) { if (!loaded) $('smsg').textContent = why(e); else if (e.code) toast(why(e)); }
  askCourse();
})();
