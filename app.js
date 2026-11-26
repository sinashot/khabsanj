import { t, num, two, hhmm, dur, dateLabel, dayShort, applyDir, isFa } from './i18n.js';
import { db, P, persistStorage } from './db.js';
import { T, start, stop, snooze, dismissAlarm, askMotion } from './tracker.js';
import { unlockAudio, startCapture, stopCapture, startAlarm, stopAlarm, playAid, stopAid, aidPlaying } from './audio.js';
import { ring, hypno, bars, wave, stageOf, EV_COL } from './charts.js';
import { insights, demoNight, hm } from './model.js';
import { Analyzer, EV } from './analyzer.js';

const $ = (sel, r = document) => r.querySelector(sel);
function h(tag, a = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in a) { const v = a[k]; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
  kids.flat().forEach(c => c != null && c !== false && e.append(c.nodeType ? c : document.createTextNode(c)));
  return e;
}
const root = () => $('#app');
const standalone = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const S = { tab: 'sleep', nightId: null, statsN: 7, wizStep: 0 };
function toast(msg, ms = 5000) { const x = h('div', { class: 'toast' }, msg); document.body.append(x); setTimeout(() => x.classList.add('on'), 10); setTimeout(() => { x.classList.remove('on'); setTimeout(() => x.remove(), 400); }, ms); }
function confirmBox(q, yes, no = t('cancel')) { return new Promise(res => { const m = h('div', { class: 'modal' }, h('div', { class: 'card' }, h('p', {}, q), h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => { m.remove(); res(false); } }, no), h('button', { class: 'btn', onclick: () => { m.remove(); res(true); } }, yes)))); document.body.append(m); }); }
const para = s => s.split('\n').map(l => l.trim() ? h('p', {}, l) : h('div', { class: 'sp' }));

// ======================= wizard =======================
const ART = {
  moon: '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="56" fill="#1A1626"/><path d="M76 28a36 36 0 1 0 20 52A30 30 0 1 1 76 28z" fill="#C6FF3D"/><circle cx="86" cy="40" r="4" fill="#CFC6FF"/><circle cx="34" cy="34" r="3" fill="#CFC6FF"/></svg>',
  share: '<svg viewBox="0 0 120 120"><rect x="14" y="8" width="92" height="104" rx="18" fill="#1A1626"/><rect x="36" y="44" width="48" height="44" rx="8" fill="none" stroke="#C6FF3D" stroke-width="6"/><path d="M60 22v48M46 36l14-14 14 14" stroke="#C6FF3D" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  mic: '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="56" fill="#1A1626"/><rect x="47" y="24" width="26" height="46" rx="13" fill="#C6FF3D"/><path d="M36 58a24 24 0 0 0 48 0M60 82v14" stroke="#CFC6FF" stroke-width="6" fill="none" stroke-linecap="round"/></svg>',
  open: '<svg viewBox="0 0 120 120"><rect x="30" y="8" width="60" height="104" rx="12" fill="#1A1626" stroke="#8B6CFF" stroke-width="4"/><text x="60" y="66" font-size="20" text-anchor="middle" fill="#3a3550" font-family="VD">02:14</text><circle cx="60" cy="96" r="4" fill="#C6FF3D"/><path d="M96 30l14-10M96 50h16" stroke="#C6FF3D" stroke-width="5" stroke-linecap="round"/></svg>',
  dark: '<svg viewBox="0 0 120 120"><rect x="30" y="8" width="60" height="104" rx="12" fill="#000" stroke="#251F35" stroke-width="4"/><text x="60" y="64" font-size="18" text-anchor="middle" fill="#2a2633" font-family="VD">01:30</text></svg>',
  charge: '<svg viewBox="0 0 120 120"><rect x="34" y="8" width="52" height="88" rx="10" fill="#1A1626" stroke="#8B6CFF" stroke-width="4"/><path d="M64 30l-14 24h12l-6 22 16-28H60z" fill="#C6FF3D"/><path d="M60 96v18" stroke="#CFC6FF" stroke-width="6" stroke-linecap="round"/></svg>',
  vol: '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="56" fill="#1A1626"/><path d="M30 48h14l18-16v56L44 72H30z" fill="#C6FF3D"/><path d="M74 44a22 22 0 0 1 0 32M82 34a36 36 0 0 1 0 52" stroke="#CFC6FF" stroke-width="6" fill="none" stroke-linecap="round"/></svg>',
  smart: '<svg viewBox="0 0 120 120"><rect x="6" y="20" width="108" height="80" rx="14" fill="#1A1626"/><rect x="74" y="28" width="30" height="64" rx="6" fill="rgba(198,255,61,.18)"/><path d="M14 40C26 40 26 84 38 84s12-50 24-50 12 46 24 46 8-40 14-44" stroke="#CFC6FF" stroke-width="4" fill="none"/><circle cx="94" cy="38" r="7" fill="#C6FF3D"/></svg>',
  ready: '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="56" fill="#1A1626"/><path d="M36 62l16 16 34-36" stroke="#C6FF3D" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
function wizardSteps() {
  const steps = [{ id: 'lang' }, { id: 'w1', art: 'moon' }];
  if (!standalone()) steps.push({ id: 'w_home', art: 'share' });
  steps.push({ id: 'w_mic', art: 'mic' }, { id: 'w_open', art: 'open' }, { id: 'w_dark', art: 'dark' }, { id: 'w_charge', art: 'charge' }, { id: 'w_vol', art: 'vol' }, { id: 'w_smart', art: 'smart' }, { id: 'w_ready', art: 'ready' });
  return steps;
}
let micTest = null;
function stopMicTest() { if (micTest) { stopCapture(); micTest = null; } }
function wizard() {
  const steps = wizardSteps(), i = Math.min(S.wizStep, steps.length - 1), st = steps[i], r = root(); r.innerHTML = ''; stopMicTest();
  const go = d => { S.wizStep = i + d; if (S.wizStep >= steps.length) { P.set('wizard', true); S.wizStep = 0; persistStorage(); render(); } else wizard(); };
  const body = h('div', { class: 'wiz-body' });
  if (st.id === 'lang') {
    body.append(h('div', { class: 'art', html: ART.moon }), h('h1', {}, 'خواب‌سنج · Khabsanj'), h('h2', {}, t('w_lang_t')),
      h('div', { class: 'col' }, h('button', { class: 'btn big' + (isFa() ? '' : ' ghost'), onclick: () => { P.set('lang', 'fa'); applyDir(); go(1); } }, 'فارسی'), h('button', { class: 'btn big' + (isFa() ? ' ghost' : ''), onclick: () => { P.set('lang', 'en'); applyDir(); go(1); } }, 'English')));
  } else {
    body.append(st.id === 'w_dark' ? h('div', { class: 'mini-night', onclick: e => e.currentTarget.classList.toggle('lit') }, h('div', { class: 'mn-clock' }, hhmm(Date.now())), h('div', { class: 'mn-hint' }, t('tap_controls'))) : h('div', { class: 'art', html: ART[st.art] }), h('h2', {}, t(st.id + '_t')), h('div', { class: 'txt' }, para(t(st.id + '_b'))));
    if (st.id === 'w_home' && standalone()) body.append(h('div', { class: 'okline' }, t('w_home_ok')));
    if (st.id === 'w_mic') {
      const bar = h('div', { class: 'meter' }, h('i')), msg = h('div', { class: 'hint' });
      body.append(h('button', { class: 'btn', onclick: async () => {
        try { const an = new Analyzer({ onMinute() { }, onEvent() { }, onLevel: (d) => { bar.firstChild.style.width = Math.max(4, Math.min(100, (d - 20) * 1.6)) + '%'; } }, Date.now(), P.get('calib'));
          await startCapture(f => an.frame(f)); micTest = true; msg.textContent = t('w_mic_ok'); msg.className = 'okline'; } catch (e) { msg.textContent = t('w_mic_err'); msg.className = 'warn'; }
      } }, t('w_mic_btn')), bar, msg);
    }
    if (st.id === 'w_vol') { const ok = h('div', { class: 'okline', style: 'display:none' }, '✓');
      body.append(h('button', { class: 'btn', onclick: async () => { await unlockAudio(); startAlarm(P.get('alarmSound'), true); ok.style.display = ''; ok.textContent = t('w_vol_heard'); } }, '🔊 ' + t('w_vol_btn')), ok); }
  }
  const dots = h('div', { class: 'dots' }, steps.map((_, k) => h('i', { class: k === i ? 'on' : k < i ? 'done' : '' })));
  const nav = st.id === 'lang' ? h('div') : h('div', { class: 'row wiz-nav' }, h('button', { class: 'btn ghost', onclick: () => go(-1) }, t('back')), h('button', { class: 'btn', onclick: () => go(1) }, i === steps.length - 1 ? t('done') : t('next')));
  r.append(h('div', { class: 'wizard' }, dots, body, nav));
}

// ======================= main tabs =======================
function shell(content) {
  const r = root(); r.innerHTML = '';
  const tabs = [['sleep', '🌙'], ['journal', '📈'], ['stats', '📊'], ['settings', '⚙️']];
  r.append(h('main', { class: 'page' }, content), h('nav', { class: 'tabs' }, tabs.map(([k, ic]) => h('button', { class: S.tab === k ? 'on' : '', onclick: () => { S.tab = k; render(); } }, h('span', { class: 'ic' }, ic), h('span', {}, t('tab_' + k))))));
}
function nextAlarm() { const d = new Date(); d.setHours(P.get('alarmH'), P.get('alarmM'), 0, 0); if (d.getTime() <= Date.now() + 60000) d.setDate(d.getDate() + 1); return d.getTime(); }
function sleepTab() {
  const on = P.get('alarmOn'), at = nextAlarm(), win = P.get('window');
  const timeIn = h('input', { type: 'time', value: `${two(P.get('alarmH'))}:${two(P.get('alarmM'))}`, onchange: e => { const [a, b] = e.target.value.split(':').map(Number); if (!isNaN(a)) { P.set('alarmH', a); P.set('alarmM', b); render(); } } });
  const chips = (vals, cur, fmt, set) => h('div', { class: 'chips' }, vals.map(v => h('button', { class: 'chip' + (v === cur ? ' on' : ''), onclick: () => { set(v); render(); } }, fmt(v))));
  const aid = P.get('aid');
  shell([
    h('div', { class: 'hello' }, h('div', { class: 'big-clock' }, hhmm(Date.now())), h('div', { class: 'muted' }, t('good_night'))),
    h('section', { class: 'card' },
      h('div', { class: 'row between' }, h('h3', {}, '⏰ ' + t('alarm')), h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: on, onchange: e => { P.set('alarmOn', e.target.checked); render(); } }), h('i'))),
      on ? [h('div', { class: 'row between' }, h('span', { class: 'muted' }, t('wake_at')), timeIn),
        h('div', { class: 'muted small' }, t('window')), chips([0, 15, 30, 45], win, v => v ? num(v) + ' ' + t('min') : '—', v => P.set('window', v)),
        h('div', { class: 'okline small' }, win ? t('window_txt', { a: hhmm(at - win * 60000), b: hhmm(at) }) : hhmm(at))] : h('div', { class: 'muted small' }, t('no_alarm'))),
    h('section', { class: 'card' }, h('h3', {}, '🌧 ' + t('aid')),
      chips([-1, 0, 1, 2, 3, 4], aid, v => v < 0 ? t('aid_none') : t('aid_' + v), v => { P.set('aid', v); stopAid(); }),
      aid >= 0 ? h('div', { class: 'row between' }, h('span', { class: 'muted small' }, t('aid_timer')), chips([15, 30, 60], P.get('aidTimer'), v => num(v) + ' ' + t('min'), v => P.set('aidTimer', v)),
        h('button', { class: 'btn ghost sm', onclick: async () => { await unlockAudio(); aidPlaying() ? stopAid() : playAid(aid, P.get('aidVol') / 100, 5); } }, '▶')) : null),
    h('section', { class: 'card check' }, h('h3', {}, t('checklist')),
      h('div', { class: standalone() ? 'ok' : 'no' }, (standalone() ? '✓ ' : '✗ ') + t('chk_home')), h('div', {}, '• ' + t('chk_charge')), h('div', {}, '• ' + t('chk_vol'))),
    h('button', { class: 'btn start', onclick: onStart }, t('start')),
    h('p', { class: 'muted small center' }, t('test_note')),
  ]);
}
async function onStart() {
  try {
    await unlockAudio(); await askMotion(); stopAid();
    const on = P.get('alarmOn');
    await start({ alarmAt: on ? nextAlarm() : 0, window: on ? P.get('window') : 0, aid: P.get('aid'), aidTimer: P.get('aidTimer') });
    persistStorage(); render();
  } catch (e) { toast(t('w_mic_err'), 8000); }
}

// ======================= night / alarm =======================
let nightClock = null, ctlTimer = null;
function nightScreen() {
  const r = root(); r.innerHTML = ''; clearInterval(nightClock);
  const n = T.night, clock = h('div', { class: 'n-clock' }), lvl = h('div', { class: 'n-dot' });
  const ctl = h('div', { class: 'n-ctl' },
    h('div', { class: 'n-status' }, t('tracking')),
    n.alarmAt ? h('div', { class: 'n-status' }, '⏰ ' + (n.window ? t('wake_window', { a: hhmm(n.alarmAt - n.window * 60000), b: hhmm(n.alarmAt) }) : hhmm(n.alarmAt))) : null,
    aidPlaying() ? h('button', { class: 'btn ghost', onclick: e => { stopAid(); e.target.remove(); } }, '🔇 ' + t('aid')) : null,
    h('button', { class: 'btn ghost', onclick: endNight }, t('stop')));
  const scr = h('div', { class: 'night', onclick: () => { ctl.classList.add('on'); clearTimeout(ctlTimer); ctlTimer = setTimeout(() => ctl.classList.remove('on'), 7000); } }, clock, lvl, h('div', { class: 'n-hint' }, t('tap_controls')), ctl);
  r.append(scr);
  const upd = () => { clock.textContent = hhmm(Date.now()); lvl.style.opacity = Math.max(0.08, Math.min(0.5, (T.level - T.floor) / 30)); };
  upd(); nightClock = setInterval(upd, 1000);
}
async function endNight() {
  const yes = await confirmBox(t('stop_confirm'), t('save'), t('discard'));
  clearInterval(nightClock); const n = await stop(yes);
  if (n && n.tooShort) toast(t('too_short')); if (n && n.id) { S.tab = 'journal'; S.nightId = n.id; }
  render();
}
function alarmScreen() {
  const r = root(); r.innerHTML = ''; clearInterval(nightClock);
  const clock = h('div', { class: 'a-clock' }, hhmm(Date.now()));
  nightClock = setInterval(() => clock.textContent = hhmm(Date.now()), 1000);
  r.append(h('div', { class: 'alarm' }, h('div', { class: 'a-sun' }), clock, h('h1', {}, t('morning')), T.smart ? h('div', { class: 'okline' }, t('light_woke')) : null,
    h('button', { class: 'btn big', onclick: async () => { dismissAlarm(); clearInterval(nightClock); const n = await stop(true); if (n && n.id) { S.tab = 'journal'; S.nightId = n.id; } render(); } }, t('stop_alarm')),
    h('button', { class: 'btn ghost big', onclick: () => { snooze(); render(); } }, t('snooze', { m: P.get('snooze') }))));
}

// ======================= journal =======================
async function journalTab() {
  const nights = (await db.nights()).filter(n => n.status === 1).sort((a, b) => b.start - a.start);
  if (!nights.length) { shell(h('div', { class: 'empty' }, h('div', { class: 'art', html: ART.moon }), h('p', {}, t('no_nights')), h('button', { class: 'btn ghost', onclick: addDemo }, t('show_demo')))); return; }
  const n = nights.find(x => x.id === S.nightId) || nights[0]; S.nightId = n.id;
  const evs = (await db.events(n.id)).sort((a, b) => a.t - b.t);
  const pills = h('div', { class: 'chips scroll' }, nights.slice(0, 30).map(x => h('button', { class: 'chip' + (x.id === n.id ? ' on' : ''), onclick: () => { S.nightId = x.id; render(); } }, (x.demo ? t('demo') + ' · ' : '') + dateLabel(x.start).split(' ').slice(0, 2).join(' '))));
  const bubble = h('div', { class: 'bubble' }, t('graph_hint'));
  const graph = hypno(n, evs, (i, e) => { const v = n.depth[i] || 0; bubble.textContent = `${hhmm(n.start + i * 60000)} ، ${t(stageOf(v))}` + (e ? ` ، ${t('ev_' + e.type)}` : ''); });
  const metric = (k, v, ic = '') => h('div', { class: 'metric' }, h('b', {}, v), h('span', {}, ic + t(k)));
  const snd = evs.filter(e => e.type !== EV.NOISE);
  shell([pills,
    h('h2', {}, dateLabel(n.start)), n.gaps ? h('div', { class: 'warn small' }, t('paused_warn', { m: n.gaps })) : null,
    h('section', { class: 'card hero' }, ring(n.quality), h('div', { class: 'col' }, metric('in_bed', dur(n.inBed)), metric('asleep', dur(n.asleep)), h('div', { class: 'muted small' }, t('quality')))),
    h('section', { class: 'card' }, h('h3', {}, t('graph')), bubble, graph, h('div', { class: 'legend' }, [1, 2, 3].map(k => h('span', {}, h('i', { style: `background:${EV_COL[k]}` }), t('ev_' + k)))), h('p', { class: 'muted small' }, t('est'))),
    h('section', { class: 'grid' }, metric('went_to_bed', hhmm(n.sleepStart)), metric('woke', hhmm(n.wake)), metric('latency', dur(n.latency)), metric('deep', dur(n.deepMin)), metric('light', dur(n.lightMin)), metric('wakeups', num(n.wakeUps || 0)), metric('snoring', dur(n.snoreMin)), metric('coughs', num(n.coughs)), metric('regularity', n.regularity >= 0 ? num(n.regularity) + (isFa() ? '٪' : '%') : '—')),
    h('section', { class: 'card' }, h('h3', {}, t('sounds')), snd.length ? snd.map(e => soundRow(e)) : h('p', { class: 'muted' }, t('no_sounds'))),
    h('button', { class: 'btn ghost danger', onclick: async () => { if (await confirmBox(t('del_confirm'), t('del_night'))) { await db.delNight(n.id); S.nightId = null; render(); } } }, t('del_night')),
  ]);
}
function soundRow(e) {
  const play = h('button', { class: 'play', onclick: async () => { const b = await db.clip(e.id); if (!b) { toast('—'); return; } const a = new Audio(URL.createObjectURL(b)); await unlockAudio(); a.play(); } }, '▶');
  const row = h('div', { class: 'snd' }, h('div', { class: 'row between' }, h('span', {}, h('i', { class: 'dot', style: `background:${EV_COL[e.type]}` }), t('ev_' + e.type) + ' ، ' + hhmm(e.t)), e.demo ? null : play), wave(e.peaks || [], EV_COL[e.type]));
  if (e.type === EV.SNORE && !e.demo) row.append(h('div', { class: 'row who' }, h('span', { class: 'muted small' }, t('who')), [[1, 'me'], [2, 'other']].map(([w, k]) => h('button', { class: 'chip' + (e.who === w ? ' on' : ''), onclick: async () => { e.who = e.who === w ? 0 : w; await db.putEvent(e); render(); } }, t(k)))));
  return row;
}
async function addDemo() { const { night, events } = demoNight(); const id = await db.saveNight(night); for (const e of events) { e.night = id; await db.addEvent(e); } S.nightId = id; render(); }

// ======================= stats =======================
async function statsTab() {
  const all = (await db.nights()).filter(n => n.status === 1).sort((a, b) => a.start - b.start), use = all.slice(-S.statsN);
  const fb = JSON.parse(localStorage.getItem('ks_fb') || '{}'), ins = insights(all, P.get('goal'), P.get('goalSet')).filter(x => (fb[x.id] || 0) > -1).slice(0, 4);
  const avg = f => use.length ? use.reduce((s, n) => s + f(n), 0) / use.length : 0;
  shell([
    h('div', { class: 'chips' }, [[7, 'week'], [30, 'month']].map(([v, k]) => h('button', { class: 'chip' + (S.statsN === v ? ' on' : ''), onclick: () => { S.statsN = v; render(); } }, t(k)))),
    h('section', { class: 'grid' }, h('div', { class: 'metric' }, h('b', {}, use.length ? num(Math.round(avg(n => n.quality))) + (isFa() ? '٪' : '%') : '—'), h('span', {}, t('avg_quality'))),
      h('div', { class: 'metric' }, h('b', {}, use.length ? dur(avg(n => n.asleep)) : '—'), h('span', {}, t('avg_sleep'))), h('div', { class: 'metric' }, h('b', {}, num(use.length)), h('span', {}, t('nights_n')))),
    h('section', { class: 'card' }, h('h3', {}, t('quality')), bars(use.map(n => n.quality), use.map(n => S.statsN === 7 ? dayShort(n.start) : ''), 100, 'q')),
    h('section', { class: 'card' }, h('h3', {}, t('asleep')), bars(use.map(n => n.asleep / 60), use.map(n => S.statsN === 7 ? dayShort(n.start) : ''), Math.max(9, ...use.map(n => n.asleep / 60)), 'd')),
    h('section', { class: 'card' }, h('h3', {}, '✦ ' + t('insights')), ins.length ? ins.map(x => h('div', { class: 'ins' }, h('p', {}, t(x.k, x.v)),
      h('div', { class: 'row' }, h('span', { class: 'muted small' }, t('helpful')), h('button', { class: 'chip', onclick: () => { fb[x.id] = 1; localStorage.setItem('ks_fb', JSON.stringify(fb)); toast('👍'); } }, '👍'), h('button', { class: 'chip', onclick: () => { fb[x.id] = -1; localStorage.setItem('ks_fb', JSON.stringify(fb)); render(); } }, '👎')))) : h('p', { class: 'muted' }, t('ins_empty'))),
  ]);
}

// ======================= settings =======================
function settingsTab() {
  const sel = (k, opts, fmt) => h('select', { onchange: e => { P.set(k, JSON.parse(e.target.value)); if (k === 'goal') P.set('goalSet', true); render(); } }, opts.map(v => h('option', { value: JSON.stringify(v), selected: P.get(k) === v }, fmt(v))));
  const row = (k, ctl) => h('div', { class: 'row between set' }, h('span', {}, t(k)), ctl);
  shell([
    h('section', { class: 'card' },
      row('language', h('div', { class: 'chips' }, [['fa', 'فارسی'], ['en', 'English']].map(([v, l]) => h('button', { class: 'chip' + (P.get('lang') === v ? ' on' : ''), onclick: () => { P.set('lang', v); applyDir(); render(); } }, l)))),
      row('guide', h('button', { class: 'btn ghost sm', onclick: () => { P.set('wizard', false); S.wizStep = 1; render(); } }, '📖')),
      row('goal', sel('goal', [360, 420, 450, 480, 540], v => num(v / 60) + ' ' + t('hours'))),
      row('alarm_sound', h('div', { class: 'row' }, sel('alarmSound', [0, 1, 2], v => t('snd_' + v)), h('button', { class: 'btn ghost sm', onclick: async () => { await unlockAudio(); startAlarm(P.get('alarmSound'), true); } }, '▶'))),
      row('snooze_min', sel('snooze', [5, 9, 15], v => num(v))),
      row('sens', sel('sens', [0, 1, 2], v => t('sens_' + v))),
      row('rec_clips', h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: P.get('recClips'), onchange: e => P.set('recClips', e.target.checked) }), h('i')))),
    h('section', { class: 'card' }, h('h3', {}, t('backup')),
      h('button', { class: 'btn ghost', onclick: exportBackup }, t('export')),
      h('label', { class: 'btn ghost' }, t('import'), h('input', { type: 'file', accept: 'application/json,.json', style: 'display:none', onchange: importBackup })),
      h('button', { class: 'btn ghost danger', onclick: async () => { if (await confirmBox(t('del_all_q'), t('del_all'))) { await db.clear(); render(); } } }, t('del_all'))),
    h('section', { class: 'card' }, h('h3', {}, '🔒 ' + t('privacy')), h('p', { class: 'muted' }, t('privacy_b'))),
    h('section', { class: 'card center' }, h('h3', {}, t('support')), h('a', { href: 'https://t.me/made_by_sina', target: '_blank', class: 'link' }, 'Telegram: @made_by_sina'),
      h('p', { class: 'muted small' }, t('version') + ' 1.5-web'), h('p', { class: 'sig' }, 'made by SINA ✦')),
  ]);
}
async function exportBackup() {
  const data = { app: 'khabsanj', v: 1, at: Date.now(), nights: await db.nights(), events: await db.allEvents() };
  const f = new File([JSON.stringify(data)], `khabsanj-backup-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = h('a', { href: URL.createObjectURL(f), download: f.name }); document.body.append(a); a.click(); a.remove();
}
async function importBackup(e) {
  const file = e.target.files[0]; if (!file) return;
  try { const d = JSON.parse(await file.text()); const map = {}; let k = 0;
    for (const n of d.nights || []) { const old = n.id; delete n.id; map[old] = await db.saveNight(n); k++; }
    for (const ev of d.events || []) { delete ev.id; ev.night = map[ev.night]; if (ev.night) await db.addEvent(ev); }
    toast(t('imported', { n: k })); render(); } catch (err) { toast('✗'); }
}

// ======================= router =======================
export async function render() {
  applyDir();
  if (!P.get('wizard')) return wizard();
  if (T.on) return T.ringing ? alarmScreen() : nightScreen();
  if (S.tab === 'sleep') sleepTab(); else if (S.tab === 'journal') await journalTab(); else if (S.tab === 'stats') await statsTab(); else settingsTab();
}
T.listeners.add(what => { if (what === 'ring' || what === 'snooze' || what === 'stop') render(); if (what === 'gap') toast(t('paused_warn', { m: T.gapMin }), 9000); if (what === 'mic-lost') toast(t('w_mic_err'), 9000); });
window.addEventListener('beforeunload', e => { if (T.on) { e.preventDefault(); e.returnValue = ''; } });
if (location.search.includes('debug')) window.__T = T;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
render();
