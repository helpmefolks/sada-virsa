const $ = (s, r = document) => r.querySelector(s);
const make = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const mix = (a, b, k) => a + (b - a) * k, ease = k => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2), calm = matchMedia('(prefers-reduced-motion: reduce)');
if (calm.matches) document.head.append(make('style', '', '*{transition:none!important}'));

/* ---------- Reading the data ---------- */
const P = DB.person, MONTHS = 'January February March April May June July August September October November December'.split(' ');
const ORDER = Object.keys(LAND), BLOOD = f => !!LAND[f];
const deep = f => LAND[f]?.deep || '#4b4f63', surname = f => DB.family[f].surname;
const evs = (type, id) => DB.event.filter(e => e.belongsTo.type === type && e.belongsTo.id === id);
const ev = (type, id, t) => evs(type, id).find(e => e.type === t);
const yearOf = e => (e?.startDate ? +e.startDate.slice(0, 4) : null), birth = id => ev('Person', id, 'birth'), death = id => ev('Person', id, 'death'), bornIn = id => yearOf(birth(id)) ?? 1946;
function dateText(d, precision) { if (!d) return ''; const [y, m, day] = d.split('-'), t = [day && +day, m && MONTHS[m - 1], y].filter(Boolean).join(' '); return precision === 'approximate' ? 'about ' + t : t; }
const dt = e => (e ? dateText(e.startDate, e.datePrecision) : ''), place = id => (id ? DB.place[id].name : '');
const cap = s => s[0].toUpperCase() + s.slice(1), count = (n, a, b) => `${n} ${n === 1 ? a : b}`, kidsWord = n => count(n, 'child', 'children');
const parentsOf = id => DB.parentChild.filter(r => r.child === id).map(r => r.parent).sort((a, b) => (P[a].gender === 'female') - (P[b].gender === 'female'));
const childrenOf = id => DB.parentChild.filter(r => r.parent === id).map(r => r.child).sort((a, b) => (P[a].birthOrder && P[b].birthOrder ? P[a].birthOrder - P[b].birthOrder : bornIn(a) - bornIn(b)));
for (const m of Object.values(DB.marriage)) { m.y = yearOf(ev('Marriage', m.id, 'marriage')); m.a = m.partner1; m.b = m.partner2 || 'x-' + m.id; if (!m.partner2) P[m.b] = { id: m.b, unknown: true, name: 'Name not known', lifeStatus: 'unknown' }; m.kids = childrenOf(m.a).filter(k => !m.partner2 || parentsOf(k).includes(m.b)); }
const marriages = id => Object.values(DB.marriage).filter(m => m.a === id || m.b === id).sort((a, b) => a.y - b.y), mate = (m, id) => (m.a === id ? m.b : m.a);
const G = id => P[id].gender || 'none', roles = { child: ['Son', 'Daughter', 'Child'], parent: ['Father', 'Mother', 'Parent'], spouse: ['Husband', 'Wife', 'Partner'] }, role = (id, r) => roles[r][{ male: 0, female: 1 }[G(id)] ?? 2];
function lifespan(id) {
  const p = P[id], b = birth(id), d = death(id), y = e => (e.datePrecision === 'approximate' ? 'c. ' : '') + yearOf(e);
  if (p.unknown) return ''; if (d) return `${b ? y(b) : '?'} to ${y(d)}`; if (p.lifeStatus === 'deceased') return b ? `${y(b)}, died` : 'Died, no dates';
  return b ? y(b) : 'No dates yet';
}
const founder = Object.fromEntries(ORDER.map(f => [f, Object.values(P).filter(p => p.homeFamily === f && !parentsOf(p.id).length).sort((a, b) => bornIn(a.id) - bornIn(b.id))[0].id]));
const storiesOf = id => DB.storyPerson.filter(r => r.person === id).map(r => DB.story[r.story]), mediaOf = id => DB.mediaPerson.filter(r => r.person === id).map(r => DB.media[r.media]);
const tagged = (list, key, id) => list.filter(r => r[key] === id).map(r => r.person);
const crosses = m => m.partner2 && BLOOD(P[m.a].homeFamily) && BLOOD(P[m.b].homeFamily), foreign = (m, f) => (crosses(m) ? [m.a, m.b].map(q => P[q].homeFamily).find(g => g !== f) : null);
const You = Object.values(P).find(p => p.linkedUser)?.id;

/* ---------- How someone is related to you. Worked out, never stored. ---------- */
function ancestors(id, d = 0, via = null, out = {}) { if (!(id in out) || out[id].d > d) { out[id] = { d, via }; parentsOf(id).forEach(p => ancestors(p, d + 1, via || p, out)); } return out; }
function kin(x) {
  if (x === You) return 'You'; const A = ancestors(You), B = ancestors(x), c = Object.keys(A).filter(k => k in B).sort((p, q) => A[p].d + B[p].d - A[q].d - B[q].d)[0]; if (!c) return '';
  const a = A[c].d, b = B[c].d, f = G(x) === 'female', w = (m, n) => (f ? n : m), great = n => 'great-'.repeat(Math.max(0, n));
  if (!b) return a === 1 ? w('father', 'mother') : great(a - 2) + w('grandfather', 'grandmother'); if (!a) return b === 1 ? w('son', 'daughter') : great(b - 2) + w('grandson', 'granddaughter');
  if (a === 1 && b === 1) return w('brother', 'sister'); if (b === 1) return great(a - 2) + w('uncle', 'aunt'); if (a === 1) return great(b - 2) + w('nephew', 'niece'); if (a === b) return a === 2 ? 'cousin' : 'second cousin';
  return a === b + 1 && b === 2 ? `${kin(A[c].via)}’s cousin` : 'distant cousin';
}
function relation(id) { const k = kin(id); if (k === 'You') return 'This is you'; if (k) return `Your ${k}`; for (const m of marriages(id)) { const s = mate(m, id), r = !P[s].unknown && kin(s); if (r) return `${role(id, 'spouse')} of your ${r} ${P[s].name}`; } return ''; }

/* ---------- Drawing ---------- */
const rings = s => `<svg class="rings" viewBox="0 0 34 22" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.600">${s === 'divorced' ? '<circle cx="8.500" cy="11" r="6.500"/><circle cx="25.500" cy="11" r="6.500"/>' : '<circle cx="12.500" cy="11" r="8"/><circle cx="21.500" cy="11" r="8"/>'}</g></svg>`;
// A drawn stand-in for a profile photo, or an outline when there is none
function bust(id, attrs = '', age) {
  const p = P[id], f = p.gender === 'female', open = `<svg ${attrs} viewBox="0 0 48 48" aria-hidden="true">`;
  if (!p.profilePhoto) return open + `<rect width="48" height="48" fill="#a9b1c1"/><g fill="#e3e7ee">${f ? '<path fill="#c6ccd8" d="M11 38V21a13 14 0 0 1 26 0v17z"/><path d="M5 50c0-11 8-14 19-14s19 3 19 14z"/><path d="M21 29h6v9h-6z"/><ellipse cx="24" cy="22.500" rx="8.500" ry="10"/>' : p.gender ? '<ellipse cx="24" cy="20.500" rx="9.500" ry="11.500"/><path d="M4 50c0-12 9-16 20-16s20 4 20 16z"/>' : '<circle cx="24" cy="21" r="10.500"/><path d="M6 50c0-11 8-15 18-15s18 4 18 15z"/>'}</g></svg>`;
  let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const y = bornIn(id), a = age ?? 2026 - y, old = a > 74, mid = a > 56, sepia = y < 1930 && age == null;
  const skin = ['#c98e62', '#a96f45', '#d9a577', '#8f5a37'][h % 4], hair = old ? '#d9d6d2' : mid ? '#5c524e' : ['#221a1c', '#33221c', '#1c1c28'][h % 3];
  const cloth = ['#b8483f', '#2e6f8e', '#d99a35', '#5a7d3a', '#7a4a8c', '#cf6f91', '#eee6da'][(h >>> 3) % 7], back = ['#bcd3da', '#e6cfae', '#c9d3b4', '#d9c3d3', '#b9c4de'][(h >>> 6) % 5];
  return open + `<g${sepia ? ' style="filter:sepia(.7) saturate(.65)"' : ''}>${attrs.includes('bare') ? '' : `<rect width="48" height="48" fill="${back}"/>`}` +
    (f ? `<path d="M12 ${old ? 27 : 38}V21a12 13 0 0 1 24 0v${old ? 6 : 17}z" fill="${hair}"/>` : '') + `<path d="M5 50c0-11 8-15 19-15s19 4 19 15z" fill="${cloth}"/>` + (f ? '<path d="M15 36l20 14H9z" fill="rgba(255,255,255,.35)"/>' : `<path d="M20 35l4 6 4-6z" fill="${skin}"/>`) +
    `<path d="M20.500 28h7v7a3.500 3.500 0 0 1-7 0z" fill="${skin}"/><ellipse cx="24" cy="22" rx="8.700" ry="10.300" fill="${skin}"/>` +
    (f ? `<path d="M14.800 22c0-9 5-11.500 9.200-11.500s9.200 2.500 9.200 11.500c-2-5-5.500-7-9.200-8.500-3.700 1.500-7.200 3.500-9.200 8.500z" fill="${hair}"/>` : `<path d="M14.600 21c-.6-9 4.400-12 9.400-12s10 3 9.400 12c-1-4-2.400-5.500-4-6-3.500 1-7.500 1-10.800 0-1.600.5-3 2-4 6z" fill="${hair}"/>` + (h % 3 === 0 && a > 25 ? `<path d="M19.500 26.500c2-1.600 7-1.600 9 0-2 .8-7 .8-9 0z" fill="${hair}"/>` : '')) +
    '<g fill="#2a1c18"><circle cx="20.600" cy="22" r="1"/><circle cx="27.400" cy="22" r="1"/></g><path d="M21 27.600q3 2.200 6 0" fill="none" stroke="#5a2c22" stroke-width="1" stroke-linecap="round"/>' + (old && h % 2 ? '<g fill="none" stroke="#333" stroke-width=".8"><circle cx="20.500" cy="22" r="2.800"/><circle cx="27.500" cy="22" r="2.800"/></g>' : '') + '</g></svg>';
}
// Men in an arched window, women in an oval
const SHAPE = { male: 'M8 91V42C8 25 21 21 31 15C37 11 40 8 42 2C44 8 47 11 53 15C63 21 76 25 76 42V91Z', female: 'M42 3C63 3 77 23 77 47S63 92 42 92 7 71 7 47 21 3 42 3Z', none: 'M20 5H64Q76 5 76 17V79Q76 91 64 91H20Q8 91 8 79V17Q8 5 20 5Z' };
let clip = 0;
function frame(id) {
  const d = SHAPE[G(id)], c = 'c' + ++clip;
  return `<svg class="frame ${G(id)}${P[id].lifeStatus === 'deceased' ? ' gone' : ''}" viewBox="0 0 84 94" aria-hidden="true"><clipPath id="${c}"><path d="${d}"/></clipPath><path class="mount" d="${d}"/><path class="edge" d="${d}"/><path class="gap" d="${d}"/><g class="pic" clip-path="url(#${c})">${bust(id, 'x="-5" y="4" width="94" height="94"')}</g></svg>`;
}
// A drawn stand-in for a photo, paper, recording or video
function picture(m) {
  let h = 3; for (const c of m.id) h = (h * 37 + c.charCodeAt(0)) >>> 0; const y = m.date ? +m.date.slice(0, 4) : 1900, open = '<svg class="pic" viewBox="0 0 240 160" aria-hidden="true">';
  if (m.type === 'document') return open + `<rect width="240" height="160" fill="#d8c7a4"/><g transform="rotate(-2 120 80)"><path d="M52 12H188V150H52Z" fill="#f3e8cd"/><path d="M66 32H132" stroke="#6b4a34" stroke-width="5"/><path d="M66 50H172M66 63H166M66 76H174M66 89H150M66 109H170M66 122H140" stroke="#9a8263" stroke-width="2.200"/><circle cx="160" cy="130" r="12" fill="none" stroke="#a3402f" stroke-width="3"/></g></svg>`;
  if (m.type === 'audio') { let s = ''; for (let i = 0; i < 38; i++) { const v = 8 + Math.abs(Math.sin(i * 1.7 + h) * Math.cos(i * .45)) * 62; s += `<path d="M${16 + i * 5.600} ${80 - v / 2}v${v}"/>`; } return open + `<rect width="240" height="160" fill="#22304a"/><g stroke="#ffc2d6" stroke-width="3" stroke-linecap="round">${s}</g></svg>`; }
  const ids = tagged(DB.mediaPerson, 'media', m.id), n = ids.length, w = n > 2 ? 84 : 104;
  return open + `<g style="filter:${y < 1965 ? 'sepia(.85) saturate(.7)' : y < 1990 ? 'sepia(.35)' : 'none'}">${vignette(m.family, 240, 160, h % 7)}${ids.map((p, i) => { const a = y - bornIn(p), k = a < 14 ? .66 : 1, s = w * k; return bust(p, `data-k="bare" x="${120 + (i - (n - 1) / 2) * (n > 2 ? 54 : 74) - s / 2}" y="${162 - s}" width="${s}" height="${s}"`, a); }).join('')}</g>${m.type === 'video' ? '<circle cx="120" cy="80" r="25" fill="rgba(35,26,38,.8)"/><path d="M112 67L134 80 112 93Z" fill="#fff"/>' : ''}</svg>`;
}


/* ---------- Layout: one family at a time, oldest at the top ---------- */
// A family can join any number of others. Each one shows only as a small window onto its land:
// above someone who married in (where their parents would be), or below a couple whose children belong to the other family.
const W = 138, ROW = 276, GAP = 26, MID = 52, BAR = 182, LAND_Y = 66, shut = new Set(['w7']);
const couple = (m, id) => (crosses(m) ? [m.a, m.b].sort((a, b) => (G(a) === 'female') - (G(b) === 'female')) : [id, mate(m, id)]); // a joining couple keeps the same order in both trees
function layout(f, link, from) {
  const at = {}, show = new Set(), doors = {}, pos = {}; let deepest = 0;
  const unit = (id, gen) => {
    const ms = marriages(id), row = ms.length === 2 ? [mate(ms[0], id), id, mate(ms[1], id)] : ms.length ? couple(ms[0], id) : [id];
    const kids = ms.flatMap(m => (shut.has(m.id) ? [] : m.kids.filter(k => P[k].homeFamily === f || !BLOOD(P[k].homeFamily)).map(k => unit(k, gen + 1)))), kw = kids.reduce((s, k) => s + k.w, 0) + GAP * Math.max(0, kids.length - 1);
    return { id, gen, ms, row, kids, kw, w: Math.max(row.length * W, kw) };
  };
  const put = (u, x0) => {
    let x = x0 + (u.w - u.row.length * W) / 2; u.row.forEach(r => { pos[r] = { x: x + W / 2, gen: u.gen }; x += W; }); deepest = Math.max(deepest, u.gen);
    u.ms.forEach(m => { show.add(m.id); const g = foreign(m, f); if (g) { const down = m.kids.length ? P[m.kids[0]].homeFamily === g : P[u.id].gender === 'female'; doors[m.id + g] = { m, g, down, who: mate(m, u.id) }; if (down) deepest = Math.max(deepest, u.gen + .55); } });
    let k = x0 + (u.w - u.kw) / 2; u.kids.forEach(c => { put(c, k); k += c.w + GAP; });
  };
  const top = unit(founder[f], 0); put(top, 0); let ox = 0, oy = 0;
  if (link && from[link.a] && pos[link.a]) { ox = (from[link.a].x + from[link.b].x - pos[link.a].x - pos[link.b].x) / 2; oy = from[link.a].y - pos[link.a].gen * ROW; }
  for (const id in pos) at[id] = { x: pos[id].x + ox, y: pos[id].gen * ROW + oy, gen: pos[id].gen, o: 1 };
  const xs = Object.values(at).map(p => p.x), r = at[founder[f]], w = marriages(founder[f]).map(m => at[mate(m, founder[f])])[0];
  return { f, at, show, doors, ox, oy, cx: (r.x + (w?.x ?? r.x)) / 2, x0: Math.min(...xs) - 74, x1: Math.max(...xs) + 74, y0: oy - 96, y1: oy + deepest * ROW + 158 };
}
function tweener() { let run = 0; return (ms, step, done) => { const me = ++run; if (calm.matches || !ms) { step(1); done && done(); return; } const t0 = performance.now(); requestAnimationFrame(function f(t) { if (me !== run) return; const k = Math.min(1, Math.max(0, (t - t0) / ms)); step(ease(k)); k < 1 ? requestAnimationFrame(f) : done && done(); }); }; }

/* ---------- The tree on screen ---------- */
const stage = $('#stage'), world = $('#world'), lands = $('#lands'), wires = $('#wires'), panel = $('#panel'), view = $('#view'), atlas = $('#atlas'), titleEl = $('#title');
let fam = ORDER.includes(location.hash.slice(1)) ? location.hash.slice(1) : P[You].homeFamily, L = layout(fam), cur = structuredClone(L.at), phone, open = null, back;
const nodes = {}, bonds = {}, ways = {}, wayO = {}, bondO = {}, NS = 'http://www.w3.org/2000/svg';
const spot = cls => { const e = make('div', cls), i = make('div', 'in'); e.append(i); world.append(e); e.inner = i; return e; };
const firstStory = id => storiesOf(id).find(s => tagged(DB.storyPerson, 'story', s.id)[0] === id), firstSound = id => mediaOf(id).find(m => m.type === 'audio' && tagged(DB.mediaPerson, 'media', m.id)[0] === id);
for (const id in P) {
  const p = P[id], e = nodes[id] = spot('node'), b = make('button', 'who', frame(id) + `<b${p.unknown ? ' class="blank-name"' : ''}>${p.name}</b><i>${lifespan(id)}</i>`);
  b.setAttribute('aria-label', p.unknown ? 'Name not known. Open the marriage' : `${p.birthName}, ${lifespan(id)}. Read about their life`); b.onclick = () => (p.unknown ? readMarriage(id.slice(2)) : read(id)); e.inner.append(b);
  const s = firstStory(id), a = !s && firstSound(id); if (id === You) e.inner.append(make('span', 'plaque you', 'You')); else if (s || a) { const q = make('button', 'plaque', s ? `<svg class="book" viewBox="0 0 18 14" aria-hidden="true"><path d="M9 3C7 1 4 1 1 1.500V12C4 11.500 7 11.500 9 13C11 11.500 14 11.500 17 12V1.500C14 1 11 1 9 3ZV13"/></svg><span>${s.title}</span>` : `<svg viewBox="0 0 16 14" aria-hidden="true"><path d="M1 5v4M4.500 2v10M8 4v6M11.500 1v12M15 5v4"/></svg><span>Listen</span>`); q.setAttribute('aria-label', s ? `Read the story: ${s.title}` : `Listen: ${a.caption}`); q.onclick = () => { read(id); s ? $(`.tale[data-id=${s.id}]>button`, panel).click() : enlarge(a, b); if (s) panel.scrollTop = $(`.tale[data-id=${s.id}]`, panel).offsetTop - 90; }; e.inner.append(q); }
}
for (const m of Object.values(DB.marriage)) {
  const g = document.createElementNS(NS, 'g'), nth = [m.a, m.b].map(q => { const l = marriages(q); return l.length > 1 ? l.indexOf(m) + 1 : 0; }).find(Boolean), w = ev('Marriage', m.id, 'marriage'), x = ev('Marriage', m.id, 'divorce'); wires.append(g);
  const path = () => { const p = document.createElementNS(NS, 'path'); g.append(p); return p; }, o = bonds[m.id] = { m, g, wed: path(), stem: path(), tag: spot('wed-tag'), knot: spot('knot'), kids: {} }; o.wed.setAttribute('class', 'wed' + (m.status === 'divorced' ? ' apart' : ''));
  const rb = make('button', '', rings(m.status) + `<span>${nth ? ['', '1st', '2nd', '3rd'][nth] + '<br>' : ''}${m.y ? (w.datePrecision === 'approximate' ? 'c. ' : '') + m.y : ''}${x ? `<br>to ${yearOf(x)}` : ''}</span>`); rb.setAttribute('aria-label', `Marriage of ${P[m.a].name} and ${P[m.b].name}. Open`); rb.onclick = () => readMarriage(m.id); o.tag.inner.append(rb);
  if (m.kids.length) { o.btn = make('button'); o.btn.onclick = () => fold(m.id); o.knot.inner.append(o.btn); }
  for (const k of m.kids) { const t = spot('kid'); t.inner.append(make('div', '', role(k, 'child'))); o.kids[k] = { p: path(), t }; }
  if (crosses(m)) for (const g of new Set([m.a, m.b].map(q => P[q].homeFamily))) { const e = ways[m.id + g] = spot('way'), b = make('button', '', `<span class="lens">${vignette(g)}</span><span class="name"><b>${surname(g)}</b><i></i></span>`), s = path(); s.setAttribute('class', 'thread'); b.onclick = () => go(g, m); e.inner.append(b); e.stem = s; }
}
const reachOf = l => { const v = fitAll(l), s = Math.max(v.s, phone ? .6 : .5), c = (l.x0 + l.x1) / 2, w = Math.max(innerWidth / 2 / s, (l.x1 - l.x0) / 2) - 40; return [c - w, c + w]; };
function ground(l) { // the land behind a tree, with each generation's ridge under its feet
  const n = Math.round(Math.max(...Object.values(l.at).map(p => p.gen))), rows = [], history = evs('Family', l.f).sort((a, b) => yearOf(a) - yearOf(b)); // family events go to the generation that lived them
  for (let g = 0; g <= n; g++) { const here = Object.values(l.at).filter(p => p.gen === g); rows.push({ y: l.oy + g * ROW + LAND_Y, busy: here.map(p => [p.x - 70, p.x + 70]).concat(Object.values(l.doors).filter(d => d.down && l.at[d.who].gen === g - 1).map(d => { const x = (l.at[d.m.a].x + l.at[d.m.b].x) / 2; return [x - 90, x + 90]; })) }); }
  const prime = g => { const y = Object.keys(l.at).filter(i => l.at[i].gen === g && P[i].homeFamily === l.f && birth(i)).map(i => bornIn(i)); return y.length ? y.reduce((a, b) => a + b) / y.length + 32 : 9999; };
  history.forEach(e => { const g = rows.map((_, i) => i).filter(i => !rows[i].line).sort((a, b) => Math.abs(prime(a) - yearOf(e)) - Math.abs(prime(b) - yearOf(e)))[0]; if (g != null && Math.abs(prime(g) - yearOf(e)) < 26) rows[g].line = `${cap(dt(e)).replace(/^[A-Z][a-z]+ (?=\d{4}$)/, m => (m === 'About ' ? 'About ' : ''))}, ${e.title[0].toLowerCase() === 't' || /^(Left|Opened|Planted|Finished|Moved|Printed|Bought)/.test(e.title) ? e.title[0].toLowerCase() + e.title.slice(1) : e.title}`; });
  const e = make('div', 'land', `<svg width="10" height="10" aria-hidden="true">${landscape(l.f, l.cx, rows, l.x0, l.x1, reachOf(l))}</svg>`); e.style.background = `linear-gradient(${LAND[l.f].sky[0]},${LAND[l.f].sky[1]} 62%)`; lands.append(e); return e;
}
const place3 = (e, x, y, o) => { e.style.transform = `translate(${x}px,${y}px)`; e.style.opacity = o; e.style.visibility = o < .02 ? 'hidden' : ''; };
function draw() {
  for (const id in nodes) { const c = cur[id]; place3(nodes[id], c?.x || 0, c?.y || 0, c?.o || 0); }
  for (const k in bonds) {
    const o = bonds[k], a = cur[o.m.a], b = cur[o.m.b], v = a && b ? Math.min(a.o, b.o) : 0; o.g.style.visibility = v < .02 ? 'hidden' : ''; o.wed.style.opacity = v;
    const doors = Object.keys(ways).filter(q => q.startsWith(k) && ways[q].dataset.m === k); if (v < .02) { [o.tag, o.knot, ...Object.values(o.kids).map(q => q.t), ...doors.map(q => ways[q])].forEach(e => place3(e, 0, 0, 0)); continue; }
    const l = Math.min(a.x, b.x) + 48, r = Math.max(a.x, b.x) - 48, x = (a.x + b.x) / 2, y = a.y + MID, bar = a.y + BAR, seen = Math.max(0, ...o.m.kids.map(q => cur[q]?.o || 0), shut.has(k) && !doors.some(q => ways[q].down && wayO[q] > .5) ? 1 : 0);
    o.wed.setAttribute('d', `M${l} ${y - 3}H${r}M${l} ${y + 3}H${r}`); o.stem.setAttribute('d', `M${x} ${y + 12}V${bar}`); o.stem.style.opacity = seen * v; place3(o.tag, x, y, v); place3(o.knot, x, bar, o.btn ? seen * v : 0);
    for (const q in o.kids) { const c = cur[q], { p, t } = o.kids[q], u = c?.o || 0; p.style.opacity = u; if (u < .02) { place3(t, 0, 0, 0); continue; } const z = Math.min(22, Math.abs(c.x - x) / 2), s = Math.sign(c.x - x); p.setAttribute('d', `M${x} ${bar}${s ? `H${c.x - s * z}Q${c.x} ${bar} ${c.x} ${bar + z}` : ''}V${c.y + 2}`); place3(t, c.x, bar + 34, u * v); }
    for (const q of doors) { const e = ways[q], u = (wayO[q] || 0) * v, w = cur[e.who]; e.stem.style.opacity = u; if (u < .02 || !w) { place3(e, 0, 0, 0); continue; } if (e.down) { e.stem.setAttribute('d', `M${x} ${y + 12}V${a.y + 172}`); place3(e, x, a.y + 204, u); } else { e.stem.setAttribute('d', `M${w.x} ${w.y - 20}V${w.y}`); place3(e, w.x, w.y - 44, u); } }
  }
}
for (const q in ways) { const m = Object.values(DB.marriage).find(m => q.startsWith(m.id) && ORDER.includes(q.slice(m.id.length))); ways[q].dataset.m = m.id; }
function aim(l) { for (const q in l.doors) { const d = l.doors[q], e = ways[q]; e.down = d.down; e.who = d.who; e.classList.toggle('down', d.down); $('i', e).textContent = d.down && d.m.kids.length ? kidsWord(d.m.kids.length) : ''; $('button', e).setAttribute('aria-label', `Go to the ${surname(d.g)} family, through ${P[d.m.a].name} and ${P[d.m.b].name}`); } }
function knots() { for (const k in bonds) { const { btn, m } = bonds[k]; if (!btn) continue; const s = shut.has(k), f = P[m.kids[0]].homeFamily; btn.className = s ? 'shut' : ''; btn.textContent = s ? kidsWord(m.kids.length) + (BLOOD(f) ? '' : `, ${surname(f)}`) : ''; btn.setAttribute('aria-expanded', String(!s)); btn.setAttribute('aria-label', `${s ? 'Show' : 'Hide'} ${kidsWord(m.kids.length)} of ${P[m.a].name} and ${P[m.b].name}`); } }
const runner = tweener(), part = (k, a, b) => Math.max(0, Math.min(1, (k - a) / (b - a)));
// Everyone who stays glides; everyone who leaves folds toward the point; everyone who arrives unfolds from it
function morph(next, pt, ms, each, done) {
  const from = structuredClone(cur), to = next.at, ids = new Set([...Object.keys(from), ...Object.keys(to)]), w0 = { ...wayO }; aim(next); L = next;
  runner(ms, k => { ids.forEach(id => { const a = from[id]?.o > .02 ? from[id] : null, b = to[id]; if (a && b) cur[id] = { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), o: mix(a.o, 1, k) }; else if (b) { const q = mix(.35, 1, k); cur[id] = { x: mix(pt.x, b.x, q), y: mix(pt.y, b.y, q), o: part(k, .3, .9) }; } else if (a) { const q = k * .5; cur[id] = { x: mix(a.x, pt.x, q), y: mix(a.y, pt.y, q), o: a.o * (1 - part(k, 0, .45)) }; } else delete cur[id]; });
    for (const q in ways) wayO[q] = next.doors[q] ? mix(w0[q] || 0, 1, part(k, .3, 1)) : (w0[q] || 0) * (1 - part(k, 0, .4)); each && each(k); draw(); }, done);
}
function fold(id) {
  shut.has(id) ? shut.delete(id) : shut.add(id); const m = DB.marriage[id], next = layout(fam, m, cur); knots(); const g = ground(next); g.style.opacity = 0; g.style.transition = 'opacity .5s'; cam.set(); g.offsetWidth; g.style.opacity = 1; const clear = () => { while (g.isConnected && lands.firstElementChild !== g) lands.firstElementChild.remove(); }; calm.matches ? clear() : g.addEventListener('transitionend', clear);
  morph(next, { x: (cur[m.a].x + cur[m.b].x) / 2, y: cur[m.a].y + 60 }, 600, null, light);
}

/* ---------- Moving around ---------- */
const pads = () => (phone ? { l: 10, r: 10, t: 104, b: 30 } : { l: 26, r: 26, t: 34, b: 26 });
const cam = (() => {
  const c = { x: 0, y: 0, s: 1 }, run = tweener(), ps = new Map(); let moved = false, last;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hold = () => { c.x = clamp(c.x, innerWidth * .5 - L.x1 * c.s, innerWidth * .5 - L.x0 * c.s); c.y = clamp(c.y, innerHeight * .4 - L.y1 * c.s, innerHeight * .6 - L.y0 * c.s); };
  const set = () => { const t = `translate(${c.x}px,${c.y}px) scale(${c.s})`; world.style.transform = t; for (const l of lands.children) l.firstElementChild.style.transform = t; world.style.setProperty('--k', clamp(.86 / c.s, 1, 1.4).toFixed(3)); world.classList.toggle('far', c.s < .42); world.classList.toggle('snug', c.s < .78); };
  const zoom = (px, py, s) => { const least = fitAll().s * .72; if (s < least && c.s <= least * 1.02) return openAtlas(); s = clamp(s, least, 1.7); const k = s / c.s; c.x = px - (px - c.x) * k; c.y = py - (py - c.y) * k; c.s = s; };
  const mid = () => { const a = [...ps.values()], n = a.length; return { x: a.reduce((s, p) => s + p.x, 0) / n, y: a.reduce((s, p) => s + p.y, 0) / n, d: n > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0 }; }, stop = () => run(0, () => {});
  stage.addEventListener('pointerdown', e => { ps.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ps.size === 1) moved = false; last = mid(); last.x0 = last.x; last.y0 = last.y; });
  addEventListener('pointermove', e => { if (!ps.has(e.pointerId)) return; ps.set(e.pointerId, { x: e.clientX, y: e.clientY }); const m = mid(); if (!moved && ps.size === 1 && Math.hypot(m.x - last.x0, m.y - last.y0) < 7) return; if (!moved) { stop(); stage.classList.add('drag'); } moved = true; c.x += m.x - last.x; c.y += m.y - last.y; if (m.d && last.d) zoom(m.x, m.y, c.s * m.d / last.d); last = m; hold(); set(); });
  const up = e => { if (!ps.delete(e.pointerId)) return; stage.classList.remove('drag'); if (ps.size) { last = mid(); last.x0 = last.x; last.y0 = last.y; } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  stage.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  stage.addEventListener('wheel', e => { e.preventDefault(); stop(); if (e.ctrlKey) zoom(e.clientX, e.clientY, c.s * Math.exp(-e.deltaY * .008)); else { const tall = (L.y1 - L.y0) * c.s > innerHeight - 40, side = e.shiftKey || (!tall && !e.deltaX); c.x -= e.deltaX + (side ? e.deltaY : 0); c.y -= side ? 0 : e.deltaY; } hold(); set(); }, { passive: false });
  return { c, set, zoomBy(k) { const a = { ...c }; zoom(innerWidth / 2, innerHeight / 2, c.s * k); hold(); const b = { ...c }; Object.assign(c, a); this.glide(b, 250); },
    look: (wx, wy, sx, sy, s) => ({ x: sx - wx * s, y: sy - wy * s, s }), jump(v) { Object.assign(c, v); set(); },
    glide(v, ms = 700) { const a = { ...c }; run(ms, k => { c.s = Math.exp(mix(Math.log(a.s), Math.log(v.s), k)); c.x = mix(a.x, v.x, k); c.y = mix(a.y, v.y, k); set(); }); } };
})();
function fitAll(l = L) { const p = pads(), w = innerWidth - p.l - p.r, h = innerHeight - p.t - p.b, s = Math.min(1.08, w / (l.x1 - l.x0), h / (l.y1 - l.y0)); return { s, x: p.l + w / 2 - (l.x0 + l.x1) / 2 * s, y: p.t + h / 2 - (l.y0 + l.y1) / 2 * s }; }
function home(link) {
  const v = fitAll(), min = phone ? .6 : .5; if (v.s >= min) return v; const s = Math.max(min, Math.min(phone ? .66 : .8, (innerHeight - pads().t - pads().b) / (L.y1 - L.y0))), half = innerWidth / 2 / s; let x = L.cx;
  if (link && L.at[link.a]) { const c = (L.at[link.a].x + L.at[link.b].x) / 2, room = Math.max(0, half - 150); x = Math.max(c - room, Math.min(c + room, x)); } // the joining couple stays in sight
  if (!phone) x = Math.max(Math.min(L.x0 + half - 30, L.x1 - half + 30), Math.min(Math.max(L.x0 + half - 30, L.x1 - half + 30), x)); return cam.look(x, L.y0, innerWidth / 2, pads().t, s);
}
function named() { const F = DB.family[fam]; titleEl.innerHTML = `<b>${F.surname}</b><i>from ${place(F.ancestralPlace)}</i>`; titleEl.setAttribute('aria-label', `The ${F.surname} family, from ${place(F.ancestralPlace)}. Read their story`); titleEl.style.color = deep(fam); document.documentElement.style.setProperty('--deep', deep(fam)); document.documentElement.style.setProperty('--near', LAND[fam].near); }
let trip = 0;
// Into another family: its land opens out of the small window, the couple stays, and the tree refolds around them
function go(f, link, pt) {
  if (f === fam) return close(); const me = ++trip; close(true); [...lands.children].slice(0, -1).forEach(e => e.remove()); const w = link && ways[link.id + f], q = pt || (w && +w.style.opacity > .5 ? $('.lens', w) : link && cur[link.a]?.o > .5 ? $('.frame', nodes[link.a]) : null)?.getBoundingClientRect?.(), x = pt?.x ?? (q ? q.left + q.width / 2 : innerWidth / 2), y = pt?.y ?? (q ? q.top + q.height / 2 : innerHeight / 2), r0 = pt ? pt.r : q ? q.width / 2 : 0, R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  if (!(link && cur[link.a]?.o > .5 && cur[link.b]?.o > .5)) link = null; const l = lands.lastElementChild, next = layout(f, link, cur); fam = f; const g = ground(next), hub = link ? { x: (cur[link.a].x + cur[link.b].x) / 2, y: cur[link.a].y } : { x: next.cx, y: next.oy + 200 };
  titleEl.style.opacity = 0; setTimeout(() => { named(); titleEl.style.opacity = ''; }, calm.matches ? 0 : 420); history.replaceState(null, '', '#' + f);
  if (!link) { cur = {}; for (const k in wayO) wayO[k] = 0; } morph(next, hub, 1250, k => { g.style.clipPath = k < 1 ? `circle(${mix(r0, R, Math.pow(part(k, 0, .85), 1.35))}px at ${x}px ${y}px)` : ''; }, () => { if (me === trip) while (lands.children.length > 1) lands.firstElementChild.remove(); });
  link ? cam.glide(home(link), 1250) : cam.jump(home()); light();
}

/* ---------- All families: one sea, an island for each family, and the couples who joined them on the crossings ---------- */
const bornInto = f => Object.values(P).filter(p => p.homeFamily === f).length;
function openAtlas() {
  if (!atlas.hidden) return; close(true); const w = innerWidth, h = innerHeight, links = Object.values(DB.marriage).filter(crosses), n = ORDER.length, top = phone ? 76 : 84;
  const cols = phone ? 2 : Math.max(2, Math.min(Math.floor(w / 300), Math.ceil(Math.sqrt(n * w / h * .8)))), rows = Math.ceil(n / cols), cw = w / cols, ch = Math.max(phone ? 225 : 275, (h - top - 10) / rows), H = Math.max(h, top + ch * rows + 10), size = Math.min(cw * (phone ? .74 : .62), ch * .92, 330);
  const slot = i => { const q = Math.floor(i / cols), c = i % cols + (q === rows - 1 ? (cols * rows - n) / 2 : 0); return { x: cw * (c + .5) + (q % 2 ? 1 : -1) * cw * (phone ? .05 : .09), y: top + ch * (q + .46) + (i % cols % 2 ? 1 : -1) * ch * (phone ? .1 : .08) }; };
  // Seat families roughly where they come from, with joined ones close and no crossing running over a third island
  const spots = ORDER.map(f => DB.place[DB.family[f].ancestralPlace]), share = (v, k) => { const a = spots.map(p => p[k]), lo = Math.min(...a); return (v - lo) / (Math.max(...a) - lo || 1); }, north = Object.fromEntries(ORDER.map((f, i) => [f, { x: share(spots[i].longitude, 'longitude') * w, y: H - share(spots[i].latitude, 'latitude') * H }]));
  const cost = seat => ORDER.reduce((t, f) => { const p = slot(seat[f]); return t + .6 * Math.hypot(p.x - north[f].x, p.y - north[f].y); }, 0) + links.reduce((t, m) => { const A = P[m.a].homeFamily, B = P[m.b].homeFamily, a = slot(seat[A]), b = slot(seat[B]), l = Math.hypot(a.x - b.x, a.y - b.y); return t + l + ORDER.filter(f => f !== A && f !== B).reduce((u, f) => { const p = slot(seat[f]), k = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l / l)); return u + (Math.hypot(a.x + (b.x - a.x) * k - p.x, a.y + (b.y - a.y) * k - p.y) < size * .6 ? 2000 : 0); }, 0); }, 0);
  const seat = Object.fromEntries(ORDER.map((f, i) => [f, i])); for (let better = 1; better;) { better = 0; for (const a of ORDER) for (const b of ORDER) { const c = cost(seat); [seat[a], seat[b]] = [seat[b], seat[a]]; if (cost(seat) < c - .1) better = 1; else [seat[a], seat[b]] = [seat[b], seat[a]]; } } const at = f => slot(seat[f]);
  const sea = make('div', 'sea'), chart = make('div', 'chart'), rnd = chance(5), most = Math.max(...ORDER.map(bornInto)), tie = m => [P[m.a].homeFamily, P[m.b].homeFamily], mark = (e, fs) => { e.dataset.f = fs.join(' '); return e; }; chart.style.height = H + 'px'; sea.append(chart);
  let waves = ''; for (let y = 40; y < H; y += 46) for (let x = rnd() * 160; x < w; x += 120 + rnd() * 210) waves += `<path d="M${x.toFixed(0)} ${(y + rnd() * 26).toFixed(0)}q8 -7 16 0t16 0"/>`;
  const bend = links.map(m => { const [a, b] = tie(m).map(at), k = .13 * (a.x < b.x ? 1 : -1), mx = (a.x + b.x) / 2 + (b.y - a.y) * k, my = (a.y + b.y) / 2 - (b.x - a.x) * k; return { m, d: `M${a.x} ${a.y}Q${mx} ${my} ${b.x} ${b.y}`, x: (a.x + b.x) / 4 + mx / 2, y: (a.y + b.y) / 4 + my / 2 }; });
  chart.innerHTML = `<svg width="${w}" height="${H}" aria-hidden="true"><g class="waves">${waves}</g>${bend.map(q => `<path class="route" data-f="${tie(q.m).join(' ')}" d="${q.d}"/>`).join('')}</svg>`;
  ORDER.forEach((f, i) => { const q = at(f), k = bornInto(f), b = mark(make('button', 'isle' + (f === fam ? ' here' : ''), `${island(f, DB.family[f].surname, i % 2)}${f === fam ? '<em>You are here</em>' : `<span>${place(DB.family[f].ancestralPlace)}, ${k} people</span>`}`), [f]); b.style.cssText = `left:${q.x}px;top:${q.y}px;width:${size * (.86 + .14 * k / most)}px;--c:${deep(f)}`; b.setAttribute('aria-label', `The ${surname(f)} family, from ${place(DB.family[f].ancestralPlace)}, ${k} people${f === fam ? '. You are here' : ''}`); b.onclick = () => shutAtlas(f); chart.append(b); });
  bend.forEach(({ m, x, y }) => { const c = couple(m), b = mark(make('button', 'pairing', `<span class="faces">${c.map(frame).join('')}</span><span class="who-both">${c.map(q => P[q].name).join(' and ')}</span>`), tie(m)); b.style.cssText = `left:${x}px;top:${y}px`; b.setAttribute('aria-label', `${c.map(q => P[q].name).join(' and ')}, who joined the ${tie(m).map(surname).join(' and ')} families. Open their marriage`); b.onclick = () => shutAtlas(tie(m).includes(fam) ? fam : tie(m)[0], () => readMarriage(m.id)); chart.append(b); });
  // Pointing at an island brings forward the families it is joined to
  const point = e => { const t = e.target.closest?.('.isle,.pairing'), fs = t?.dataset.f.split(' '), on = t && new Set(fs.length > 1 ? fs : links.filter(m => tie(m).includes(fs[0])).flatMap(tie).concat(fs)); chart.classList.toggle('pick', !!t); chart.querySelectorAll('[data-f]').forEach(x => { const g = x.dataset.f.split(' '); x.classList.toggle('lit', !!t && (g.length > 1 ? (fs.length > 1 ? x.dataset.f === t.dataset.f : g.includes(fs[0])) : on.has(g[0]))); }); };
  if (matchMedia('(hover:hover)').matches) { chart.onpointerover = point; chart.onpointerleave = point; }
  const x = make('button', 'close', `Back to ${surname(fam)}`); x.onclick = () => shutAtlas(fam); chart.append(make('h1', '', 'All families')); atlas.replaceChildren(sea, x); atlas.hidden = false; sea.scrollTop = at(fam).y - h / 2;
  hole(isleAt(fam), 700, 1); $('.here', atlas).focus({ preventScroll: true });
}
const isleAt = f => { const b = $(`.isle[data-f=${f}] .land-mass`, atlas).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * .6 }; }, holer = tweener();
function hole(q, ms, closing, done) { const R = Math.hypot(innerWidth, innerHeight); holer(ms, k => { const v = closing ? mix(R, 0, k) : R * k * k, m = v > 1 ? `radial-gradient(circle at ${q.x}px ${q.y}px,transparent ${v}px,#000 ${v + 1}px)` : ''; atlas.style.webkitMask = atlas.style.mask = m; }, done); }
function shutAtlas(f, then) { const q = isleAt(f); if (f !== fam) go(f, null, { ...q, r: 9999 }); hole(q, 900, 0, () => { atlas.hidden = true; atlas.style.webkitMask = atlas.style.mask = ''; then ? then() : titleEl.focus({ preventScroll: true }); }); }

/* ---------- Details ---------- */
function light() {
  stage.classList.toggle('reading', !!open?.near); const near = open?.near; for (const id in nodes) nodes[id].classList.toggle('me', id === open?.id); if (!near) return; const on = (e, v) => e.classList.toggle('lit', !!v);
  for (const id in nodes) on(nodes[id].inner, near.has(id));
  for (const k in bonds) { const o = bonds[k], pair = near.has(o.m.a) && near.has(o.m.b); [o.wed, o.stem, o.tag.inner, o.knot.inner].forEach(e => on(e, pair)); for (const q in o.kids) [o.kids[q].p, o.kids[q].t.inner].forEach(e => on(e, pair && near.has(q))); for (const q in ways) if (ways[q].dataset.m === k) { on(ways[q].inner, pair); on(ways[q].stem, pair); } }
}
// Bring someone into view: open folded branches, or go to the family they are in
function reach(id) {
  if (L.at[id]) return; const homeF = P[id].homeFamily, f = BLOOD(homeF) ? homeF : marriages(id).map(m => P[mate(m, id)].homeFamily).find(BLOOD) || parentsOf(id).map(q => P[q].homeFamily).find(BLOOD);
  const up = x => parentsOf(x).forEach(q => { marriages(q).forEach(m => m.kids.includes(x) && shut.delete(m.id)); up(q); }); up(id); marriages(id).forEach(m => P[mate(m, id)].unknown || up(mate(m, id))); knots();
  if (f !== fam) { const link = Object.values(DB.marriage).find(m => crosses(m) && L.at[m.a] && L.at[m.b] && [P[m.a].homeFamily, P[m.b].homeFamily].includes(f)); go(f, link); } else { const next = layout(fam, null, cur), l = lands.lastElementChild; ground(next); l.remove(); morph(next, { x: next.cx, y: next.oy }, 0); }
}
function show(o, body, x, y) {
  if (!open) back = document.activeElement; open = o; panel.style.setProperty('--hd', deep(o.f)); panel.replaceChildren(body); panel.scrollTop = 0; panel.classList.add('on'); document.body.classList.add('busy'); light(); $('h2', panel).focus({ preventScroll: true });
  const w = phone ? 0 : panel.offsetWidth, s = phone ? .6 : Math.max(.78, Math.min(1, cam.c.s)); cam.glide(cam.look(x, y, (innerWidth - w) / 2, phone ? innerHeight * .2 : innerHeight * .46, s), 700);
}
function close(stay) { if (!open) return; open = null; panel.classList.remove('on'); document.body.classList.remove('busy'); light(); if (!stay) { cam.glide(home(), 650); if (back?.isConnected) back.focus({ preventScroll: true }); } }
const chip = (id, word) => { const b = make('button', 'chip', frame(id) + `<span><b>${P[id].name}</b>${word ? `<i>${word}</i>` : ''}</span>`); if (P[id].unknown) b.disabled = true; b.onclick = () => { view.hidden = true; read(id); }; return b; };
const head = (cls, html) => make('div', 'head ' + cls, html), title = (box, t) => box.append(make('h3', '', t));
function proof(type, id, li) { const s = DB.source.find(r => r.recordType === type && r.recordId === id); if (!s) return; const b = make('button', 'src', s.certainty === 'certain' ? 'Source' : cap(s.certainty)), t = make('span', 'src-text', s.description); t.hidden = true; b.setAttribute('aria-expanded', 'false'); b.onclick = () => { t.hidden = !t.hidden; b.setAttribute('aria-expanded', String(!t.hidden)); }; li.append(t); return b; }
const KIND = { photo: 'Photo', document: 'Document', audio: 'Recording', video: 'Video' };
function shot(m) { const b = make('button', 'shot', picture(m) + `<span>${m.caption}</span>`); b.setAttribute('aria-label', `${KIND[m.type]}: ${m.caption}. Open`); b.onclick = () => enlarge(m, b); return b; }
function enlarge(m, from) {
  const who = tagged(DB.mediaPerson, 'media', m.id), f = make('figure', '', picture(m) + `<figcaption>${m.caption}<p>${[KIND[m.type], cap(dateText(m.date, m.datePrecision) || 'date not known'), place(m.place)].filter(Boolean).join(', ')}</p></figcaption>`), c = make('div', 'chips'), x = make('button', 'close', 'Close');
  who.forEach(id => c.append(chip(id))); f.append(c); x.onclick = () => { view.hidden = true; from.focus({ preventScroll: true }); }; view.replaceChildren(x, f); view.hidden = false; x.focus();
}
function tales(box, list) { if (!list.length) return; title(box, list.length > 1 ? 'Stories' : 'A story'); const w = make('div'); list.forEach(s => { const t = make('div', 'tale'), b = make('button', '', `<b>${s.title}</b><i>Told by ${s.author}</i>`), d = make('div', '', `<p>${s.text}</p>`), r = make('div', 'kinrow'); tagged(DB.storyPerson, 'story', s.id).filter(q => q !== open?.id).forEach(q => r.append(chip(q))); d.append(r); d.hidden = true; b.setAttribute('aria-expanded', 'false'); b.onclick = () => { d.hidden = !d.hidden; b.setAttribute('aria-expanded', String(!d.hidden)); }; t.dataset.id = s.id; t.append(b, d); w.append(t); }); box.append(w); }
// One life as a thread. A second thread runs beside it for the years of a marriage.
function thread(box, items, c, spans = []) {
  const ol = make('ol', 'life'), key = i => i.d || '9999'; items.sort((a, b) => (a.k === 'birth' ? -1 : b.k === 'birth' ? 1 : 0) || key(a).localeCompare(key(b)) || (a.k === 'death' ? 1 : b.k === 'death' ? -1 : 0));
  items.forEach(i => { const li = make('li', i.k), y = +(i.d || '9999').slice(0, 4), s = spans.find(s => (i.k === 'wed' ? i.m === s.m : y >= s.from && y < s.to && !(y === s.from && i.d < s.d))); li.style.setProperty('--c', c); if (s) { li.append(make('span', 'twin')); li.style.setProperty('--t', s.c); }
    li.append(i.k === 'wed' ? make('span', '', rings(i.divorced ? 'divorced' : '')) : make('span', 'dot')); const t = make('time', '', cap([i.when || 'date not known', i.place].filter(Boolean).join(', '))); if (i.t) li.append(t); if (i.go) { const b = make('button', 'link', i.t); b.onclick = i.go; li.append(b); } else if (i.t) li.append(make('b', '', i.t)); if (i.more) li.append(make('span', 'more-text', i.more)); const p = i.e && proof('Event', i.e.id, li); if (p) t.append(p);
    if (i.shot) { if (!i.t) li.append(t); li.append(shot(i.shot)); } ol.append(li); }); box.append(ol);
}
// Photos and papers sit at their moment on the thread: under an event from the same year, or on their own
function weave(items, media) { media.forEach(m => { const y = m.date?.slice(0, 4), at = (m.event && items.find(i => i.e?.id === m.event && !i.shot)) || y && items.find(i => i.d?.slice(0, 4) === y && !i.shot && ['wed', 'other', 'birth'].includes(i.k) && (i.k !== 'wed' || tagged(DB.mediaPerson, 'media', m.id).includes(i.who))); at ? at.shot = m : items.push({ d: m.date, k: 'keep', when: dateText(m.date, m.datePrecision), place: place(m.place), shot: m }); }); return items; }
const plain = e => ({ d: e.startDate, k: ['birth', 'death'].includes(e.type) ? e.type : 'other', when: dt(e) + (e.endDate ? ` to ${e.endDate}` : ''), place: place(e.place), t: e.title || { birth: 'Born', death: 'Died', divorce: 'Divorced' }[e.type] || cap(e.type), more: e.description, e });
const GC = { male: '#3d86c9', female: '#e0558c', none: '#8089a0' };

const top3 = (f, inner, cls = '') => make('div', 'head ' + cls, `<div class="view-of">${f ? vignette(f, 460, 150, 3) : ''}</div>${inner}`);
const signed = r => (r.updatedAt ? make('p', 'signed', `Added by ${DB.user[r.createdBy].name}. Last changed ${dateText(r.updatedAt)}.`) : '');
// Places lived, set out by their real positions, joined in the order they were reached
function journey(box, items) {
  const seen = []; items.filter(i => i.at && i.d).sort((a, b) => a.d.localeCompare(b.d)).forEach(i => { const p = DB.place[i.at], l = seen.at(-1); if (l && Math.hypot(l.p.latitude - p.latitude, l.p.longitude - p.longitude) < .4) return; seen.push({ p, y: i.d.slice(0, 4) }); }); if (seen.length < 2) return;
  const w = 390, h = 176, xs = seen.map(s => s.p.longitude * .92), ys = seen.map(s => -s.p.latitude), k = Math.min((w - 170) / (Math.max(...xs) - Math.min(...xs) || .1), (h - 66) / (Math.max(...ys) - Math.min(...ys) || .1), 40), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2, pt = seen.map((s, i) => ({ ...s, x: w / 2 + (xs[i] - cx) * k, py: h / 2 - 4 + (ys[i] - cy) * k }));
  const spots = {}; pt.forEach(q => { const o = spots[q.p.id]; o ? o.y2.push(q.y) : (spots[q.p.id] = { ...q, y2: [q.y] }); }); const used = [];
  const labels = Object.values(spots).map(q => { const py = pt.find(z => z.p.id === q.p.id), text = q.p.name, hit = (sd, y) => used.some(u => Math.abs(u.y - y) < 32 && (u.side === sd ? Math.abs(u.x - py.x) < 130 : sd * (u.x - py.x) > 0 && Math.abs(u.x - py.x) < 210)) || Object.values(spots).some(o => { const z = pt.find(t => t.p.id === o.p.id), dx = sd * (z.x - py.x); return z !== py && dx > 4 && dx < 100 && z.py > y - 16 && z.py < y + 20; }); let side = py.x > w * .62 ? -1 : 1, ly = py.py + 1; if (hit(side, ly) && !hit(-side, ly)) side = -side; for (let n = 1; hit(side, ly) && n < 14; n++) ly = Math.max(18, Math.min(h - 24, py.py + 1 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 9)); used.push({ side, y: ly, x: py.x }); return `<circle cx="${py.x}" cy="${py.py}" r="6"/><text x="${py.x + side * 12}" y="${ly}" text-anchor="${side < 0 ? 'end' : 'start'}"><tspan class="p">${text}</tspan><tspan class="y" x="${py.x + side * 12}" dy="15">${q.y2.join(', ')}</tspan></text>`; }).join('');
  title(box, 'Places'); box.append(make('div', 'journey', `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${seen.map(s => `${s.p.name} ${s.y}`).join(', then ')}">${pt.slice(1).map((q, i) => { const a = pt[i], mx = (a.x + q.x) / 2 - (q.py - a.py) * .18, my = (a.py + q.py) / 2 + (q.x - a.x) * .18 * -1; return `<path d="M${a.x} ${a.py}Q${mx} ${my} ${q.x} ${q.py}"/>`; }).join('')}${labels}</svg>`));
}
const plus = (e, o) => ({ ...plain(e), at: e.place, ...o });
function read(id) {
  reach(id); const p = P[id], box = make('div', 'in-panel'), par = parentsOf(id), ms = marriages(id), kids = childrenOf(id), b = birth(id), d = death(id), home = BLOOD(p.homeFamily) ? p.homeFamily : null, o = { id, f: home || fam, near: new Set([id, ...par, ...kids, ...ms.map(m => mate(m, id))]) }, rel = relation(id);
  const also = [p.currentName && `Born ${p.birthName}`, p.nickname && `${p.currentName ? 'known' : 'Known'} as ${p.nickname}`].filter(Boolean).join(', '); box.append(top3(o.f, `${frame(id)}<div class="names"><h2 tabindex="-1">${p.currentName || p.birthName}</h2>${also ? `<p>${also}</p>` : ''}${rel ? `<p class="rel">${rel}</p>` : ''}</div>`));
  const age = b && d && b.datePrecision !== 'approximate' ? yearOf(d) - yearOf(b) - ((b.startDate.slice(5) || '00') > (d.startDate.slice(5) || '99') ? 1 : 0) : null, exact = b?.startDate.length > 4 && d?.startDate.length > 4;
  const life = d ? ` Died ${dt(d)}${age ? `, aged ${exact ? '' : 'about '}${age}` : ''}.` : { living: '', deceased: ' Has died, date not known.', unknown: ' Not known if still living.' }[p.lifeStatus];
  box.append(make('p', 'facts', `${b ? `Born ${dt(b)}${b.place ? ' in ' + place(b.place) : ''}.` : 'Birth date not known.'}${life}${p.knownForPlace ? ` ${d || p.lifeStatus === 'deceased' ? 'Remembered in' : 'At home in'} ${place(p.knownForPlace)}.` : ''}`)); if (p.bio) box.append(make('p', 'lead', p.bio));
  const dl = make('dl', 'kin'), row = (t, l) => { if (!l.length) return; const dd = make('dd'); l.forEach(x => dd.append(chip(...x))); dl.append(make('dt', '', t), dd); };
  row('Parents', par.map(q => [q, role(q, 'parent')])); row('Married', ms.map(m => [mate(m, id), m.status === 'divorced' ? `Divorced ${yearOf(ev('Marriage', m.id, 'divorce')) || ''}` : role(mate(m, id), 'spouse') + (m.y ? `, ${m.y}` : '')])); row('Children', kids.map(q => [q, role(q, 'child') + (ms.length > 1 ? ` with ${P[mate(ms.find(m => m.kids.includes(q)), id)].name}` : '')])); if (dl.children.length) { title(box, 'Close family'); box.append(dl); }
  const link = ms.find(m => foreign(m, fam)); if (link) { const g = foreign(link, fam), c = make('button', 'into', `<span class="lens">${vignette(g)}</span><span><b>${surname(g)} family</b><i>${p.homeFamily === g ? `Where ${p.name} was born` : `The family ${p.name} married into`}</i></span>`); c.onclick = () => go(g, link); box.append(c); }
  const items = evs('Person', id).map(e => plus(e)); ms.forEach(m => { const w = ev('Marriage', m.id, 'marriage'), x = ev('Marriage', m.id, 'divorce'); if (P[mate(m, id)].unknown) return; items.push({ d: w?.startDate, k: 'wed', m, who: mate(m, id), when: dt(w), place: place(w?.place), t: `Married ${P[mate(m, id)].name}`, e: w, go: () => readMarriage(m.id) }); if (x) items.push(plus(x, { t: `Divorced ${P[mate(m, id)].name}` })); });
  journey(box, items); kids.forEach(q => { const e = birth(q); items.push({ d: e?.startDate, k: 'kid', when: dt(e), place: place(e?.place), t: `${role(q, 'child')} ${P[q].name} born`, go: () => read(q) }); }); if (p.lifeStatus === 'deceased' && !d) items.push({ k: 'death', t: 'Died' });
  title(box, 'Life'); thread(box, weave(items, mediaOf(id)), GC[G(id)], ms.filter(m => m.y).map(m => ({ m, d: ev('Marriage', m.id, 'marriage').startDate, from: m.y, to: Math.min(yearOf(ev('Marriage', m.id, 'divorce')) || 9998, yearOf(death(mate(m, id))) || 9998), c: GC[G(mate(m, id))] })));
  const keep = open; open = o; tales(box, storiesOf(id)); open = keep; if (!home) box.append(make('p', 'quiet', `The ${surname(p.homeFamily)} family has no tree yet.`)); box.append(signed(p)); show(o, box, L.at[id].x, L.at[id].y + 55);
}
function readMarriage(mid) {
  const m = DB.marriage[mid]; reach(m.a); reach(m.b); const box = make('div', 'in-panel'), w = ev('Marriage', mid, 'marriage'), x = ev('Marriage', mid, 'divorce'), pair = L.at[m.a].x < L.at[m.b].x ? [m.a, m.b] : [m.b, m.a], fs = pair.map(q => P[q].homeFamily).filter(BLOOD);
  const h = top3(null, '', 'two'), pr = make('div', 'pair'); $('.view-of', h).innerHTML = (crosses(m) ? fs : [fs[0]]).map(f => vignette(f, crosses(m) ? 230 : 460, 150, 3)).join(''); pair.forEach((q, i) => { const b = make('button', '', frame(q)); b.setAttribute('aria-label', P[q].name); P[q].unknown ? b.disabled = true : b.onclick = () => read(q); if (i) pr.insertAdjacentHTML('beforeend', rings(m.status)); pr.append(b); }); h.append(pr, make('h2', '', pair.map(q => P[q].name).join(' and '))); $('h2', h).tabIndex = -1; box.append(h);
  const gone = [m.a, m.b].filter(q => death(q)).sort((a, b) => yearOf(death(a)) - yearOf(death(b)))[0], end = yearOf(x) || (gone && yearOf(death(gone))), n = m.y && end ? end - m.y : 0; // being widowed is read from the death, not stored
  box.append(make('p', 'facts', (w ? `Married ${dt(w)}${w.place ? ' in ' + place(w.place) : ''}.` : 'Marriage date not known.') + (m.status === 'divorced' ? ` Divorced${x ? ' in ' + dt(x) : ''}.` : gone && n ? ` Together ${w.datePrecision === 'exact' ? '' : 'about '}${count(n, 'year', 'years')}, until ${P[gone].name} died.` : '')));
  if (m.kids.length) { const dl = make('dl', 'kin'), dd = make('dd'); m.kids.forEach(k => dd.append(chip(k, role(k, 'child')))); dl.append(make('dt', '', 'Children'), dd); box.append(dl); }
  const both = Object.values(DB.media).filter(q => { const t = tagged(DB.mediaPerson, 'media', q.id); return t.includes(m.a) && t.includes(m.b); }), items = evs('Marriage', mid).map(e => ({ ...plain(e), ...(e.type === 'marriage' ? { k: 'wed', t: 'Married', m, who: m.b } : {}) })); if (items.length) { title(box, 'Together'); thread(box, weave(items, both), GC[G(pair[0])], w ? [{ m, d: w.startDate, from: m.y, to: end || 9998, c: GC[G(pair[1])] }] : []); }
  tales(box, storiesOf(m.a).filter(s => tagged(DB.storyPerson, 'story', s.id).includes(m.b))); show({ id: mid, f: fam, near: new Set([m.a, m.b, ...m.kids]) }, box, (L.at[m.a].x + L.at[m.b].x) / 2, L.at[m.a].y + 90);
}
function readFamily(f) {
  const F = DB.family[f], box = make('div', 'in-panel'), born = Object.values(P).filter(p => p.homeFamily === f), pl = DB.place[F.ancestralPlace]; box.append(top3(f, `<div class="names"><h2 tabindex="-1">The ${F.surname} family</h2><p>From ${pl.name}, ${pl.state}, ${pl.country}</p></div>`, 'fam'), make('p', 'facts', `${F.origin} ${born.length} people so far were born into this family.`), make('p', 'lead', F.story));
  const j = make('div', 'joined'); Object.values(DB.marriage).filter(m => foreign(m, f) && [P[m.a].homeFamily, P[m.b].homeFamily].includes(f)).sort((a, b) => a.y - b.y).forEach(m => { const g = foreign(m, f), b = make('button', 'into', `<span class="lens">${vignette(g)}</span><span><b>${surname(g)} family</b><i>${P[m.a].name} and ${P[m.b].name}, ${m.y}</i></span>`); b.onclick = () => go(g, m); j.append(b); }); title(box, 'Joined by marriage'); box.append(j);
  title(box, 'Family history'); thread(box, weave(evs('Family', f).map(plain), Object.values(DB.media).filter(m => m.family === f)), deep(f)); tales(box, Object.values(DB.story).filter(s => s.family === f)); const own = DB.familyMember.filter(r => r.family === f && r.role === 'owner').map(r => cap(r.email.split('@')[0])); box.append(make('p', 'signed', `Looked after by ${own.join(' and ')}.`)); show({ id: f, f, near: null }, box, L.cx, L.y0 + 330);
}

titleEl.onclick = () => readFamily(fam); $('#atlas-open').onclick = openAtlas; $('#shut').onclick = () => close(); stage.addEventListener('click', e => { if (open && !e.target.closest('button')) close(); });
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!view.hidden) $('.close', view).click(); else if (!atlas.hidden) shutAtlas(fam); else close(); }); view.addEventListener('click', e => { if (e.target === view) view.hidden = true; });
$('#zoom').children[0].onclick = () => cam.zoomBy(1.3); $('#zoom').children[1].onclick = () => cam.zoomBy(1 / 1.3);
stage.addEventListener('focusin', e => { stage.scrollTo(0, 0); if (!e.target.matches(':focus-visible') || open) return; const r = e.target.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < 50 || x > innerWidth - 50 || y < 40 || y > innerHeight - 60) cam.glide({ s: cam.c.s, x: cam.c.x + innerWidth / 2 - x, y: cam.c.y + innerHeight / 2 - y }, 300); });
let lw = innerWidth; addEventListener('resize', () => { if (innerWidth === lw && phone) return; lw = innerWidth; phone = lw <= 760; if (!atlas.hidden) { atlas.hidden = true; openAtlas(); } else if (!open) cam.jump(home()); });
phone = innerWidth <= 760; for (const q in L.doors) wayO[q] = 1; aim(L); named(); knots(); ground(L); draw(); cam.jump(home());
