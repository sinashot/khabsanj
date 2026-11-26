// Port of SleepModel.java + Insights rules. Actigraphy-style estimate: long stillness = deeper sleep.
import { EV } from './analyzer.js';
export const AWAKE = 0.3, DEEP = 0.66;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function depth(act) {
  const n = act.length, d = new Array(n).fill(0); if (!n) return d;
  const cp = act.map(v => (v == null || isNaN(v)) ? 0 : v), sorted = [...cp].sort((a, b) => a - b);
  const p90 = Math.max(2.5, sorted[Math.floor(n * 0.9)]), sm = new Array(n), R = 6;
  for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let k = -R; k <= R; k++) { const j = i + k; if (j < 0 || j >= n) continue; const g = Math.exp(-(k * k) / 18); s += cp[j] * g; w += g; } sm[i] = s / w; }
  let still = 0;
  for (let i = 0; i < n; i++) { still = cp[i] < p90 * 0.25 ? still + 1 : 0; const a = Math.min(1, sm[i] / p90); d[i] = clamp((1 - a * 1.15) * 0.85 + Math.min(0.25, still / 80), 0, 1); }
  return d;
}
export function median(a) { const v = a.filter(x => x != null && !isNaN(x)).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : NaN; }
const minOfDay = ms => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };
const circ = (a, b) => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };

/** Fill the derived fields of a finished night (same rules as the Android app). */
export function finish(n, events, goal = 480, prev = []) {
  const len = n.act.length; n.status = 1;
  if (!n.end || n.end <= n.start) n.end = n.start + len * 60000;
  n.inBed = Math.max(len, Math.round((n.end - n.start) / 60000));
  const d = depth(n.act);
  let onset = -1;
  for (let i = 0; i + 10 <= len; i++) { let s = 0; for (let k = 0; k < 10; k++) s += d[i + k]; if (s / 10 > 0.45) { onset = i; break; } }
  if (onset < 0) onset = len;
  let wakeIdx = len; for (let i = len - 1; i >= onset; i--) if (d[i] >= 0.38) { wakeIdx = i + 1; break; }
  if (wakeIdx < onset) wakeIdx = onset;
  for (let i = 0; i < onset && i < len; i++) d[i] = Math.min(d[i], 0.15);
  for (let i = wakeIdx; i < len; i++) d[i] = Math.min(d[i], 0.15);
  n.depth = d.map(v => Math.round(v * 100) / 100);
  let asleep = 0, deep = 0, light = 0, awake = 0, episodes = 0, run = 0;
  for (let i = 0; i < len; i++) { const inn = i >= onset && i < wakeIdx;
    if (d[i] < AWAKE) { awake++; if (inn) { run++; if (run === 3) episodes++; } } else { run = 0; if (inn) { asleep++; if (d[i] >= DEEP) deep++; else light++; } } }
  Object.assign(n, { asleep, deepMin: deep, lightMin: light, awakeMin: awake, wakeUps: episodes, latency: Math.min(onset, len), sleepStart: n.start + onset * 60000, wake: n.start + Math.min(wakeIdx, len) * 60000 });
  n.efficiency = n.inBed ? Math.round(asleep * 100 / n.inBed) : 0;
  n.snoreMin = n.snoreM.filter(s => s >= 2).length;
  n.coughs = events.filter(e => e.type === EV.COUGH).length; n.talks = events.filter(e => e.type === EV.TALK).length; n.disruptions = events.filter(e => e.type === EV.BREATH).length;
  const hours = Math.max(0.25, n.inBed / 60); n.coughPerHour = Math.round(n.coughs / hours * 10) / 10;
  n.noise = median(n.noiseM);
  const dur = clamp(asleep / (Math.max(240, goal) * 0.92), 0, 1), eff = clamp((n.efficiency - 60) / 35, 0, 1), dp = asleep ? clamp(deep / (asleep * 0.22), 0, 1) : 0,
    dist = clamp(1 - episodes * 0.08, 0, 1), lat = n.latency <= 20 ? 1 : clamp(1 - (n.latency - 20) / 60, 0, 1);
  n.quality = Math.max(1, Math.min(100, Math.round(100 * (0.42 * dur + 0.2 * eff + 0.14 * dp + 0.12 * dist + 0.12 * lat))));
  const use = prev.filter(p => p.id !== n.id && p.status === 1 && p.start > n.start - 8 * 86400000 && p.start < n.start);
  if (use.length) { let dev = 0; use.forEach(p => dev += (circ(minOfDay(p.sleepStart), minOfDay(n.sleepStart)) + circ(minOfDay(p.wake), minOfDay(n.wake))) / 2); n.regularity = Math.round(clamp(100 - dev / use.length * 0.45, 0, 100)); }
  else n.regularity = -1;
  return n;
}

/** Smart alarm: is the sleeper probably in light sleep / stirring right now? */
export function lightNow(act) {
  const n = act.length;
  if (n < 20) return n > 0 && act[n - 1] > 3;
  const s = [...act].sort((a, b) => a - b), med = s[n >> 1], p75 = s[Math.floor(n * 0.75)], last = act[n - 1], prev = act[n - 2];
  const thr = Math.max(2.2, Math.max(med * 2.2, p75 * 1.2));
  return last > thr || (last + prev) / 2 > thr * 0.85;
}

/** Personal insights (rule-based, from the user's own nights). Returns [{id, text-key, vars, w}] */
export function insights(nights, goal, goalSet) {
  const all = nights.filter(n => n.status === 1 && !n.demo).sort((a, b) => b.start - a.start);
  if (all.length < 3) return [];
  const recent = all.slice(0, 14), week = all.slice(0, 7), out = [], avg = f => recent.reduce((s, n) => s + f(n), 0) / recent.length;
  const met = week.filter(n => n.asleep >= goal * 0.95).length;
  out.push(goalSet ? { id: 'goal', k: 'ins_goal', v: { n: met, w: week.length }, w: met >= 3 ? 2 : 3 } : { id: 'goal_set', k: 'ins_goal_set', v: {}, w: 1.5 });
  const wk = recent.map(n => minOfDay(n.wake)), wm = wk.reduce((a, b) => a + b, 0) / wk.length, ws = Math.sqrt(wk.reduce((s, x) => s + (x - wm) ** 2, 0) / wk.length);
  out.push({ id: 'wake', k: ws > 40 ? 'ins_wake_irregular' : 'ins_wake', v: { t: hm(Math.round(wm)), m: Math.round(ws) }, w: ws > 40 ? 3 : 1.6 });
  const lat = avg(n => n.latency); out.push({ id: 'latency', k: lat > 25 ? 'ins_latency_long' : 'ins_latency_ok', v: { m: Math.round(lat) }, w: lat > 25 ? 2.8 : 1.1 });
  const snore = avg(n => n.snoreMin); if (snore > 20) out.push({ id: 'snore', k: 'ins_snore', v: { m: Math.round(snore) }, w: 2.4 });
  const noise = median(recent.map(n => n.noise)); if (!isNaN(noise) && noise > 35) out.push({ id: 'noise', k: 'ins_noise', v: { d: Math.round(noise) }, w: 2.2 });
  const eff = avg(n => n.efficiency); if (eff < 80) out.push({ id: 'eff', k: 'ins_eff', v: { p: Math.round(eff) + '٪' }, w: 2.3 });
  const deep = avg(n => n.asleep ? n.deepMin * 100 / n.asleep : 0); out.push({ id: 'deep', k: 'ins_deep', v: { p: Math.round(deep) + '٪' }, w: 1.0 });
  return out.sort((a, b) => b.w - a.w);
}
export const hm = m => `${Math.floor(((m % 1440) + 1440) % 1440 / 60)}:${String(((m % 60) + 60) % 60).padStart(2, '0')}`;

/** A realistic sample night so the journal is not empty on day one. */
export function demoNight(now = Date.now()) {
  const start = new Date(now); start.setDate(start.getDate() - 1); start.setHours(23, 4, 0, 0);
  const len = 452, act = [], snoreM = [], noiseM = [];
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < len; i++) {
    const cyc = Math.sin(i / 90 * 2 * Math.PI - 1.2), base = i < 12 ? 6 + rnd() * 4 : i > len - 6 ? 5 + rnd() * 3 : 0.2 + 1.05 * Math.pow(Math.max(0, cyc), 1.5) + (rnd() < 0.03 ? 4 + rnd() * 4 : 0) + rnd() * 0.25;
    act.push(Math.round(base * 100) / 100); snoreM.push(i > 60 && i < 190 && cyc < -0.2 && rnd() < 0.6 ? Math.round(2 + rnd() * 6) : 0); noiseM.push(31 + rnd() * 4);
  }
  const n = { demo: true, start: start.getTime(), end: start.getTime() + len * 60000, alarmAt: start.getTime() + len * 60000, window: 30, act, snoreM, noiseM, notes: '' };
  const ev = [];
  for (const [m, type] of [[75, 1], [96, 1], [131, 2], [162, 1], [214, 3], [305, 2], [390, 4]]) ev.push({ t: n.start + m * 60000 + 12000, dur: type === 3 ? 2100 : 900, peak: 16, type, cen: type === 1 ? 210 : 900, f0: type === 1 ? 118 : 0, who: 0, peaks: Array.from({ length: 72 }, (_, i) => Math.round(Math.abs(Math.sin(i * 0.5) * Math.sin(i / 72 * Math.PI)) * 100) / 100), demo: true });
  return { night: finish(n, ev, 480, []), events: ev };
}
