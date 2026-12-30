'use strict';
// 강좌 만들기·서류 출력·선생님 등록 화면. 태블릿 선생님 메뉴와 휴대폰 화면이 함께 쓴다.
const CourseUI = (() => {
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), WD = '일월화수목금토', two = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, day = s => new Date(s + 'T00:00'), kd = d => `${Docs.M(d)}/${Docs.D(d)}(${Docs.wd(d)})`, split = s => String(s || '').split(/[,，\n]/).map(x => x.trim()).filter(Boolean);

  // ── 일정: 일 시수와 총 시수는 그대로 지키고, 고른 요일 가운데 휴일과 뺀 날을 건너뛴다. 모자라면 종료일을 늦춘다
  function schedule({ from, to, week, daily, total, hol, skip = [] }) {
    const days = [], off = [], years = new Set(); let left = total, d = day(from);
    for (let i = 0; i < 1500 && left > 0; i++, d.setDate(d.getDate() + 1)) {
      const s = iso(d); if (!week.includes(WD[d.getDay()])) continue; years.add(s.slice(0, 4));
      if (hol[s]) { off.push({ d: s, n: hol[s] }); continue; } if (skip.includes(s)) { off.push({ d: s, n: '직접 뺌' }); continue; }
      const h = Math.min(daily, left); days.push({ d: s, h }); left -= h;
    }
    return { days, off, end: days.at(-1)?.d || '', over: !!(to && days.length && days.at(-1).d > to), nohol: [...years].filter(y => !Object.keys(hol).some(k => k.startsWith(y))) };
  }
  // ── 키워드: 비워 두면 강의제목에서 만든다
  const RULE = [[/spring|스프링/i, ['Spring Boot 기초', 'DB 연동', 'REST API', '입력값 검증', '로그인·권한']], [/vue|뷰\b/i, ['Vue 컴포넌트', '데이터 바인딩', '화면 이동', 'API 연동']], [/jsp|서블릿/i, ['JSP 기초', '서블릿', 'JDBC 연동', 'MVC 패턴', '세션']], [/웹\s*서비스|웹\s*개발|풀스택|홈페이지|웹\s*프로그래밍/i, ['화면 설계', 'HTML·CSS', 'JavaScript', 'DB 설계', '서버 개발', '화면·서버 연동']], [/인공지능|\bai\b|머신러닝|딥러닝/i, ['데이터 준비', 'Python 기초', '모델 활용', 'AI API 연동', '결과 평가']], [/파이썬|python/i, ['Python 문법', '자료구조', '함수·모듈', '파일 처리', '데이터 분석']], [/데이터베이스|sql|\bdb\b|오라클/i, ['테이블 설계', 'SELECT', 'JOIN·집계', '서브쿼리', '트랜잭션']], [/자바|java(?!script)/i, ['Java 문법', '배열·메서드', '클래스·상속', '인터페이스', '예외 처리']], [/자격|기능사|기사|시험/, ['기출 유형 분석', '핵심 이론', '실기 문제 풀이', '취약 유형 보완']], [/면접|취업|이력서|포트폴리오/, ['직무 분석', '이력서·자기소개서', '포트폴리오 제작', '기술 면접', '발표 훈련']], [/공간정보|gis/i, ['공간정보 개념', '지도 데이터', '공간 분석', '지도 시각화']], [/게임|유니티|언리얼/, ['게임 기획', '캐릭터 조작', '충돌 처리', 'UI 제작']], [/앱|모바일|안드로이드/, ['화면 구성', '이벤트 처리', '데이터 저장', '서버 연동']]];
  function keywords(title) {
    const hit = RULE.filter(([r]) => r.test(title)).flatMap(([, k]) => k); if (hit.length) return [...new Set(hit)].slice(0, 8);
    const w = title.split(/[\s·,/()]+/).filter(x => x.length > 1 && !/^(과정|강좌|수업|심화|기초|기본|실무|대비|프로젝트|개발|활용|교육|및|팀|[A-Z]반?)$/.test(x)); return w.length ? [...new Set(w)] : [title];
  }
  // ── 날짜별 수업 내용: 오리엔테이션 → 키워드별 기초·실습·응용 → 프로젝트(또는 모의고사) → 발표
  const hours = (h, l) => { if (h < 2 || l.length < 2) return `${l.join(', ')} (${h}h)`; const a = Math.floor(h / 2); return `${l[0]} (${a}h)\n${l[1]} (${h - a}h)`; };
  function contents(days, keys, title) {
    const n = days.length, job = /면접|취업|이력서/.test(title), test = /자격|기능사|기사|시험/.test(title), P = n >= 5 && !job ? Math.max(1, Math.round(n * .2)) : 0, F = n > 1 ? 1 : 0, L = n > 2 ? 1 : 0, m = n - F - L - P, mid = [];
    if (m >= keys.length) keys.forEach((k, i) => { const c = Math.floor(m / keys.length) + (i < m % keys.length ? 1 : 0); for (let j = 0; j < c; j++) mid.push(c === 1 ? [k, '핵심 개념과 예제 살펴보기', '실습 과제, 개별 피드백'] : j === 0 ? [k + ' 기초', '기본 개념과 사용 방법', '예제 따라 하기'] : j === 1 ? [k + ' 실습', '단계별 실습 과제', '오류 찾기와 개별 피드백'] : [k + ` 응용${c > 3 ? ' ' + (j - 1) : ''}`, '응용 과제 수행', '결과 공유와 개선']); });
    else for (let i = 0; i < m; i++) { const l = keys.slice(Math.floor(i * keys.length / m), Math.floor((i + 1) * keys.length / m)); mid.push([l.join(', '), `${l[0]} 개념과 예제`, `${l.at(-1)} 실습, 개별 피드백`]); }
    const pj = test ? [['모의고사', '실전 모의고사 풀이', '채점과 오답 정리']] : [['프로젝트 설계', '주제·역할 정하기, 요구사항 정리', '화면과 자료 구조 설계'], ['프로젝트 개발', '핵심 기능 구현', '중간 점검과 개별 지도'], ['프로젝트 통합·점검', '기능 통합과 동작 확인', '오류 수정, 결과물 다듬기']], proj = [...Array(P).keys()].map(i => test ? [P > 1 ? `모의고사 ${i + 1}` : '모의고사', ...pj[0].slice(1)] : P === 1 ? ['프로젝트 제작', '주제 정하기와 설계', '핵심 기능 구현'] : i === 0 ? pj[0] : i === P - 1 ? pj[2] : [P > 3 ? `프로젝트 개발 ${i}` : pj[1][0], ...pj[1].slice(1)]);
    const last = job ? ['모의 면접·최종 점검', '실전 모의 면접', '개별 피드백과 자료 보완'] : test ? ['최종 점검', '취약 유형 집중 풀이', '시험 대비 정리'] : ['결과 발표·정리', '시연 발표, 상호 평가', '결과 정리, 포트폴리오 작성'];
    return [...(F ? [['오리엔테이션', '과정 안내, 수준 확인, 목표 정하기', `${keys[0]} 살펴보기`]] : []), ...mid, ...proj, ...(L ? [last] : [])].slice(0, n).map((x, i) => ({ title: x[0], detail: hours(days[i].h, x.slice(1)) }));
  }

  const CSS = `.cu{--b:#1257b8;color:#14213a;font-size:16px;line-height:1.5;color-scheme:light;word-break:keep-all}.cu *{box-sizing:border-box;min-width:0}.cu h2{font-size:21px;margin:0}.cu h3{font-size:17px;margin:22px 0 8px}.cu p{margin:0}.cu .mu{color:#5a6780;font-size:15px}.cu .cd{background:#fff;border-radius:12px;padding:18px;border:1px solid #d5dce8}
.cu button{min-height:46px;padding:8px 16px;border:1px solid #c5cedd;border-radius:10px;background:#fff;color:#14213a;font:inherit;font-weight:600;cursor:pointer}.cu button.mn{background:var(--b);border-color:var(--b);color:#fff}.cu button.bd{color:#b3261e}.cu button:disabled{opacity:.5}.cu button[aria-pressed=true]{background:#0c1f40;border-color:#0c1f40;color:#fff}
.cu input,.cu textarea,.cu select{font:inherit;color:#14213a;width:100%;min-height:46px;padding:8px 10px;border:1px solid #93a0b8;border-radius:9px;background:#fff}.cu input[type=checkbox]{width:22px;height:22px;min-height:22px;flex:none;accent-color:var(--b)}.cu textarea{min-height:72px;resize:vertical}.cu :focus-visible{outline:3px solid #ff9d2e;outline-offset:1px}
.cu label{display:grid;gap:3px;font-weight:600;font-size:15px}.cu label small{font-weight:400;color:#5a6780}.cu .gr{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr));gap:12px}.cu .w2{grid-column:1/-1}.cu .rw{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.cu .rw.sb{justify-content:space-between}
.cu .wk label,.cu .st label{display:flex;gap:7px;align-items:center;padding:8px 11px;border:1px solid #d5dce8;border-radius:9px;min-height:46px}.cu .st{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;max-height:260px;overflow:auto;margin-top:8px}
.cu .ls{display:grid;gap:10px;margin-top:14px}.cu .ls article{display:flex;gap:10px 14px;flex-wrap:wrap;justify-content:space-between;align-items:center;padding:14px 0;border-top:1px solid #d5dce8}.cu .ls b{font-size:18px}
.cu .nt{background:#fff6df;border:1px solid #e7c873;border-radius:10px;padding:11px 14px;margin:12px 0}.cu .er{color:#b3261e;font-weight:600;min-height:1.6em;margin:10px 0}.cu details{margin-top:18px}.cu summary{font-weight:700;padding:10px 0;cursor:pointer}
.cu .dy{display:grid;grid-template-columns:96px minmax(120px,1fr) minmax(200px,2fr) auto;gap:8px;padding:10px 0;border-top:1px solid #d5dce8;align-items:start}.cu .dy .dt{font-weight:700;padding-top:10px;font-variant-numeric:tabular-nums}.cu .dy select{margin-top:6px}@media(max-width:640px){.cu .cd{padding:14px}.cu .dy{grid-template-columns:1fr auto}.cu .dy>:nth-child(2),.cu .dy>:nth-child(3){grid-column:1/-1}.cu .dy>:nth-child(4){grid-row:1;grid-column:2}}
.cu .vw{overflow:hidden;background:#e9ecf2;border-radius:10px;margin-top:12px}.cu .vw iframe{border:0;width:810px;transform-origin:0 0;display:block}`;
  function style() { if (!document.getElementById('cucss')) { const s = document.createElement('style'); s.id = 'cucss'; s.textContent = CSS; document.head.append(s); } }

  // ── 선생님 등록 (공용 PIN으로 들어온 ‘미등록 선생님’)
  function register(el, api, first) { // first: 첫 관리자 등록. 공용 PIN도 새로 정한다
    style(); el.innerHTML = `<div class="cu"><form class="cd" style="max-width:520px;margin:auto"><h2>${first ? '관리자 등록' : '미등록 선생님'}</h2><p class="mu" style="margin:6px 0 16px">${first ? '아직 등록된 선생님이 없습니다. 지금 등록하는 분이 관리자가 되어 모든 선생님과 강좌를 볼 수 있습니다.' : '정보를 등록하면 다음부터 본인 핸드폰 번호로 로그인합니다.'}</p><div style="display:grid;gap:12px"><label>이름<input name="name" maxlength="20" autocomplete="name" required></label><label>본인 PIN<small>핸드폰 번호에서 010을 뺀 뒤 8자리</small><input name="a" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></label><label>본인 PIN 한 번 더<input name="b" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></label>${first ? '<label>새 공용 PIN<small>다른 선생님이 등록할 때 쓰는 번호입니다. 본인 PIN과 다른 숫자 6~8자리로 정하세요.</small><input name="c" inputmode="numeric" maxlength="8" autocomplete="off"></label>' : ''}</div><p class="er" role="status"></p><button class="mn" style="width:100%">${first ? '관리자로 등록' : '선생님으로 등록'}</button>${first ? '<button type="button" data-later style="width:100%;margin-top:8px">나중에 하기</button>' : ''}</form></div>`; if (first) el.querySelector('[data-later]').onclick = api.later;
    const f = el.querySelector('form'), m = el.querySelector('.er'), b = f.querySelector('button');
    f.onsubmit = async e => { e.preventDefault(); const n = f.name.value.trim(), a = f.a.value.trim(); if (!n) return m.textContent = '이름을 넣어 주세요.'; if (!/^\d{8}$/.test(a)) return m.textContent = 'PIN은 010을 뺀 숫자 8자리입니다.'; if (a !== f.b.value.trim()) return m.textContent = '두 번 넣은 PIN이 다릅니다.'; const c = first && f.c.value.trim(); if (first && !/^\d{6,8}$/.test(c)) return m.textContent = '공용 PIN은 숫자 6~8자리입니다.'; if (first && c === a) return m.textContent = '공용 PIN은 본인 PIN과 달라야 합니다.';
      b.disabled = true; m.textContent = '등록하고 있습니다.'; try { const j = await api.call(first ? 'setupAdmin' : 'register', { name: n, newPin: a, common: c || '' }); api.done(a, j); } catch (x) { m.textContent = api.why(x); b.disabled = false; } };
  }

  // ── 강좌 목록·만들기·서류
  // ── 관리자: 선생님 현황, 맡은 강좌와 서류
  function staff(el, api) {
    style(); el.innerHTML = '<div class="cu"><div class="cd"><p role="status">선생님 현황을 불러오고 있습니다.</p></div></div>'; const root = el.firstChild; let D = null;
    const open = (id, kind) => mount(el, api, { doc: id, kind, back: () => staff(el, api) }), t = iso(new Date());
    const cs = l => l.length ? l.slice().sort((a, b) => b.from.localeCompare(a.from)).map(k => `<div style="padding:12px 0;border-top:1px solid #d5dce8"><p style="font-weight:700">${E(k.title)} ${k.to < t ? '<span class="mu">끝남</span>' : k.from > t ? '<span class="mu">예정</span>' : '<span style="color:#0f7a45">진행 중</span>'}</p><p class="mu">${kd(k.from)}~${kd(k.to)} · ${k.days}일 ${k.total}시간 · 수강생 ${k.n}명${k.teachers.length > 1 ? ' · ' + E(k.teachers.join(', ')) : ''}</p><div class="rw" style="margin-top:8px">${Object.entries(Docs.KIND).map(([n, [x]]) => `<button data-o="${E(k.id)}" data-k="${n}">${x}</button>`).join('')}</div></div>`).join('') : '<p class="mu" style="padding:10px 0;border-top:1px solid #d5dce8">등록한 강좌가 없습니다.</p>';
    function draw() {
      const T = D.teachers, all = new Set([...T, ...D.others].flatMap(x => x.courses.map(k => k.id)));
      root.innerHTML = `<div class="cd"><div class="rw sb"><h2>선생님 현황</h2><button data-cm>공용 PIN 바꾸기</button></div><p class="mu" style="margin-top:4px">선생님 ${T.length}명 · 강좌 ${all.size}개</p></div>${T.map((x, i) => `<div class="cd" style="margin-top:12px"><div class="rw sb"><div><b style="font-size:19px">${E(x.name)}</b> ${x.admin ? '<span style="color:#1257b8;font-weight:700">관리자</span>' : ''} ${x.on ? '' : '<span style="color:#b3261e;font-weight:700">사용 중지</span>'}<p class="mu">번호 끝자리 ${E(x.tail)}${x.at ? ' · ' + E(x.at) + ' 등록' : ''} · 강좌 ${x.courses.length}개</p></div><div class="rw"><button data-a="${i}">${x.admin ? '관리자 해제' : '관리자로 지정'}</button><button data-s="${i}"${x.on ? ' class="bd"' : ''}>${x.on ? '사용 중지' : '다시 사용'}</button><button data-p="${i}">PIN 바꾸기</button></div></div><form data-f="${i}" class="rw" style="margin-top:10px" hidden><input type="password" inputmode="numeric" maxlength="8" placeholder="새 PIN (010 뺀 8자리)" aria-label="${E(x.name)} 새 PIN" autocomplete="off" style="flex:1 1 200px;width:auto"><button class="mn">저장</button></form><div style="margin-top:12px">${cs(x.courses)}</div></div>`).join('')}${D.others.map(x => `<div class="cd" style="margin-top:12px"><b style="font-size:19px">${E(x.name)}</b> <span class="mu">아직 등록하지 않은 강사</span><div style="margin-top:12px">${cs(x.courses)}</div></div>`).join('')}`;
    }
    const send = async (name, set, done) => { try { D = await api.call('staffSet', { name, set }); draw(); api.toast(done); } catch (x) { api.toast(api.why(x)); } };
    root.onclick = async e => {
      const b = e.target.dataset, T = D?.teachers; if (b.o) return open(b.o, b.k);
      if (b.a && await api.ask(T[b.a].admin ? '관리자 권한을 해제할까요?' : '관리자로 지정할까요?', `${T[b.a].name} 선생님은 ${T[b.a].admin ? '본인 강좌만 볼 수 있게 됩니다.' : '모든 선생님의 강좌와 서류를 볼 수 있게 됩니다.'}`, T[b.a].admin ? '해제' : '지정')) send(T[b.a].name, { admin: !T[b.a].admin }, '권한을 바꿨습니다.');
      if (b.s && await api.ask(T[b.s].on ? '사용을 중지할까요?' : '다시 사용하게 할까요?', T[b.s].on ? `${T[b.s].name} 선생님은 로그인할 수 없게 됩니다. 강좌와 출결 기록은 그대로 남습니다.` : `${T[b.s].name} 선생님이 다시 로그인할 수 있습니다.`, T[b.s].on ? '사용 중지' : '다시 사용')) send(T[b.s].name, { on: !T[b.s].on }, '상태를 바꿨습니다.');
      if (b.p) { const f = root.querySelector(`[data-f="${b.p}"]`); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input').focus(); }
      if ('cm' in b) { root.innerHTML = `<form class="cd" data-c style="max-width:520px;margin:auto"><h2>공용 PIN 바꾸기</h2><p class="mu" style="margin:6px 0 14px">새 선생님 등록과 처음 쓰는 기기 확인에 쓰는 번호입니다. 이미 쓰던 기기는 그대로 로그인됩니다.</p><label>새 공용 PIN<small>숫자 6~8자리</small><input inputmode="numeric" maxlength="8" autocomplete="off"></label><p class="er" role="status"></p><div class="rw"><button class="mn" style="flex:1">저장</button><button type="button" data-bk>취소</button></div></form>`; root.querySelector('[data-bk]').onclick = draw; }
    };
    root.onsubmit = async e => {
      e.preventDefault(); const f = e.target, v = f.querySelector('input').value.trim(), i = f.dataset.f;
      if (i) { if (!/^\d{8}$/.test(v)) return api.toast('PIN은 010을 뺀 숫자 8자리입니다.'); const me = D.teachers[i].name === api.me(); await send(D.teachers[i].name, { pin: v }, 'PIN을 바꿨습니다.' + (me ? ' 새 PIN으로 다시 로그인해 주세요.' : '')); return; }
      const m = f.querySelector('.er'); if (!/^\d{6,8}$/.test(v)) return m.textContent = '숫자 6~8자리로 넣어 주세요.'; try { await api.call('common', { common: v }); draw(); api.toast('공용 PIN을 바꿨습니다.'); } catch (x) { m.textContent = api.why(x); }
    };
    api.call('staff').then(j => { D = j; draw(); }, x => { root.innerHTML = `<div class="cd"><p class="er">${E(api.why(x))}</p></div>`; });
  }

  function mount(el, api, opt = {}) {
    style(); let D = null, F = null; const root = document.createElement('div'); root.className = 'cu'; el.replaceChildren(root); const q = s => root.querySelector(s), qa = s => [...root.querySelectorAll(s)];
    const wait = t => root.innerHTML = `<div class="cd"><p role="status">${E(t)}</p></div>`, fail = (x, go) => { root.innerHTML = `<div class="cd"><p class="er">${E(api.why(x))}</p><button>다시 불러오기</button></div>`; q('button').onclick = go; };
    async function load() { wait('강좌를 불러오고 있습니다.'); try { D = await api.call('courses'); list(); } catch (x) { fail(x, load); } }
    function list() {
      const t = iso(new Date()), L = D.courses.slice().sort((a, b) => (b.to >= t) - (a.to >= t) || a.from.localeCompare(b.from));
      root.innerHTML = `<div class="cd"><div class="rw sb"><h2>강좌</h2><button class="mn" data-new>강좌 만들기</button></div><div class="ls">${L.map(k => `<article><div><b>${E(k.title)}</b><br><span class="mu">${E(k.teachers.join(', '))} · ${kd(k.from)}~${kd(k.to)} · ${k.days.length}일 ${k.total}시간 · 수강생 ${k.roster.length}명${k.to < t ? ' · 끝남' : ''}</span></div><div class="rw"><button class="mn" data-doc="${E(k.id)}">서류 보기</button>${k.own ? `<button data-ed="${E(k.id)}">고치기</button><button class="bd" data-rm="${E(k.id)}">삭제</button>` : ''}</div></article>`).join('') || '<p class="mu">아직 만든 강좌가 없습니다. ‘강좌 만들기’에서 제목과 기간, 시수를 넣으면 신청서·계획서·출석부·출강표가 함께 만들어집니다.</p>'}</div></div>`;
      root.onclick = async e => { const b = e.target.dataset, of = id => D.courses.find(k => k.id === id); if ('new' in b) form(null); if (b.ed) form(of(b.ed)); if (b.doc) docs(b.doc); if (b.rm && await api.ask('강좌를 삭제할까요?', `‘${of(b.rm).title}’을 목록에서 뺍니다. 이미 쌓인 출결 기록은 시트에 그대로 남습니다.`, '삭제')) { try { await api.call('courseDel', { id: b.rm }); api.changed(); load(); } catch (x) { api.toast(api.why(x)); } } };
    }
    function form(k) {
      const S = api.students(); F = { id: k?.id || '', skip: [], days: k ? k.days.map(d => ({ ...d })) : [], roster: new Set(k?.roster || []), hol: D.holidays }; root.onclick = null;
      const v = { term: '4기', mode: '온/오프라인', fee: '무료', fund: '중기부', book: '없음', goal: '팀 프로젝트 개발 및 포트폴리오 완성', week: '월화수목금', teachers: D.name ? [D.name] : [], keys: [], ...(k || {}) }, I = (n, l, o = '', s = '') => `<label>${l}${s ? `<small>${s}</small>` : ''}<input name="${n}" value="${E(Array.isArray(v[n]) ? v[n].join(', ') : v[n] || '')}" ${o}></label>`;
      root.innerHTML = `<form class="cd" novalidate><div class="rw sb"><h2>${k ? '강좌 고치기' : '강좌 만들기'}</h2><button type="button" data-back>목록으로</button></div>
      <h3>기본 정보</h3><div class="gr"><div class="w2">${I('title', '강의 제목', 'maxlength="60"')}</div><div class="w2">${I('keys', '강좌 키워드', 'placeholder="예: Vue, Spring Boot, DB 설계"', '쉼표로 구분합니다. 비워 두면 제목으로 만듭니다.')}</div>${I('teachers', '강사명', 'list="cutl" placeholder="여러 명은 쉼표로 구분"')}${I('late', '출석 기준시각 (선택)', 'type="time"')}${I('from', '시작일', 'type="date"')}${I('to', '종료일', 'type="date"')}${I('daily', '하루 시수', 'type="number" inputmode="numeric" min="1" max="12"')}${I('total', '총 시수', 'type="number" inputmode="numeric" min="1" max="600"')}</div><datalist id="cutl">${D.teachers.map(t => `<option value="${E(t)}">`).join('')}</datalist>
      <h3>수업 요일</h3><div class="rw wk">${[...'월화수목금토일'].map(d => `<label><input type="checkbox" value="${d}"${v.week.includes(d) ? ' checked' : ''}>${d}</label>`).join('')}</div>
      <h3>수강생 <span class="mu" data-n></span></h3><p class="mu">고른 학생이 이 강좌 수업일에 출결하면 자동으로 이 강좌에 기록됩니다.</p><div class="rw" style="margin-top:8px"><input data-q placeholder="학번 또는 이름 찾기" style="flex:1 1 180px;width:auto" aria-label="학번 또는 이름 찾기"><button type="button" data-all>보이는 학생 모두 선택</button></div><div class="st"></div>
      <details><summary>신청서·계획서에 들어갈 나머지 항목</summary><div class="gr">${I('term', '기수')}${I('target', '대상', 'placeholder="예: 2학년 3,4반 희망자"')}${I('size', '인원', 'type="number" min="0"', '비워 두면 수강생 수')}${I('place', '수업장소')}${I('mode', '운영형태')}${I('fee', '예상수강료')}${I('fund', '지원금')}${I('book', '교재 및 준비물')}${I('biz', '사업명 (출강표 제목)')}<div class="w2">${I('goal', '수업목표 (신청서)')}</div><div class="w2">${I('aim', '운영목표 (계획서)', 'placeholder="비워 두면 키워드로 만듭니다"')}</div><div class="w2">${I('method', '주요 강의방법', 'placeholder="비워 두면 기본 문구를 씁니다"')}</div></div></details>
      <h3>날짜별 수업 내용</h3><p class="mu">일 시수와 총 시수는 그대로 지키고, 주말과 휴일은 빼고 날짜를 잡습니다.</p><button type="button" class="mn" data-make style="margin-top:8px">일정과 내용 만들기</button><div data-plan></div><p class="er" role="status"></p><button class="mn" style="width:100%;min-height:54px" data-save>저장하고 서류 보기</button></form>`;
      const f = q('form'), err = m => { q('.er').textContent = m; return null; }, val = n => f.elements[n].value.trim(), week = () => qa('.wk input:checked').map(x => x.value).join('');
      const draw = () => { const s = q('[data-q]').value.trim(), l = S.filter(x => !s || x.no.includes(s) || x.name.includes(s)); q('.st').innerHTML = l.map(x => `<label><input type="checkbox" value="${E(x.no)}"${F.roster.has(x.no) ? ' checked' : ''}><span>${E(x.name)}<br><small>${E(x.no)}</small></span></label>`).join('') || '<p class="mu">학생이 없습니다. 구글 시트의 ‘학생명단’에 먼저 넣어 주세요.</p>'; q('[data-n]').textContent = `${F.roster.size}명`; }; draw();
      q('[data-q]').oninput = draw; q('.st').onchange = e => { e.target.checked ? F.roster.add(e.target.value) : F.roster.delete(e.target.value); q('[data-n]').textContent = `${F.roster.size}명`; };
      q('[data-all]').onclick = () => { const l = qa('.st input'), all = l.every(x => x.checked); l.forEach(x => all ? F.roster.delete(x.value) : F.roster.add(x.value)); draw(); };
      q('[data-back]').onclick = () => list();
      const read = () => { // 화면에서 고친 날짜별 내용을 거둬들인다
        qa('.dy').forEach((r, i) => { const d = F.days[i]; d.title = r.querySelector('[data-t]').value.trim(); d.detail = r.querySelector('textarea').value.trim(); d.t = r.querySelector('select')?.value || d.t; }); };
      function basics() { const T = split(val('teachers')), daily = Number(val('daily')), total = Number(val('total')); if (!val('title')) return err('강의 제목을 넣어 주세요.'); if (!T.length) return err('강사명을 넣어 주세요.'); if (new Set(T).size < T.length) return err('같은 강사 이름이 두 번 들어 있습니다.'); if (!val('from')) return err('시작일을 넣어 주세요.'); if (val('to') && val('to') < val('from')) return err('종료일이 시작일보다 빠릅니다.'); if (!Number.isInteger(daily) || daily < 1 || daily > 12) return err('하루 시수는 1~12시간입니다.'); if (!Number.isInteger(total) || total < 1 || total > 600) return err('총 시수는 1~600시간입니다.'); if (!week()) return err('수업 요일을 골라 주세요.'); return { T, daily, total }; }
      function make(fresh) {
        const b = basics(); if (!b) return false; err(''); read(); const old = F.days, r = schedule({ from: val('from'), to: val('to'), week: week(), daily: b.daily, total: b.total, hol: F.hol, skip: F.skip }), wish = val('to');
        if (!val('keys')) f.elements.keys.value = keywords(val('title')).join(', '); const K = split(val('keys')), auto = contents(r.days, K, val('title')), per = Math.ceil(r.days.length / b.T.length);
        F.days = r.days.map((d, i) => { const o = !fresh && old[i]; return { ...d, t: o && b.T.includes(o.t) ? o.t : b.T[Math.floor(i / per)], title: o && old.length === r.days.length ? o.title : auto[i].title, detail: o && old.length === r.days.length && o.h === d.h ? o.detail : auto[i].detail }; });
        F.sig = [val('from'), week(), b.daily, b.total, b.T.join()].join('|'); if (r.over || !wish || r.end < wish) f.elements.to.value = r.end; show(r, wish, b); return true;
      }
      function show(r, wish, b) {
        const n = []; if (r) { if (r.off.length) n.push(`휴일을 뺐습니다: ${r.off.map(x => `${kd(x.d)} ${x.n}`).join(', ')}`); if (r.over) n.push(`총 ${b.total}시간을 채우려면 ${kd(wish)}까지는 모자라, 종료일을 ${kd(r.end)}로 늦췄습니다.`); else if (wish && r.end < wish) n.push(`총 ${b.total}시간이 ${kd(r.end)}에 채워져 종료일을 앞당겼습니다.`); if (b.total % b.daily) n.push(`총 시수가 하루 시수로 나누어떨어지지 않아 마지막 날은 ${r.days.at(-1).h}시간입니다.`); if (r.nohol.length) n.push(`${r.nohol.join(', ')}년 공휴일 자료가 없습니다. 구글 시트의 ‘휴일’ 탭에 날짜를 넣은 뒤 다시 만들어 주세요.`); }
        const T = split(val('teachers')); q('[data-plan]').innerHTML = `${n.length ? `<div class="nt" role="status">${n.map(x => `<p>${E(x)}</p>`).join('')}</div>` : ''}<p style="font-weight:700;margin:12px 0 8px">${F.days.length}일 · 총 ${F.days.reduce((a, d) => a + d.h, 0)}시간</p>${F.days.map((d, i) => `<div class="dy"><div class="dt">${kd(d.d)}<br><span class="mu">${d.h}시간</span></div><div><input data-t value="${E(d.title)}" maxlength="60" aria-label="${kd(d.d)} 교육내용">${T.length > 1 ? `<select aria-label="${kd(d.d)} 강사">${T.map(t => `<option${t === d.t ? ' selected' : ''}>${E(t)}</option>`).join('')}</select>` : ''}</div><textarea aria-label="${kd(d.d)} 세부내용" maxlength="600">${E(d.detail)}</textarea><button type="button" data-off="${d.d}">이 날 빼기</button></div>`).join('')}<button type="button" data-re style="margin-top:8px">내용을 처음부터 다시 만들기</button>`;
        q('[data-re]').onclick = () => make(true); qa('[data-off]').forEach(x => x.onclick = () => { read(); F.skip.push(x.dataset.off); make(false); });
      }
      if (k) { show(null); F.sig = [k.from, week(), k.daily, k.total, k.teachers.join()].join('|'); }
      q('[data-make]').onclick = () => { make(false) && q('[data-plan]').scrollIntoView({ block: 'nearest' }); };
      f.onsubmit = async e => {
        e.preventDefault(); const b = basics(); if (!b) return; if (!F.days.length || F.sig !== [val('from'), week(), b.daily, b.total, b.T.join()].join('|')) { make(false); return err('일정을 새로 만들었습니다. 날짜와 내용을 확인하고 한 번 더 눌러 주세요.'); }
        read(); const K = split(val('keys')), c = { id: F.id, week: week(), keys: K, teachers: b.T, daily: b.daily, total: b.total, roster: [...F.roster], days: F.days }; ['title', 'late', 'term', 'target', 'size', 'place', 'mode', 'fee', 'fund', 'book', 'biz', 'goal', 'aim', 'method'].forEach(n => c[n] = val(n));
        c.size ||= F.roster.size ? String(F.roster.size) : ''; c.aim ||= `${K.slice(0, 3).join(', ')} 등 핵심 내용을 익히고, ${c.goal || '배운 내용을 실제 과제에 적용한다'}${c.goal ? '을 목표로 한다.' : '.'}`; c.method ||= '개념 설명, 단계별 실습, 개별 피드백, 결과 발표';
        const s = q('[data-save]'); s.disabled = true; q('.er').textContent = '구글 시트에 저장하고 있습니다.'; try { const j = await api.call('courseSave', { course: c }); api.toast(`강좌를 저장했습니다.${j.filled ? ` 미지정 출결 ${j.filled}건도 강좌에 넣었습니다.` : ''}`); api.changed(); docs(j.id); } catch (x) { err(api.why(x)); s.disabled = false; }
      };
    }
    async function docs(id, kind = 'app') {
      root.onclick = null; wait('서류를 만들고 있습니다.'); let x; try { const j = await api.call('courseDoc', { id }); const k = j.course, a = k.days[0]?.d || iso(new Date()); x = { ...j, ...k, year: String(Number(a.slice(0, 4)) - (Docs.M(a) < 3 ? 1 : 0)) }; } catch (e) { return fail(e, () => docs(id, kind)); }
      root.innerHTML = `<div class="cd"><div class="rw sb"><h2>${E(x.title)}</h2><button data-back>목록으로</button></div><div class="rw" style="margin-top:12px" role="group" aria-label="서류 종류">${Object.entries(Docs.KIND).map(([n, [l]]) => `<button data-k="${n}">${l}</button>`).join('')}</div><div class="rw" style="margin-top:10px"><button class="mn" data-dn="hwpx">한글 파일 받기</button><button class="mn" data-dn="pdf">PDF 받기</button><button data-dn="print">인쇄</button></div><p class="mu" data-m role="status" style="margin-top:8px"></p><div class="vw"><iframe title="서류 미리보기" sandbox="allow-same-origin allow-modals"></iframe></div></div>`;
      const fr = q('iframe'), msg = t => q('[data-m]').textContent = t; let pages = [];
      const fit = () => { const w = q('.vw')?.clientWidth; if (!w) return; const s = Math.min(1, w / 810), h = pages.length * 1141; fr.style.height = h + 'px'; fr.style.transform = `translateX(${Math.max(0, (w - 810) / 2)}px) scale(${s})`; q('.vw').style.height = h * s + 'px'; };
      const go = n => { kind = n; pages = Docs.make(n, x); qa('[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === n)); fr.srcdoc = Docs.html(pages, Docs.title(n, x)); msg(n === 'attend' && !x.students.length ? '수강생이 없어 이름 칸이 비어 있습니다. 목록의 ‘고치기’에서 수강생을 골라 주세요.' : ''); fit(); }; new ResizeObserver(fit).observe(q('.vw')); go(kind);
      q('[data-back]').onclick = () => opt.back ? opt.back() : load(); qa('[data-k]').forEach(b => b.onclick = () => go(b.dataset.k));
      const print = () => { const w = fr.contentWindow; w.focus(); w.print(); };
      qa('[data-dn]').forEach(b => b.onclick = async () => { const n = Docs.title(kind, x), t = b.dataset.dn; if (t === 'print') return print(); b.disabled = true; msg('파일을 만들고 있습니다.'); try { if (t === 'hwpx') { Docs.save(Docs.hwpx(pages), n + '.hwpx'); msg('한글 파일을 내려받았습니다.'); } else { const f = await Docs.pdf(pages); if (f) { Docs.save(f, n + '.pdf'); msg('PDF를 내려받았습니다.'); } else { msg('이 브라우저에서는 인쇄 창에서 ‘PDF로 저장’을 골라 주세요.'); print(); } } } catch (e) { console.warn(e); msg('파일을 만들지 못했습니다. ‘인쇄’에서 PDF로 저장해 주세요.'); } b.disabled = false; });
    }
    opt.doc ? docs(opt.doc, opt.kind) : load();
  }
  return { mount, register, staff, schedule, keywords, contents };
})();
