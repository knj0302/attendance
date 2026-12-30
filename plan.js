// 강의계획서 읽기: PDF·한글(hwp, hwpx)·워드 파일을 이 기기 안에서 풀어 강좌명, 강사, 기간, 수업일을 찾는다.
// 찾은 내용은 화면에 채워 보여 줄 뿐이고, 선생님이 확인하고 저장해야 반영된다.
const u16 = (b, p) => b[p] | b[p + 1] << 8, u32 = (b, p) => (b[p] | b[p + 1] << 8 | b[p + 2] << 16 | b[p + 3] << 24) >>> 0;
const fail = code => { throw Object.assign(new Error(code), { plan: code }); };
async function inflate(b) { // 한글 파일은 압축 뒤에 군더더기 바이트가 붙기도 해서, 풀린 만큼은 살린다
  const s = new DecompressionStream('deflate-raw'), w = s.writable.getWriter(); w.write(b).catch(() => {}); w.close().catch(() => {}); const r = s.readable.getReader(), out = []; let n = 0;
  try { for (;;) { const { done, value } = await r.read(); if (done) break; out.push(value); if ((n += value.length) > 6e7) fail('big'); } } catch (e) { if (e.plan || !n) throw e; }
  const a = new Uint8Array(n); let p = 0; for (const x of out) { a.set(x, p); p += x.length; } return a;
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
  return { names: Object.keys(F), async xml(n) { const f = F[n]; if (!f) return null; const s = f.o + 30 + u16(b, f.o + 26) + u16(b, f.o + 28), d = b.subarray(s, s + f.n), x = new DOMParser().parseFromString(new TextDecoder().decode(f.m ? await inflate(d) : d), 'application/xml'); return x.querySelector('parsererror') ? null : x; } };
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
  c.name = first(L, 'name').replace(/\s+/g, ' '); if (!c.name) { const t = all.match(/[<《〈「\[]?\s*([^\n<《〈「\[]{2,60}?)\s*(?:방과후\s*)?(?:학습|수업|강의|교육)?\s*계획서/); c.name = t ? t[1].trim() : ''; }
  c.teachers = [...new Set(people(first(L, 'who')))].slice(0, 10); c.project = first(L, 'project'); c.rate = (first(L, 'rate').match(/\d[\d,]{3,}/) || [''])[0].replace(/,/g, ''); ['aim', 'method', 'place', 'topic'].forEach(k => c[k] = first(L, k)); c.pick = first(L, 'pick').replace(/\s*신청자+\s*$/, ''); c.total = num((all.match(/총\s*(\d{1,3})\s*시간/) || [])[1]);
  const tm = file.match(/(?<!\d)(\d)\s*기(?![가-힣])/) || all.match(/(?<!\d)(\d)\s*기\s*방과후/); c.term = tm ? tm[1] + '기' : '';
  // 날짜표: ‘일자’ 칸이 있는 표를 먼저 찾고, 없으면(PDF) 날짜로 시작하는 줄을 읽는다
  const rows = []; let form = '';
  for (const b of B) { if (!b.g) continue; const hi = b.g.findIndex(r => r.some(x => /^(수업|강의|교육)?\s*(일\s*자|날\s*짜|월\s*일|일\s*시|일\s*정|요\s*일)/.test(x.s))); if (hi < 0) continue;
    const H = b.g[hi], di = H.findIndex(x => /^(수업|강의|교육)?\s*(일\s*자|날\s*짜|월\s*일|일\s*시|일\s*정|요\s*일)/.test(x.s)), ti = H.findLastIndex(x => /시\s*간|시\s*수/.test(x.s) && x !== H[di]), wi = H.findIndex(x => /강\s*사|담\s*당|지도\s*교사/.test(x.s)), ci = H.findIndex(x => /^(교육|수업|학습|강의)?\s*(내\s*용|주\s*제|단\s*원)/.test(x.s)), xi = H.findIndex((x, i) => i !== ci && /세\s*부|방\s*법/.test(x.s));
    b.g.slice(hi + 1).forEach(r => { const x = r[di]; if (!x?.s || x === H[di]) return; rows.push({ key: x, s: x.s, hc: ti >= 0 ? r[ti] : null, h: ti >= 0 ? hoursOf(r[ti]?.s || '') : 0, t: wi >= 0 ? people(r[wi]?.s || '') : [], a: ci >= 0 ? r[ci]?.s : '', b: xi >= 0 ? r[xi]?.s : '' }); }); }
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

export async function readPlan(bytes, file, now = new Date().getFullYear()) {
  const ext = file.split('.').pop().toLowerCase(), B = ext === 'pdf' ? await pdf(bytes) : ext === 'hwp' ? await (u32(bytes, 0) === 0x04034b50 ? office(bytes, 'hwpx') : hwp(bytes)) : ext === 'hwpx' || ext === 'docx' ? await office(bytes, ext) : fail('image');
  // 한 파일에 강좌명이 여러 번 나오면 강좌별로 나눈다. 강좌명 앞의 제목·담당 줄도 그 강좌의 것으로 본다
  const at = []; B.forEach((b, i) => { const n = first(lines(b), 'name'); if (n && at.at(-1)?.n !== n) at.push({ i, n }); }); const cut = at.map((a, k) => { if (!k) return 0; let i = a.i; while (i - 1 > at[k - 1].i && !B[i - 1].g && !(B[i - 1].row && dates(B[i - 1].p)[0]?.i <= 14)) i--; return i; });
  return (at.length > 1 ? cut.map((s, k) => B.slice(s, cut[k + 1])) : [B]).map(x => course(x, file, now));
}
