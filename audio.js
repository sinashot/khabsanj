// Microphone capture (-> 16 kHz Int16 frames of 1024), synthesized sleep sounds, the alarm, and keep-awake.
import { SR, N } from './analyzer.js';
let ctx = null;
export function audioCtx() {
  if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; ctx = new AC({ latencyHint: 'playback' }); }
  return ctx;
}
/** iOS 17+: play through the speaker even with the Silent switch on. Call from a user tap. */
export async function unlockAudio() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) { }
  const c = audioCtx(); if (c.state !== 'running') { try { await c.resume(); } catch (e) { } }
  const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start();
  return c;
}

// ---------- capture ----------
const WORKLET = `class Tap extends AudioWorkletProcessor{process(i){const c=i[0]&&i[0][0];if(c)this.port.postMessage(c.slice(0));return true}}registerProcessor('khabsanj-tap',Tap);`;
let cap = null;
export async function startCapture(onFrame, onState) {
  const c = await unlockAudio();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
  const src = c.createMediaStreamSource(stream), ratio = c.sampleRate / SR;
  const out = new Int16Array(N); let oi = 0, acc = 0, accN = 0, pos = 0;
  const push = buf => { // box-filter decimation to 16 kHz (fine for the 0–8 kHz analysis bands)
    for (let i = 0; i < buf.length; i++) { acc += buf[i]; accN++; pos += 1; if (pos >= ratio) { pos -= ratio; const v = acc / accN; acc = 0; accN = 0; out[oi++] = Math.max(-32768, Math.min(32767, Math.round(v * 32767))); if (oi === N) { onFrame(out.slice(0)); oi = 0; } } }
  };
  let node = null, sink = c.createGain(); sink.gain.value = 0; sink.connect(c.destination);
  try {
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
    await c.audioWorklet.addModule(url); node = new AudioWorkletNode(c, 'khabsanj-tap'); node.port.onmessage = e => push(e.data);
  } catch (e) { node = c.createScriptProcessor(4096, 1, 1); node.onaudioprocess = ev => push(ev.inputBuffer.getChannelData(0)); }
  src.connect(node); node.connect(sink);
  stream.getAudioTracks().forEach(tr => tr.onended = () => onState && onState('ended'));
  cap = { stream, src, node, sink };
  return cap;
}
export function stopCapture() { if (!cap) return; try { cap.src.disconnect(); cap.node.disconnect(); cap.stream.getTracks().forEach(t => t.stop()); } catch (e) { } cap = null; }
export const capturing = () => !!cap;

// ---------- synthesized sleep sounds ----------
function noiseBuf(c, sec, kind) {
  const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1;
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      else if (kind === 'pink') { b0 = 0.997 * b0 + w * 0.029591; b1 = 0.985 * b1 + w * 0.032534; b2 = 0.95 * b2 + w * 0.048056; d[i] = (b0 + b1 + b2 + w * 0.1) * 0.9; }
      else d[i] = w * 0.5; }
    const f = Math.floor(c.sampleRate * 0.05); for (let i = 0; i < f; i++) { const k = i / f; d[i] *= k; d[n - 1 - i] *= k; } }
  return b;
}
let aid = null;
export function playAid(kind, vol = 0.5, minutes = 30) {
  stopAid(); const c = audioCtx(), master = c.createGain(); master.gain.value = 0; master.connect(c.destination);
  master.gain.setTargetAtTime(vol * 0.6, c.currentTime, 1.5);
  const nodes = [], loop = (buf, gain, filt) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; let n = s; if (filt) { n.connect(filt); n = filt; } const g = c.createGain(); g.gain.value = gain; n.connect(g); g.connect(master); s.start(); nodes.push(s); return g; };
  const lp = (f, q = 0.7) => { const x = c.createBiquadFilter(); x.type = 'lowpass'; x.frequency.value = f; x.Q.value = q; return x; };
  const bp = (f, q = 0.8) => { const x = c.createBiquadFilter(); x.type = 'bandpass'; x.frequency.value = f; x.Q.value = q; return x; };
  if (kind === 0 || kind === 3) { loop(noiseBuf(c, 9, 'pink'), 0.9, lp(5200)); loop(noiseBuf(c, 7, 'white'), 0.12, bp(2600, 0.6)); }
  if (kind === 1) { const g = loop(noiseBuf(c, 11, 'pink'), 0.9, lp(1100)); const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.09; lg.gain.value = 0.55; l.connect(lg); lg.connect(g.gain); l.start(); nodes.push(l); }
  if (kind === 2) loop(noiseBuf(c, 10, 'brown'), 1.0, lp(900));
  if (kind === 4) { loop(noiseBuf(c, 8, 'white'), 0.35, bp(1800, 0.5)); loop(noiseBuf(c, 9, 'pink'), 0.5, lp(700)); }
  let timer = null;
  if (kind === 3) { // gentle generative piano over the rain
    const notes = [57, 60, 64, 67, 69, 72, 74, 76], hz = m => 440 * 2 ** ((m - 69) / 12);
    const play = () => { if (!aid) return; const t = c.currentTime + 0.05, m = notes[Math.floor(Math.random() * notes.length)];
      [1, 2, 3].forEach((h, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz(m) * h; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09 / (h * h), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5 - i); o.connect(g); g.connect(master); o.start(t); o.stop(t + 4); });
      timer = setTimeout(play, 900 + Math.random() * 2200); };
    timer = setTimeout(play, 600);
  }
  const offAt = setTimeout(() => stopAid(true), minutes * 60000);
  aid = { master, nodes, offAt, get timer() { return timer; } };
}
export function stopAid(fade) {
  if (!aid) return; const a = aid; aid = null; clearTimeout(a.offAt); clearTimeout(a.timer); const c = audioCtx();
  a.master.gain.setTargetAtTime(0, c.currentTime, fade ? 8 : 0.2);
  setTimeout(() => { a.nodes.forEach(n => { try { n.stop(); } catch (e) { } }); a.master.disconnect(); }, fade ? 30000 : 800);
}
export const aidPlaying = () => !!aid;

// ---------- alarm ----------
let alarm = null;
export function startAlarm(sound = 0, test = false) {
  stopAlarm(); const c = audioCtx(), master = c.createGain(); master.connect(c.destination);
  const t0 = c.currentTime; master.gain.setValueAtTime(test ? 0.7 : 0.08, t0); if (!test) master.gain.linearRampToValueAtTime(0.9, t0 + 45);
  const hz = m => 440 * 2 ** ((m - 69) / 12), seqs = [[72, 76, 79, 84, 79, 76], [69, 72, 76, 81, 76, 72, 74, 79], [96, 96, 96, 96]];
  const seq = seqs[sound] || seqs[0]; let i = 0, alive = true;
  const step = () => { if (!alive) return; const t = c.currentTime + 0.02, m = seq[i++ % seq.length];
    if (sound === 2) { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 1900; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.25, t + 0.01); g.gain.setValueAtTime(0.25, t + 0.08); g.gain.linearRampToValueAtTime(0.0001, t + 0.1); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.12); }
    else [1, 4].forEach((h, k) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz(m) * h; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(k ? 0.08 : 0.4, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + (k ? 0.4 : 1.4)); o.connect(g); g.connect(master); o.start(t); o.stop(t + 1.5); });
    const gap = sound === 2 ? (i % 4 === 0 ? 700 : 130) : (i % seq.length === 0 ? 900 : 240); alarm.timer = setTimeout(step, gap); };
  alarm = { master, timer: null, stop: () => { alive = false; } }; step();
  if (navigator.vibrate) { try { navigator.vibrate([400, 300, 400]); } catch (e) { } }
  if (test) setTimeout(stopAlarm, 2600);
}
export function stopAlarm() { if (!alarm) return; alarm.stop(); clearTimeout(alarm.timer); const c = audioCtx(); alarm.master.gain.setTargetAtTime(0, c.currentTime, 0.05); const m = alarm.master; setTimeout(() => m.disconnect(), 400); alarm = null; }

// ---------- keep the screen awake ----------
let wl = null, vid = null;
export async function keepAwake(on) {
  if (on) {
    try { if ('wakeLock' in navigator) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); return 'wakelock'; } } catch (e) { }
    if (!vid) { vid = document.createElement('video'); vid.src = 'keepawake.mp4'; vid.muted = true; vid.loop = true; vid.playsInline = true; vid.setAttribute('playsinline', ''); vid.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0.01;pointer-events:none;bottom:0;left:0'; document.body.appendChild(vid); }
    try { await vid.play(); return 'video'; } catch (e) { return 'none'; }
  } else { try { wl && await wl.release(); } catch (e) { } wl = null; if (vid) { vid.pause(); vid.remove(); vid = null; } }
}
export const awakeHeld = () => !!wl || !!(vid && !vid.paused);
