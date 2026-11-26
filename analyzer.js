// Port of the Android Analyzer.java (same thresholds): 16 kHz mono, 1024-sample frames (64 ms).
// Adaptive noise floor, sound events, heuristic classes snore / cough / talk / noise, breathing disruption.
// A wellness estimate, not a medical device.
export const SR = 16000, N = 1024;
const FRAME_MS = N * 1000 / SR;
export const EV = { SNORE: 1, COUGH: 2, TALK: 3, NOISE: 4, BREATH: 5 };

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = i + k + len / 2;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

export function peaks(clip, bins = 72) {
  const out = new Array(bins).fill(0), per = Math.max(1, Math.floor(clip.length / bins)); let mx = 1;
  for (let b = 0; b < bins; b++) { let m = 0; for (let i = b * per; i < Math.min(clip.length, (b + 1) * per); i++) m = Math.max(m, Math.abs(clip[i])); out[b] = m; mx = Math.max(mx, m); }
  return out.map(v => Math.round(v / mx * 100) / 100);
}

export class Analyzer {
  constructor(sink, t0, calib = 96, sensitivity = 1, keepClips = true) {
    this.sink = sink; this.t0 = t0; this.calib = calib; this.keepClips = keepClips;
    this.thrDb = sensitivity === 0 ? 10 : sensitivity === 2 ? 5 : 7;
    this.total = 0;
    this.re = new Float64Array(N); this.im = new Float64Array(N); this.win = new Float64Array(N);
    for (let i = 0; i < N; i++) this.win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
    this.floorBuf = new Float32Array(470); this.floorN = 0; this.floorIdx = 0; this.frameNo = 0;
    this.floor = 35; this.spread = 0; this.lastTalkEnd = -999999; this.evActive = 0;
    this.ring = new Int16Array(SR * 12);
    this.inEvent = false; this.evStart = 0; this.gap = 0; this.evFrames = [];
    this.lastCand = -1; this.lastSnore = -1; this.runCount = 0; this.runInterval = 4000; this.runPeak = 0; this.lastCandConfirmed = false;
    this.lastSnoreClip = -999999; this.lastCoughClip = -999999; this.lastTalkClip = -999999;
    this.clipsSnore = 0; this.clipsCough = 0; this.clipsTalk = 0; this.clipsBreath = 0;
    this.minuteStartSample = 0; this.mFrames = 0; this.mActive = 0; this.mSnores = 0; this.mEventAct = 0;
    this.mDb = new Float32Array(1000); this.pending = []; this.ds = new Float32Array(N / 4);
    this.testMode = false;
  }
  ms(sample) { return this.t0 + Math.floor(sample * 1000 / SR); }

  /** Feed exactly one frame of N Int16 samples. */
  frame(s) {
    const ring = this.ring, RL = ring.length;
    for (let i = 0; i < N; i++) ring[(this.total + i) % RL] = s[i];
    const frameStart = this.total; this.total += N;
    let sum = 0; for (let i = 0; i < N; i++) sum += s[i] * s[i];
    const rms = Math.sqrt(sum / N);
    let db = 20 * Math.log10(rms / 32768 + 1e-9) + this.calib; db = Math.max(0, Math.min(120, db));
    this.floorBuf[this.floorIdx] = db; this.floorIdx = (this.floorIdx + 1) % this.floorBuf.length; if (this.floorN < this.floorBuf.length) this.floorN++;
    if (++this.frameNo % 16 === 0 && this.floorN > 30) {
      const cp = Array.from(this.floorBuf.subarray(0, this.floorN)).sort((a, b) => a - b);
      this.floor = cp[Math.floor(this.floorN * 0.2)];
      this.spread = Math.max(0, cp[Math.floor(this.floorN * 0.8)] - this.floor - 2);
    }
    const active = db > this.floor + this.thrDb + this.spread && db > 28;
    this.sink.onLevel && this.sink.onLevel(db, this.floor);
    if (this.mFrames < this.mDb.length) this.mDb[this.mFrames] = db;
    this.mFrames++; if (active) this.mActive++;

    if (active || this.inEvent) {
      const b = this.bands(s), f0 = b[0] >= 0.5 ? this.pitch(s) : 0;
      if (active) {
        if (!this.inEvent) { this.inEvent = true; this.evStart = frameStart; this.evFrames = []; this.evActive = 0; }
        this.evActive++; this.gap = 0; this.evFrames.push([db, b[0], b[1], b[2], b[3], f0]);
      } else {
        this.gap++; this.evFrames.push([db, b[0], b[1], b[2], b[3], f0]);
        if (this.gap > 4) this.endEvent();
      }
      if (this.inEvent && this.evFrames.length > 6000 / FRAME_MS) this.endEvent();
    }
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i];
      if (this.total >= p.to) {
        this.pending.splice(i, 1);
        let clip = null; const from = Math.max(p.from, this.total - RL + N);
        if (this.keepClips && p.to > from) {
          clip = new Int16Array(p.to - from);
          for (let k = 0; k < clip.length; k++) clip[k] = ring[(from + k) % RL];
          p.e.peaks = peaks(clip, 72);
        }
        this.sink.onEvent(p.e, clip);
      }
    }
    if (this.total - this.minuteStartSample >= SR * 60) this.closeMinute();
  }

  closeMinute() {
    const n = Math.min(this.mFrames, this.mDb.length), cp = Array.from(this.mDb.subarray(0, n)).sort((a, b) => a - b);
    const med = cp.length ? cp[cp.length >> 1] : NaN, frac = this.mFrames ? this.mActive / this.mFrames : 0;
    this.sink.onMinute(frac * 20 + this.mEventAct, med, this.mSnores, frac);
    this.mFrames = 0; this.mActive = 0; this.mSnores = 0; this.mEventAct = 0; this.minuteStartSample = this.total;
  }
  flushMinute() { if (this.mFrames > 30) this.closeMinute(); }

  bands(s) {
    const re = this.re, im = this.im;
    for (let i = 0; i < N; i++) { re[i] = s[i] * this.win[i]; im[i] = 0; }
    fft(re, im);
    let lo = 0, mid = 0, hi = 0, cen = 0;
    for (let k = 4; k < N / 2; k++) { const p = re[k] * re[k] + im[k] * im[k]; if (k <= 25) lo += p; else if (k <= 128) mid += p; else hi += p; cen += k * p; }
    const t = lo + mid + hi + 1e-9;
    return [lo / t, mid / t, hi / t, cen / t * SR / N];
  }
  pitch(s) {
    const m = N / 4, ds = this.ds;
    for (let i = 0; i < m; i++) ds[i] = (s[4 * i] + s[4 * i + 1] + s[4 * i + 2] + s[4 * i + 3]) * 0.25;
    let e0 = 0; for (let i = 0; i < m; i++) e0 += ds[i] * ds[i]; if (e0 <= 0) return 0;
    let best = 0, bestR = 0.35;
    for (let lag = 12; lag <= 80; lag++) {
      let r = 0, e1 = 0, e2 = 0;
      for (let i = 0; i + lag < m; i++) { r += ds[i] * ds[i + lag]; e1 += ds[i] * ds[i]; e2 += ds[i + lag] * ds[i + lag]; }
      r /= Math.sqrt(e1 * e2) + 1e-9;
      if (r > bestR) { bestR = r; best = lag; }
    }
    return best ? 4000 / best : 0;
  }
  eventPitch(n, peak) {
    const v = []; for (let i = 0; i < n; i++) { const f = this.evFrames[i]; if (f[5] > 0 && f[0] > peak - 8) v.push(f[5]); }
    if (!v.length) return 0; v.sort((a, b) => a - b); return v[v.length >> 1];
  }

  endEvent() {
    this.inEvent = false;
    const F = this.evFrames, n = F.length - this.gap; this.gap = 0;
    if (n <= 0) return;
    const durMs = Math.round(n * FRAME_MS);
    let peak = 0, lo = 0, mid = 0, hi = 0, wsum = 0, peakIdx = 0;
    for (let i = 0; i < n; i++) { const f = F[i]; if (f[0] > peak) { peak = f[0]; peakIdx = i; } const w = Math.pow(10, f[0] / 20); lo += f[1] * w; mid += f[2] * w; hi += f[3] * w; wsum += w; }
    lo /= wsum; mid /= wsum; hi /= wsum;
    let cm = 0, cw = 0, cv = 0;
    for (let i = 0; i < n; i++) if (F[i][0] > peak - 12) { cm += F[i][4]; cw++; }
    cm /= Math.max(1, cw);
    for (let i = 0; i < n; i++) if (F[i][0] > peak - 12) cv += (F[i][4] - cm) ** 2;
    const cstd = Math.sqrt(cv / Math.max(1, cw)) / Math.max(50, cm);
    let dips = 0, localMax = 0, dipping = false;
    for (let i = 0; i < n; i++) { const d = F[i][0];
      if (!dipping) { if (d > localMax) localMax = d; if (localMax - d > 6) { dipping = true; localMax = d; } }
      else if (d - localMax > 4) { dips++; dipping = false; localMax = d; } else if (d < localMax) localMax = d; }
    const rel = peak - this.floor, tMs = this.ms(this.evStart);
    if (durMs < 120) { this.mEventAct += 0.3; return; }
    let after = peak; for (let i = peakIdx + 1; i <= Math.min(n - 1, peakIdx + 4); i++) after = Math.min(after, F[i][0]);
    const drop = peak - after;
    let type;
    if (rel >= 14 && peakIdx <= 2 && drop >= 8 && hi >= 0.35 && lo <= 0.3 && durMs <= 3000) type = EV.COUGH;
    else if (durMs >= 350 && durMs <= 3500 && lo >= 0.65 && cm < 450 && rel >= 10 && peakIdx >= 1 && cstd < 0.45) type = EV.SNORE;
    else if (durMs >= 250 && cm >= 300 && cm < 2500 && (mid + hi) >= 0.25 && hi < 0.4 && rel >= 14 && (cstd >= 0.2 || dips >= 3)) type = EV.TALK;
    else type = EV.NOISE;
    const e = { t: tMs, dur: durMs, peak: rel, type, cen: cm, f0: type === EV.SNORE ? this.eventPitch(n, peak) : 0, who: 0, peaks: [] };
    const evEnd = this.evStart + n * N;
    if (type === EV.SNORE) {
      this.mActive = Math.max(0, this.mActive - this.evActive);
      let confirmed = false;
      if (this.lastCand > 0) { const d = tMs - this.lastCand; if (d >= 1500 && d <= 9000) confirmed = true; }
      if (this.runCount >= 3 && this.lastSnore > 0) {
        const g = tMs - this.lastSnore;
        if (g >= 10000 && g <= 60000 && g > Math.min(this.runInterval, 6000) * 2.5 && rel >= this.runPeak + 3)
          this.queue({ t: tMs, dur: g, peak: rel, type: EV.BREATH, cen: 0, f0: 0, who: 0, peaks: [] }, this.evStart - SR * 3, evEnd + SR, this.clipsBreath++ < 15);
      }
      if (confirmed) {
        if (!this.lastCandConfirmed) this.mSnores++;
        this.mSnores++;
        if (this.lastSnore > 0 && tMs - this.lastSnore < 12000) { this.runCount++; this.runInterval = this.runInterval * 0.8 + (tMs - this.lastSnore) * 0.2; this.runPeak = this.runPeak * 0.8 + rel * 0.2; }
        else if (this.lastSnore > 0 && tMs - this.lastSnore <= 90000) this.runCount++;
        else { this.runCount = 1; this.runPeak = rel; }
        this.lastSnore = tMs;
        const clip = tMs - this.lastSnoreClip > 8 * 60000 && this.clipsSnore < 25;
        if (clip) { this.lastSnoreClip = tMs; this.clipsSnore++; }
        if (clip || this.runCount % 3 === 1) this.queue(e, evEnd - SR * 7, evEnd + Math.floor(SR * 1.5), clip);
      }
      if (this.testMode && !confirmed) this.queue(e, evEnd, evEnd, false);
      this.lastCandConfirmed = confirmed; this.lastCand = tMs; this.mEventAct += 0.05;
    } else if (type === EV.COUGH) {
      const clip = tMs - this.lastCoughClip > 20000 && this.clipsCough < 20; if (clip) { this.lastCoughClip = tMs; this.clipsCough++; }
      this.queue(e, this.evStart - SR, evEnd + SR * 2, clip); this.mEventAct += 0.8;
    } else if (type === EV.TALK && tMs - this.lastTalkEnd < 2500) {
      this.lastTalkEnd = tMs + durMs; this.mEventAct += 0.8;
    } else if (type === EV.TALK) {
      this.lastTalkEnd = tMs + durMs;
      const clip = tMs - this.lastTalkClip > 30000 && this.clipsTalk < 15; if (clip) { this.lastTalkClip = tMs; this.clipsTalk++; }
      this.queue(e, this.evStart - SR, evEnd + Math.floor(SR * 1.5), clip); this.mEventAct += 1.6;
    } else this.mEventAct += Math.min(2.5, 0.6 + durMs / 1500);
  }
  queue(e, from, to, clip) {
    if (to - from > SR * 10) from = to - SR * 10;
    this.pending.push({ e, from: clip ? from : to, to });
  }
}

/** 16-bit mono PCM -> WAV Blob */
export function wavBlob(pcm, sr = SR) {
  const b = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(b), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, pcm[i], true);
  return new Blob([b], { type: 'audio/wav' });
}
