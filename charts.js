import { t, num, hhmm, isFa } from './i18n.js';
import { AWAKE, DEEP } from './model.js';
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, a = {}, kids = []) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); kids.forEach(c => e.appendChild(c)); return e; };
export const EV_COL = { 1: '#FF5A47', 2: '#CFC6FF', 3: '#FFD166', 4: '#6E6886', 5: '#FF8FB0' };

export function ring(q, size = 150) {
  const r = 62, c = 2 * Math.PI * r, s = el('svg', { viewBox: '0 0 150 150', width: size, height: size, class: 'ring' });
  s.append(el('circle', { cx: 75, cy: 75, r, fill: 'none', stroke: '#251F35', 'stroke-width': 12 }));
  const arc = el('circle', { cx: 75, cy: 75, r, fill: 'none', stroke: 'url(#rg)', 'stroke-width': 12, 'stroke-linecap': 'round', 'stroke-dasharray': `${c * q / 100} ${c}`, transform: 'rotate(-90 75 75)' });
  s.append(el('defs', {}, [el('linearGradient', { id: 'rg', x1: 0, y1: 0, x2: 1, y2: 1 }, [el('stop', { offset: 0, 'stop-color': '#C6FF3D' }), el('stop', { offset: 1, 'stop-color': '#8B6CFF' })])]), arc);
  const tx = el('text', { x: 75, y: 84, 'text-anchor': 'middle', class: 'ring-num' }); tx.textContent = num(q) + (isFa() ? '٪' : '%'); s.append(tx);
  return s;
}

/** Hypnogram with a finger scrubber. onPick(minuteIndex, nearestEvent) is called while dragging. */
export function hypno(n, events, onPick) {
  const W = 340, H = 170, X0 = 34, X1 = W - 6, Y0 = 14, Y1 = 128, d = n.depth || [], len = Math.max(1, d.length - 1);
  const mx = i => X0 + i / len * (X1 - X0), yd = v => Y0 + v * (Y1 - Y0);
  const s = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'hypno' });
  s.append(el('defs', {}, [el('linearGradient', { id: 'hg', x1: 0, y1: 0, x2: 0, y2: 1 }, [el('stop', { offset: 0, 'stop-color': '#C6FF3D' }), el('stop', { offset: 0.5, 'stop-color': '#CFC6FF' }), el('stop', { offset: 1, 'stop-color': '#8B6CFF' })]),
    el('linearGradient', { id: 'hf', x1: 0, y1: 0, x2: 0, y2: 1 }, [el('stop', { offset: 0, 'stop-color': 'rgba(198,255,61,.14)' }), el('stop', { offset: 1, 'stop-color': 'rgba(139,108,255,.02)' })])]));
  [[0, t('awake')], [0.5, t('light')], [1, t('deep')]].forEach(([v, lab]) => { s.append(el('line', { x1: X0, x2: X1, y1: yd(v), y2: yd(v), stroke: 'rgba(207,198,255,.08)' })); const tx = el('text', { x: 2, y: yd(v) + 4, class: 'ax' }); tx.textContent = lab.split(' ').pop(); s.append(tx); });
  let p = ''; d.forEach((v, i) => p += (i ? 'L' : 'M') + mx(i).toFixed(1) + ',' + yd(v).toFixed(1));
  if (d.length) { s.append(el('path', { d: p + `L${mx(len)},${Y1}L${X0},${Y1}Z`, fill: 'url(#hf)' })); s.append(el('path', { d: p, fill: 'none', stroke: 'url(#hg)', 'stroke-width': 2.6, 'stroke-linejoin': 'round' })); }
  events.filter(e => e.type !== 4).forEach(e => { const i = (e.t - n.start) / 60000; s.append(el('circle', { cx: mx(i), cy: Y1 + 12, r: 3.2, fill: EV_COL[e.type] })); });
  const hrs = []; const st = new Date(n.start); st.setMinutes(0, 0, 0); for (let h = st.getTime() + 3600000; h < n.end; h += 3600000) hrs.push(h);
  const step = hrs.length > 9 ? 2 : 1; hrs.forEach((h, k) => { if (k % step) return; const tx = el('text', { x: mx((h - n.start) / 60000), y: H - 4, 'text-anchor': 'middle', class: 'ax' }); tx.textContent = num(new Date(h).getHours()); s.append(tx); });
  const cur = el('line', { x1: 0, x2: 0, y1: Y0 - 6, y2: Y1 + 6, stroke: '#F3F1FA', 'stroke-width': 1.2, opacity: 0 }), dot = el('circle', { r: 5, fill: '#C6FF3D', opacity: 0 });
  s.append(cur, dot);
  const pick = ev => { const r = s.getBoundingClientRect(), xx = (ev.clientX - r.left) / r.width * W, i = Math.round(Math.max(0, Math.min(len, (xx - X0) / (X1 - X0) * len)));
    cur.setAttribute('x1', mx(i)); cur.setAttribute('x2', mx(i)); cur.setAttribute('opacity', 1); dot.setAttribute('cx', mx(i)); dot.setAttribute('cy', yd(d[i] || 0)); dot.setAttribute('opacity', 1);
    const tm = n.start + i * 60000; let best = null, bd = 6 * 60000; events.forEach(e => { const dd = Math.abs(e.t - tm); if (dd < bd && e.type !== 4) { bd = dd; best = e; } });
    onPick && onPick(i, best); };
  s.addEventListener('pointerdown', e => { s.setPointerCapture(e.pointerId); pick(e); }); s.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') pick(e); });
  return s;
}
export const stageOf = v => v < AWAKE ? 'awake' : v >= DEEP ? 'deep' : 'light';

export function bars(vals, labels, max, cls = '') {
  const W = 340, H = 150, n = vals.length, bw = Math.min(30, (W - 20) / n * 0.62), s = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'bars ' + cls });
  s.append(el('defs', {}, [el('linearGradient', { id: 'bg' + cls, x1: 0, y1: 1, x2: 0, y2: 0 }, [el('stop', { offset: 0, 'stop-color': '#8B6CFF' }), el('stop', { offset: 1, 'stop-color': '#C6FF3D' })])]));
  vals.forEach((v, i) => { const x = 10 + (W - 20) * (i + 0.5) / n, h = v == null ? 0 : Math.max(3, v / max * (H - 34));
    const xx = isFa() ? W - x : x;
    if (v != null) s.append(el('rect', { x: xx - bw / 2, y: H - 22 - h, width: bw, height: h, rx: Math.min(8, bw / 2), fill: `url(#bg${cls})` }));
    const tx = el('text', { x: xx, y: H - 6, 'text-anchor': 'middle', class: 'ax' }); tx.textContent = labels[i]; s.append(tx); });
  return s;
}
export function wave(peaks, col = '#CFC6FF') {
  const W = 220, H = 36, s = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'wave' }), n = peaks.length || 1;
  peaks.forEach((p, i) => { const h = Math.max(2, p * (H - 4)); s.append(el('rect', { x: i * W / n, y: (H - h) / 2, width: Math.max(1, W / n - 1), height: h, rx: 1, fill: col })); });
  return s;
}
