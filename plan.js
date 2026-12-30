// 강좌 서류(개설신청서·학습계획서·출석부·출강표) 읽기: PDF·한글(hwp, hwpx)·워드 파일을 이 기기 안에서 풀어 강좌명, 강사, 기간, 수업일을 찾는다.
// 찾은 내용은 화면에 채워 보여 줄 뿐이고, 선생님이 확인하고 저장해야 반영된다.
const u16 = (b, p) => b[p] | b[p + 1] << 8, u32 = (b, p) => (b[p] | b[p + 1] << 8 | b[p + 2] << 16 | b[p + 3] << 24) >>> 0;
const fail = code => { throw Object.assign(new Error(code), { plan: code }); };
async function inflate(b) { // 한글 파일은 압축 뒤에 군더더기 바이트가 붙기도 한다. 그대로 풀면 브라우저가 뒷부분을 버리므로, 끝을 조금씩 잘라 딱 맞는 곳을 찾는다
  const once = async d => { const s = new DecompressionStream('deflate-raw'), w = s.writable.getWriter(); w.write(d).catch(() => {}); w.close().catch(() => {}); const r = s.readable.getReader(), out = []; let n = 0, ok = true; try { for (;;) { const { done, value } = await r.read(); if (done) break; out.push(value); if ((n += value.length) > 6e7) fail('big'); } } catch (e) { if (e.plan) throw e; ok = false; } return { out, n, ok }; };
  let best = null; for (let k = 0; k <= 16 && k < b.length; k++) { const x = await once(k ? b.subarray(0, b.length - k) : b); if (!best || x.ok || x.n > best.n) best = x; if (x.ok) break; }
  if (!best?.n) fail('empty'); const a = new Uint8Array(best.n); let p = 0; for (const x of best.out) { a.set(x, p); p += x.length; } return a;
}

// ── 한글 5.0(hwp): 복합 문서 안의 BodyText/Section 기록을 읽는다
function cfb(b) {
  if (u32(b, 0) !== 0xe011cfd0) fail('kind'); const ss = 1 << u16(b, 30), ms = 1 << u16(b, 32), at = s => (s + 1) * ss, END = 0xfffffffa, cap = b.length / ss + 2, dif = [];
  for (let i = 0; i < 109; i++) { const s = u32(b, 76 + i * 4); if (s < END) dif.push(s); }
  for (let s = u32(b, 68), g = 0; s < END && g++ < cap; s = u32(b, at(s) + ss - 4)) for (let i = 0; i < ss / 4 - 1; i++) { const x = u32(b, at(s) + i * 4); if (x < END) dif.push(x); }
  const fat = []; dif.forEach(s => { for (let i = 0; i < ss / 4; i++) fat.push(u32(b, at(s) + i * 4)); });
  const read = s => { const l = []; for (let g = 0; s < END && g++ < cap; s = fat[s] ?? END) l.push(b.subarray(at(s), at(s) + ss)); const a = new Uint8Array(l.length * ss); l.forEach((x, i) => a.set(x, i * ss)); return a; };
  const dir = read(u32(b, 48)), E = []; for (let p = 0; p + 128 <= dir.length; p += 128) { const n = u16(dir, p + 64); E.push({ name: new TextDecoder('utf-16le').decode(dir.subarray(p, p + Math.max(0, Math.min(64, n) - 2))), type: dir[p + 66], start: u32(dir, p + 116), size: u32(dir, p + 120) }); }
  const mini = read(E[0].start), mf = read(u32(b, 60)), cut = u32(b, 56);
  return n => { const e = E.find(x => x.type === 2 && x.name === n); if (!e) return null; if (e.size >= cut) return read(e.start).subarray(0, e.size);
    const a = new Uint8Array(Math.ceil(e.size / ms) * ms); let s = e.start, p = 0; while (s < END && p < a.length) { a.set(mini.subarray(s * ms, s * ms + ms), p); p += ms; s = u32(mf, s * 4); } return a.subarray(0, e.size); };
}
async function hwp(b) {
  const get = cfb(b), h = get('FileHeader'); if (!h) fail('kind'); const f = u32(h, 36); if (f & 2) fail('lock'); if (f & 4) fail('dist'); const out = [];
  for (let i = 0; ; i++) {
    let d = get('Section' + i); if (!d) break; if (f & 1) d = await inflate(d); const st = [];
    for (let p = 0; p + 4 <= d.length;) {
      const v = u32(d, p), tag = v & 1023, lv = v >>> 10 & 1023; let n = v >>> 20; p += 4; if (n === 4095) { n = u32(d, p); p += 4; }
      while (st.length && lv <= st.at(-1).lv) st.pop(); const T = st.at(-1);
      if (tag === 71 && n >= 4 && u32(d, p) === 0x74626c20) { const t = { lv, cells: [], cell: null, on: false }; if (!T) out.push(t); st.push(t); }
      else if (tag === 77 && T) T.on = true;
      else if (tag === 72 && T?.on && lv === T.lv + 1 && n >= 16) T.cells.push(T.cell = { c: u16(d, p + 8), r: u16(d, p + 10), cs: u16(d, p + 12) || 1, rs: u16(d, p + 14) || 1, s: '' });
      else if (tag === 67) { let s = ''; for (let q = p; q + 1 < p + n; q += 2) { const c = u16(d, q); if (c > 31) s += String.fromCharCode(c); else if (c === 10) s += '\n'; else if (c === 9) { s += ' '; q += 14; } else if (c === 30 || c === 31) s += ' '; else if (c === 24) s += '-'; else if (c && c < 24 && c !== 13) q += 14; } if (T) { if (T.cell) T.cell.s += (T.cell.s ? '\n' : '') + s; } else out.push({ p: s }); }
      p += n;
    }
  }
  if (!out.length) fail('empty'); return out.map(x => x.cells ? { g: grid(x.cells) } : x);
}
// 합친 칸은 차지한 자리마다 같은 칸을 넣어, 어느 줄에서 보아도 날짜를 알 수 있게 한다
function grid(cells) { const g = []; cells.forEach(c => { c.s = c.s.trim(); for (let r = c.r; r < c.r + Math.min(c.rs, 400); r++) for (let k = c.c; k < c.c + Math.min(c.cs, 60); k++) (g[r] ??= [])[k] = c; }); return Array.from(g, r => Array.from(r || [], c => c || { s: '' })); }

// ── 한글(hwpx)·워드(docx): 압축을 풀어 XML을 읽는다
function zip(b) {
  let e = b.length - 22; while (e >= 0 && u32(b, e) !== 0x06054b50) e--; if (e < 0) fail('kind'); const F = {}; let p = u32(b, e + 16);
  for (let i = u16(b, e + 10); i-- && u32(b, p) === 0x02014b50;) { const nl = u16(b, p + 28); F[new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl))] = { m: u16(b, p + 10), n: u32(b, p + 20), o: u32(b, p + 42) }; p += 46 + nl + u16(b, p + 30) + u16(b, p + 32); }
  const raw = async n => { const f = F[n]; if (!f) return null; const s = f.o + 30 + u16(b, f.o + 26) + u16(b, f.o + 28), d = b.subarray(s, s + f.n); return f.m ? inflate(d) : d; };
  return { names: Object.keys(F), raw, async xml(n) { const d = await raw(n); if (!d) return null; const x = new DOMParser().parseFromString(new TextDecoder().decode(d), 'application/xml'); return x.querySelector('parsererror') ? null : x; } };
}
const kids = (e, n) => [...e.children].filter(x => x.localName === n), num = v => Number(v) || 0;
function words(e) { let s = ''; for (const x of e.children) { if (x.localName === 'tbl') continue; if (x.localName === 't') s += x.textContent; else if (x.localName === 'tab') s += ' '; else if (x.localName === 'br' || x.localName === 'lineBreak') s += '\n'; else if (x.localName !== 'Fallback') s += words(x); } return s; }
function table(t) {
  const cells = [], up = {}; kids(t, 'tr').forEach((tr, r) => { let k = 0; kids(tr, 'tc').forEach(tc => {
    const s = [...tc.getElementsByTagName('*')].filter(x => x.localName === 'p').map(words).join('\n'), a = kids(tc, 'cellAddr')[0], sp = kids(tc, 'cellSpan')[0];
    if (a) return cells.push({ r: num(a.getAttribute('rowAddr')), c: num(a.getAttribute('colAddr')), rs: num(sp?.getAttribute('rowSpan')) || 1, cs: num(sp?.getAttribute('colSpan')) || 1, s });
    const pr = kids(tc, 'tcPr')[0], at = (n, d) => { const x = pr && kids(pr, n)[0]; return x ? [...x.attributes].find(y => y.localName === 'val')?.value ?? '' : d; }, cs = num(at('gridSpan', 1)) || 1, vm = at('vMerge', null);
    if (vm !== null && vm !== 'restart' && up[k]) up[k].rs++; else { const c = { r, c: k, rs: 1, cs, s }; cells.push(c); up[k] = vm === 'restart' ? c : null; } k += cs; }); }); return { g: grid(cells) };
}
function flow(e, out) { for (const x of e.children) { if (x.localName === 'tbl') out.push(table(x)); else if (x.localName === 'p') { out.push({ p: words(x) }); const find = y => { for (const z of y.children) z.localName === 'tbl' ? out.push(table(z)) : find(z); }; find(x); } else flow(x, out); } return out; }
async function office(b, ext) { const z = zip(b), n = ext === 'docx' ? ['word/document.xml'] : z.names.filter(x => /^Contents\/section\d+\.xml$/i.test(x)).sort((a, b) => a.match(/\d+/)[0] - b.match(/\d+/)[0]), out = []; for (const x of n) { const d = await z.xml(x); if (d) flow(d.documentElement, out); } if (!out.length) fail('empty'); return out; }

// ── PDF: 글자 위치로 줄을 만든다. 표의 칸은 알 수 없어 한 줄 안의 날짜와 숫자로 읽는다
async function pdf(b) {
  const lib = await import('./pdf.min.mjs'); lib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.mjs'; const doc = await lib.getDocument({ data: b, isEvalSupported: false }).promise, out = [];
  for (let i = 1; i <= Math.min(doc.numPages, 40); i++) {
    const L = []; for (const t of (await (await doc.getPage(i)).getTextContent()).items) { if (!t.str?.trim()) continue; const x = t.transform[4], y = t.transform[5], h = Math.abs(t.transform[3]) || t.height || 10; let l = L.find(l => Math.abs(l.y - y) < Math.min(h, l.h) * .45); if (!l) L.push(l = { y, h, t: [] }); l.t.push({ x, e: x + t.width, h, s: t.str }); }
    L.sort((a, b) => b.y - a.y).forEach(l => { l.t.sort((a, b) => a.x - b.x); let s = '', e = null; l.t.forEach(t => { const g = e === null ? 0 : t.x - e; s += (g > t.h * .7 ? '   ' : g > t.h * .15 ? ' ' : '') + t.s; e = t.e; }); out.push({ p: s, row: true }); });
  }
  doc.destroy(); if (!out.length) fail('scan'); return out;
}

// ── 내용 찾기
const two = n => String(n).padStart(2, '0'), iso = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? `${y}-${two(m)}-${two(d)}` : ''; }, WD = '일월화수목금토', wd = d => WD[new Date(d + 'T00:00Z').getUTCDay()], next = (d, n = 1) => new Date(Date.parse(d + 'T00:00Z') + n * 864e5).toISOString().slice(0, 10);
const DATE = /(?:(20\d\d)\s*[.\-\/년]\s*)?(?<!\d)(\d{1,2})\s*(?:[.\/\-]|월)\s*(\d{1,2})(?!\d)\s*(?:일|\.)?\s*(?:\(\s*([월화수목금토일])\s*(?:요일)?\s*\))?/g;
const dates = s => [...String(s).matchAll(DATE)].map(m => ({ y: Number(m[1]) || 0, m: Number(m[2]), d: Number(m[3]), w: m[4] || '', i: m.index, e: m.index + m[0].length })).filter(x => x.m >= 1 && x.m <= 12 && x.d >= 1 && x.d <= 31);
const sp = s => s.split('').join('\\s*'), LAB = { name: ['강좌명', '과목명', '과정명', '프로그램명', '교과목명', '교과목'], who: ['담당강사', '담당교사', '지도교사', '지도강사', '강사명', '강사', '담당'], term: ['교육기간', '강의기간', '수업기간', '운영기간', '지도기간', '학습기간', '기간'], rate: ['시간당강사료', '강사료'], project: ['사업명'], aim: ['운영목표', '교육목표', '수업목표'], method: ['주요강의방법', '강의방법', '수업방법'], place: ['교육장소', '수업장소', '강의장소', '장소'], pick: ['선발방법', '교육대상', '수강대상', '대상'], topic: ['주요교육내용'], days: ['수업요일', '강의요일', '요일', '수업일시', '강의일시', '수업시간', '강의시간', '교육시간'] };
const RX = Object.fromEntries(Object.entries(LAB).map(([k, v]) => [k, new RegExp(`^[\\s\\d.()\\-•·○◦□■*①-⑳가-하]{0,8}?(?:${v.map(sp).join('|')})\\s*(?:\\([^)]*\\))?\\s*[:：]\\s*(.*)$`)])), ONLY = Object.fromEntries(Object.entries(LAB).map(([k, v]) => [k, new RegExp(`^(?:${v.map(sp).join('|')})$`)]));
function lines(b) { // 표 안에 ‘강좌명 | 이름’처럼 나뉜 칸도 ‘강좌명 : 이름’으로 본다
  if (b.g) return b.g.flatMap(r => { const u = r.filter((c, i) => c.s && r.indexOf(c) === i); return u.flatMap((c, i) => { const k = Object.keys(ONLY).find(k => ONLY[k].test(c.s.trim())); return k && u[i + 1] ? [`${LAB[k][0]} : ${u[i + 1].s.replace(/\n/g, ' ')}`] : c.s.split('\n'); }); });
  if (b.row) { const m = b.p.trim().match(/^(.{2,14}?)\s{3,}(.+)$/), k = m && Object.keys(ONLY).find(k => ONLY[k].test(m[1])); if (k) return [`${LAB[k][0]} : ${m[2]}`]; } // PDF의 표 한 줄
  return b.p.split('\n');
}
const first = (L, k) => { for (const s of L) { const m = s.match(RX[k]); if (m && m[1].trim()) return m[1].trim(); } return ''; };
function hoursOf(s) { s = String(s).trim(); const r = s.match(/(\d{1,2})\s*[:시]\s*(\d{2})?\D*[~\-–∼]\D*(\d{1,2})\s*[:시]\s*(\d{2})?/); if (r) { const h = (r[3] * 60 + num(r[4]) - r[1] * 60 - num(r[2])) / 60; return h > 0 && h <= 12 ? Math.round(h) : 0; } const m = s.match(/^\(?(\d{1,2}(?:\.\d)?)\s*(?:시간|h|H|차시)?\)?$/); return m && m[1] > 0 && m[1] <= 12 ? Number(m[1]) : 0; }
const people = s => s.split(/[,，·\/、&]|\s{2,}|\s+및\s+|\s(?=[가-힣]{2,4}(?:\s|$))/).map(x => x.replace(/\([^)]*\)|선생님|강사님|\s(?:강사|교사)$|^(?:강사|교사)\s/g, '').trim()).map(x => /^[가-힣](?:\s[가-힣]){1,3}$/.test(x) ? x.replace(/\s/g, '') : x).filter(x => /^[가-힣]{2,5}$/.test(x) && !/외부|강사|교사|미정|추후|담당|예정/.test(x));

function course(B, file, now) {
  const L = B.flatMap(lines).map(s => s.replace(/\u00a0/g, ' ').trim()).filter(Boolean), all = L.join('\n'), warn = [], c = { warn };
  c.name = first(L, 'name').replace(/\s+/g, ' '); if (!c.name) { const t = all.match(/[<《〈「\[]?\s*([^\n<《〈「\[]{2,60}?)\s*(?:방과후\s*)?(?:학습|수업|강의|교육)?\s*계획서/); c.name = t && !/강좌명|운영목표|^[\s\d()]*(학년도|학습|수업|강의|교육|방과후|특기적성|프로그램|년|기|\s)+$/.test(t[1]) ? t[1].replace(/^[<\s]+/, '').trim() : ''; }
  c.teachers = [...new Set(people(first(L, 'who')))].slice(0, 10); c.project = first(L, 'project'); c.rate = (first(L, 'rate').match(/\d[\d,]{3,}/) || [''])[0].replace(/,/g, ''); ['aim', 'method', 'place', 'topic'].forEach(k => c[k] = first(L, k)); { const k = first(L, 'pick'), m = k.match(/^(?:신청자|대상\s*학생\s*전체)\s*\((.*)\)$/); c.pick = (m ? m[1] : k.replace(/\s*신청자+\s*$/, '')).replace(/\s*(\d+)\s*명$/, (_, n) => { c.size = n; return ''; }).trim(); } c.daily = num((all.match(/1\s*일\s*(\d{1,2})\s*시간/) || [])[1]); c.total = num((all.match(/총\s*(\d{1,3})\s*시간/) || [])[1]);
  const tm = file.match(/(?<!\d)(\d)\s*기(?![가-힣])/) || all.match(/(?<!\d)(\d)\s*기\s*방과후/); c.term = tm ? tm[1] + '기' : '';
  // 날짜표: ‘일자’ 칸이 있는 표를 먼저 찾고, 없으면(PDF) 날짜로 시작하는 줄을 읽는다
  const rows = []; let form = '';
  for (const b of B) { if (!b.g) continue; const hi = b.g.findIndex(r => r.some(x => /^(수업|강의|교육)?\s*(일\s*자|날\s*짜|월\s*일|일\s*시|일\s*정|요\s*일)/.test(x.s))); if (hi < 0) continue;
    const H = b.g[hi], di = H.findIndex(x => /^(수업|강의|교육)?\s*(일\s*자|날\s*짜|월\s*일|일\s*시|일\s*정|요\s*일)/.test(x.s)), ti = H.findLastIndex(x => /시\s*간|시\s*수/.test(x.s) && x !== H[di]), wi = H.findIndex(x => /강\s*사|담\s*당|지도\s*교사/.test(x.s)), ci = H.findIndex(x => /^(교육|수업|학습|강의)?\s*(내\s*용|주\s*제|단\s*원)/.test(x.s)), xi = H.findIndex((x, i) => i !== ci && /세\s*부|방\s*법/.test(x.s));
    b.g.slice(hi + 1).forEach(r => { const x = r[di]; if (!x?.s || x === H[di]) return; rows.push({ key: x, s: x.s, hc: ti >= 0 ? r[ti] : null, h: ti >= 0 ? hoursOf(r[ti]?.s || '') : 0, t: wi >= 0 ? people(r[wi]?.s || '') : c.teachers.filter(t => x.s.includes(t)), a: ci >= 0 ? r[ci]?.s : '', b: xi >= 0 ? r[xi]?.s : '' }); }); }
  if (!rows.length) L.forEach(s => { if (RX.term.test(s) || /[~∼–]\s*(?:20\d\d|\d{1,2}\s*[.\/월])/.test(s)) return; const d = dates(s)[0]; let rest, key;
    if (d && d.i <= 14 && /^[\s\d.\-]*$/.test(s.slice(0, d.i))) { key = s.slice(d.i, d.e); rest = s.slice(d.e); } else { const w = s.match(/^\s*\d{1,3}\s{1,}([월화수목금토일])(?:요일)?(?=\s)/); if (!w) return; key = w[1]; rest = s.slice(w[0].length); }
    const n = rest.trim().match(/(?:^|\s)(\d{1,2}\s*(?:시간|h|H)?)$/), h = n ? hoursOf(n[1]) : 0; rows.push({ key: {}, s: key, hc: {}, h, t: c.teachers.filter(t => rest.includes(t)), line: true, ...(([a, b]) => ({ a, b }))((n ? rest.trim().slice(0, -n[1].length) : rest).trim().split(/\s{3,}/).filter(x => !c.teachers.includes(x.trim()))) }); });
  // 기간과 연도: 적힌 연도가 없으면 요일이 맞는 해를 고른다
  const pd = dates(first(L, 'term')), P = rows.map(r => dates(r.s)), marks = pd.concat(P.flat()).filter(x => x.w && !x.y); let y = pd.find(x => x.y)?.y || P.flat().find(x => x.y)?.y || 0; const hint = num((file.match(/(20\d\d)/) || [])[1]) || (/^(\d\d)[_\s.\-]/.test(file) ? 2000 + num(file.slice(0, 2)) : 0) || num((all.match(/(20\d\d)\s*(?:년|학년도)/) || [])[1]);
  if (!y) { const fit = Y => { let k = Y, m0 = 0; return marks.every(x => { if (m0 && x.m < m0 - 6) k++; m0 = x.m; const d = iso(k, x.m, x.d); return d && wd(d) === x.w; }); }, cand = [hint, now, now + 1, now - 1, now - 2].filter(Boolean); y = (marks.length && cand.find(fit)) || cand[0]; if (marks.length && !cand.some(fit)) warn.push('적힌 요일과 날짜가 맞지 않습니다. 연도와 날짜를 확인해 주세요.'); else if (!marks.length && !hint) warn.push(`계획서에 연도가 없어 ${y}년으로 보았습니다.`); }
  c.year = String(y); const f = pd[0], t = pd[1]; c.from = f ? iso(f.y || y, f.m, f.d) : ''; c.to = t ? iso(t.y || (f.y || y) + (t.m < f.m ? 1 : 0), t.m, t.d) : '';
  // 수업일
  const D = new Map(), add = (d, r) => { if (!d) return; const o = D.get(d) || D.set(d, { d, h: 0, t: '', seen: new Set(), a: new Set(), b: new Set() }).get(d); if (r.a?.trim()) o.a.add(r.a.replace(/\s+/g, ' ').trim()); if (r.b?.trim()) o.b.add(r.b.trim()); if (r.h && !o.seen.has(r.hc || r)) { o.seen.add(r.hc || r); o.h += r.h; } if (r.t[0] && !o.t) o.t = r.t[0]; if (r.t.length > 1) o.two = r.t; };
  let k = c.from ? num(c.from.slice(0, 4)) : y, m0 = c.from ? num(c.from.slice(5, 7)) : 0, cur = c.from, last = null, ld = '';
  rows.forEach((r, i) => { const l = P[i]; if (l.length) l.forEach((x, j) => { if (!x.y && m0 && x.m < m0 - 6) k++; if (x.y) k = x.y; m0 = x.m; const d = iso(x.y || k, x.m, x.d); if (j && /[~∼–]/.test(r.s.slice(l[j - 1].e, x.i))) { form = 'range'; for (let q = next(iso(k, l[j - 1].m, l[j - 1].d)); q < d; q = next(q)) if (!'토일'.includes(wd(q))) add(q, r); } add(d, r); });
    else if (/^\s*[월화수목금토일]\s*(?:요일)?\s*$/.test(r.s) && c.from) { if (r.key !== last) { let q = cur; const w = r.s.trim()[0]; for (let g = 0; g < 7 && wd(q) !== w; g++) q = next(q); ld = q; cur = next(q); last = r.key; form = 'week'; } add(ld, r); } });
  if (!D.size && c.from && c.to) { const m = first(L, 'days').match(/^[^\d:]*/)[0] + ' ' + ((all.match(/매주\s*([월화수목금토일,·\s요]+)/) || [])[1] || ''), w = new Set((m.replace(/요일/g, '').match(/(?<![가-힣])[월화수목금토일]+(?![가-힣])/g) || []).join('')), h = hoursOf(first(L, 'days').replace(/^[^\d]*/, '')) || 0; if (w.size) { for (let q = c.from; q <= c.to && D.size < 300; q = next(q)) if (w.has(wd(q))) add(q, { h, t: [] }); if (D.size) warn.push('계획서에 날짜표가 없어 기간과 요일로 수업일을 계산했습니다. 공휴일과 학교 행사일을 빼 주세요.'); } }
  const list = [...D.values()].sort((a, b) => a.d < b.d ? -1 : 1), none = list.filter(x => !x.h), even = c.total && list.length && Number.isInteger(c.total / list.length) && c.total / list.length <= 12 ? c.total / list.length : 0;
  if (none.length && even && none.length === list.length) list.forEach(x => x.h = even); c.days = list.flatMap(x => { const h = Math.min(12, x.h); return (x.two || [x.t]).map(t => ({ d: x.d, h, t, title: [...x.a].join(', ').slice(0, 60), detail: [...x.b].join('\n').slice(0, 600) })); }); list.forEach(x => (x.two || [x.t]).forEach(t => { if (t && !c.teachers.includes(t)) c.teachers.push(t); }));
  if (!c.from && list.length) c.from = list[0].d; if (!c.to && list.length) c.to = list.at(-1).d; if (c.from) c.year = c.from.slice(0, 4);
  // 확인이 필요한 곳
  if (!c.name) warn.push('강좌명을 찾지 못했습니다. 직접 넣어 주세요.'); if (!c.teachers.length) warn.push('강사 이름을 찾지 못했습니다. 직접 넣어 주세요.'); if (!pd.length) warn.push('교육기간이 적혀 있지 않습니다. 시작일과 종료일을 확인해 주세요.');
  if (!list.length) warn.push('날짜표를 찾지 못했습니다. 수업일을 직접 추가해 주세요.'); if (form === 'week') warn.push('날짜 대신 요일만 적혀 있어 시작일부터 차례로 맞췄습니다. 공휴일이 있으면 고쳐 주세요.'); if (form === 'range') warn.push('‘~’로 묶인 날짜는 사이의 평일을 모두 넣었습니다. 확인해 주세요.');
  const out = list.filter(x => (c.from && x.d < c.from) || (c.to && x.d > c.to)); if (out.length) warn.push(`교육기간 밖의 수업일이 ${out.length}일 있습니다.`); const sum = list.reduce((a, x) => a + x.h, 0); if (c.total && sum && sum !== c.total) warn.push(`계획서에는 총 ${c.total}시간인데 날짜표의 합은 ${sum}시간입니다.`);
  return c;
}

// ── 서류 묶음: 파일 이름은 보지 않고 내용의 제목으로 어떤 서류인지 가린다
const flat = s => String(s || '').replace(/\s/g, ''), TITLE = [['app', /개설(강좌)?신청서/], ['plan', /(학습|수업|강의|교육)계획서/], ['lecture', /출강표/], ['attend', /출석부/]];
async function sniff(b, depth = 0) { // 압축 파일이면 풀어서 그 안의 서류를 모두 꺼낸다
  if (b.length > 4 && u32(b, 0) === 0xe011cfd0) return [await hwp(b)]; if (b[0] === 37 && b[1] === 80 && b[2] === 68) return [await pdf(b)];
  if (u32(b, 0) !== 0x04034b50) fail('kind'); const z = zip(b); if (z.names.some(n => /^Contents\/section\d+\.xml$/i.test(n))) return [await office(b, 'hwpx')]; if (z.names.includes('word/document.xml')) return [await office(b, 'docx')];
  if (depth) fail('kind'); const L = z.names.filter(n => !/\/$|^__MACOSX|(^|\/)[.~]/.test(n)).slice(0, 40), out = []; let err; for (const n of L) { try { out.push(...await sniff(await z.raw(n), 1)); } catch (e) { console.warn(n, e); err = e; } } if (!out.length) throw err || Object.assign(new Error('empty'), { plan: 'empty' }); return out;
}
function split(B) { // 한 파일에 여러 서류가 이어져 있으면 제목마다 끊는다. 출석부·출강표는 작은 제목과 큰 제목이 한 쌍이다
  const out = []; let cur = null, body = 0; for (const b of B) {
    const small = b.g && [...new Set(b.g.flat())].filter(c => c.s).length <= 2, t = !b.g || small ? lines(b).filter(s => s.length < 90).map(flat) : [], k = TITLE.find(([, r]) => t.some(s => r.test(s)))?.[0];
    if (k && (!cur || !cur.kind || body > 0)) { cur = { kind: k, B: [] }; out.push(cur); body = 0; } else if (k && cur.kind === 'attend' && k === 'lecture') cur.kind = k; if (!cur) out.push(cur = { kind: '', B: [] }); cur.B.push(b); if (b.g && !small) body++; else if (b.row && /^\s*\d{1,3}\s/.test(b.p)) body++;
  }
  return out.filter(x => x.kind || x.B.some(b => first(lines(b), 'name'))).map(x => ({ ...x, kind: x.kind || 'plan' }));
}
const schoolYear = (L, file) => { const m = L.map(s => s.match(/(20\d\d)\s*(?:학년도|년)/)).find(Boolean); return m ? num(m[1]) : 0; }, termOf = L => { const m = L.map(s => s.match(/(?<!\d)(\d)\s*기(?![가-힣])/)).find(Boolean); return m ? m[1] + '기' : ''; };
// ‘월(9.29, 10.13, 20, 11.3)’처럼 달을 생략한 날짜, ‘01.18~02.05(15일)’ 같은 기간, ‘월, 수’ 요일만 적은 것을 모두 읽는다
function when(s, y) {
  const o = { list: [], from: '', to: '', week: '', n: num((s.match(/(\d{1,3})\s*일\s*\)/) || [])[1]) }, Y = m => y + (m < 3 ? 1 : 0), d = dates(s); if (/[~∼–]/.test(s) && d.length >= 2) { o.from = iso(d[0].y || Y(d[0].m), d[0].m, d[0].d); o.to = iso(d[1].y || Y(d[1].m), d[1].m, d[1].d); return o; }
  let m = 0; for (const x of s.replace(/\d+\s*일\s*\)/, '').matchAll(/(?:(\d{1,2})\s*[.\/월]\s*)?(\d{1,2})(?!\s*[.\/월]?\s*\d)(?!\s*시)/g)) { if (x[1]) m = num(x[1]); if (m && x[2] <= 31) { const v = iso(Y(m), m, num(x[2])); if (v) o.list.push(v); } }
  o.list = [...new Set(o.list)].sort(); o.week = [...new Set((s.match(/(?<![가-힣])[월화수목금토일](?=요일|[,\s·(]|$)/g) || []))].join(''); return o;
}
const FLD = [['name', /^(과목|강좌|강좌명|과목명)$/], ['who', /^(담당|담당강사|담당교사|강사|강사명)$/], ['pick', /^(대상|수강대상)$/], ['size', /^(인원|모집인원|수강인원)$/], ['mode', /^운영형태$/], ['when', /^(진행날짜|운영기간|교육기간|수업기간|진행기간|기간)$/], ['daily', /^(일당|1일|일일|하루)?(수업)?(시간|시수)$/], ['total', /^총(수업)?(시수|시간)$/], ['fee', /^(예상)?수강료(\(원\))?$/], ['fund', /^지원금$/], ['book', /^교재/], ['place', /^(수업|교육)?장소$/], ['goal', /^(수업|교육)?목표$/]];
function appDoc(B) { // 개설신청서: 한 표에 강좌가 열마다 하나씩, 여러 개 들어 있을 수 있다
  const L = B.flatMap(lines).map(s => s.trim()).filter(Boolean), y = schoolYear(L), term = termOf(L), out = []; let T = B.filter(b => b.g).map(b => b.g).find(g => g.some(r => r.some(c => FLD[0][1].test(flat(c.s))))); if (!T) { const R = B.filter(b => b.row).map(b => b.p.trim().split(/\s{3,}/).map(s => ({ s }))); if (R.some(r => FLD[0][1].test(flat(r[0]?.s)))) T = R; } if (!T) return out;
  const nr = T.find(r => r.some(c => FLD[0][1].test(flat(c.s)))), lc = nr.findLastIndex(c => FLD[0][1].test(flat(c.s))), cols = [...new Set(nr.slice(lc + 1))].filter(c => c.s.trim()).map(c => nr.indexOf(c));
  for (const k of cols) {
    const f = {}, ranges = []; for (const r of T) { const lab = [...new Set(r.slice(0, lc + 1))].map(c => flat(c.s)), v = (r[k]?.s || '').replace(/[ \t]+/g, ' ').trim(), h = FLD.find(([, x]) => lab.some(s => x.test(s))); if (h && v && !(h[0] in f)) f[h[0]] = v; const g = lab.map(s => s.match(/^(\d+)(?:~(\d+))?차시/)).find(Boolean); if (g && v) ranges.push({ a: num(g[1]), b: num(g[2] || g[1]), l: v.split('\n').filter(s => !/^[\d\s.~\/()월일]+$/.test(s)).join(', ') }); }
    if (!f.name) continue; const w = when(f.when || '', y || new Date().getFullYear()); out.push({ kind: 'app', name: f.name.replace(/\s+/g, ' '), year: y, term, teachers: people(f.who || ''), pick: f.pick || '', size: (f.size || '').replace(/\D/g, ''), mode: f.mode || '', daily: num((f.daily || '').match(/\d+/)?.[0]), total: num((f.total || '').match(/\d+/)?.[0]), fee: f.fee || '', fund: f.fund || '', book: f.book || '', place: f.place || '', goal: (f.goal || '').replace(/\s*\n\s*/g, ' '), when: w, from: w.from || w.list[0] || '', to: w.to || w.list.at(-1) || '', ranges, days: w.list.map(d => ({ d, h: 0, t: '', title: '', detail: '' })), warn: [] });
  } return out;
}
const ALL = B => B.flatMap(b => b.g ? [...new Set(b.g.flat())].filter(c => c.s).flatMap(c => c.s.split('\n')) : b.p.split('\n')).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
function bookDoc(B, kind) { // 출석부·출강표: 과목명, 지도교사, 날짜, 학생 이름. 출결 표시는 읽지 않는다(시트의 기록이 원본)
  const L = ALL(B), y0 = schoolYear(L), o = { kind, name: '', year: y0, term: termOf(L), teachers: [], days: [], roster: [], warn: [], from: '', to: '' }, tl = L.find(s => /지\s*도\s*교\s*사\s*[:：]/.test(s)) || '';
  const who = (tl.split(/지\s*도\s*교\s*사\s*[:：]/)[1] || '').replace(/\(\s*인\s*\).*/, '').trim(); o.teachers = people(who.replace(/^([가-힣])\s([가-힣])\s?([가-힣])?$/, (_, a, b, c) => a + b + (c || ''))); const t0 = o.teachers[0] || '';
  if (kind === 'lecture') o.name = (L.map(s => s.match(/지\s*도\s*과\s*목\s*[:：]\s*(.*?)(?:\s*지\s*도\s*기\s*간|$)/)?.[1]).find(Boolean) || L.map(s => s.match(/^\(\s*(.+?)\s*\)\s*강사\s*수업/)?.[1]).find(Boolean) || '').trim(); else o.name = (L.find(s => /출석부$/.test(s) && !/방과후\s*수업\s*출석부$/.test(s)) || '').replace(/\s*출석부$/, '').trim();
  const pl = L.find(s => /20\d\d\s*년\s*\d{1,2}\s*월.*[\-~]/.test(s)) || L.find(s => /지\s*도\s*기\s*간/.test(s)) || '', pd = dates(pl), py = num((pl.match(/(20\d\d)\s*년/) || [])[1]), base = pd[0] ? (py || (y0 || new Date().getFullYear()) + (pd[0].m < 3 ? 1 : 0)) : 0; if (pd[0] && pd.length > 1) { o.from = iso(base, pd[0].m, pd[0].d); o.to = iso(base + (pd[1].m < pd[0].m ? 1 : 0), pd[1].m, pd[1].d); }
  const seen = new Map(), ds = []; for (const b of B) { if (!b.g) continue; const g = b.g;
    if (kind === 'attend') { const h = g.findIndex(r => r.some(c => /^성명$|^이름$/.test(flat(c.s)))); if (h < 0) continue; const nc = g[h].findIndex(c => /^성명$|^이름$/.test(flat(c.s))), gc = g[h].findIndex(c => /^학년$/.test(flat(c.s))), cc = g[h].findIndex(c => /^반$/.test(flat(c.s))); let m = 0; (g[h + 2] || []).forEach((c, i) => { if (i <= nc) return; const mm = num(g[h + 1]?.[i]?.s); if (mm >= 1 && mm <= 12) m = mm; const v = num(c.s); if (m && v >= 1 && v <= 31 && c !== g[h][i]) ds.push([m, v, 0]); }); g.slice(h + 3).forEach(r => { const n = r[nc]?.s.replace(/\s/g, ''); if (n && /^[가-힣a-zA-Z○*]{2,20}$/.test(n) && !/^비고$/.test(n) && r[nc] !== r[0]) seen.set([r[gc]?.s, r[cc]?.s, n].join(), { g: gc >= 0 ? r[gc].s.trim() : '', c: cc >= 0 ? r[cc].s.trim() : '', name: n }); }); }
    else { const h = g.findIndex(r => r.some(c => /^교시월일$|^월일/.test(flat(c.s)))); if (h < 0) continue; const dc = g[h].flatMap((c, i) => /^교시월일$|^월일/.test(flat(c.s)) && g[h][i - 1] !== c ? [i] : []); g.slice(h + 1).forEach(r => dc.forEach((k, j) => { const d = dates(r[k]?.s || '')[0]; if (!d || !/월|[.\/]/.test(r[k].s)) return; const per = [...new Set(r.slice(k + 1, (dc[j + 1] ?? r.length + 1) - 1))].filter(c => !/^[-–]$/.test(c.s.trim())); ds.push([d.m, d.d, per.length, j]); })); }
  }
  if (!ds.length) for (const b of B) if (b.row && kind === 'lecture') dates(b.p).forEach(d => ds.push([d.m, d.d, 0, 0]));
  if (kind === 'lecture') ds.sort((a, b) => (a[3] || 0) - (b[3] || 0)); let y = 0, m0 = 0; const first1 = ds[0]; if (first1) y = pd[0] && base ? base + (pd[0].m - first1[0] > 8 ? 1 : 0) : (y0 || new Date().getFullYear()) + (first1[0] < 3 ? 1 : 0);
  ds.forEach(([m, d, h]) => { if (m0 && m < m0 - 6) y++; m0 = m; const v = iso(y, m, d); if (v) o.days.push({ d: v, h, t: t0, title: '', detail: '' }); }); o.days = [...new Map(o.days.map(x => [x.d, x])).values()].sort((a, b) => a.d < b.d ? -1 : 1); o.roster = [...seen.values()];
  if (o.from && o.days.some(x => x.d < o.from || x.d > o.to)) o.warn.push('적힌 지도 기간과 날짜표가 다릅니다. 날짜표의 날짜를 따랐습니다.');
  if (!o.from && o.days.length) { o.from = o.days[0].d; o.to = o.days.at(-1).d; } return o;
}
/** 파일 여러 개(압축 포함)를 읽어 강좌별로 묶는다. one이면(갱신) 모두 한 강좌의 서류로 본다. 돌려주는 값마다 docs에 서류별 원본이 들어 있다. */
export async function readFiles(files, { now = new Date().getFullYear(), one = false } = {}) {
  const P = []; let err; for (const f of files) { try { for (const B of await sniff(f.bytes)) for (const s of split(B)) { if (s.kind === 'app') P.push(...appDoc(s.B)); else if (s.kind === 'plan') P.push(...plans(s.B, f.name || '', now).map(c => ({ ...c, kind: 'plan' }))); else P.push(bookDoc(s.B, s.kind)); } } catch (e) { console.warn(f.name, e); err = e; } }
  const live = P.filter(p => p.name || p.days.length || p.teachers.length || p.roster?.length); if (!live.length) { if (err && !P.length) throw err; fail(P.length ? 'blank' : 'nodoc'); }
  const G = []; for (const k of ['plan', 'app', 'lecture', 'attend']) for (const p of live.filter(p => p.kind === k)) { let g = one ? G[0] : p.name ? G.find(g => flat(g.name) === flat(p.name)) : G.length === 1 ? G[0] : null; if (!g) G.push(g = { name: p.name, docs: [] }); g.docs.push(p); }
  // 강좌가 하나씩뿐인데 제목만 조금 다르면(한쪽만 고친 경우) 같은 강좌로 본다
  if (!one && G.length === 2) { const [a, b] = G, K = g => new Set(g.docs.map(d => d.kind)); if (![...K(b)].some(k => K(a).has(k)) && files.length === 1) { a.docs.push(...b.docs); G.pop(); } }
  return G.map(g => ({ name: g.name, docs: g.docs, kinds: [...new Set(g.docs.map(d => d.kind))], ...join(g.docs) }));
}
// 서류마다 적힌 값을 한 강좌로 합친다. 계획서 → 신청서 → 출강표 → 출석부 순서로 먼저 있는 값을 쓴다
function days2(D, k) { const m = new Map(); D.filter(d => d.kind === k).forEach(d => d.days.forEach(x => { const o = m.get(x.d); if (!o) m.set(x.d, { ...x }); else if (o.t !== x.t) o.two = true; })); return [...m.values()].sort((a, b) => a.d < b.d ? -1 : 1); }
function join(D) {
  const pick = n => D.map(d => d[n]).find(v => Array.isArray(v) ? v.length : v) || '', o = { warn: [...new Set(D.flatMap(d => d.warn || []))] }; for (const n of ['term', 'pick', 'size', 'mode', 'daily', 'total', 'fee', 'fund', 'book', 'place', 'goal', 'aim', 'method', 'topic', 'project', 'from', 'to']) o[n] = pick(n); o.teachers = [...new Set(D.flatMap(d => d.kind === 'plan' || d.kind === 'app' ? d.teachers : []))]; D.forEach(d => { if (d.kind === 'lecture' || d.kind === 'attend') d.teachers.forEach(t => o.teachers.includes(t) || o.teachers.push(t)); });
  const src = Object.fromEntries(['plan', 'app', 'lecture', 'attend'].map(k => [k, days2(D, k)])), use = ['plan', 'lecture', 'attend', 'app'].find(k => src[k].length); o.src = src; o.use = use || ''; const by = new Map([...src.attend, ...src.lecture].map(x => [x.d, x])), hh = new Map(src.lecture.map(x => [x.d, x.h]));
  o.days = (use ? src[use] : []).map(x => ({ ...x, h: x.h || hh.get(x.d) || o.daily || 0, t: x.t || by.get(x.d)?.t || '' })); if (o.days.length) { o.from = o.days[0].d; o.to = o.days.at(-1).d; }
  const ros = new Map(D.flatMap(d => d.roster || []).map(r => [[r.g, r.c, r.name].join(), r])); o.roster = [...ros.values()]; o.ranges = D.find(d => d.ranges?.length)?.ranges || []; o.when = D.find(d => d.when)?.when || null;
  // 다른 서류에 답이 있으면 그 안내는 지운다
  o.warn = o.warn.filter(w => !(o.teachers.length && /강사 이름을 찾지/.test(w)) && !(o.days.length && /날짜표를 찾지|교육기간이 적혀/.test(w)) && !/강좌명을 찾지/.test(w)); if (!D.some(d => d.name)) o.warn.push('강좌명을 찾지 못했습니다. 직접 넣어 주세요.'); if (!o.teachers.length && !o.warn.some(w => /강사/.test(w))) o.warn.push('강사 이름을 찾지 못했습니다. 직접 넣어 주세요.');
  const names = [...new Set(D.filter(d => d.name).map(d => flat(d.name)))]; if (names.length > 1) o.warn.push(`서류마다 과목명이 다릅니다: ${[...new Set(D.map(d => d.name).filter(Boolean))].join(' / ')}`); return o;
}
function plans(B, file, now) { // 한 계획서에 강좌명이 여러 번 나오면 강좌별로 나눈다. 강좌명 앞의 제목·담당 줄도 그 강좌의 것으로 본다
  const at = []; B.forEach((b, i) => { const n = first(lines(b), 'name'); if (n && at.at(-1)?.n !== n) at.push({ i, n }); }); const cut = at.map((a, k) => { if (!k) return 0; let i = a.i; while (i - 1 > at[k - 1].i && !B[i - 1].g && !(B[i - 1].row && dates(B[i - 1].p)[0]?.i <= 14)) i--; return i; });
  return (at.length > 1 ? cut.map((s, k) => B.slice(s, cut[k + 1])) : [B]).map(x => course(x, file, now));
}
// ── 수강생 명단: 엑셀(.xlsx)과 CSV. 머리글(학번·이름·학년·반·번호·핸드폰)을 찾아 읽고, 머리글이 없으면 5자리 학번과 한글 이름을 찾는다
async function grids(b) {
  if (b.length > 4 && u32(b, 0) === 0xe011cfd0) fail('xls'); if (u32(b, 0) === 0x04034b50) {
    const z = zip(b), S = z.names.filter(n => /^xl\/worksheets\/[^/]+\.xml$/i.test(n)).sort((a, c) => (a.match(/\d+/) || [0])[0] - (c.match(/\d+/) || [0])[0]); if (!S.length) fail('kind'); const E = (x, n) => [...x.getElementsByTagNameNS('*', n)], str = x => E(x, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join(''), sx = await z.xml('xl/sharedStrings.xml'), sh = sx ? E(sx, 'si').map(str) : [], out = [];
    for (const n of S.slice(0, 12)) { const x = await z.xml(n); if (!x) continue; out.push(E(x, 'row').slice(0, 3000).map(r => { const l = []; E(r, 'c').forEach((c, i) => { const m = (c.getAttribute('r') || '').match(/^[A-Z]+/), k = m ? [...m[0]].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1 : i, t = c.getAttribute('t'), v = E(c, 'v')[0]?.textContent ?? ''; if (k < 200) l[k] = (t === 's' ? sh[v] : t === 'inlineStr' ? str(c) : /^\d+\.0+$/.test(v) ? v.split('.')[0] : /^[\d.]+e\+?\d+$/i.test(v) ? String(Number(v)) : v) ?? ''; }); return Array.from(l, v => String(v ?? '').trim()); })); } return out;
  }
  let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder('euc-kr').decode(b); } if (/\0/.test(t)) fail('kind'); const sep = (t.split('\n')[0].match(/\t/g) || []).length ? '\t' : ','; return [t.split(/\r?\n/).map(l => { const o = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const h = l[i]; if (h === '"') { if (q && l[i + 1] === '"') { c += h; i++; } else q = !q; } else if (h === sep && !q) { o.push(c.trim()); c = ''; } else c += h; } o.push(c.trim()); return o; })];
}
export async function readRoster(b) {
  const HD = { no: /^(학번|학생번호)$/, name: /^(이름|성명|학생명|학생이름)$/, g: /^학년$/, c: /^(반|학반|학급)$/, n: /^(번호|번)$/, cls: /^(학년반|소속|학과|학년\/반)$/, tel: /(핸드폰|휴대폰|휴대전화|전화|연락처)/ }, clean = s => String(s || '').replace(/[\s()]/g, ''), out = [], seen = new Set();
  for (const G of await grids(b)) { const h = G.slice(0, 20).findIndex(r => r.some(v => HD.name.test(clean(v)))), at = {}; if (h >= 0) G[h].forEach((v, i) => { for (const k in HD) if (!(k in at) && HD[k].test(clean(v))) { at[k] = i; break; } });
    G.slice(h + 1).forEach(r => { const v = k => k in at ? (r[at[k]] || '').trim() : ''; let no = v('no'), name = v('name').replace(/\s+/g, ' '), g = v('g').replace(/\D/g, ''), c = v('c'), cls = v('cls'), p = v('tel').replace(/\D/g, ''); if (h < 0) { no = r.find(x => /^\d{5}$/.test(x)) || ''; name = r.find(x => /^[가-힣]{2,5}$/.test(x)) || ''; p = (r.find(x => /^0?10[-\s]?\d{4}[-\s]?\d{4}$/.test(x)) || '').replace(/\D/g, ''); if (!no || !name) return; }
      if (!name && !no) return; if (!no && g && /^\d+/.test(c) && /^\d+$/.test(v('n'))) no = g + String(parseInt(c)).padStart(2, '0') + v('n').padStart(2, '0'); if (/^10\d{8}$/.test(p)) p = '0' + p; if (!cls) cls = g && c ? `${g}-${c.replace(/반$/, '')}` : c || (/^\d{5}$/.test(no) ? `${no[0]}-${Number(no.slice(1, 3))}` : ''); if (no && seen.has(no)) return; seen.add(no || name); out.push({ no, name, cls, phone: p }); }); if (out.length) break; }
  if (!out.length) fail('noroster'); return out;
}
