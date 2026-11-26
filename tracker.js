// One night of tracking: mic analysis + motion + smart alarm + periodic saves + gap detection.
import { Analyzer, EV, wavBlob } from './analyzer.js';
import { finish, lightNow } from './model.js';
import { db, P } from './db.js';
import { startCapture, stopCapture, keepAwake, startAlarm, stopAlarm, playAid, stopAid } from './audio.js';

export const T = { on: false, night: null, events: [], an: null, ringing: false, snoozeUntil: 0, level: 0, floor: 0, hiddenAt: 0, gapMin: 0, listeners: new Set() };
const emit = what => T.listeners.forEach(f => f(what));
let motionAcc = 0, gLow = 9.8, minuteTimer = null, lastMinuteAt = 0, saveTimer = null;

function onMotion(e) {
  const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
  const m = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z); gLow = gLow * 0.9 + m * 0.1; const d = Math.abs(m - gLow);
  if (d > 0.12) motionAcc += Math.min(1, d);
}
export async function askMotion() {
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) return (await DeviceMotionEvent.requestPermission()) === 'granted'; } catch (e) { return false; }
  return true;
}

export async function start(opts) {
  const now = Date.now();
  const n = { start: now, end: now, status: 0, alarmAt: opts.alarmAt || 0, window: opts.window || 0, act: [], noiseM: [], snoreM: [], notes: '', gaps: 0 };
  n.id = await db.saveNight(n);
  Object.assign(T, { on: true, night: n, events: [], ringing: false, snoozeUntil: 0, gapMin: 0 });
  const an = new Analyzer({
    onLevel: (db_, fl) => { T.level = db_; T.floor = fl; },
    onMinute: (act, noise, snores) => minute(act, noise, snores),
    onEvent: async (e, clip) => {
      e.night = n.id; const id = await db.addEvent(e); e.id = id; T.events.push(e);
      if (clip && P.get('recClips')) await db.putClip(id, wavBlob(clip));
    },
  }, now, P.get('calib'), P.get('sens'), P.get('recClips'));
  T.an = an;
  await startCapture(f => an.frame(f), st => { if (st === 'ended') emit('mic-lost'); });
  window.addEventListener('devicemotion', onMotion);
  await keepAwake(true);
  if (opts.aid >= 0) playAid(opts.aid, P.get('aidVol') / 100, opts.aidTimer || 30);
  lastMinuteAt = now;
  // safety clock: if the mic stalls, still keep a minute series + check the alarm every 20 s
  minuteTimer = setInterval(tick, 20000);
  saveTimer = setInterval(() => save(false), 5 * 60000);
  document.addEventListener('visibilitychange', onVis);
  emit('start');
  return n;
}
function minute(act, noise, snores) {
  const n = T.night; if (!n) return;
  const motion = Math.min(6, motionAcc); motionAcc = 0;
  n.act.push(Math.round((act + motion * 1.2) * 100) / 100); n.noiseM.push(Math.round(noise * 10) / 10); n.snoreM.push(snores);
  lastMinuteAt = Date.now(); n.end = lastMinuteAt;
  checkAlarm(); emit('minute');
}
function tick() {
  if (!T.on) return;
  // mic produced nothing for > 2 min (e.g. iOS paused audio): keep the timeline honest
  if (Date.now() - lastMinuteAt > 125000) { T.night.act.push(NaN); T.night.noiseM.push(NaN); T.night.snoreM.push(0); lastMinuteAt += 60000; }
  checkAlarm();
}
function checkAlarm() {
  const n = T.night; if (!n || !n.alarmAt || T.ringing) return; const now = Date.now();
  if (T.snoozeUntil) { if (now >= T.snoozeUntil) ring(false); return; }
  const winStart = n.alarmAt - n.window * 60000;
  if (now >= n.alarmAt - 30000) ring(false);
  else if (n.window > 0 && now >= winStart && lightNow(n.act.filter(v => !isNaN(v)))) ring(true);
}
function ring(smart) {
  T.ringing = true; T.smart = smart; stopAid();
  // iPhone: while the mic is open, sound can be routed quietly to the earpiece. Close the mic and switch to plain playback first.
  try { T.an && T.an.flushMinute(); } catch (e) { } stopCapture();
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
  startAlarm(P.get('alarmSound')); emit('ring');
}
export function snooze() { stopAlarm(); T.ringing = false; T.snoozeUntil = Date.now() + P.get('snooze') * 60000; emit('snooze'); }
export function dismissAlarm() { stopAlarm(); T.ringing = false; T.snoozeUntil = 0; T.night.alarmAt = 0; }
function onVis() {
  if (!T.on) return;
  if (document.hidden) T.hiddenAt = Date.now();
  else { if (T.hiddenAt) { const m = Math.round((Date.now() - T.hiddenAt) / 60000); if (m >= 1) { T.gapMin += m; T.night.gaps = T.gapMin; emit('gap'); } T.hiddenAt = 0; } keepAwake(true); checkAlarm(); }
}
async function save(final) { const n = T.night; if (!n) return; n.end = Date.now(); await db.saveNight(n); }

/** Stop tracking. save=false deletes the night. Returns the finished night or null. */
export async function stop(saveIt = true) {
  if (!T.on) return null;
  T.on = false; clearInterval(minuteTimer); clearInterval(saveTimer);
  document.removeEventListener('visibilitychange', onVis); window.removeEventListener('devicemotion', onMotion);
  try { T.an && T.an.flushMinute(); } catch (e) { }
  stopCapture(); stopAlarm(); stopAid(); await keepAwake(false);
  const n = T.night; T.night = null; T.ringing = false;
  if (!saveIt || n.act.length < 10) { await db.delNight(n.id); emit('stop'); return saveIt ? { tooShort: true } : null; }
  n.end = Date.now();
  const all = await db.nights(), evs = await db.events(n.id);
  finish(n, evs, P.get('goal'), all); await db.saveNight(n);
  await prune(); emit('stop'); return n;
}
/** keep sound clips only for the newest N nights */
async function prune() {
  const keep = P.get('keepNights'), nights = (await db.nights()).filter(n => !n.demo).sort((a, b) => b.start - a.start).slice(keep);
  for (const n of nights) for (const e of await db.events(n.id)) await db.putClip(e.id, null);
}
