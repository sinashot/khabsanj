import { P } from './db.js';
const S = {
  app: ['خواب‌سنج', 'Khabsanj'],
  tab_sleep: ['خواب', 'Sleep'], tab_journal: ['ژورنال', 'Journal'], tab_stats: ['آمار', 'Stats'], tab_settings: ['تنظیمات', 'Settings'],
  next: ['بعدی', 'Next'], back: ['قبلی', 'Back'], done: ['شروع کنیم', "Let's go"], skip: ['رد کردن', 'Skip'], ok: ['باشه', 'OK'], cancel: ['انصراف', 'Cancel'],
  // wizard
  w_lang_t: ['زبان رو انتخاب کن', 'Choose your language'],
  w1_t: ['به خواب‌سنج خوش اومدی', 'Welcome to Khabsanj'],
  w1_b: ['خواب‌سنج شب‌ها صدای اتاق و حرکتت رو روی همین گوشی تحلیل می‌کنه، صبح نمودار خوابت رو نشون می‌ده و با آلارم هوشمند، وقتی خوابت سبکه بیدارت می‌کنه.\n\nچند قدم کوتاه داریم تا همه‌چیز درست کار کنه.', 'Khabsanj analyses your room sound and movement on this phone at night, shows your sleep graph in the morning and wakes you in light sleep with a smart alarm.\n\nA few short steps make sure everything works.'],
  w_home_t: ['اول: به صفحه‌ی اصلی اضافه‌ش کن', 'First: add it to your Home Screen'],
  w_home_b: ['برای اینکه مثل یه اپ واقعی تمام‌صفحه باز بشه و اطلاعاتت بمونه:\n\n۱. پایین Safari دکمه‌ی اشتراک‌گذاری (مربع با فلش رو به بالا) رو بزن.\n۲. «Add to Home Screen» رو انتخاب کن.\n۳. از این به بعد خواب‌سنج رو از آیکونش روی صفحه‌ی اصلی باز کن.', 'So it opens full-screen like a real app and keeps your data:\n\n1. Tap the Share button (square with an up arrow) in Safari.\n2. Choose “Add to Home Screen”.\n3. From now on, open Khabsanj from its Home Screen icon.'],
  w_home_ok: ['خواب‌سنج از صفحه‌ی اصلی باز شده ✓', 'Opened from the Home Screen ✓'],
  w_mic_t: ['اجازه‌ی میکروفون', 'Microphone permission'],
  w_mic_b: ['خواب‌سنج با میکروفون خروپف، سرفه، حرف زدن در خواب و حرکتت رو تشخیص می‌ده.\n\n🔒 صدا همون لحظه روی گوشی تحلیل می‌شه و هیچ صدا یا اطلاعاتی به هیچ سروری فرستاده نمی‌شه.', 'Khabsanj uses the microphone to detect snoring, coughing, sleep talk and movement.\n\n🔒 Sound is analysed on the phone in real time; no audio or data is ever sent to any server.'],
  w_mic_btn: ['اجازه بده و تست کن', 'Allow and test'], w_mic_ok: ['میکروفون کار می‌کنه ✓ یه صدا دربیار تا نوار تکون بخوره.', 'Microphone works ✓ make a sound to see the bar move.'],
  w_mic_err: ['اجازه‌ی میکروفون داده نشد. از Settings ← Safari ← Microphone اجازه رو روشن کن و دوباره امتحان کن.', 'Microphone access was denied. Enable it in Settings → Safari → Microphone and try again.'],
  w_open_t: ['شب‌ها اپ باید باز بمونه', 'Keep the app open at night'],
  w_open_b: ['آیفون وقتی از اپ بیرون بری یا صفحه قفل بشه، کار وب‌اپ‌ها رو متوقف می‌کنه. پس شب‌ها:\n\n• بعد از زدن «شروع خواب»، از اپ بیرون نرو و اون رو نبند (با کشیدن به بالا).\n• دکمه‌ی پاور رو نزن تا صفحه قفل نشه.\n• خود خواب‌سنج صفحه رو روشن نگه می‌داره؛ لازم نیست کاری بکنی.', 'iPhone pauses web apps when you leave them or lock the screen. So at night:\n\n• After tapping “Start sleep”, don’t leave or swipe the app away.\n• Don’t press the power button to lock the screen.\n• Khabsanj keeps the screen awake by itself.'],
  w_dark_t: ['صفحه‌ی شب: سیاه و کم‌نور', 'Night screen: black and dim'],
  w_dark_b: ['وقتی خواب رو شروع کنی، صفحه کاملاً سیاه می‌شه و فقط یه ساعت خیلی کم‌نور می‌مونه که به چشم نمی‌زنه.\n\n• روی آیفون‌هایی که صفحه‌ی OLED دارن، صفحه‌ی سیاه تقریباً باتری مصرف نمی‌کنه.\n• قبل از خواب از Control Center نور صفحه رو تا ته کم کن.\n• با یه ضربه روی صفحه دکمه‌ها ظاهر می‌شن.', 'When you start sleep, the screen turns fully black with only a very dim clock that won’t bother your eyes.\n\n• On OLED iPhones a black screen uses almost no battery.\n• Before sleep, lower brightness all the way in Control Center.\n• Tap the screen to show the buttons.'],
  w_charge_t: ['شارژر و جای گوشی', 'Charger and placement'],
  w_charge_b: ['• گوشی رو به شارژ وصل کن، چون صفحه تمام شب روشن می‌مونه.\n• گوشی رو روی تشک کنار بالشت یا روی پاتختی نزدیک سرت بذار.\n• میکروفون (پایین گوشی) رو نپوشون.', '• Plug in the charger: the screen stays on all night.\n• Put the phone on the mattress next to your pillow or on the nightstand near your head.\n• Don’t cover the microphone (bottom of the phone).'],
  w_vol_t: ['صدای آلارم', 'Alarm volume'],
  w_vol_b: ['آلارم از بلندگوی گوشی پخش می‌شه، پس:\n\n• با دکمه‌های کناری گوشی، صدای مدیا رو زیاد کن (صفر نباشه).\n• دکمه‌ی زیر رو بزن و مطمئن شو صدا رو می‌شنوی.\n• کلید بی‌صدا (Silent) رو هم خاموش کن تا مطمئن باشی.', 'The alarm plays from the phone speaker, so:\n\n• Turn the media volume up with the side buttons (not zero).\n• Tap the button below and make sure you hear it.\n• Also turn the Silent switch off to be safe.'],
  w_vol_btn: ['پخش صدای آزمایشی', 'Play test sound'], w_vol_heard: ['شنیدم ✓', 'I heard it ✓'],
  w_smart_t: ['آلارم هوشمند چطور کار می‌کنه', 'How the smart alarm works'],
  w_smart_b: ['یه ساعت بیدار شدن و یه بازه انتخاب می‌کنی؛ مثلاً ۷:۰۰ با بازه‌ی ۳۰ دقیقه.\n\nاز ۶:۳۰ تا ۷:۰۰، خواب‌سنج منتظر لحظه‌ای می‌مونه که خوابت سبکه و همون موقع آروم بیدارت می‌کنه. اگه اون لحظه پیش نیاد، دقیقاً ساعت ۷:۰۰ زنگ می‌زنه.', 'You choose a wake time and a window, e.g. 7:00 with a 30-minute window.\n\nFrom 6:30 to 7:00 Khabsanj waits for a moment of light sleep and gently wakes you then. If that moment doesn’t come, it rings at exactly 7:00.'],
  w_ready_t: ['آماده‌ای!', 'You’re ready!'],
  w_ready_b: ['خلاصه برای امشب:\n\n✓ اپ رو از صفحه‌ی اصلی باز کن\n✓ گوشی به شارژ\n✓ صدای مدیا زیاد\n✓ «شروع خواب» رو بزن و اپ رو باز بذار\n\nاین راهنما همیشه از «تنظیمات ← راهنما» در دسترسه.', 'Tonight in short:\n\n✓ Open the app from the Home Screen\n✓ Phone on the charger\n✓ Media volume up\n✓ Tap “Start sleep” and leave the app open\n\nThis guide is always in Settings → Guide.'],
  // sleep tab
  good_night: ['شب بخیر', 'Good night'], alarm: ['آلارم هوشمند', 'Smart alarm'], wake_at: ['بیدار شدن', 'Wake up'], window: ['بازه', 'Window'], min: ['دقیقه', 'min'],
  window_txt: ['بین {a} تا {b}، وقتی خوابت سبکه', 'Between {a} and {b}, in light sleep'], no_alarm: ['بدون آلارم (فقط ثبت خواب)', 'No alarm (tracking only)'],
  aid: ['صدای کمک به خواب', 'Sleep sound'], aid_none: ['هیچ', 'None'], aid_timer: ['خاموش بعد از', 'Off after'],
  aid_0: ['باران', 'Rain'], aid_1: ['موج دریا', 'Ocean'], aid_2: ['نویز قهوه‌ای', 'Brown noise'], aid_3: ['پیانو و باران', 'Piano & rain'], aid_4: ['جویبار', 'Stream'],
  start: ['شروع خواب', 'Start sleep'], checklist: ['قبل از شروع', 'Before you start'],
  chk_home: ['از صفحه‌ی اصلی باز شده', 'Opened from Home Screen'], chk_charge: ['گوشی به شارژ وصله', 'Phone is charging'], chk_vol: ['صدای مدیا زیاده', 'Media volume is up'],
  // night
  tracking: ['در حال پایش خواب…', 'Tracking sleep…'], tap_controls: ['برای دکمه‌ها ضربه بزن', 'Tap for buttons'], stop: ['پایان خواب', 'End sleep'], wake_window: ['آلارم: {a} تا {b}', 'Alarm: {a}–{b}'],
  stop_confirm: ['خواب تموم شد؟', 'End your sleep?'], discard: ['ذخیره نکن', 'Don’t save'], save: ['ذخیره', 'Save'],
  paused_warn: ['اپ {m} دقیقه بسته یا پس‌زمینه بود و اون مدت ثبت نشد. لطفاً شب‌ها اپ رو باز بذار.', 'The app was closed or in the background for {m} min and that time wasn’t recorded. Please keep it open at night.'],
  too_short: ['خواب کمتر از ۱۰ دقیقه بود و ذخیره نشد.', 'Less than 10 minutes, not saved.'],
  // alarm
  morning: ['صبح بخیر!', 'Good morning!'], stop_alarm: ['توقف زنگ', 'Stop'], snooze: ['{m} دقیقه‌ی دیگه', '{m} more minutes'], light_woke: ['تو خواب سبک بیدار شدی ✓', 'Woken in light sleep ✓'],
  // journal
  no_nights: ['هنوز شبی ثبت نشده. امشب «شروع خواب» رو بزن؛ فردا صبح نمودار خوابت اینجاست.', 'No nights yet. Tap “Start sleep” tonight; your sleep graph will be here tomorrow morning.'],
  show_demo: ['دیدن یه شب نمونه', 'See a sample night'], demo: ['نمونه', 'Sample'], del_night: ['حذف این شب', 'Delete this night'], del_confirm: ['این شب حذف بشه؟', 'Delete this night?'],
  quality: ['کیفیت خواب', 'Sleep quality'], in_bed: ['در تخت', 'In bed'], asleep: ['خواب', 'Asleep'], deep: ['خواب عمیق', 'Deep sleep'], light: ['خواب سبک', 'Light sleep'], awake: ['بیدار', 'Awake'],
  went_to_bed: ['به خواب رفتی', 'Fell asleep'], woke: ['بیدار شدی', 'Woke up'], latency: ['به خواب رفتن', 'To fall asleep'], wakeups: ['بیداری‌ها', 'Wake-ups'], snoring: ['خروپف', 'Snoring'], coughs: ['سرفه', 'Coughs'], regularity: ['نظم خواب', 'Regularity'],
  graph: ['نمودار خواب', 'Sleep graph'], graph_hint: ['انگشتت رو روی نمودار بکش', 'Drag your finger across the graph'], est: ['نمودار تخمینی است و از حرکت و صدا به دست می‌آید.', 'The graph is an estimate from movement and sound.'],
  sounds: ['صداهای شب', 'Night sounds'], ev_1: ['خروپف', 'Snore'], ev_2: ['سرفه', 'Cough'], ev_3: ['حرف در خواب', 'Sleep talk'], ev_4: ['صدا', 'Noise'], ev_5: ['وقفه‌ی تنفس', 'Breathing pause'],
  who: ['این خروپف مال کیه؟', 'Whose snore is this?'], me: ['من', 'Me'], other: ['شخص دیگر', 'Someone else'], no_sounds: ['صدای خاصی ثبت نشد.', 'No notable sounds.'],
  // stats & insights
  week: ['۷ شب اخیر', 'Last 7 nights'], month: ['۳۰ شب اخیر', 'Last 30 nights'], avg_quality: ['میانگین کیفیت', 'Avg quality'], avg_sleep: ['میانگین خواب', 'Avg sleep'], nights_n: ['تعداد شب', 'Nights'],
  insights: ['راهکارهای شخصی', 'Personal tips'], ins_empty: ['بعد از ۳ شب، راهکارهای شخصی‌ات اینجا میان.', 'After 3 nights your personal tips appear here.'], helpful: ['مفید بود؟', 'Helpful?'],
  ins_goal: ['این هفته {n} شب از {w} شب به هدف خوابت رسیدی. ببین اون شب‌ها چی فرق داشت و تکرارش کن.', 'This week you met your goal on {n} of {w} nights. Notice what was different and repeat it.'],
  ins_goal_set: ['هنوز هدف خواب تعیین نکردی. از تنظیمات یه هدف (مثلاً ۸ ساعت) بذار.', 'You haven’t set a sleep goal yet. Set one (e.g. 8 hours) in Settings.'],
  ins_wake: ['معمولاً حدود ساعت {t} بیدار می‌شی. ثابت نگه داشتنش، حتی آخر هفته، کمک می‌کنه سرحال‌تر باشی.', 'You usually wake around {t}. Keeping it steady, even at weekends, helps.'],
  ins_wake_irregular: ['ساعت بیدار شدنت حدود {m} دقیقه بالا و پایین می‌شه. یه ساعت ثابت انتخاب کن تا بدنت عادت کنه.', 'Your wake time varies by about {m} minutes. Pick a fixed time so your body can settle.'],
  ins_latency_long: ['حدود {m} دقیقه طول می‌کشه خوابت ببره. اگه خسته نیستی کمی دیرتر به تخت برو یا تمرین تنفس رو امتحان کن.', 'It takes about {m} minutes to fall asleep. Go to bed a bit later or try a breathing exercise.'],
  ins_latency_ok: ['به‌طور میانگین حدود {m} دقیقه خوابت می‌بره؛ عالیه.', 'You fall asleep in about {m} minutes on average. Great.'],
  ins_snore: ['هر شب حدود {m} دقیقه خروپف ثبت شده. خوابیدن به پهلو و بالاتر گذاشتن سر معمولاً کمک می‌کنه.', 'About {m} minutes of snoring per night. Sleeping on your side and raising your head usually helps.'],
  ins_noise: ['صدای اتاقت شب‌ها حدود {d} دسی‌بله. صدای کمک به خواب یا گوش‌گیر کمک می‌کنه.', 'Your room is about {d} dB at night. A sleep sound or earplugs can help.'],
  ins_eff: ['فقط حدود {p} از زمانی که در تختی واقعاً خوابی. اگه خوابت نمی‌بره، بیشتر از ۲۰ دقیقه در تخت نمون.', 'You’re asleep only about {p} of your time in bed. If you can’t sleep, don’t stay in bed over 20 minutes.'],
  ins_deep: ['حدود {p} از خوابت عمیقه. خواب منظم و اتاق خنک به خواب عمیق‌تر کمک می‌کنه.', 'About {p} of your sleep is deep. A regular schedule and a cool room help.'],
  // settings
  language: ['زبان', 'Language'], guide: ['راهنما', 'Guide'], goal: ['هدف خواب', 'Sleep goal'], hours: ['ساعت', 'hours'], sens: ['حساسیت تشخیص صدا', 'Sound sensitivity'], sens_0: ['کم', 'Low'], sens_1: ['متوسط', 'Medium'], sens_2: ['زیاد', 'High'],
  rec_clips: ['ضبط چند ثانیه از صداها', 'Record short sound clips'], snooze_min: ['چرت (دقیقه)', 'Snooze (min)'], alarm_sound: ['صدای آلارم', 'Alarm sound'], snd_0: ['طلوع (ملایم)', 'Dawn (gentle)'], snd_1: ['ماریمبا', 'Marimba'], snd_2: ['زنگ کلاسیک', 'Classic'],
  backup: ['پشتیبان', 'Backup'], export: ['ذخیره‌ی فایل پشتیبان', 'Save backup file'], import: ['بازگردانی از فایل', 'Restore from file'], imported: ['{n} شب بازگردانی شد.', '{n} nights restored.'],
  del_all: ['پاک کردن همه‌ی اطلاعات', 'Delete all data'], del_all_q: ['همه‌ی شب‌ها و صداها پاک بشه؟ قابل برگشت نیست.', 'Delete all nights and sounds? This can’t be undone.'],
  privacy: ['حریم خصوصی', 'Privacy'], privacy_b: ['همه‌ی اطلاعات فقط روی همین گوشی ذخیره می‌شه. هیچ صدا یا داده‌ای به سرور یا جای دیگه فرستاده نمی‌شه.', 'All data stays on this phone. No audio or data is sent to any server.'],
  support: ['پشتیبانی', 'Support'], version: ['نسخه‌ی آزمایشی وب', 'Web test version'], test_note: ['این نسخه‌ی آزمایشی وب است. شب‌ها اپ باید باز و گوشی به شارژ باشد.', 'This is the web test version. Keep the app open and the phone charging at night.'],
};
export const lang = () => P.get('lang');
export const isFa = () => lang() === 'fa';
export function t(k, vars) { const r = S[k]; let s = r ? r[isFa() ? 0 : 1] : k; if (vars) for (const v in vars) s = s.replace('{' + v + '}', num(vars[v])); return s; }
export const num = x => isFa() ? String(x).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]) : String(x);
export const two = x => String(x).padStart(2, '0');
export const hhmm = ms => { const d = new Date(ms); return num(`${d.getHours()}:${two(d.getMinutes())}`); };
export const dur = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return isFa() ? num(h ? `${h} س ${r} د` : `${r} د`) : (h ? `${h}h ${r}m` : `${r}m`); };
export function dateLabel(ms) { try { return new Intl.DateTimeFormat(isFa() ? 'fa-IR-u-ca-persian' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(ms)); } catch (e) { return new Date(ms).toDateString(); } }
export function dayShort(ms) { try { return new Intl.DateTimeFormat(isFa() ? 'fa-IR-u-ca-persian' : 'en-GB', { weekday: 'narrow' }).format(new Date(ms)); } catch (e) { return ''; } }
export function applyDir() { document.documentElement.lang = lang(); document.documentElement.dir = isFa() ? 'rtl' : 'ltr'; document.title = t('app'); }
