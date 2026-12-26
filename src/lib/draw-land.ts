// The painted scenery, as SVG text. It holds no user data.
// Each generation stands on its own ridge: the oldest are far off and pale, the youngest close and strong in colour.
import type { Landscape } from "./landscapes";

type Land = {
  sky: string[]; sun: string; far: string; near: string; deep: string; amp: number; peaks?: number;
  kit: string[]; // what stands on it, the most typical first
  strew?: string[]; // what is scattered over the hills, if not simply the kit
  leaf?: string; // the colour of its trees, if they are not the colour of the ground
  crop?: { color: string; width: number; dash: string; opacity: number }; // rows along the top of each hill
  kites?: boolean;
};
const LAND: Record<Landscape, Land> = {
  domes: { sky: ['#a9d8de', '#fdeedd'], sun: '#fffaf0', far: '#fbe3cd', near: '#efae8c', deep: '#87301c', amp: 13, kit: ['fort', 'tomb', 'cypress'] },
  palms: { sky: ['#bfe0ee', '#fbf6d2'], sun: '#fffbe0', far: '#d3ead2', near: '#79bd9f', deep: '#0c5a50', amp: 17, kit: ['palm', 'palms', 'hut'] },
  dunes: { sky: ['#cbd3ee', '#fdeac4'], sun: '#fff8e2', far: '#fbeebf', near: '#e6c467', deep: '#6b4a05', amp: 21, kit: ['tomb', 'palms', 'camel'] },
  hills: { sky: ['#cfe9e6', '#f6f7d6'], sun: '#fffde4', far: '#d9e9bf', near: '#9cc272', deep: '#3a5a10', amp: 25, kit: ['trees', 'church', 'palm'] },
  river: { sky: ['#d5cdec', '#fde3e2'], sun: '#fff2ec', far: '#d3dcf1', near: '#8faedc', deep: '#363a8e', amp: 7, kit: ['boat', 'boats', 'hut'] },
  peaks: { sky: ['#bcd3ee', '#fdeae2'], sun: '#fff9f2', far: '#e6ebf5', near: '#a2b4d2', deep: '#274566', amp: 27, kit: ['pines', 'temple', 'pine'], peaks: 1 },
  mustard: { sky: ['#b4daf0', '#fdf7da'], sun: '#fffbe2', far: '#eef0b8', near: '#b3c64a', deep: '#4a4f05', amp: 9, kit: ['shade', 'tubewell', 'trees'], leaf: '#4f8a3a', crop: { color: '#f7c70f', width: 5.5, dash: '.1 8.500', opacity: .95 } },
  wheat: { sky: ['#f8cfa6', '#fff2d2'], sun: '#fff7dc', far: '#f9e6b0', near: '#e0a548', deep: '#6e3208', amp: 8, kit: ['tractor', 'stack', 'shade'], strew: ['stack', 'shade', 'stack', 'tractor', 'shade'], leaf: '#87803a', crop: { color: '#b97a1e', width: 13, dash: '1.600 5.400', opacity: .5 } },
  pind: { sky: ['#f2c3c0', '#fdeccd'], sun: '#fff4e0', far: '#f1dfc2', near: '#cb9f73', deep: '#5b2f18', amp: 11, kit: ['house', 'well', 'shade'], strew: ['house', 'shade', 'well', 'shade', 'cot'], leaf: '#66803f', kites: true },
  chinar: { sky: ['#b5d0ea', '#fdeadb'], sun: '#fff8ea', far: '#e4eee6', near: '#8dbcb0', deep: '#1d4a48', amp: 10, kit: ['chinar', 'shikara', 'cabin'], strew: ['chinar', 'cabin', 'chinar', 'shikara'], crop: { color: '#ffffff', width: 2, dash: '26 34', opacity: .65 }, peaks: 1 },
};
const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), blend = (a: string, b: string, k: number) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const chance = (seed: number) => { let h = seed * 9301 + 49297; return () => ((h = (h * 9301 + 49297) % 233280) / 233280); };
// Small shapes standing on the ground at 0,0
const frond = (x: number, y: number, k = 1) => [[-34, 8], [-27, -13], [-9, -25], [13, -25], [30, -11], [35, 10]].map(([a, b]) => `<path d="M${x} ${y}Q${x + a * .55 * k} ${y + (b - 13) * k} ${x + a * k} ${y + b * k}Q${x + a * .5 * k} ${y + (b - 3) * k} ${x} ${y}Z"/>`).join('');
const palm = (x: number, h: number, lean: number) => `<path d="M${x - 3} 0Q${x + lean * .2} ${-h * .5} ${x + lean - 1.5} ${-h}H${x + lean + 1.5}Q${x + lean * .3 + 4} ${-h * .5} ${x + 4} 0Z"/>${frond(x + lean, -h, .9)}`;
const dome = (x: number, y: number, w: number) => `<path d="M${x - w} ${y}C${x - w * 1.35} ${y - w * .9} ${x - w * .4} ${y - w * 1.3} ${x} ${y - w * 1.9}C${x + w * .4} ${y - w * 1.3} ${x + w * 1.35} ${y - w * .9} ${x + w} ${y}Z"/>`;
const pine = (x: number, h: number) => `<path d="M${x} ${-h}L${x + h * .17} ${-h * .62}H${x + h * .09}L${x + h * .25} ${-h * .32}H${x + h * .13}L${x + h * .31} ${-h * .06}H${x + 3}V0H${x - 3}V${-h * .06}H${x - h * .31}L${x - h * .13} ${-h * .32}H${x - h * .25}L${x - h * .09} ${-h * .62}H${x - h * .17}Z"/>`;
const boat = (x: number, y: number, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-44 -12Q0 6 46 -15Q34 6 6 7Q-30 7 -44 -12Z"/><path d="M-1 -12V-72H2V-12Z"/><path d="M5 -70Q42 -46 34 -17Q20 -22 5 -18Z"/><path d="M-4 -62Q-28 -42 -26 -18Q-14 -22 -4 -19Z"/></g>`;
const SHAPES: Record<string, () => string> = {
  fort: () => `<path d="M-60 0V-34H-54V-39H-47V-34H-40V-39H-33V-34H-26V-39H-19V-34H60V-39H53V-34H46V-39H39V-34H32V0Z"/><path d="M60 0V-34H30V0Z"/>${dome(0, -46, 19)}<path d="M-19 0V-48H19V0Z"/>${dome(-68, -58, 7)}${dome(68, -58, 7)}<path d="M-75 0V-59H-61V0ZM61 0V-59H75V0Z"/>`,
  tomb: () => `<path d="M-32 0V-34H32V0ZM-21 -32V-48H21V-32Z"/>${dome(0, -47, 18)}`,
  cypress: () => '<path d="M-14 0C-26 -30 -20 -60 -13 -76C-5 -58 -1 -28 -11 0ZM12 0C2 -24 6 -46 13 -58C20 -44 25 -22 15 0Z"/>',
  palm: () => palm(0, 82, 12), palms: () => palm(-18, 66, -13) + palm(12, 92, 15), hut: () => '<path d="M-30 0V-22H-40L0 -52L40 -22H30V0Z"/>' + palm(48, 70, 10),
  // Punjab
  shade: () => '<path d="M-6 0C-2 -12 -3 -24 -9 -36H10C4 -24 4 -12 7 0Z"/><path d="M-30 -30C-52 -30 -54 -54 -37 -58C-38 -78 -14 -86 -3 -76C10 -90 36 -80 34 -62C54 -58 50 -31 30 -31C18 -24 -16 -24 -30 -30Z"/>',
  tubewell: () => `<path d="M-34 0V-34H-38V-39H12V-34H8V0Z"/><path d="M8 -22H26Q31 -22 31 -16H26V-17H8Z"/><path fill="#fff" fill-opacity=".75" d="M26 -16H31Q32 -7 35 -4H23Q26 -8 26 -16Z"/><path d="M14 0V-7H46V0Z"/><path fill="#fff" fill-opacity=".45" d="M-22 0V-23H-10V0Z"/>`,
  tractor: () => `<path d="M-30 -20L-26 -48H4L8 -30H36Q41 -30 41 -24V-12H-30Z"/><path d="M27 -29V-46H31V-29Z"/><path fill="#fff" fill-opacity=".5" d="M-20 -29L-18 -43H0L3 -29Z"/><circle cx="-16" cy="-16" r="17"/><circle cx="30" cy="-9" r="10"/><circle cx="-16" cy="-16" r="7" fill="#fff" fill-opacity=".55"/><circle cx="30" cy="-9" r="4" fill="#fff" fill-opacity=".55"/>`,
  stack: () => '<path d="M-24 0C-31 -24 -20 -42 -3 -57V-64H3V-57C20 -42 31 -24 24 0Z"/><path fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2" d="M-27 -14Q0 -8 27 -14M-24 -29Q0 -23 24 -29M-15 -44Q0 -39 15 -44"/>',
  house: () => '<path d="M-50 0V-32H-54V-38H4V-54H0V-60H48V-54H44V0Z"/><path fill="#fff" fill-opacity=".42" d="M-32 0V-20Q-25 -28 -18 -20V0ZM16 0V-24Q24 -33 32 -24V0ZM-8 -14V-23H0V-14Z"/><path d="M-46 -38V-46H-42V-41H-34V-46H-30V-38Z"/>',
  well: () => '<path d="M-26 0V-15H26V0Z"/><path d="M-22 -13V-52H-18V-13ZM18 -13V-52H22V-13ZM-28 -50V-55H28V-50Z"/><circle cx="0" cy="-49" r="8"/><path d="M-.8 -44H.8V-26H-.8ZM-5 -28H5L3.500 -18H-3.500Z"/>',
  cot: () => '<path d="M-30 0V-17H-26V-13H26V-17H30V0H26V-8H-26V0Z"/><path fill="#fff" fill-opacity=".4" d="M-26 -13H26V-10H-26Z"/>',
  chinar: () => '<path d="M-5 0C-2 -12 -3 -26 -10 -42H11C4 -26 4 -12 6 0Z"/><g fill="#d8672c" fill-opacity=".82"><path d="M-28 -32C-50 -30 -56 -50 -42 -60C-48 -78 -28 -92 -14 -84C-6 -102 18 -100 22 -84C42 -88 52 -68 42 -56C54 -44 42 -28 26 -32C14 -22 -14 -22 -28 -32Z"/></g><path fill="#f3a545" fill-opacity=".6" d="M-24 -52C-28 -68 -12 -78 2 -72C14 -76 22 -64 14 -56C6 -46 -14 -42 -24 -52Z"/>',
  shikara: () => '<path d="M-58 -14Q-36 -2 0 -2T62 -18Q48 4 0 4T-58 -14Z"/><path d="M-22 -6V-30H-19V-6ZM19 -6V-30H22V-6Z"/><path fill="#c8453a" fill-opacity=".8" d="M-29 -28Q0 -46 29 -28L26 -22Q0 -28 -26 -22Z"/>',
  cabin: () => '<path d="M-30 0V-26H30V0ZM-38 -24L-18 -52H18L38 -24Z"/><path d="M-9 -44L0 -62L9 -44Z"/><path fill="#fff" fill-opacity=".5" d="M-20 -8V-19H-10V-8ZM10 -8V-19H20V-8ZM-5 0V-18H5V0Z"/>',
  camel: () => '<path d="M-30 0L-27 -27Q-22 -48 -9 -34Q-1 -54 11 -32Q22 -30 26 -44Q27 -56 40 -53L42 -48L33 -45Q32 -26 21 -21L23 0H18L14 -18H-14L-17 0H-22L-23 -18L-26 0Z"/>',
  trees: () => '<path d="M-29 0V-20H-24V0ZM17 0V-26H23V0Z"/><path d="M-26 -14C-50 -16 -48 -44 -34 -46C-28 -60 -8 -54 -9 -40C2 -30 -6 -13 -26 -14ZM20 -20C-2 -20 -2 -48 10 -52C16 -70 36 -64 36 -50C50 -42 44 -19 20 -20Z"/>',
  church: () => '<path d="M-32 0V-34L0 -58L32 -34V0Z"/><path d="M-10 -46V-70L0 -84L10 -70V-46Z"/><path d="M-1.500 -80V-98H1.500V-80ZM-6 -93H6V-90H-6Z"/>',
  boat: () => boat(0, 14), boats: () => boat(-24, 16, .8) + boat(44, 22, .55),
  pine: () => pine(0, 88), pines: () => pine(-26, 70) + pine(2, 98) + pine(29, 62), temple: () => '<path d="M-24 0V-22H-15C-15 -50 -8 -66 -3 -74V-82H3V-74C8 -66 15 -50 15 -22H40V0Z"/>',
};
const leafy = new Set(['shade', 'trees', 'palm', 'palms', 'pine', 'pines', 'cypress']);
const paint = (l: Land, name: string, ground: string, k: number) => (l.leaf && leafy.has(name) ? blend(ground, l.leaf, Math.min(1, k * 2.4)) : blend(ground, l.deep, k));
const cloud = (x: number, y: number, k: number) => `<path transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${k.toFixed(2)})" d="M-92 0C-108 -2 -106 -24 -84 -24C-82 -46 -46 -54 -32 -37C-18 -62 28 -58 34 -33C54 -45 80 -34 76 -17C102 -18 106 -1 90 0Z"/>`;
const bird = (x: number, y: number, k: number) => `M${x.toFixed(0)} ${y.toFixed(0)}q${(-6 * k).toFixed(1)} ${(-8 * k).toFixed(1)} ${(-14 * k).toFixed(1)} ${(-5 * k).toFixed(1)}M${x.toFixed(0)} ${y.toFixed(0)}q${(6 * k).toFixed(1)} ${(-8 * k).toFixed(1)} ${(14 * k).toFixed(1)} ${(-5 * k).toFixed(1)}`;
const kite = (x: number, y: number, k: number, a: string, b: string) => `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(14) scale(${k})"><path fill="${a}" d="M0 -22L17 0L0 22Z"/><path fill="${b}" d="M0 -22L-17 0L0 22Z"/><path fill="none" stroke="${a}" stroke-width="1.500" d="M0 22Q-10 38 2 50T0 76"/></g>`;
const swell = (x: number, s: number, amp: number) => amp * (Math.sin(x / 260 + s * 1.9) + .55 * Math.sin(x / 117 + s * 4.1));
function ridge(y: number, s: number, amp: number, x0: number, x1: number, base: number) { let d = `M${x0} ${base}`; for (let x = x0; x <= x1; x += 26) d += `L${x} ${(y + swell(x, s, amp)).toFixed(1)}`; return d + `V${base}Z`; }
const crest = (x: number, y: number, s: number, amp: number) => y + swell(x, s, amp);
const peaks = (cx: number, y: number, k: number, fill: string, snow: string, at = [[-620, 210], [-400, 300], [-150, 230], [130, 330], [390, 240], [640, 290]]) => at.map(([x, h]) => { const X = cx + x * k, H = h * k; return `<path fill="${fill}" d="M${X - H * .95} ${y}L${X - H * .3} ${y - H * .66}L${X} ${y - H}L${X + H * .36} ${y - H * .6}L${X + H * 1.05} ${y}Z"/><path fill="${snow}" d="M${X - H * .3} ${y - H * .66}L${X} ${y - H}L${X + H * .36} ${y - H * .6}L${X + H * .19} ${y - H * .66}L${X + H * .06} ${y - H * .5}L${X - H * .1} ${y - H * .68}L${X - H * .2} ${y - H * .56}Z"/>`; }).join('');
// Rows of what grows there, following the top of a hill
function crop(l: Land, y: number, s: number, amp: number, x0: number, x1: number, k = 1) {
  if (!l.crop) return '';
  const { color, width, dash, opacity } = l.crop;
  const row = (down: number) => { let d = ''; for (let x = x0; x <= x1; x += 26) d += `${d ? 'L' : 'M'}${x} ${(crest(x, y, s, amp) + down * k).toFixed(1)}`; return d; };
  const dashes = dash.split(' ').map((n) => (Number(n) * k).toFixed(2)).join(' ');
  return [8, 19].map((down, i) => `<path fill="none" stroke="${color}" stroke-width="${(width * k).toFixed(1)}" stroke-opacity="${i ? opacity * .7 : opacity}" stroke-dasharray="${dashes}" stroke-dashoffset="${i * 4}"${width < 10 ? ' stroke-linecap="round"' : ''} d="${row(down)}"/>`).join('');
}
// Shared colours for the drawings. Put these once on the page.
export const landscapeDefs = Object.entries(LAND).map(([f, l]) => `<linearGradient id="sky-${f}" x2="0" y2="1"><stop stop-color="${l.sky[0]}"/><stop offset=".75" stop-color="${l.sky[1]}"/></linearGradient><radialGradient id="sun-${f}"><stop offset=".35" stop-color="${l.sun}" stop-opacity=".8"/><stop offset=".65" stop-color="${l.sun}" stop-opacity=".4"/><stop offset="1" stop-color="${l.sun}" stop-opacity="0"/></radialGradient>`).join('');
export const sky = (f: Landscape) => `linear-gradient(${LAND[f].sky[0]},${LAND[f].sky[1]} 62%)`;

export function vignette(f: Landscape, w = 120, h = 120, seed = 1) {
  const l = LAND[f], g = h * .56, mid = blend(l.far, l.near, .45), k = h / 185;
  const put = (n: string, x: number, y: number, s: number, c: string) => `<g fill="${c}" transform="translate(${x} ${y}) scale(${s})">${SHAPES[n]()}</g>`;
  return `<svg class="scene" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="${w}" height="${h}" fill="url(#sky-${f})"/><circle cx="${w * .74}" cy="${h * .25}" r="${h * .1}" fill="${l.sun}"/>${l.peaks ? peaks(w / 2, g + 6, h / 480, blend(l.far, l.near, .5), '#fff') : ''}
  <path fill="${blend(l.far, l.near, .12)}" d="${ridge(g, seed, l.amp * k, 0, w + 26, h)}"/>${put(l.kit[0], w * .4, crest(w * .4, g, seed, l.amp * k) + 3, k * 1.05, paint(l, l.kit[0], l.near, .3))}${w > 200 ? put(l.kit[1], w * .85, crest(w * .85, g, seed, l.amp * k) + 3, k * .8, paint(l, l.kit[1], l.near, .22)) : ''}
  <path fill="${mid}" d="${ridge(h * .73, seed + 2, l.amp * k, 0, w + 26, h)}"/>${crop(l, h * .73, seed + 2, l.amp * k, 0, w + 26, k)}${put(l.kit[2], w * .77, crest(w * .77, h * .73, seed + 2, l.amp * k) + 3, k * .72, paint(l, l.kit[2], l.near, .42))}<path fill="${l.near}" d="${ridge(h * .88, seed + 5, l.amp * k, 0, w + 26, h)}"/>${crop(l, h * .88, seed + 5, l.amp * k, 0, w + 26, k)}</svg>`;
}
// The colour of the hill the generation numbered i stands on
const hill = (l: Land, i: number, rows: number) => blend(l.far, l.near, i / Math.max(3, rows - 1));
export const ground = (f: Landscape, rows: number) => hill(LAND[f], rows - 1, rows);

// The full landscape behind a tree. rows: [{ y, busy: [[x0, x1]...] }], one per generation
export function landscape(f: Landscape, cx: number, rows: { y: number; busy: number[][]; line?: string }[], x0: number, x1: number) {
  const l = LAND[f], rnd = chance(f.length * 7 + f.charCodeAt(0)), X0 = x0 - 2600, X1 = x1 + 2600, top = rows[0].y;
  let s = `<circle cx="${cx + 390}" cy="${top - 190}" r="185" fill="url(#sun-${f})"/><circle cx="${cx + 390}" cy="${top - 190}" r="56" fill="${l.sun}"/>`;
  // Clouds, and birds going home
  s += '<g fill="#fff" fill-opacity=".55">'; for (let x = cx - 1700; x < cx + 1800; x += 420 + rnd() * 260) s += cloud(x, top - 330 + rnd() * 150, .7 + rnd() * .75); s += '</g>';
  let birds = ''; for (const [x, y] of [[cx + 330, top - 150], [cx + 1250, top - 190]]) for (let i = 0; i < 6; i++) birds += bird(x + i * 27 + rnd() * 14, y - Math.abs(i - 2) * 13 + rnd() * 10, .7 + rnd() * .35);
  s += `<path fill="none" stroke="${l.deep}" stroke-opacity=".38" stroke-width="2" stroke-linecap="round" d="${birds}"/>`;
  if (l.kites) s += kite(cx - 95, top - 190, 1, '#d9483b', '#f3a52c') + kite(cx + 110, top - 235, .8, '#2f7fa8', '#f7d154') + kite(cx + 460, top - 200, .75, '#7d4a97', '#ee7fa6');
  if (l.peaks) s += peaks(cx, top + 40, 1.25, blend(l.sky[1], l.near, .42), '#ffffff');
  const back = blend(l.sky[1], l.far, .75), by = top - 52; s += `<path fill="${back}" d="${ridge(by, 9, l.amp * 1.5, X0, X1, top + 400)}"/>`;
  for (let i = -5; i <= 5; i++) if (i) { const x = cx + i * 285 + (rnd() - .5) * 90; s += `<g fill="${l.leaf && leafy.has(l.kit[Math.abs(i - 1) % 3]) ? blend(back, l.leaf, .3) : blend(back, l.near, .5)}" transform="translate(${x.toFixed(0)} ${(crest(x, by, 9, l.amp * 1.5) + 5).toFixed(0)}) scale(${(1 + rnd() * .5).toFixed(2)})">${SHAPES[l.kit[Math.abs(i - 1) % 3]]()}</g>`; }
  rows.forEach((r, i) => {
    const busy = [...r.busy];
    const fill = hill(l, i, rows.length), base = i === rows.length - 1 ? r.y + 3200 : rows[i + 1].y + 160, shade = `hill-${f}-${i}-${r.y.toFixed(0)}`;
    // Light falls on the top of each hill
    s += `<linearGradient id="${shade}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${(r.y - l.amp).toFixed(0)}" y2="${(r.y + 230).toFixed(0)}"><stop stop-color="${blend(fill, '#ffffff', .24)}"/><stop offset="1" stop-color="${fill}"/></linearGradient><path fill="url(#${shade})" d="${ridge(r.y, i + 1, l.amp, X0, X1, base)}"/><path fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2.500" d="${ridge(r.y, i + 1, l.amp, X0, X1, base).replace(/^M[^L]+L/, 'M').replace(/V[^V]+$/, '')}"/>${crop(l, r.y, i + 1, l.amp, X0 + 1200, X1 - 1200)}`;
    if (r.line) {
      // Family history, written along the hillside in the nearest open ground
      // within the width of the tree, and cut short if there is no room for all of it
      const half = Math.max(560, (x1 - x0) / 2), mid = (x0 + x1) / 2;
      let line = r.line, len = 0, at: number | null = null;
      for (const most of [r.line.length, 32, 22]) {
        if (at !== null || most > r.line.length) continue;
        line = most < r.line.length ? `${r.line.slice(0, most).replace(/\s+\S*$/, '')}…` : r.line;
        len = line.length * 9 + 24;
        const open = (x: number) => x > mid - half && x + len < mid + half && busy.every(([a, b]) => x + len < a || x > b);
        for (let d = 0; d < half * 2 && at === null; d += 20) at = [cx - len / 2 + d, cx - len / 2 - d].find(open) ?? null;
      }
      if (at !== null) {
        let d = ''; for (let x = at; x <= at + len + 60; x += 20) d += `${d ? 'L' : 'M'}${x.toFixed(0)} ${(crest(x, r.y, i + 1, l.amp) + 32).toFixed(1)}`;
        const id = `hill-${f}-${i}-${at.toFixed(0)}-${r.y.toFixed(0)}`;
        s += `<path id="${id}" d="${d}" fill="none"/><text class="hill" fill="${l.deep}"><textPath href="#${id}">${line.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)}</textPath></text>`;
        busy.push([at - 20, at + len + 20]);
      }
    }
    for (let x = x0 - 1300; x < x1 + 1300; x += 150 + rnd() * 190) { const name = (l.strew ?? l.kit)[Math.floor(rnd() * (l.strew ?? l.kit).length)]; if (busy.every(([a, b]) => x < a - 62 || x > b + 62)) s += `<g fill="${paint(l, name, fill, .19)}" transform="translate(${x.toFixed(0)} ${(crest(x, r.y, i + 1, l.amp) + 4).toFixed(0)}) scale(${(.72 + rnd() * .4).toFixed(2)})">${SHAPES[name]()}</g>`; }
    // Grass and small flowers in the open ground
    let grass = ''; for (let x = x0 - 1300; x < x1 + 1300; x += 60 + rnd() * 120) { const gy = crest(x, r.y, i + 1, l.amp) + 46 + rnd() * 120; if (busy.every(([a, b]) => x < a - 30 || x > b + 30)) grass += `M${x.toFixed(0)} ${gy.toFixed(0)}l-4 -8m4 8v-11m0 11l4 -8`; }
    s += `<path fill="none" stroke="${blend(fill, l.leaf ?? l.deep, .3)}" stroke-width="1.800" stroke-linecap="round" d="${grass}"/>`;
  });
  return s;
}

// A family's land as an island, in a 240 by 176 box
export function island(f: Landscape, flip: boolean) {
  const l = LAND[f], mid = blend(l.far, l.near, .5), put = (n: string, x: number, y: number, s: number, c: string) => `<g fill="${c}" transform="translate(${x} ${y}) scale(${s})">${SHAPES[n]()}</g>`, shore = 'M8 124C30 104 70 108 118 112S212 104 232 124C236 150 186 166 120 166S4 150 8 124Z';
  return `<svg class="land-mass" viewBox="0 0 240 176" aria-hidden="true"><path class="reef" d="${shore}"/><path class="foam" d="${shore}"/><g${flip ? ' transform="matrix(-1 0 0 1 240 0)"' : ''}>${l.peaks ? peaks(120, 104, .26, blend(l.far, l.near, .75), '#fff', [[-170, 210], [190, 230], [20, 330]]) : ''}
  ${put(l.kit[0], 92, l.peaks ? 88 : 72, l.peaks ? .5 : .68, paint(l, l.kit[0], l.near, .34))}<path fill="${l.far}" d="M22 122C40 84 66 66 100 70S176 92 216 122Z"/>${put(l.kit[1], 172, 96, .5, paint(l, l.kit[1], l.near, .24))}<path fill="${mid}" d="M10 124C46 92 84 92 128 100S206 88 231 124Z"/>${put(l.kit[2], 44, 112, .4, paint(l, l.kit[2], l.near, .42))}<path fill="${l.near}" d="${shore}"/><path fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.6" d="M8 124C30 104 70 108 118 112S212 104 232 124"/></g></svg>`;
}
