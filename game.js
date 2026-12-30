// Игра: поездка, управление, заказы, мастерская.
(() => {
const { T, SEG, BLOCK, STREETS, THEMES, heightAt } = World;
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[Math.floor(Math.random() * a.length)];
const rub = n => Math.round(n).toLocaleString('ru-RU') + '\u00a0₽';
const mmss = t => { t = Math.ceil(Math.abs(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

// ---------- сохранение ----------
const KEY = 'dostavshik-1';
const newDay = () => ({ n: 1, clock: 0, sta: 92, psy: 85, form: 0, bon: 0, o: 0, m: 0, ok: 0, eve: 0, burn: 0 }); // день, часы смены, стамина, психика, итоги
const fresh = () => ({ v: 2, d: newDay(), money: 0, total: 0, done: 0, streak: 0, best: 0, hp: 100, up: { gear: 0, motor: 0, brake: 0, frame: 0, susp: 0, bag: 0 }, seen: {}, sound: true, bike: 'old', own: ['old'], story: [], film: 0, tasks: [], gen: 0, at: 0, nick: '', hero: { legs: 0, stam: 0, react: 0, agil: 0, power: 0, charm: 0 }, wear: { head: 'h0', top: 't0', legs: 'l0', feet: 's0' }, wardrobe: [], cond: {}, goal: { s: 0, need: 65000, share: 30, day: 0 }, st: { ok: 0, m: 0, coins: 0, hits: 0, dodge: 0, clean: 0, streak: 0, spent: 0, gym: 0, pool: 0, talk: 0, push: 0 }, top: [], last: [] });
const norm = s => {
  const f = fresh(), goal = { ...f.goal, ...s.goal, need: f.goal.need };
  // Прежние 10% меняем один раз. После обновления игрок может снова выбрать любую долю.
  if (s.goal?.need !== goal.need && goal.share === 10) goal.share = f.goal.share;
  // После снижения цены остаток возвращается в кошелёк без изменения заработка.
  const excess = Math.max(0, goal.s - goal.need);
  goal.s -= excess;
  if (goal.s < goal.need) goal.day = 0;
  return { ...f, ...s, v: s.v || 1, money: (s.money ?? f.money) + excess, goal,
    d: { ...f.d, ...s.d }, up: { ...f.up, ...s.up }, hero: { ...f.hero, ...s.hero },
    wear: { ...f.wear, ...s.wear }, cond: { ...s.cond }, st: { ...f.st, ...s.st },
    story: (s.story || []).filter(c => c != 'sea' || goal.s >= goal.need) };
};
let save = fresh();
const slot = () => Account.me ? KEY + ':' + (Account.me.fb ? 'fb-' : '') + Account.me.id : KEY; // у каждого аккаунта своё сохранение
const peek = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const soundKey = () => slot() + ':sound';
const read = () => {
  const local = peek(slot());
  save = local ? norm(local) : fresh();
  delete save._sync;
  save.sound = peek(soundKey()) ?? save.sound;
};
const keep = () => Cloud.keep();
const store = () => { keep(); return Cloud.push(); };
read();
const nick = () => Account.me?.name || save.nick || 'Курьер';
const Cloud = ProgressSync({
  $, slot, peek, current: () => save, inMenu: () => mode === 'menu',
  names: () => Account.names().filter(u => u.id !== Account.me?.id).map(u => {
    const s = peek(KEY + ':' + u.id);
    return { name: u.name, total: s?.total || 0, done: s?.done || 0 };
  }),
  apply(remote) {
    save = { ...norm(remote), sound: save.sound };
    if (Account.me?.fb) save.nick = Account.me.name;
    day.reset(); makeTasks(); dress(); soundUI();
    if (Comic.on) { Comic.cancel(); $('film').hidden = true; Sound.mood(false); }
    chosen = null; paused = false;
    if ($('login').hidden && !$('title').inert) {
      if (resumeTrip()) return;
      const shown = mode === 'menu' && ['shop', 'rec', 'hist', 'goal'].find(id => !$(id).hidden);
      attract(); go(shown || 'title');
    }
  }
});

const ic = d => `<svg class="i" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const UPS = [
  { k: 'gear', n: 'Ходовая', d: 'Обычный ход быстрее на 8%', cost: 260, i: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2' },
  { k: 'motor', n: 'Моторчик', d: 'Рывок сильнее и дольше', cost: 240, i: 'M13 2L5 14h6l-1 8 8-12h-6z' },
  { k: 'brake', n: 'Тормоза', d: 'Останавливается резче', cost: 160, i: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8 8l8 8M16 8l-8 8' },
  { k: 'frame', n: 'Рама', d: 'Удары ломают меньше на 12%', cost: 200, i: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z' },
  { k: 'susp', n: 'Подвеска', d: 'Горки и лестницы даются легче', cost: 200, i: 'M8 3h8M8 21h8M16 6l-8 3 8 3-8 3 8 3' },
  { k: 'bag', n: 'Термосумка', d: 'За заказ платят больше на 8%', cost: 300, i: 'M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2' }
];
// Способности растут сами: by говорит, от чего, need: сколько нужно на каждый уровень. Рост рассчитан на три года игры, это 60 дней и примерно 450 заказов
const HERO = [
  { k: 'legs', n: 'Ноги', d: 'Обычный ход быстрее на 3%', by: 'trips', need: [2, 11, 33, 68, 113, 163, 220, 285, 358, 430], i: 'M9 3v8l-3 9h5M15 3v8l3 9h-5M9 11h6' },
  { k: 'stam', n: 'Выносливость', d: 'За уровень длительность рывка растёт на 10%, скорость зарядки на 5%. Бассейн даёт опыт за 4 поездки.', by: 'pool', need: [4, 18, 43, 78, 123, 173, 230, 295, 368, 440], i: 'M12 20C5 15 3 11 3 8a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 3-2 7-9 12z' },
  { k: 'power', n: 'Сила', d: 'По лестницам и ремонту идёт быстрее на 7%. Вечер в спортзале идёт за 4 поездки', by: 'gym', need: [5, 25, 60, 108, 168, 240, 320, 390, 450, 510], i: 'M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10' },
  { k: 'react', n: 'Реакция', d: 'После помех приходит в себя быстрее на 6%', by: 'dodge', need: [40, 160, 400, 800, 1350, 2100, 3000, 4000, 5100, 6250], i: 'M12 7v5l4 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18' },
  { k: 'agil', n: 'Ловкость', d: 'Легче увернуться от зверей, мяча и птиц', by: 'dodge', need: [80, 250, 600, 1100, 1750, 2600, 3600, 4700, 5900, 7250], i: 'M4 17c4 0 4-10 8-10s4 10 8 10M17 14l3 3-3 3' },
  { k: 'charm', n: 'Обаяние', d: 'Чаевые больше на 4%. Разговор с Аней идёт за поездку без аварий', by: 'clean', need: [3, 10, 23, 40, 60, 83, 108, 135, 165, 200], i: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8 14c2 3 6 3 8 0M9 9v.5M15 9v.5' }
];
const plural = (n, w) => w[n % 10 == 1 && n % 100 != 11 ? 0 : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 1 : 2];
const TRIPS = ['поездка', 'поездки', 'поездок'], GROW = { trips: [() => save.done, TRIPS], pool: [() => save.done + save.st.pool * 4, TRIPS], gym: [() => save.done + save.st.gym * 4, TRIPS], dodge: [() => save.st.dodge, ['уклонение', 'уклонения', 'уклонений']], clean: [() => save.st.clean + save.st.talk, ['поездка без аварий', 'поездки без аварий', 'поездок без аварий']] };
function grow() { // пересчитывает уровни по опыту и возвращает то, что выросло
  return HERO.filter(u => { const v = GROW[u.by][0](), l = u.need.filter(n => v >= n).length; if (l <= save.hero[u.k]) return false; save.hero[u.k] = l; return true; });
}
const prog = k => { const u = HERO.find(u => u.k == k), l = save.hero[k]; return l >= u.need.length ? l : l + clamp((GROW[u.by][0]() - (u.need[l - 1] || 0)) / (u.need[l] - (u.need[l - 1] || 0)), 0, .999); }; // уровень с долей до следующего
// Сюжет из трёх этапов. Следующий этап открывают навыки, а не календарь: need это навыки, после которых этап пройден
const STAGES = [
  { n: 'Сбросить вес', need: { legs: 5, stam: 5 }, d: 'Каждая поездка сжигает калории. Когда Ноги и Выносливость дорастут до 5 уровня, герой будет в форме и решится заговорить с Аней.' },
  { n: 'Подружиться с Аней', need: { power: 7, react: 7 }, d: 'С Аней можно болтать на базе. Когда Сила и Реакция дорастут до 7 уровня, герой сможет сам толкать ниндзя.' },
  { n: 'Дать отпор ниндзя', d: 'Когда ниндзя рядом, жми «Толкнуть» или пробел, и на асфальте окажется он. Осталось накопить на мотоцикл и увезти Аню на море.' }
];
const stage = () => { let i = 0; while (STAGES[i].need && Object.entries(STAGES[i].need).every(([k, v]) => save.hero[k] >= v)) i++; return i + 1; };
const stageK = (i = stage()) => { const N = STAGES[i - 1].need; if (!N) return 0; const e = Object.entries(N); return e.reduce((a, [k, v]) => a + Math.min(1, prog(k) / v), 0) / e.length; };
function upgrade() { // сохранения до трёхлетнего сюжета: навыки считаем заново по поездкам и уклонениям, главы без нужных навыков откроются снова
  save.v = 2; for (const u of HERO) save.hero[u.k] = 0; if (!save.st.gym) save.st.gym = Math.round(save.d.form / 3); grow(); const was = save.story; save.story = []; for (const c of Comic.CH) if (was.includes(c.id) && c.open(save)) save.story.push(c.id);
}
// ---------- одежда: fx складываются в gear(), re: цена замены для выданных вещей ----------
const WEAR = [
  { k: 'head', n: 'Шлем', list: [
    { k: 'h0', n: 'Простой шлем', d: 'Выдали на базе', cost: 0, re: 150, c: '#e4e4e0' }, { k: 'h1', n: 'Шлем с козырьком', d: 'Столкновения и помехи портят настроение на 25% меньше', cost: 280, c: '#2f7d4f', fx: { calm: .25 } },
    { k: 'h2', n: 'Аэрошлем', d: 'Силы на рывок тратятся на 15% медленнее', cost: 620, c: '#b3262e', fx: { boost: .15 } }, { k: 'h3', n: 'Шлем с фонарём', d: 'После удара приходит в себя на 20% быстрее', cost: 900, c: '#23262d', fx: { react: .2 } }] },
  { k: 'top', n: 'Куртка', list: [
    { k: 't0', n: 'Форменная куртка', d: 'Выдали на базе', cost: 0, re: 200, c: '#1f5f66' }, { k: 't1', n: 'Ветровка', d: 'Ход быстрее на 3%', cost: 380, c: '#c2452f', fx: { speed: .03 } },
    { k: 't2', n: 'Дождевик', d: 'В дождь тормоза и настроение как в сухую погоду', cost: 450, c: '#2c5fa3', fx: { dry: 1 } }, { k: 't3', n: 'Тёплая парка', d: 'Зимой и вечером стамина тратится на 25% медленнее', cost: 700, c: '#5b6b3a', fx: { warm: .25 } },
    { k: 't4', n: 'Кожаная куртка', d: 'Чаевые больше на 10%', cost: 1500, c: '#2b2420', fx: { tips: .1 } }] },
  { k: 'legs', n: 'Штаны', list: [
    { k: 'l0', n: 'Рабочие брюки', d: 'Свои, ещё с офиса', cost: 0, re: 180, c: '#262a33' }, { k: 'l1', n: 'Джинсы', d: 'Столкновения и помехи портят настроение на 10% меньше', cost: 240, c: '#3b5a86', fx: { calm: .1 } },
    { k: 'l2', n: 'Велошорты', d: 'Ход быстрее на 2%', cost: 420, c: '#17181d', short: 1, fx: { speed: .02 } }, { k: 'l3', n: 'Брюки с флисом', d: 'Зимой и вечером стамина тратится на 15% медленнее', cost: 560, c: '#5a4a3c', fx: { warm: .15 } }] },
  { k: 'feet', n: 'Обувь', list: [
    { k: 's0', n: 'Старые кеды', d: 'Протёрлись, зато привычные', cost: 0, re: 160, c: '#d5d3cc' }, { k: 's1', n: 'Беговые кроссовки', d: 'Стамина тратится на 10% медленнее', cost: 350, c: '#e4572e', fx: { sta: .1 } },
    { k: 's2', n: 'Треккинговые ботинки', d: 'По лестницам и ремонту быстрее на 20%', cost: 480, c: '#6b4a2c', fx: { stairs: .2 } }, { k: 's3', n: 'Яркие кроссовки', d: 'Чаевые больше на 5%', cost: 950, c: '#2fd0a0', fx: { tips: .05 } }] }
];
const worn = k => { const w = WEAR.find(x => x.k == k).list; return w.find(x => x.k == save.wear[k]) || w[0]; };
// износ: у каждой вещи прочность от 100 до 0. Ниже 30 бонус вдвое слабее, на нуле его нет, а рваная вещь портит чаевые и настроение
const cond = x => save.cond[x.k] ?? 100, renew = x => x.cost || x.re, power = x => cond(x) > 30 ? 1 : cond(x) > 0 ? .5 : 0, shabby = () => WEAR.some(w => cond(worn(w.k)) <= 30);
const aged = x => { const q = cond(x) > 60 ? 0 : cond(x) > 30 ? .2 : .42; return q ? '#' + new T.Color(x.c).lerp(new T.Color('#6f675c'), q).getHexString() : x.c; }; // поношенное выцветает
const RUB = { head: [.12, 1.6, 0], top: [.2, 1.1, 1.5], legs: [.2, 1.1, .6], feet: [.3, 1.1, 1.5] }; // за квартал пути, за столкновение, за дождь
function wearOut(o, hits) { // после заказа; возвращает вещи, которые заметно сдали
  return WEAR.map(w => { const x = worn(w.k), was = cond(x), [a, b, c] = RUB[w.k], now = save.cond[x.k] = Math.max(0, Math.round((was - a * o.n - b * hits - (o.rain ? c : 0)) * 10) / 10); return now <= 0 && was > 0 ? [x.n, 'пора заменить'] : now <= 30 && was > 30 ? [x.n, 'сильный износ'] : null; }).filter(Boolean);
}
const look = () => ({ head: aged(worn('head')), top: aged(worn('top')), legs: aged(worn('legs')), feet: aged(worn('feet')), short: worn('legs').short || 0, kit: { ...save.wear } });
const gear = () => { const g = { torn: 0, speed: 0, boost: 0, calm: 0, react: 0, dry: 0, warm: 0, tips: 0, sta: 0, stairs: 0 }; for (const w of WEAR) { const x = worn(w.k), p = power(x); if (!p) { g.torn++; g.tips -= .05; } for (const [k, v] of Object.entries(x.fx || {})) g[k] += k == 'dry' ? +(p == 1) : v * p; } return g; };
// форма курьера: худеет, пока растут Ноги и Выносливость до 5 уровня, потом крепнет вместе с Силой
const fit = () => Math.min(1, (Math.min(5, prog('legs')) + Math.min(5, prog('stam'))) / 10), might = () => clamp((prog('power') - 4) / 5, 0, 1); // fit: сколько лишнего веса ушло, might: насколько окрепли плечи и руки
const dress = () => { if (save.v < 2) upgrade(); grow(); G = gear(); hero.userData.shape(1 - fit(), might()); hero.userData.paint(bike().c, bike().k); hero.userData.wear(look()); rideUI(); };
let G = gear(); // бонусы одежды
const MAXUP = 5, upCost = u => Math.round(u.cost * 1.65 ** save.up[u.k] / 10) * 10;
// speed: ход, hit: урон от ударов, rough: лёгкость на горках, pay: оплата, regen: восстановление сил, brake: тормоза
const BIKES = [
  { k: 'old', n: 'Самокат', d: 'Старый, без мотора. Едет медленнее на 18%, зато свой', cost: 0, c: '#4f7480', speed: .82 },
  { k: 'city', n: 'Городской', d: 'Первый настоящий велосипед с обычным ходом', cost: 3000, c: '#b3262e' },
  { k: 'mtb', n: 'Горный', d: 'Горки, лестницы и лужи легче, люк ломает вдвое меньше', cost: 7000, c: '#1d7a4f', rough: .4, hole: .5 },
  { k: 'road', n: 'Шоссейный', d: 'Быстрее на 12%, но удары больнее на 25%', cost: 10000, c: '#e6e6e2', speed: 1.12, hit: 1.25 },
  { k: 'cargo', n: 'Грузовой', d: 'Оплата больше на 30%, ход медленнее на 8%', cost: 14000, c: '#c8641a', speed: .92, pay: 1.3 },
  { k: 'e', n: 'Электро', d: 'Силы для рывка копятся втрое быстрее, ход выше на 6%', cost: 19000, c: '#1f5fa8', speed: 1.06, regen: 3 }
];
const bike = () => BIKES.find(b => b.k == save.bike) || BIKES[0], onKick = () => bike().k == 'old', ride = () => onKick() ? 'самокат' : 'велосипед', Ride = () => onKick() ? 'Самокат' : 'Велосипед';
const rideUI = () => { $('condn').textContent = Ride(); };
const RANKS = [[0, 'Стажёр'], [5000, 'Курьер'], [40000, 'Опытный курьер'], [140000, 'Мастер доставки'], [320000, 'Легенда города']]; // каждое звание добавляет к оплате 8%
const rank = (t = save.total) => RANKS.reduce((a, r, i) => t >= r[0] ? i : a, 0);
// ---------- задания ----------
const TASKS = { // r: на сколько процентов бесплатно починят транспорт
  time: { n: [2, 4], t: n => `Привези вовремя: ${n}`, r: 25 }, clean: { n: [1, 3], t: n => `Доставь без столкновений: ${n}`, r: 30 },
  fast: { n: [1, 3], t: n => `Выполни срочных заказов: ${n}`, r: 35 }, rain: { n: [1, 2], t: n => `Доставь в дождь: ${n}`, r: 35 }, work: { n: [12, 30], t: n => `Проедь кварталов: ${n}`, r: 20 }
};
function makeTasks() { save.tasks = save.tasks.filter(t => TASKS[t.k]); while (save.tasks.length < 3) { const free = Object.keys(TASKS).filter(k => !save.tasks.some(t => t.k == k)), k = pick(free), T0 = TASKS[k], n = T0.n[0] + Math.floor(Math.random() * (T0.n[1] - T0.n[0] + 1)); save.tasks.push({ k, n, p: 0 }); } }

// ---------- сцена ----------
const cv = $('cv');
let ren;
try {
  ren = new T.WebGLRenderer({ canvas: cv, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
} catch (error) {
  console.error(error);
  $('load').innerHTML = '<div class="load-error"><h2>Графика недоступна</h2><p>Для игры нужен WebGL. Включи аппаратное ускорение в браузере или открой игру в другом браузере.</p><button id="retryGL" class="big">Попробовать снова</button></div>';
  $('retryGL').onclick = () => location.reload();
  return;
}
ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.02;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 10, 220), sun = new T.DirectionalLight(), pmrem = new T.PMREMGenerator(ren);
// небо для отражений и рассеянного света; l: свет из World.light
function sky(l) {
  const s = new T.Scene(), g = new T.SphereGeometry(10, 32, 24), p = g.attributes.position, c = new Float32Array(p.count * 3), a = new T.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; if (y > 0) a.copy(l.hor).lerp(l.top, Math.pow(y, .55)); else a.copy(l.hor).lerp(l.gr, Math.min(1, -y * 5)); a.toArray(c, i * 3); }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }), q = new T.Mesh(new T.SphereGeometry(1.1, 12, 8), new T.MeshBasicMaterial({ color: l.sun.clone().multiplyScalar(Math.min(9, l.int * 2 - l.lamp * 1.6)) })); s.add(new T.Mesh(g, m));
  q.position.set(...l.dir).normalize().multiplyScalar(8.5); s.add(q); const rt = pmrem.fromScene(s, .02); g.dispose(); m.dispose(); q.geometry.dispose(); q.material.dispose(); return rt;
}
let Lt = null, skyRT = null, skyK = ''; // свет сейчас, небо и для какого часа оно посчитано
function daylight() { // свет города по часам смены: каждый кадр двигаем солнце, небо пересчитываем раз в 15 игровых минут
  const c = clamp(save.d.eve ? 1 : save.d.clock / day.LEN, 0, 1), th = THEMES[R.o.theme], wet = R.o.rain, k = [Math.round(c * 48), !!th.snow, !!wet].join(); Lt = World.light(c, th.snow);
  if (wet) { const g = Lt.hor.r * .3 + Lt.hor.g * .59 + Lt.hor.b * .11, G = new T.Color(g * .92, g * .97, g * 1.05); Lt.int *= .38; Lt.env *= 1.25; Lt.lamp = Math.max(Lt.lamp, .3); Lt.hor.lerp(G, .6); Lt.top.lerp(G, .5); }
  sun.color.copy(Lt.sun); sun.intensity = Lt.int; World.matWorld.envMapIntensity = Lt.env; World.lamps(Lt.lamp); beam.visible = Lt.lamp > .45; birds.forEach(b => b.visible = Lt.lamp < .8 && !wet);
  if (k != skyK) { skyK = k; const old = skyRT; skyRT = sky(Lt); scene.environment = skyRT.texture; old?.dispose(); }
}
sun.castShadow = true; sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(sun, sun.target);
// уровни качества: мегапиксели, сглаживание, карта теней, тени раз в N кадров, затенение в углах
const LV = [[5, 4, 2048, 1, 1], [3.4, 4, 2048, 1, 1], [2.2, 4, 2048, 1, 1], [1.5, 4, 1536, 1, 1], [1.05, 2, 1536, 2, 1], [.75, 2, 1024, 2, 1], [.55, 2, 1024, 2, 0], [.36, 0, 1024, 3, 0]];
const ratio = l => Math.min(2, devicePixelRatio || 1, Math.sqrt(LV[l][0] * 1e6 / (innerWidth * innerHeight))), same = (a, b) => ratio(a) == ratio(b) && LV[a].slice(1).join() == LV[b].slice(1).join();
let lvl = matchMedia('(pointer:coarse)').matches ? 3 : 2, bad = -1; try { const q = JSON.parse(localStorage.getItem(KEY + '-q')); if (LV[q?.l]) { lvl = q.l; bad = q.b - 1; } } catch (e) {}
const TILT = .59; let viewW = 24, viewH = 50, camD = 90, portrait = true;
function resize() {
  if (Comic.on) Comic.fit();
  const w = innerWidth, h = innerHeight, a = w / h, k = Math.tan(cam.fov * Math.PI / 360) * 2;
  portrait = a < 1; camD = Math.max((h < 500 ? 29 : 35) / k, 24.5 / k / a); viewH = camD * k; viewW = viewH * a;
  cam.aspect = a; cam.far = camD + 60; cam.near = Math.max(5, camD - 40); cam.updateProjectionMatrix(); const q = LV[lvl]; ren.setPixelRatio(ratio(lvl)); ren.setSize(w, h, false); Style.set(q[1], q[4]); ren.shadowMap.needsUpdate = true;
  const r = Math.max(viewW, viewH * 1.15) / 2 + 4, c = sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 140; c.updateProjectionMatrix();
  const ms = Math.min(q[2], Math.min(innerWidth, innerHeight) < 600 ? 1536 : 2048); if (sun.shadow.mapSize.x != ms) { sun.shadow.mapSize.set(ms, ms); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  if (R && viewW / 2 > R.builtW + 3) { dropChunks(); R.builtW = viewW / 2; R.warm = 0; syncChunks(); }
  if (R?.still) { R.s = stillS(); syncChunks(); } if (R) camera(0, true);
}
const hero = World.courier(); hero.scale.setScalar(1.15); scene.add(hero);
const beam = new T.Mesh(World.poolGeo, World.matPool); beam.scale.set(4, 1, 7); beam.position.set(0, .2, -4); hero.add(beam);

// стрелка поворота на асфальте
const hintMat = new T.MeshBasicMaterial({ color: '#ffd21f', transparent: true, opacity: .95, depthWrite: false, side: T.DoubleSide, toneMapped: false });
const hint = new T.Mesh(new T.BufferGeometry(), hintMat); hint.renderOrder = 3; hint.frustumCulled = false; scene.add(hint);
// отметка у дома заказчика
const mark = new T.Group(); {
  const m = new T.MeshBasicMaterial({ color: '#ff3b57', toneMapped: false }), w = new T.MeshBasicMaterial({ color: '#fff', toneMapped: false });
  const ring = new T.Mesh(new T.RingGeometry(1.5, 2, 40).rotateX(-Math.PI / 2), m), r2 = new T.Mesh(new T.RingGeometry(1.2, 1.35, 40).rotateX(-Math.PI / 2), w); ring.position.y = r2.position.y = .14;
  const pin = new T.Group(), ball = new T.Mesh(new T.SphereGeometry(.95, 20, 14), m), tip = new T.Mesh(new T.ConeGeometry(.72, 1.5, 20).rotateX(Math.PI), m), dot = new T.Mesh(new T.SphereGeometry(.5, 16, 10), w);
  ball.position.y = 1.9; tip.position.y = .8; dot.position.set(0, 2.45, .35); pin.add(ball, tip, dot); mark.add(ring, r2, pin); mark.userData.pin = pin; scene.add(mark);
}
// частицы: осколки, пыль, дым
const parts = [], pGeo = new T.BoxGeometry(.24, .24, .24);
function burst(x, y, z, n, colors, pow = 6, life = .9) {
  for (let i = 0; i < n && parts.length < 90; i++) { const m = new T.Mesh(pGeo, partMat(pick(colors))); m.position.set(x, y, z); scene.add(m); parts.push({ m, l: life * (.6 + Math.random() * .6), v: [(Math.random() - .5) * pow, Math.random() * pow * .9 + 1, (Math.random() - .5) * pow] }); }
}
const pm = {}; const partMat = c => pm[c] || (pm[c] = new T.MeshLambertMaterial({ color: c }));
// снег и птицы
const snow = (() => { const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * 80 - 40; p[i * 3 + 1] = Math.random() * 26; p[i * 3 + 2] = Math.random() * 80 - 40; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const o = new T.Points(g, new T.PointsMaterial({ color: '#fff', size: .32, transparent: true, opacity: .9 })); o.frustumCulled = false; scene.add(o); return o; })();
const rain = (() => { const n = 300, p = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = Math.random() * 80 - 40, y = Math.random() * 30, z = Math.random() * 80 - 40; p.set([x, y, z, x + .12, y + 1.9, z], i * 6); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const o = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#cfdcea', transparent: true, opacity: .42 })); o.frustumCulled = false; scene.add(o); return o; })();
const birds = [0, 1, 2, 3, 4, 5].map(i => { const b = World.bird(); b.scale.setScalar(.85); b.userData.i = i; scene.add(b); return b; });

// ---------- заказы ----------
const PEOPLE = [['Тётя Зина', 'молоко, батон, кефир'], ['Студент Паша', 'пельмени, кетчуп, кола'], ['Семья Орловых', 'арбуз, йогурты, подгузники'], ['Дядя Гена', 'сёмга, лимон, укроп'], ['Кафе «Мята»', 'сливки, мята, клубника'], ['Бабушка Рая', 'мука, яйца, яблоки'], ['Офис на пятом', 'пицца, вода, мандарины'], ['Художница Лера', 'сыр, виноград, багет'], ['Тренер Артём', 'творог, бананы, гречка'], ['Котовладелец Юра', 'корм, сметана, рыба'], ['Именинница Соня', 'торт, свечи, лимонад'], ['Пекарь Ашот', 'сахар, корица, масло']];
const islandStreets = ['6-я линия В. О.', 'Большой пр. В. О.', 'Средний пр. В. О.'];
const NAMES = {
  old: ['Гороховая ул.', 'Невский пр.', 'Садовая ул.'],
  sunset: ['Кронверкский пр.', 'Большой пр. П. С.', 'М. Зеленина ул.'],
  island: islandStreets, winter: islandStreets,
  night: ['ул. Глинки', 'ул. Декабристов', 'ул. Писарева']
};
const KINDS = [{ n: 'Рядом', b: [6, 8], k: 1.66, tip: .6, pay: 1 }, { n: 'По городу', b: [10, 12], k: 1.66, tip: .8, pay: 1.05 }, { n: 'Срочно', b: [13, 16], k: 1.53, tip: 1.15, pay: 1.15 }];
const level = () => 6.5 * (1 - Math.exp(-save.done / 55)); // город становится сложнее постепенно, почти весь первый год
function offer(kind, busy = [], theme = 'old') { // busy: чьи заказы уже висят в телефоне
    const K = KINDS[kind], P = pick(PEOPLE.filter(p => !busy.includes(p[0]))), n = K.b[0] + Math.floor(Math.random() * (K.b[1] - K.b[0] + 1)), street = Math.floor(Math.random() * 3), rain = save.done > 0 && Math.random() < day.wet(), pay = Math.round(n * 17 * K.pay * (1 + save.up.bag * .08) * (bike().pay || 1) * (1 + rank() * .08) * (rain ? 1.2 : 1) / 5) * 5;
    const limit = Math.round((n * SEG) / (6.3 + level() * .13 + save.hero.legs * .13) * (K.k + level() * .006) + 2 + n * .3 + (rain ? 3 : 0)) + Math.round(n * .6);
    return { rain, n, theme, street, pay, tip: Math.round(pay * K.tip * (1 + save.hero.charm * .04 + G.tips) / 5) * 5, limit, kind: K.n, who: P[0], what: P[1], house: 2 + Math.floor(Math.random() * 88), seed: 1 + Math.floor(Math.random() * 1e5) };
}

// ---------- поездка ----------
let R = null, mode = 'menu', paused = false;
const chunks = new Map();
function dropChunks() { for (const c of chunks.values()) free(c); chunks.clear(); if (R?.npc) R.npc.splice(0).forEach(npcOff); if (R?.walk) for (const w of R.walk.splice(0)) scene.remove(w.o); }
function free(c) { scene.remove(c.grp); const sign = c.grp.userData.sign; if (sign) { sign.map.dispose(); sign.dispose(); } for (const g of c.grp.userData.own) g.dispose(); c.crit?.forEach(a => a.o.forEach(m => scene.remove(m))); }
function applyTheme(name, wet) {
  const th = THEMES[name], F = th.snow ? ['#fff', 260, .32] : wet ? null : th.fall; World.uWet.value = wet ? 1 : 0; rain.visible = !!wet; Sound.rain(wet && mode == 'ride'); scene.background = new T.Color(th.ground); snow.visible = !!F; if (F) { snow.material.color.set(F[0]); snow.geometry.setDrawRange(0, F[1]); snow.material.size = F[2]; snow.userData.v = th.snow ? 1 : .45; } daylight();
}
// Сохраняем состояние курьера и уже пройденные препятствия, без объектов Three.js.
// План улиц воспроизводится по seed заказа. Движущийся транспорт создаётся заново.
const TRIP_KEYS = ['s', 'street', 'x', 'speed', 'path', 'q', 'to', 'pend', 'crossed', 'head', 'off', 'y', 'pitch', 'carry', 'swerve', 'energy', 't', 'hp', 'fine', 'inv', 'stun', 'fix', 'slowT', 'slowK', 'hits', 'dodge', 'push', 'njT', 'birdT', 'level', 'winterHazards', 'iceWarn'];
function checkpoint() {
  if (mode != 'ride' || R.bot || R.done) return;
  const trip = { o: R.o, used: [] };
  for (const k of TRIP_KEYS) trip[k] = R[k];
  R.plans.forEach((p, i) => {
    p.feats.forEach((f, j) => { if (f?.hit) trip.used.push([i, j, 'feats']); });
    p.crit.forEach((c, j) => { if (c?.over) trip.used.push([i, j, 'crit']); });
  });
  save.trip = trip;
  keep();
}
function resumeTrip() {
  if (!save.trip?.o) return false;
  start(save.trip.o, false, save.trip);
  return true;
}
function newRun(o, bot, trip) {
  dropChunks(); parts.splice(0).forEach(p => scene.remove(p.m));
  R = { winterHazards: !trip, iceWarn: null, slowT: 0, slowK: 1, dodge: 0, birdT: 7 + Math.random() * 6, o, bot, s: bot && mode == 'menu' ? stillS() : 7, still: !!bot && mode == 'menu', street: 1, pend: 1, x: RIDE_X, speed: 0, path: null, q: 0, energy: 1, boost: false, brake: false, boosting: false, t: 0, hp: bot ? 100 : save.hp, fine: 0, inv: 0, stun: 0, fix: !bot && save.hp <= 0 ? 5 : 0, off: 0, head: 0, lean: 0, camX: 0, shake: 0, hits: 0, fin: 0, done: false, plans: [], npc: [], npcT: 0, njT: bot && mode == 'menu' ? 5 : 9 + Math.random() * 9, freeSt: 1, rnd: World.rng(o.seed), level: bot && mode == 'menu' ? 3 : level(), builtW: viewW / 2, steps: 0 };
  if (trip) {
    for (const k of TRIP_KEYS) if (k in trip) R[k] = trip[k];
    if (!R.path) R.x = STREETS[R.street] + RIDE_X;
    else if (!R.path.onLane) {
      const fraction = R.path.d / R.path.L, i = Math.floor(R.path.pts[0][1] / SEG);
      R.path = turnPath(STREETS[R.street], STREETS[R.to], i * SEG, i < o.n - 1 && World.isRail(o.seed, i));
      R.head = followPath(R, R.path.L * fraction);
    }
    for (const [i, j, kind] of trip.used) {
      const item = plan(i)[kind][j];
      if (item) item[kind == 'crit' ? 'over' : 'hit'] = 1;
    }
  }
  dress(); hero.userData.reset(); hero.visible = !R.still; if (R.still) R.inv = 1e9; dropBird(); $('splat').classList.remove('on'); applyTheme(o.theme, o.rain);
  mark.visible = o.n < 900; mark.position.set(STREETS[o.street], 0, -(o.n * SEG + 11));
  R.cust = null; syncChunks(); walkers(); hintUpdate();
}
// На заставке мост и набережная помещаются между названием игры и кнопками.
const stillS = () => 3 * SEG + 11.6 - viewH * (portrait ? .31 : .415);
function plan(i) {
  while (R.plans.length <= i) {
    const n = R.plans.length, r = R.rnd, o = R.o, p = { menu: R.still, feats: [null, null, null], start: n == 0, noTraffic: n >= o.n - 1 };
    if (n > 0 && n < o.n && !(R.still && n === 3)) {
      R.freeSt = clamp(R.freeSt + r.pick([-1, 0, 1]), 0, 2); // одна улица всегда проезжая
      const bad = .42 + R.level * .045;
      for (let k = 0; k < 3; k++) {
        if (k == R.freeSt) continue;
        if (r.chance(bad)) { const kind = r.pick(R.level < 1 ? ['hole', 'hill', 'stairs', 'puddle'] : ['hole', 'hole', 'hill', 'stairs', 'works', 'puddle']); p.feats[k] = kind == 'hole' || kind == 'puddle' ? { kind, u: r.range(8, 15) } : { kind }; }
      }
    }
    p.crit = [null, null, null]; if (n > 0 && n < o.n) for (let k = 0; k < 3; k++) { const f = p.feats[k]; if (!f && r.chance(R.still ? .8 : .3 + R.level * .02)) { const kind = r.pick(['dog', 'cat', 'ball']); p.crit[k] = { kind, u: kind == 'dog' ? r.range(4, 7) : r.range(9, 14), side: r.pick([-1, 1]) }; } }
    // Своё зерно не сдвигает остальные кварталы. Безопасный маршрут остаётся свободным.
    if (!R.still && R.winterHazards && THEMES[o.theme].snow && n % 3 === 1 && n < o.n) {
      const order = [0, 1, 2].filter(k => k !== R.freeSt && World.eaves(n, k, p, o.seed));
      if (order.length) {
        const k = World.rng(o.seed + 157 * n).pick(order);
        p.feats[k] = { kind: 'icicle', u: 15.1, side: World.eaves(n, k, p, o.seed) };
        p.crit[k] = null;
      }
    }
    R.plans.push(p);
  }
  return R.plans[i];
}
let jobs = []; // кварталы, которые достраиваются понемногу
function syncChunks() {
  const a = Math.max(0, Math.floor((R.s - viewH * .55) / SEG)), need = Math.floor((R.s + viewH * .85) / SEG), b = Math.floor((R.s + viewH * 1.05 + (R.warm ? 14 : 0)) / SEG);
  for (const [i, c] of chunks) if (i < a || i > b) { free(c); chunks.delete(i); }
  for (let i = a; i <= b; i++) if (!chunks.has(i)) {
    const c = World.chunk(i, plan(i), R.o.theme, R.builtW, R.level, R.o.seed, R.warm); scene.add(c.grp); chunks.set(i, c); if (c.job) jobs.push(c);
    c.plan.feats.forEach((f, k) => { if (f?.kind === 'icicle' && !f.hit) hangIce(c, f, k); });
    c.crit = []; c.plan.crit.forEach((q, k) => { if (!q || q.over) return; const a = { ...q, q, k, s: i * SEG + q.u, x: STREETS[k] + q.side * 2.45, t: 0, st: 0, ph: 0, sd: q.side }, r = World.rng(i * 7 + k), w = THEMES[R.o.theme].snow;
      const put = (m, x, ry, sc) => { m.position.set(STREETS[k] + x, .1, -a.s); m.rotation.y = ry; if (sc) m.scale.setScalar(sc); scene.add(m); return m; };
      if (q.kind == 'ball') { a.o = [put(World.ball(), 0, 0), put(World.person(r, w), -2.5, 0, .78), put(World.person(r, w), 2.5, Math.PI, .78)]; a.t = r() * 3; } else a.o = [put(World.beast(q.kind, r), q.side * 2.45, q.side > 0 ? Math.PI : 0)];
      c.crit.push(a); });
    if (i == R.o.n) { const m = World.person(World.rng(R.o.seed), THEMES[R.o.theme].snow); m.position.set(STREETS[R.o.street] + 2.3, .1, -(i * SEG + 11.6)); m.rotation.y = Math.PI; m.scale.setScalar(1.1); c.grp.add(m); m.position.z += i * SEG; R.cust = m; }
    if (R.warm) break; // после старта строим по одному кварталу за кадр
  }
  jobs = jobs.filter(c => { if (chunks.get(c.i) != c) return false; if (!c.job(c.i <= need ? 1e9 : performance.now() + 2.5)) return true; c.job = null; return false; });
  R.warm = 1;
}
// Центр колеи курьера на своей половине продольной улицы.
const RIDE_X = .85;
function turnPath(x0, x1, base, rail, dir = 1, offset = RIDE_X) {
  const x = x0 + dir * offset, end = x1 + dir * offset;
  const start = base + (dir > 0 ? BLOCK : SEG), finish = start + dir * (SEG - BLOCK);
  const pts = [];
  let L = 0;
  function point(a, b) {
    const prev = pts[pts.length - 1];
    if (prev) L += Math.hypot(a - prev[0], b - prev[1]);
    pts.push([a, b, L]);
  }
  if (rail) {
    // Выделенные пути пересекаем по диагонали, не едем вдоль рельсов.
    for (let k = 0; k <= 28; k++) {
      const t = k / 28, h = t * t * (3 - 2 * t);
      point(x + (end - x) * h, start + dir * (7.2 * t + .8 * h));
    }
  } else {
    // Две скруглённые дуги соединяет отрезок вдоль попутной полосы.
    const d = Math.sign(end - x), lane = base + (d > 0 ? World.LANES.carNear : World.LANES.carFar);
    const r = 1.65;
    point(x, start);
    for (let k = 0; k <= 7; k++) {
      const t = k / 7;
      point(x + d * r * t*t, lane - dir * r * (1-t)**2);
    }
    for (let k = 1; k < 12; k++) point(x + d*r + (end-x-2*d*r)*k/12, lane);
    for (let k = 0; k <= 7; k++) {
      const t = k / 7;
      point(end - d * r * (1-t)**2, lane + dir * r * t*t);
    }
    point(end, finish);
  }
  return { pts, L, d: 0, onLane: true };
}
function followPath(rider, distance) {
  const p = rider.path;
  p.d += distance;
  let k = 1;
  while (k < p.pts.length - 1 && p.pts[k][2] < p.d) k++;
  const a = p.pts[k - 1], b = p.pts[k], t = clamp((p.d - a[2]) / (b[2] - a[2]), 0, 1);
  rider.x = a[0] + (b[0] - a[0]) * t;
  rider.s = a[1] + (b[1] - a[1]) * t;
  return Math.atan2(b[0] - a[0], b[1] - a[1]);
}
const nextCross = () => { let i = Math.floor(R.s / SEG); if (R.path || R.s - i * SEG > BLOCK + 3) i++; return i; };
function hintUpdate() {
  hint.visible = false; if (!R || !R.q || mode != 'ride' || R.done) return;
  const i = nextCross(); if (i >= R.o.n - 1) return;
  const to = clamp(R.pend + R.q, 0, 2), b = turnPath(STREETS[R.pend], STREETS[to], i * SEG, chunks.get(i)?.rail).pts, v = [], w = .3, y = .22;
  const n = b.map((p, k) => { const a = b[Math.max(0, k - 1)], c = b[Math.min(28, k + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [(c[1] - a[1]) / l, -(c[0] - a[0]) / l]; });
  const E = 25; for (let k = 0; k < E; k++) { const A = [b[k][0] + n[k][0] * w, y, -(b[k][1] + n[k][1] * w)], B = [b[k][0] - n[k][0] * w, y, -(b[k][1] - n[k][1] * w)], C = [b[k + 1][0] + n[k + 1][0] * w, y, -(b[k + 1][1] + n[k + 1][1] * w)], D = [b[k + 1][0] - n[k + 1][0] * w, y, -(b[k + 1][1] - n[k + 1][1] * w)]; v.push(...A, ...B, ...C, ...B, ...D, ...C); }
  const e = b[E], h = 1.1; v.push(e[0] - h, y, -e[1], e[0] + h, y, -e[1], e[0], y, -(e[1] + 1.9));
  hint.geometry.dispose(); hint.geometry = new T.BufferGeometry(); hint.geometry.setAttribute('position', new T.Float32BufferAttribute(v, 3)); hint.visible = true;
}
function turn(d) {
  if (!R || mode != 'ride' || paused || R.done) return; const base = R.pend ?? R.street;
  if (R.q == -d) R.q = 0; else if (base + d < 0 || base + d > 2) { float('Там нет улицы', 0); return; } else R.q = d;
  Sound.turn(); hintUpdate(); btns();
}
function btns() { const b = R.pend ?? R.street; $('bL').classList.toggle('on', R.q < 0); $('bR').classList.toggle('on', R.q > 0); $('bL').classList.toggle('off', b == 0); $('bR').classList.toggle('off', b == 2); }

const proj = new T.Vector3();
function screen(x, y, z) { proj.set(x, y, z).project(cam); return [(proj.x + 1) / 2 * innerWidth, (1 - proj.y) / 2 * innerHeight]; }
function float(text, dy = 0) { if (mode != 'ride' && !R.done || R.bot && mode == 'menu') return; const [x, y] = screen(R.x, 3, -R.s), e = document.createElement('div'); e.className = 'fl'; e.textContent = text; e.style.left = clamp(x, 80, innerWidth - 80) + 'px'; e.style.top = y - 24 + dy + 'px'; $('fx').append(e); setTimeout(() => e.remove(), 1100); }
let tipT = 0;
function tip(k, text) { if (R.bot || k && save.seen[k]) return; if (k) save.seen[k] = 1; $('tip').textContent = text; $('tip').classList.add('on'); tipT = 3.4; }

function hurt(d, text, stun, soft, how, side = Math.random() < .5 ? -1 : 1) { // how: вид падения: side, flip, shove
  if (how) stun = Math.max(stun, 1.7);
  d *= (1 - save.up.frame * .12) * (bike().hit || 1); R.hp = Math.max(0, R.hp - d); R.hits++; R.inv = 2.2 + stun; R.stun = stun * day.daze() * (1 - G.react); if (how) hero.userData.fall(how, side, R.stun); R.speed = 0; R.shake = soft ? .35 : .9;
  soft ? Sound.bump() : Sound.hit(); if (mode == 'ride') { try { navigator.vibrate?.(soft ? 60 : 160); } catch (e) {} $('flash').style.opacity = soft ? .18 : .38; setTimeout(() => $('flash').style.opacity = 0, 90); }
  burst(R.x, 1.4, -R.s, soft ? 8 : 18, ['#ffd21f', '#e8504a', '#7ccf4a', '#fff', '#8a8494']); float(text); float('−' + Math.round(d) + '% ' + ride() + 'а', 28);
  sad(soft ? 2.5 : 4); day.tire(soft ? 2 : 4); if (R.hp <= 0) { R.fix = 5; hero.userData.reset(); sad(8); float('Ремонт на дороге', -30); tip('', Ride() + ' сломался. Ремонт на месте займёт 15 минут'); }
}
const sad = v => { if (mode == 'ride' && day.mind(-v * (1 - G.calm))) tip('', nick() + ' выгорел. После этого заказа он поедет домой'); }; // неприятности бьют по настроению
// Сосулька срывается с карниза. Круг и момент удара фиксируем при въезде,
// поэтому изменение скорости после предупреждения позволяет избежать удара.
const shardGeo = new T.ConeGeometry(.31, 1.65, 6).rotateX(Math.PI);
const shardMat = new T.MeshPhongMaterial({ color: '#b8ecff', emissive: '#497ca6', flatShading: true });
const frostGeo = new T.IcosahedronGeometry(.36, 0);
const warningGeo = new T.RingGeometry(1.02, 1.28, 40).rotateX(-Math.PI / 2);
const warningMat = new T.MeshBasicMaterial({ color: '#ff304b', toneMapped: false });
const countdownMat = new T.MeshBasicMaterial({ color: '#fff3bd', toneMapped: false });
function hangIce(c, f, k) {
  const ice = new T.Group(), root = new T.Group();
  for (const [x, y, z, size] of [[-.36, .14, 0, .7], [.28, .23, .15, .55], [0, -.07, 0, 1.23]]) {
    const m = new T.Mesh(shardGeo, shardMat);
    m.scale.setScalar(size); m.position.set(x, y, z); ice.add(m);
  }
  const cap = new T.Mesh(frostGeo, shardMat);
  cap.position.y = .74; cap.scale.set(1.95, .75, 1.28); ice.add(cap);
  const ring = new T.Mesh(warningGeo, warningMat), timer = new T.Mesh(warningGeo, countdownMat);
  root.position.set(STREETS[k] + RIDE_X, 0, -f.u);
  ring.position.y = .14; timer.position.y = .16;
  root.add(ice, ring, timer); c.grp.add(root);
  c.ice = { ice, ring, timer, root, k, f };
  positionIce(c);
}
function positionIce(c) {
  const { ice, ring, timer, root, k, f } = c.ice;
  const w = R.iceWarn, active = w?.i === c.i && w.k === k;
  const left = active ? w.at - R.t : Infinity, drop = clamp(1 - left / .78, 0, 1);
  root.visible = !f.hit && (active || R.s <= c.i * SEG + f.u);
  ring.visible = timer.visible = active;
  if (active) timer.scale.setScalar(.78 * clamp(left / w.lead, 0, 1));
  ice.position.set((f.side * 2.46 - RIDE_X) * (1 - drop), 6.05 - 5 * drop * drop, 0);
  ice.rotation.z = active ? .13 * Math.sin(R.t * 25) * (1 - drop) : 0;
}
function fallingIce(i, cruise) {
  const c = chunks.get(i);
  if (!R.iceWarn && !R.path && !R.done && c?.ice && c.ice.k === R.street && !c.ice.f.hit) {
    const d = i * SEG + c.ice.f.u - R.s;
    if (d > 0 && d <= 14) {
      const lead = clamp(d / Math.max(4, cruise), 1.2, 2.65);
      R.iceWarn = { i, k: R.street, at: R.t + lead, lead };
    }
  }
  const w = R.iceWarn;
  if (!w) return;
  const a = chunks.get(w.i);
  if (!a?.ice || R.done) { R.iceWarn = null; return; }
  positionIce(a);
  if (R.t < w.at) return;
  const { f, root } = a.ice, s = w.i * SEG + f.u, x = root.position.x;
  R.iceWarn = null; f.hit = 1; root.visible = false;
  burst(x, .62, -s, 18, ['#eefaff', '#a8e1ff', '#549dd0'], 6, .75);
  Sound.bump();
  if (Math.abs(R.s - s) < 1.35 && Math.abs(R.x + R.off - x) < 1.08) {
    if (!R.inv) hinder(1.7, .58, .35, 8, 'Сосулька!');
  } else dodged('Увернулся от сосульки!');
}

// ---------- живые помехи ----------
function hinder(t, k, stun, dmg, text) { // помеха сбивает темп: пауза, потом вялый ход
  if (dmg > 0) R.hits++;
  const damage = Math.min(R.hp, dmg * (1 - save.up.frame * .12) * (bike().hit || 1));
  const q = (1 - save.hero.react * .065) * (1 - G.react); R.slowT = t * q; R.slowK = k; R.stun = stun * q * day.daze(); sad(dmg ? 2 : 4); if (stun) R.speed *= .25; R.inv = 1.2; R.shake = .3; R.hp -= damage; float(text); if (dmg) float('−' + Math.round(damage) + '% ' + ride() + 'а', 28); try { if (mode == 'ride') navigator.vibrate?.(60); } catch (e) {}
  if (R.hp <= 0) { R.fix = 5; float('Ремонт на дороге', -30); }
}
function dodged(t = 'Увернулся!') { R.dodge++; float(t); Sound.coin(4); }
const njR = new T.Mesh(new T.RingGeometry(1.05, 1.3, 36).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff3b57', transparent: true, opacity: .9, depthWrite: false, toneMapped: false })); njR.renderOrder = 3; njR.visible = false; scene.add(njR);
const birdM = World.bird(), dropM = new T.Mesh(new T.SphereGeometry(.24, 10, 8), new T.MeshLambertMaterial({ color: '#f4f3ea' })), aim = new T.Mesh(new T.RingGeometry(.8, 1.02, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff3b57', transparent: true, opacity: .9, depthWrite: false, toneMapped: false })); aim.renderOrder = 3; birdM.scale.setScalar(1.5); scene.add(birdM, dropM, aim);
// третий этап: сильный герой сам встречает ниндзя плечом
const strong = () => stage() == 3;
function shove() {
  const n = R?.foe; if (!n || mode != 'ride' || paused || R.done) return false;
  const a = Math.sign(n.x - R.x - R.off) || 1; R.foe = null; R.act = a; R.actT = .5; R.push = (R.push || 0) + 1; R.shake = .3; n.st = 'gone'; n.t = 0; n.fallT = 2.4; n.o.userData.fall('shove', a, 2.4);
  dodged('Ниндзя на асфальте!'); Sound.shove(); burst(n.x, 1.2, -n.s, 12, ['#d0202a', '#17181d', '#ffd21f'], 5, .8); day.tire(2); day.mind(6); try { navigator.vibrate?.(50); } catch (e) {} return true;
}
function dropBird() { birdM.visible = dropM.visible = aim.visible = false; if (R) R.bird = null; }
function critters(dt, i, u, P, cruise) {
  const free = !R.inv && !R.done && !R.path, near = 1 - save.hero.agil * .045, px = R.x + R.off;
  for (const [, c] of chunks) for (const a of c.crit) {
    if (R.still && a.kind != 'ball') continue; const m = a.o[0], X = STREETS[a.k], mine = a.k == R.street && !R.path, d = a.s - R.s; a.t += dt;
    if (a.kind == 'dog') {
      if (a.st == 0) { m.userData.pose(a.t * 5, .12); if (mine && !R.done && d < 9 && d > 0) tip('dog', 'Собака! Рывок поможет оторваться, а резкий тормоз пропустит её вперёд'); if (mine && !R.done && d < -4.5 && d > -9) { a.st = 1; a.t = 0; Sound.bark(); } }
      else if (a.st == 1) { // погоня
        const v = Math.max(8.9, cruise * 1.34); a.s += v * dt * Math.min(1, .5 + a.t); a.x += (px + a.sd * .5 - a.x) * Math.min(1, dt * 4); a.ph += dt * 19; m.userData.pose(a.ph, 1); m.rotation.y = Math.PI / 2; a.b = (a.b || 0) + dt; if (a.b > .75) { a.b = 0; Sound.bark(); }
        const g = R.s - a.s; if (g < 3.2 && R.speed < cruise * .55 && !R.carry) { a.st = 2; a.q.over = 1; dodged(); } else if (g < 1.25 && free) { a.st = 2; a.q.over = 1; hinder(2, .45, .35, 5, 'Собака вцепилась в штанину!'); burst(R.x, .6, -R.s + .8, 6, ['#6b5138', '#c9bda6'], 3, .5); } else if (a.t > 3 || g > 11 || R.path || R.done) { a.st = 3; a.q.over = 1; if (!R.done) dodged(); }
      } else { a.vv = (a.vv ?? (a.st == 2 ? 9 : 5)) * Math.exp(-dt * 1.3); a.s += a.vv * dt; a.x += (X + a.sd * 2.45 - a.x) * dt * 1.5; a.ph += dt * a.vv * 1.6; m.userData.pose(a.ph, Math.min(1, a.vv / 4)); }
      m.position.set(a.x, .1, -a.s);
    } else if (a.kind == 'cat') {
      if (a.st == 0) { m.userData.pose(a.t * 2, .05); if (mine && d < 15 && d > 8) tip('cat', 'Чёрная кошка. Притормози и пропусти её или проскочи рывком'); if (mine && !R.done && d > 0 && d < cruise * 1.18 && R.speed > 1) { a.st = 1; a.t = 0; Sound.meow(); } }
      else if (a.st == 1) { const go = a.t > .5; a.x -= a.sd * (go ? 3.6 : 0) * dt; a.ph += dt * 21; m.userData.pose(a.ph, go ? 1 : .15); if (free && mine && Math.abs(a.x - px) < .62 * near && d < .85 && d > -.3) { a.hit = 1; hinder(1.2, .55, .6, 4, 'Чёрная кошка!'); Sound.meow(); } if ((a.x - X) * a.sd < -2.45) { a.st = 2; a.q.over = 1; m.rotation.y += Math.PI; if (!a.hit && mine && Math.abs(d) < 22) dodged(); } }
      else m.userData.pose(a.t * 2, .05);
      m.position.set(a.x, .1, -a.s);
    } else {
      const T1 = 1.15, W1 = .35, q = a.t % (2 * (T1 + W1)), fw = q < T1 + W1, z = Math.min(1, (fw ? q : q - T1 - W1) / T1), x = (fw ? -1 : 1) * (2.1 - 4.2 * z), y = .35 + Math.sin(z * Math.PI) * .75; if (fw != a.fw) { a.fw = fw; if (Math.abs(d) < 22) Sound.kick(); }
      if (a.st == 0) { m.position.set(X + x, y, -a.s); m.rotation.z -= dt * (fw ? 8 : -8); if (mine && d < 16 && d > 7) tip('ball', 'Дети играют в мяч. Подгадай момент тормозом или рывком'); if (mine && free && Math.abs(d) < .95 && Math.abs(X + x - px) < .98 * near) { a.st = 1; a.vx = fw ? 5 : -5; a.vz = R.speed * .8; a.q.over = 1; a.x = X + x; a.y = y; hinder(1.3, .55, .45, 6, 'Мячом прилетело!'); Sound.kick(); } else if (mine && d < -1.2 && !a.p) { a.p = a.q.over = 1; if (!R.inv) dodged(); } }
      else { a.x += a.vx * dt; a.s += a.vz * dt; a.vx *= 1 - dt; a.vz *= 1 - dt * 1.5; m.position.set(a.x, .4 + Math.abs(Math.sin(a.t * 6)) * .5, -a.s); m.rotation.x -= dt * 9; }
      a.o.slice(1).forEach((p, n) => { const kick = (n ? !fw : fw) && z < .25; p.userData.l.rotation.z = kick ? 1.1 : 0; p.position.y = .1 + (a.st ? Math.abs(Math.sin(a.t * 9)) * .3 : 0); });
    }
  }
  // птица целится туда, где курьер окажется, если не сменит темп
  if (R.bird) { const b = R.bird; b.t += dt; const k = b.t / b.T; birdM.position.set(b.x + (b.t - b.T) * 2.2, 8.5, -(b.s + (b.t - b.T) * 7)); birdM.rotation.y = -.3; birdM.userData.flap(b.t * 13); dropM.visible = k > .25 && k < 1; dropM.position.set(b.x, Math.max(.2, 8 * (1 - ((k - .25) / .75) ** 2)), -b.s); aim.visible = k < 1; aim.position.set(b.x, .25, -b.s); aim.scale.setScalar(1.9 - .9 * Math.min(1, k));
    if (k >= 1 && !b.f) { b.f = 1; burst(b.x, .2, -b.s, 9, ['#f4f3ea', '#d9d8c8'], 3.5, .5); Sound.splat(); if (Math.abs(R.s - b.s) < 1.7 * near && Math.abs(px - b.x) < 1.3 && !R.done) { hinder(2.3, .55, 0, 0, 'Птица попала!'); if (mode == 'ride') { $('splat').classList.add('on'); clearTimeout(R.sp); R.sp = setTimeout(() => $('splat').classList.remove('on'), 1900); } } else if (!R.path) dodged(); } if (b.t > b.T + 1.6) { dropBird(); R.birdT = 9 + Math.random() * 11; } }
  else if (!R.still && !R.done && !R.path && (R.birdT -= dt) < 0 && u < 7 && i > 0 && i < R.o.n - 1 && R.speed > 5 && !P.feats[R.street] && !P.crit[R.street]) { const T1 = 1.35; R.bird = { t: 0, T: T1, x: R.x, s: R.s + R.speed * T1 }; birdM.visible = true; Sound.caw(); tip('bird', 'Птица целится в красный круг. Смени темп, чтобы не попасть под него'); }
}
// ---------- жизнь города на заставке ----------
function walkers() { R.walk = []; } // люди появляются по мере постройки кварталов
// Прохожий идёт по тротуару, на углу сворачивает вдоль домов и возвращается другой улицей. side: какой стороной улицы
function walk(dt) {
  const th = THEMES[R.o.theme].snow; for (const [i, c] of chunks) if (!c.walk) { c.walk = 1; const r = World.rng(R.o.seed + i * 17); if (c.job) { c.walk = 0; continue; }
    for (let k = 0; k < 3; k++) for (const side of [-1, 1]) if (r.chance(R.still ? .62 : .34) && okWalk(c, k)) { const o = World.walker(r, th); scene.add(o); R.walk.push({ o, i, k, side, s: i * SEG + r.range(2, 20), x: STREETS[k] + side * 2.5, j: r.range(-.18, .18), dir: r.pick([-1, 1]), v: r.range(1.2, 2.5), ax: 0, ph: r() * 6 }); } }
  for (const w of R.walk) {
    const c = chunks.get(w.i); if (!c) { scene.remove(w.o); w.dead = 1; continue; } const top = w.i * SEG + 22, bot = w.i * SEG + .1;
    const dx = R.x + R.off - w.x - (w.ax ? 0 : w.j), ds = R.s - w.s;
    if (!R.still && !R.done && Math.abs(dx) < 1.14 && Math.abs(ds) < 1.65 && (w.ax ? dx * w.ax : ds * w.dir) > 0) {
      w.o.position.set(w.x + (w.ax ? 0 : w.j), .1, -w.s);
      continue;
    }
    w.ph += w.v * dt * 4.2;
    if (w.ax) { // идёт вдоль поперечной улицы к соседнему углу
      w.x += w.ax * w.v * dt; if ((w.x - w.to) * w.ax >= 0) { w.x = w.to; w.ax = 0; w.k = w.nk; w.side = w.ns; w.dir = w.s > w.i * SEG + 11 ? -1 : 1; }
    } else { w.s += w.dir * w.v * dt; const end = w.dir > 0 ? w.s >= top + w.j : w.s <= bot + w.j; if (end) { w.s = (w.dir > 0 ? top : bot) + w.j; const nk = w.k + w.side; if (nk < 0 || nk > 2 || !okWalk(c, nk)) w.dir = -w.dir; else { w.nk = nk; w.ns = -w.side; w.ax = w.side; w.to = STREETS[nk] - w.side * 2.5; } } }
    const h = w.ax ? w.ax > 0 ? 0 : Math.PI : w.dir > 0 ? Math.PI / 2 : -Math.PI / 2; let e = h - w.o.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); w.o.rotation.y += e * Math.min(1, dt * 8); w.o.position.set(w.x + (w.ax ? 0 : w.j), .1 + Math.abs(Math.sin(w.ph)) * .06, -w.s);
  }
  R.walk = R.walk.filter(w => !w.dead);
}
const okWalk = (c, k) => { const f = c.plan.feats[k]; return !f || f.kind == 'hole' || f.kind == 'puddle'; };
function idle(dt) {
  for (const [ci, c] of chunks) for (const L of c.lanes) traffic(L, ci * SEG, dt, 1e4);
  couriers(dt); stops(dt); walk(dt);
  for (const [i, c] of chunks) for (const a of c.crit) if (a.kind != 'ball') { // собаки и кошки бродят по своему кварталу
    const m = a.o[0], cat = a.kind == 'cat', X = STREETS[a.k]; a.t += dt; a.w = (a.w ?? rnd(0, 3)) - dt;
    if (!a.go) { m.userData.pose(a.t * (cat ? 2 : 5), .08); if (a.w < 0) a.go = { x: X + (Math.random() < .35 ? -Math.sign(a.x - X) : Math.sign(a.x - X)) * rnd(2.1, 2.6), s: i * SEG + rnd(3, 19), v: Math.random() < .3 ? 5.5 : cat ? 1.8 : 2.6 }; }
    else { const g = a.go, dx = g.x - a.x, ds = g.s - a.s, D = Math.hypot(dx, ds), q = Math.min(D, g.v * dt); if (D < .1) { a.go = null; a.w = rnd(1.5, 6); } else { a.x += dx / D * q; a.s += ds / D * q; a.ph += dt * g.v * 2.3; m.userData.pose(a.ph, Math.min(1, g.v / 4)); let e = Math.atan2(ds, dx) - m.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); m.rotation.y += e * Math.min(1, dt * 7); } }
    m.position.set(a.x, .1, -a.s);
  }
}
// Запас рывка и общая стамина различаются. Полный отдых нужен даже после
// короткого рывка, но зарядить нужно только израсходованную часть.
function sprintSeconds() {
  return (3.2 + save.up.motor * .8) * (1 + save.hero.stam * .10) / (1 - G.boost);
}
function rechargeSeconds() {
  return 7 / ((1 + save.hero.stam * .05) * (bike().regen || 1) * (mode === 'ride' ? day.breath() : 1));
}
function sprintInfo() {
  const fmt = t => t.toFixed(1).replace('.', ',');
  return 'Сейчас рывок длится до ' + fmt(sprintSeconds()) + ' с. Полная зарядка при стамине от 30 занимает ' + fmt(rechargeSeconds()) + ' с.';
}
function boostBlocked() {
  return R.done || R.brake || R.stun > 0 || R.fix > 0 || (mode === 'ride' && day.tired);
}
function boostUI() {
  const b = $('bG'), tired = day.tired;
  const cooling = !R.boosting && R.energy < 1;
  const locked = cooling || boostBlocked();
  if (b.disabled !== locked) b.disabled = locked;
  b.classList.toggle('on', !locked && R.boost);
  const energy = R.energy.toFixed(3);
  if (energy !== seenUI.en) b.style.setProperty('--e', seenUI.en = energy);
  const label = tired ? 'Нет сил' : R.fix > 0 ? 'Ремонт' : R.stun > 0 ? 'Падение' : cooling ? 'Зарядка' : R.brake ? 'Тормоз' : 'Быстрее';
  const time = cooling && !tired ? Math.max(1, Math.ceil((1-R.energy)*rechargeSeconds()))+' с' : '';
  put('boostLabel', label);
  put('boostTime', time);
  if ($('boostTime').hidden !== !time) $('boostTime').hidden = !time;
  const accessible = 'Быстрее' + (locked ? '. ' + label + ' ' + time : '');
  if (b.getAttribute('aria-label') !== accessible) b.setAttribute('aria-label', accessible);
}
function update(dt) {
  if (R.still) { idle(dt); critters(dt, 0, 0, null, 9); return; }
  const o = R.o, U = save.up; R.t += (mode == 'ride' && !R.done) ? dt : 0; R.inv = Math.max(0, R.inv - dt); R.shake = Math.max(0, R.shake - dt * 1.6);
  const i = Math.floor(R.s / SEG), u = R.s - i * SEG, P = plan(i), f = R.path ? null : P.feats[R.street], onF = f && (f.kind == 'hill' || f.kind == 'stairs') && u > World[f.kind == 'hill' ? 'HILL' : 'STAIR'].a - .3 && u < World[f.kind == 'hill' ? 'HILL' : 'STAIR'].d;
  const onW = f?.kind == 'works' && u > World.WORKS.a - 1.6 && u < World.WORKS.b + .6, B = bike(); R.carry = !!(onF && f.kind == 'stairs') || onW;
  // скорость
  const Hs = save.hero; let v = 7.4 * (1 + U.gear * .08) * (1 + Hs.legs * .03 + G.speed) * (B.speed || 1) * (R.hp < 25 ? .78 : R.hp < 50 ? .9 : 1) * (mode == 'ride' ? day.pace() : 1), ease = Math.min(.9, U.susp * .11 + (B.rough || 0));
  const cruise = v; if (R.slowT > 0) { R.slowT -= dt; v *= R.slowK; }
  const canBoost = R.boost && !boostBlocked() && (R.boosting || R.energy >= 1);
  if (canBoost) {
    if (!R.boosting) Sound.boost();
    v *= 1.48 + U.motor * .05;
    R.energy -= dt / sprintSeconds();
    if (R.energy < 1e-8) R.energy = 0;
  } else {
    R.energy += dt / rechargeSeconds();
    if (R.energy > 1 - 1e-8) R.energy = 1;
  }
  R.boosting = canBoost && R.energy > 0;
  if (!R.boosting) R.boost = false;
  if (mode == 'ride' && !R.done) { if (day.ride(dt, R.speed > 1, canBoost, R.carry)) { tip('', '21:00, смена закончилась. Это последний заказ'); Sound.bell(); } if (save.d.sta < 30) tip('sta', 'Стамина кончается: ход медленнее, рывок копится дольше. На базе можно поесть и отдохнуть'); if (save.d.psy < 30) tip('psy', 'На душе тяжело, чаевые меньше. Помогут отдых, полезные дела и вечер после смены'); }
  if (onF) { if (f.kind == 'stairs') v = 3.3 * (1 + ease * 1.2) * (1 + Hs.power * .075 + G.stairs) * (canBoost ? 1.25 : 1); else { const up = u < World.HILL.b, down = u > World.HILL.c, k = up ? .48 : down ? .74 : .85; v *= k + (1 - k) * ease; } }
  if (onW) v = 3.6 * (1 + ease * .5) * (1 + Hs.power * .075 + G.stairs) * (canBoost ? 1.25 : 1);
  const ice = !!THEMES[o.theme].snow, slip = f?.kind == 'puddle' && ice && Math.abs(f.u - u) < 2.4; if (R.brake && !slip) v = 0; if (R.stun > 0) { R.stun -= dt; v = 0; }
  if (R.fix > 0) { if (mode == 'ride') day.spend(dt * 3); R.fix -= dt; R.inv = Math.max(R.inv, 1.4); v = 0; if (R.fix <= 0) { R.hp = 35; const c = Math.min(60, save.money); if (!R.bot) { save.money -= c; save.st.spent += c; } if (c) float('Запчасти −' + c + ' ₽'); } }
  if (R.done) v = 0;
  const acc = v < R.speed ? (R.done ? 16 : R.brake ? (13 + U.brake * 5) * (o.rain && !G.dry ? .68 : 1) : 14) : 8.5; R.speed += clamp(v - R.speed, -acc * dt, acc * dt);
  if (R.speed < .02 && !v) R.speed = 0;
  // движение
  const ox = R.x, os = R.s, oh = R.head, oldPX = R.x + R.off;
  if (!R.path && u >= BLOCK && u < BLOCK + 3 && !R.crossed) {
    let to = R.street;
    if (i == o.n - 1) to = o.street; else if (R.q) to = clamp(R.street + R.q, 0, 2);
    if (to != R.street) { R.path = turnPath(STREETS[R.street], STREETS[to], i * SEG, chunks.get(i)?.rail); R.path.d = u - BLOCK; R.to = to; R.q = 0; R.pend = to; hintUpdate(); Sound.bell(); if (mode == 'ride') btns(); }
  }
  if (R.path) {
    R.head = followPath(R, R.speed * dt);
    if (R.path.d >= R.path.L) { R.street = R.to; R.path = null; R.crossed = i; }
  } else {
    R.s += R.speed * dt; R.head += (0 - R.head) * Math.min(1, dt * 8);
    R.x = STREETS[R.street] + RIDE_X; R.pend = R.street;
  }
  if (R.crossed !== undefined && Math.floor(R.s / SEG) != R.crossed && !R.path) R.crossed = undefined;
  if (R.crossed === 0) R.crossed = undefined;
  // люк
  let off = 0;
  if (f?.kind == 'hole') { const d = f.u - u; if (d < 14 && d > 3) tip('hole', 'Открытый люк. Притормози, и курьер объедет его'); if (d < 4 && d > -2.6 && (R.speed <= 5.4 || R.swerve)) { R.swerve = true; off = 1.82 - RIDE_X; } else if (d < .9 && d > -.8 && !R.inv && !f.hit) { f.hit = 1; hurt(20 * (B.hole || 1), 'Люк!', .9, 0, 'flip'); } if (d <= -2.6) { if (R.swerve && !f.hit) dodged('Объехал люк!'); R.swerve = false; } } else R.swerve = false;
  if (f?.kind == 'stairs' && u < 5 && u > 0) tip('stairs', `Лестница. Курьер несёт ${ride()} на себе, это медленно`); if (f?.kind == 'hill' && u < 4) tip('hill', 'Горка замедляет. На развилке можно выбрать ровную улицу');
  if (onW) off = 2.35 - RIDE_X; if (f?.kind == 'works' && u < 5) tip('works', 'Дорожные работы. Курьер обойдёт их пешком по тротуару');
  if (f?.kind == 'puddle') { const d = f.u - u; if (d < 13 && d > 3) ice ? tip('ice', 'Лёд. На нём тормоза не работают') : tip('puddle', 'Лужа сбивает скорость');
    if (Math.abs(d) < 1.2 && !f.hit) { f.hit = 1; if (!ice) { R.speed *= .5 + .5 * ease; Sound.splash(); burst(R.x, .3, -R.s, 14, ['#9fb4bf', '#7f98a5', '#c4d3da'], 6, .6); } else float('Скользко!'); } if (slip) R.wob = Math.sin(R.t * 11) * .25; }
  if (o.rain && !G.dry && u < 3 && i > 0) tip('rain', 'В дождь тормозной путь длиннее');
  R.off += (off - R.off) * Math.min(1, dt * 7);
  // транспорт и пешеходы
  const px = R.x + R.off;
  for (const [ci, c] of chunks) {
    const D = ci * SEG;
    for (const L of c.lanes) traffic(L, D, dt, px, oldPX, os);
  }
  // кто терпеливо ждёт у перекрёстка, того водители пропускают
  if (u < 14) R.pat = 0;
  else if (R.speed < .8 && u < 22.6 && R.stun <= 0 && R.fix <= 0 && !R.done) R.pat = (R.pat || 0) + dt;
  const exitX = STREETS[clamp(R.pend + (R.path ? 0 : R.q), 0, 2)] + RIDE_X;
  R.let = R.pat > 2.6 ? [Math.min(R.x, exitX) - 2, Math.max(R.x, exitX) + 2] : null;
  if (R.let) tip('let', 'Водители видят, что ты ждёшь, и пропускают. Проезжай!');
  couriers(dt); stops(dt); walk(dt);
  if (ice) fallingIce(i, cruise);
  critters(dt, i, u, P, cruise);
  if (R.near !== undefined && i > R.near) { if (R.nearH == R.hits && !R.inv) dodged('Проскочил!'); R.near = undefined; }
  // подсказки в первых заказах
  if (mode == 'ride' && !R.bot && u > BLOCK - 12 && u < BLOCK - 5) { const c = chunks.get(i); if (c && c.lanes.length) tip('cross', 'Впереди перекрёсток. Держи тормоз, если кто-то едет наперерез'); }
  if (mode == 'ride' && i == o.n - 1) tip('last', 'Последний поворот к заказчику курьер сделает сам');
  if (R.carry && mode == 'ride') { R.steps += dt; if (R.steps > .28) { R.steps = 0; if (R.speed > .5) Sound.step(); } }
  // финиш
  if (mode == 'ride' && !R.done && R.s >= o.n * SEG + 8.6 - R.speed ** 2 / 32) finish();
  if (R.done) { R.fin += dt; if (R.fin > 1.7 && !R.shown) { R.shown = 1; result(); } }
  // поза курьера
  const g = onF ? heightAt(f.kind, u) : 0, g2 = onF ? heightAt(f.kind, u + .8) - heightAt(f.kind, u - .8) : 0;
  R.y = (R.y ?? 0) + (g - (R.y ?? 0)) * Math.min(1, dt * 16); R.pitch = (R.pitch ?? 0) + (Math.atan2(g2, 1.6) * (R.carry ? 0 : 1) - (R.pitch ?? 0)) * Math.min(1, dt * 9);
  R.lean += (clamp((R.head - oh) / Math.max(dt, .001) * .16, -.45, .45) - R.lean) * Math.min(1, dt * 8);
  hero.position.set(px, R.y + (R.stun > 0 && !hero.userData.down ? Math.abs(Math.sin(R.stun * 14)) * .12 : 0), -R.s); hero.rotation.set(R.pitch, -R.head - (off - R.off) * .35, 0, 'YXZ');
  hero.userData.pose(dt, R.speed, R.carry, -R.lean + (slip ? R.wob || 0 : 0) + (R.stun > 0 ? Math.sin(R.stun * 14) * .3 * Math.min(1, R.stun * 2) : 0), R.t + (R.fix || 0), R.fix > 0 ? 'fix' : R.actT > 0 ? R.act * Math.sin(Math.min(1, R.actT / .5) * Math.PI) : 0); if (R.actT > 0) R.actT -= dt;
  hero.visible = !(R.inv > 0 && R.stun <= 0 && R.fix <= 0 && Math.sin(R.inv * 26) > .45);
  R.smoke = (R.smoke || 0) + dt; if ((R.hp < 30 || R.fix > 0) && R.smoke > .16) { R.smoke = 0; burst(R.x, 1, -R.s + 1, 1, ['#6d6878', '#8d8896'], 1.6, .8); }
  if (R.boosting && R.smoke > .07) { R.smoke = 0; burst(R.x, .3, -R.s + 1.3, 1, ['#fff', '#ffe9a8'], 1.5, .4); }
  if (R.bot) bot(i, u, P);
}

// ---------- машины и пешеходы: у каждого своя скорость, дистанция и настроение ----------
const rnd = (a, b) => a + Math.random() * (b - a);
function traffic(L, D, dt, px, oldPX = px, oldS = R.s) {
  const ls = L.list, n = ls.length, W = L.span * 2; if (L.stop !== undefined && !L.q) L.q = chunks.get(Math.round(D / SEG))?.stops.find(q => q.u == L.u);
  // попутные машины не таранят курьера сзади во время поворота, а притормаживают
  const turn = !L.ped && R.path && Math.sign(STREETS[R.to] - R.path.pts[0][0]) == L.dir && Math.abs(D + L.u - R.s) < 2.6;
  for (let i = 0; i < n; i++) {
    const m = ls[i]; if (m.hold > 0) m.hold -= dt; m.mood -= dt;
    let ranInto = false;
    if (L.ped) {
      // Сначала проверяем ход курьера относительно прежней позиции пешехода.
      // Если место уже занято курьером, пешеход пропускает его и не вызывает штраф.
      const wx = m.hl + .5, ws = m.hw + 1.05, s = D + L.u + m.du;
      ranInto = Math.abs(m.x - px) < wx && Math.abs(s - R.s) < ws &&
        (Math.abs(m.x - oldPX) >= wx || Math.abs(s - oldS) >= ws);
      const gap = (px - m.x) * m.dir, du = m.du;
      if (m.mood < 0) { m.mood = rnd(1.5, 6); m.k = rnd(.8, 1.3); }
      let v = m.hold > 0 ? 0 : m.v0 * m.k, y = .06; if (m.fall > 0) { m.fall -= dt; const k = 1 - m.fall / 1.5, a = Math.min(1, k * 5) * (1 - clamp((k - .55) / .3, 0, 1)); m.o.rotation.z = a * 1.45; y += Math.sin(Math.min(1, k * 5) * Math.PI) * .35 + a * .12; v = 0; } else m.o.rotation.z = 0; // от удара садится на асфальт и встаёт
      for (const o of ls) if (o != m && o.dir == m.dir && Math.abs(o.du - m.du) < .4) { const g = (o.x - m.x) * m.dir; if (g > 0 && g < 1.2) { v = Math.min(v, o.v + .3); m.du += (m.du > o.du ? 1 : -1) * dt * .5; } }
      m.du = clamp(m.du, -.58, .58); // обгон в пределах перехода
      if (!R.done && !R.still) {
        const ds = Math.abs(D + L.u + m.du - R.s);
        if (ds < ws + .24 && Math.abs(gap) < wx + .36 && ds < Math.abs(s - R.s)) m.du = du;
        if (gap > 0 && Math.abs(D + L.u + m.du - R.s) < ws + .24) {
          const room = Math.max(0, gap - wx - .18);
          v = Math.min(v, room * 4);
          m.v = Math.min(m.v, room / Math.max(dt, .001));
        }
      }
      m.v += clamp(v - m.v, -9 * dt, 7 * dt); m.ph += m.v * dt * 4.2; m.o.rotation.y = m.dir > 0 ? 0 : Math.PI; m.o.position.y = y + Math.abs(Math.sin(m.ph)) * .06 * Math.min(1, m.v); m.o.position.z = -L.u - m.du;
    } else {
      if (m.mood < 0) { m.mood = rnd(1.5, 5); const q = Math.random(); m.k = q < .22 ? rnd(.45, .7) : q < .4 ? rnd(1.15, 1.3) : rnd(.85, 1.1); }
      m.jam = m.v > 1 ? 0 : m.v < .15 && !(m.hold > 0) && !m.at ? (m.jam || 0) + dt : m.jam || 0; // сколько стоит без дела: чем дольше, тем меньше вежливости, иначе перекрёсток запирается
      if (turn) { const d = (R.x - m.x) * L.dir - m.hl; if (d > 0 && d < 3.2) m.hold = Math.max(m.hold, .25); }
      let v = m.hold > 0 ? 0 : m.v0 * m.k; if (n > 1) { const o = ls[(i + L.dir + n) % n], g = (((o.x - m.x) * L.dir % W) + W) % W - m.hl - o.hl; v = Math.min(v, Math.max(0, o.v + (g - m.gap) * 1.2)); if (g < .4) m.v = Math.min(m.v, o.v);
        if (m.jam < 2) for (const X of STREETS) { const d = (X - m.x) * L.dir, z = m.hl + 1; if (d > z && d < 14 && o.v < 1.5 && g < d + z + .8) v = Math.min(v, Math.sqrt(16 * Math.max(0, d - z - .2))); } } // не загораживаем улицу, если за ней не уместиться
      if ((L.track || m.type === 'bus') && L.stop !== undefined) { // Рейс подходит к остановке и забирает пассажиров.
        const d = (L.stop - m.x) * L.dir;
        if (m.at) {
          m.at -= dt; v = 0;
          if (m.at <= 0) { m.at = 0; m.past = 1; }
        } else if (!m.past && d > -.4 && d < 13) {
          v = Math.min(v, Math.sqrt(9 * Math.max(0, d)));
          if (d < .35 && m.v < 1) {
            // До конца посадки и текущая, и целевая скорости равны нулю.
            m.at = 2.8; m.v = v = 0;
            if (L.q) L.q.board = m;
          }
        }
        if (Math.abs(d) > 13) m.past = 0;
      }
      if (R.let && D + L.u > R.s - 1.5 && D + L.u - R.s < 13) { const d = (L.dir > 0 ? R.let[0] : R.let[1]) - m.x, g = d * L.dir - m.hl; if (g > 0 && g < 9 && (m.jam < 3.5 || R.speed > .8)) v = Math.min(v, Math.sqrt(16 * Math.max(0, g - .3))); }
      for (const n of R.npc) { if (n.claim && n.claim.i * SEG == D && m.jam < 6) { const d = ((L.dir > 0 ? n.claim.lo : n.claim.hi) - m.x) * L.dir - m.hl; if (d > 0 && d < 9) v = Math.min(v, Math.sqrt(16 * Math.max(0, d - .3))); } if (!n.crossed && !n.path && !(n.nj && n.v > 3)) continue; const q = (D + L.u - n.s) * n.dir; if (q > -1.7 && q < (n.nj ? 16 : 6.5)) { const d = (n.x - m.x) * L.dir - m.hl; if (d > -.3 && d < 2.6 + m.v * m.v / 13) v = Math.min(v, Math.sqrt(22 * Math.max(0, d - 1.5))); } } // пропускаем курьеров
      m.v += clamp(v - m.v, -12 * dt, 3.4 * dt);
    }
    m.x += m.v * m.dir * dt; if (Math.abs(m.x) > L.span) { m.x -= Math.sign(m.x) * W; if (!L.ped && !L.track) m.v0 = m.v1 * rnd(.8, 1.2); } m.o.position.x = m.x;
    if (mode == 'ride' && !R.inv && m.v > 1.2) { const dx = Math.abs(m.x - px) - m.hl, ds = D + L.u + m.du - R.s; if (dx < 1.9 && Math.abs(ds) < m.hw + 1.9 || R.brake && dx < 2.6 && ds > 0 && ds < 6.5) { R.near = D / SEG; R.nearH = R.hits; } } // чуть не столкнулись или пропустили
    if (!R.inv && !R.done && (L.ped ? ranInto : Math.abs(m.x - px) < m.hl + .5 && Math.abs(D + L.u + m.du - R.s) < m.hw + 1.05)) {
      m.hold = 1.5; m.v = 0; if (L.ped) { m.fall = 1.5; const was = tipNow(); R.fine += 10; const cut = was - tipNow(); hurt(m.dmg, cut > 0 && !R.bot ? 'Извините! Чаевые −' + cut + ' ₽' : 'Извините!', .7, 1); } else { hurt(m.dmg, 'Бам!', 1.1, 0, 'side', -m.dir); m.hold = 2.2; Sound.horn(); }
    }
  }
}

// ---------- остановки: пассажиры подходят к двери со стороны тротуара ----------
function passengerBlocked(c, w, x, z) {
  if (R.still || R.done) return false;
  const dx = R.x + R.off - x, dz = c.i * SEG - R.s - z;
  return Math.abs(dx) < 1.1 && Math.abs(dz) < 1.62 &&
    (!w.o.visible || dx * (x - w.o.position.x) + dz * (z - w.o.position.z) > 0);
}
function stops(dt) {
  for (const [, c] of chunks) for (const q of c.stops) {
    const m = q.board; if (m && !m.at) q.board = null;
    for (const w of q.wait) { const z0 = w.z; w.t += dt;
      if (w.on) {
        const k = clamp(w.t / .9, 0, 1), zd = w.doorZ;
        const x = w.x + (w.door - w.x) * k, z = z0 + (zd - z0) * k;
        if (!m?.at) { // Если пассажир пропустил курьера и не успел к двери, он ждёт следующий рейс.
          w.on = 0; w.t = 0; w.o.position.set(w.x, .06, z0); w.o.rotation.y = w.ry;
          continue;
        }
        if (passengerBlocked(c, w, x, z)) { w.t -= dt; continue; }
        w.o.position.set(x, .06 + Math.abs(Math.sin(w.t * 11)) * .06, z);
        w.o.rotation.y = Math.atan2(-(zd - z0), w.door - w.x + .01);
        if (k >= 1) { w.on = 0; w.gone = 1; w.t = -rnd(4, 9); w.o.visible = false; }
      } else if (w.gone) {
        if (w.t > 0) {
          const k = Math.min(1, w.t / 2.6), x = w.x + q.from * 6 * (1 - k);
          if (passengerBlocked(c, w, x, z0)) { w.t -= dt; continue; }
          w.o.visible = true; w.o.position.set(x, .06 + Math.abs(Math.sin(w.t * 9)) * .06, z0);
          w.o.rotation.y = q.from > 0 ? Math.PI : 0;
          if (k >= 1) { w.gone = 0; w.o.rotation.y = w.ry; w.t = 0; }
        }
      }
      else if (m && m.at > 1 && w.t > .1) {
        w.on = 1; w.t = -(Math.abs(w.x) % .3);
        w.door = m.x + m.dir * m.o.userData.door;
        w.doorZ = m.o.position.z - q.s * m.hw;
        q.from = Math.random() < .5 ? -1 : 1;
      }
    }
  }
}
// ---------- другие курьеры ----------
const FLEET = [['city', '#b3262e'], ['mtb', '#1d7a4f'], ['road', '#e6e6e2'], ['cargo', '#c8641a'], ['e', '#1f5fa8'], ['es', '#39424e'], ['moped', '#d9483b'], ['old', '#4f7480'], ['moped', '#2f6f9f'], ['foot', '#333']];
const FIRMS = [{ bag: '#e0ab12', top: '#1f5f66', head: '#e4e4e0' }, { bag: '#e0ab12', top: '#c2452f', head: '#2f7d4f' }, { bag: '#3f9a4a', top: '#2f6b38', head: '#e9e6dc' }, { bag: '#e0662a', top: '#33363e', head: '#e0662a' }, { bag: '#3a6fc0', top: '#2c4a86', head: '#dfe3ea' }];
const pool = {}; // модели переиспользуем
function rider(k, f, nj) { const id = nj ? 'nj' + k : k + '-' + f, list = pool[id] ||= [], o = list.find(o => !o.visible) || list[list.push(World.courier(nj ? { id: 'nj', ninja: 1, top: '#17181d', head: '#17181d', legs: '#17181d', shin: '#17181d', feet: '#24262c', bag: '#1d1e24', skin: '#e0b48c', type: ['e', 'es', 'moped'][k], paint: '#17181d' } : { id: 'f' + f, ...FIRMS[f], legs: ['#262a33', '#3b4a5e', '#4a4038'][f % 3], type: FLEET[k][0], paint: FLEET[k][1] })) - 1]; if (!o.parent) { o.scale.setScalar(1.1); scene.add(o); } o.userData.reset(); o.visible = true; return o; }
const fits = (i, k) => { const f = i >= 0 && i < R.o.n ? plan(i).feats[k] : null; return !f || f.kind == 'hole' || f.kind == 'puddle' || f.kind == 'hill'; };
function spawnNpc(nj, s, dir, k) {
  const t = nj ? Math.floor(Math.random() * 3) : Math.floor(Math.random() * FLEET.length), f = Math.floor(Math.random() * FIRMS.length), foot = !nj && FLEET[t][0] == 'foot'; if (k === undefined) k = Math.floor(Math.random() * 3); let i = Math.floor(s / SEG), u = s - i * SEG; if (u > 19 || u < 3) { if (s > R.s) { if (u > 19 && chunks.has(i + 1)) i++; u = 3.2; } else u = u < 3 ? 3 : 18; s = i * SEG + u; } // на перекрёстке не появляются
  if (!fits(i, k)) k = [0, 1, 2].find(q => fits(i, q)) ?? k;
  const v0 = nj ? 0 : foot ? 3 : { old: 6, es: 7.6, cargo: 6.2, moped: 8.8, road: 9, e: 8.4 }[FLEET[t][0]] || 7.2, n = { o: rider(t, f, nj), nj, foot, k, s, dir, off: dir * (foot ? 2.4 : 1.25), v: v0, v0: v0 * rnd(.88, 1.12), ph: Math.random() * 9, st: 'ride', t: 0, lean: 0, fallT: 0, greet: rnd(0, 4) }; n.x = STREETS[k] + n.off; R.npc.push(n); return n;
}
const npcOff = n => { n.o.visible = false; n.dead = 1; };
function couriers(dt) {
  njR.visible = false; R.foe = null; const can = mode == 'ride' && !R.done && R.fix <= 0 && R.stun <= 0 && !R.carry && strong(); const still = R.still, lo = R.s - viewH * (still ? .36 : .5) - 5, hi = R.s + viewH * (still ? .8 : .95) + 5, L0 = R.npc; R.npcT -= dt; R.njT -= dt;
  if (R.npcT < 0 && L0.filter(n => !n.nj).length < (portrait ? 4 : 6)) { R.npcT = rnd(1.2, 3.6); const back = Math.random() < .42, slow = !back; if (back) { if (hi < R.o.n * SEG) spawnNpc(0, hi - 1, -1); } else if (still || Math.random() < .5) spawnNpc(0, Math.max(1, lo + 1), 1).v0 *= still ? 1 : 1.35; else if (slow && hi < R.o.n * SEG - 30) spawnNpc(0, hi - 1, 1).v0 *= .72; }
  if (R.njT < 0 && (still || save.done > 1 && R.s < (R.o.n - 2.5) * SEG && R.s > 20) && !L0.some(n => n.nj)) { R.njT = still ? rnd(9, 16) : rnd(14, 24) - Math.min(6, R.level); const ahead = !still && Math.random() < .45; const n = spawnNpc(1, ahead ? hi - 2 : Math.max(1, lo + 1), 1, still ? undefined : R.street); n.ahead = ahead; n.v0 = n.v = ahead ? 5.6 : 11; }
  for (const n of L0) {
    const i = Math.floor(n.s / SEG), u = n.s - i * SEG, f = n.path ? null : (i >= 0 && i <= R.o.n ? plan(i) : null)?.feats[n.k], X = STREETS[n.k]; n.t += dt; n.ph += dt; let v = n.v0, off = n.dir * (n.foot ? 2.4 : 1.25), act = 0, carry = false, acc = 6; const ds = n.s - R.s, same = !still && !R.path && !n.path && n.k == R.street;
    if (n.nj && n.st != 'ride' && !n.path) n.claim = null;
    if (can && n.nj && n.st != 'gone' && n.fallT <= 0 && same && Math.abs(ds) < 3.2) { R.foe = n; tip('push', 'Теперь ты сильнее! Ниндзя рядом: жми «Толкнуть» или пробел'); }
    if (n.nj && n.st == 'ride' && !still) { v = ds > 6 ? u > 8 && u < 17 ? .8 : 7 : ds < -8 ? 13 : 9; if ((n.life = (n.life || 0) + dt) > 28) n.st = 'gone'; }
    if (n.fallT > 0) { n.fallT -= dt; v = 0; acc = 16; }
    else if (n.nj && n.st != 'gone') { // ниндзя догоняет, замахивается плечом и толкает
      const prey = L0.find(m => !m.nj && !m.foot && m.k == n.k && !m.path && m.dir > 0 && m.fallT <= 0 && Math.abs(m.s - n.s) < 7 && Math.abs(ds) > 12);
      if (same && !R.done && ds > -26 && ds < 7 && R.fix <= 0 && !R.carry && !(f && (f.kind == 'hill' || f.kind == 'stairs' || f.kind == 'works'))) {
        if (n.st == 'ride' && !R.inv && Math.abs(ds) < 2 && u < 16.5) { n.st = 'aim'; n.t = 0; n.side = n.x > R.x + R.off ? 1 : -1; Sound.ninja(); }
        if (n.st == 'ride') { v = ds > -2.6 ? clamp(R.speed - ds * (ds > 0 ? 1 : 1.8), 1.5, 15) : Math.max(12.5, R.speed * 1.5); acc = 11; if (!can) tip('ninja', 'Ниндзя! Как замахнётся, нажми «Быстрее», затем «Тормоз».'); }
      }
      if (n.st == 'aim') {
        if (R.boosting) n.gas = true;
        if (n.gas && R.brake) n.feint = true;
        const k = n.t / .95; njR.visible = !still; njR.position.set(n.x, (n.y || 0) + .14, -n.s); njR.scale.setScalar(1.5 - Math.min(1, k) * .5); act = n.x > R.x ? 1 : -1; off = act > 0 ? 1.68 : .34; v = clamp(R.speed - (ds - .1) * 1.6, 0, 11.6); acc = 5.5;
        if (n.feint || k >= 1 || !same || Math.abs(ds) > 3.2) { const hitNow = !n.feint && k >= 1 && same && Math.abs(ds) < 1.5 && !R.inv; n.st = 'gone'; n.t = 0; if (hitNow) { hurt(9, 'Ниндзя толкнул!', 1.8, 0, 'shove', -act); Sound.shove(); } else if (!R.done) { dodged('Ушёл от ниндзя!'); if (Math.random() < .6 && Math.abs(ds) < 5) { n.fallT = 1.9; n.o.userData.fall('shove', -act, 1.9); } } }
      } else if (n.st == 'ride' && prey) { v = Math.max(n.v0, prey.v + 3); off = prey.off > 1 ? .35 : 1.65; if (Math.abs(prey.s - n.s) < 1 && Math.abs(n.x - prey.x) < 1.5) { prey.fallT = 2.3; prey.o.userData.fall('shove', Math.sign(prey.x - n.x) || 1, 2.3); n.st = 'gone'; Sound.shove(); burst(prey.x, 1, -prey.s, 7, ['#ffd21f', '#e8504a', '#7ccf4a'], 4, .7); } }
    } else if (n.nj) { v = still ? 11 : ds > 0 ? 14 : 2.5; acc = 7; if (!still && n.t > 3 && (ds < -viewH * .36 || ds > viewH * .75)) npcOff(n); }
    else if (same && Math.abs(ds) < 5) { if (n.dir > 0 && !n.foot) off = R.off > .4 ? .45 : 1.69; if (n.greet !== null && Math.abs(ds) < 3.5 && (n.greet -= dt) < 0) { n.greet = null; Sound.bell(); } } // свои уступают и здороваются звонком
    if (n.st != 'aim') for (const m of L0) if (m != n && !m.nj && m.k == n.k && m.dir == n.dir && !m.path && Math.abs(m.off - off) < .8) { const g = (m.s - n.s) * n.dir; if (g > .5 && g < 3.4) v = Math.min(v, Math.max(0, m.v - (2.6 - g))); }
    if (f?.kind == 'hill') { if (u > World.HILL.a && u < World.HILL.b) v *= .6; } else if (f?.kind == 'stairs' && u > World.STAIR.a - .3 && u < World.STAIR.d) { carry = true; v = Math.min(v, 3.4); off *= .7; } else if (f?.kind == 'works' && u > World.WORKS.a - 1.6 && u < World.WORKS.b + .6) { carry = true; v = Math.min(v, 3.6); off = 2.15 * n.dir; } else if (f?.kind == 'hole' && Math.abs(f.u - u) < 4 && Math.abs(off) < 1.35) off = Math.sign(off || 1) * 1.4;
    // перекрёсток: ждём просвет между машинами, иногда сворачиваем
    const near = 5 + n.v * n.v / 24, cu = n.dir > 0 ? 22 - u : u + (u < near ? 0 : 99), ci = n.dir > 0 ? i : i - 1, cc = chunks.get(ci), ni = n.dir > 0 ? i + 1 : i - 1;
    if (n.crossed && u > 9 && u < 13) { n.crossed = 0; n.to = null; }
    if (!n.path && !n.crossed && cu > 0 && cu < near && cc && n.st != 'aim' && n.st != 'gone') {
      if (n.to == null) { n.to = n.k; n.wait = 0; const o = [n.k - 1, n.k + 1].filter(q => q >= 0 && q < 3 && fits(ni, q)), go = !still && n.nj && n.k != R.street ? o.filter(q => Math.abs(q - R.street) < Math.abs(n.k - R.street)) : n.nj ? [] : o; if (!fits(ni, n.k) && o.length) n.to = pick(o); else if (go.length && Math.random() < (n.nj ? .5 : .25)) n.to = pick(go); }
      const Y = STREETS[n.to], tr = n.to != n.k, bold = n.nj || n.wait > 2.5; const first = !L0.some(m => m != n && !m.dead && (m.claim && m.claim.i == ci || m.k == n.k && m.dir == n.dir && !m.path && !m.crossed && !m.nj && (m.s - n.s) * n.dir > 0 && (m.s - n.s) * n.dir < 4)); let busy = tr && !n.claim && !first ? 1 : 0; if (tr && (n.claim || first)) { n.claim = { i: ci, lo: Math.min(X, Y) - 1.8, hi: Math.max(X, Y) + 1.8 }; if (n.wait > 9 && fits(ni, n.k)) { n.to = n.k; n.claim = null; } } // поворот: машины придерживаются, пока курьер переезжает
      for (const l of cc.lanes) if (!l.ped) for (const m of l.list) { const d = (n.x - m.x) * l.dir; if (n.claim ? m.x + m.hl > n.claim.lo && m.x - m.hl < n.claim.hi : bold ? Math.abs(d) < m.hl + (n.wait > 4 ? .3 : .9) || !n.nj && d > 0 && d < m.hl + m.v * .6 : d > -m.hl - .8 && d < m.hl + 1 + m.v * 1.3) busy = 1; }
      if (busy) v = Math.min(v, Math.sqrt(14 * Math.max(0, cu - .6))); if (busy && n.v < .3) n.wait += dt; if (tr && !n.claim && n.wait > 9 && fits(ni, n.k)) n.to = n.k;
    }
    if (!n.path && !n.crossed && (n.dir > 0 ? u >= BLOCK : u < .5)) {
      n.crossed = 1;
      if (n.to != null && n.to != n.k) {
        n.path = turnPath(X, STREETS[n.to], ci * SEG, cc?.rail, n.dir, Math.abs(n.off));
        // Обратный курьер подходит со следующего квартала.
        n.path.d = (n.s - n.path.pts[0][1]) * n.dir;
      }
    }
    n.v += clamp(v - n.v, -Math.max(acc, 12) * dt, acc * dt);
    if (n.v < .03 && !v) n.v = 0;
    let head = n.dir > 0 ? 0 : Math.PI;
    if (n.path) {
      if (n.path.d + n.v * dt < 0) { n.path.d += n.v * dt; n.s += n.v * dt * n.dir; }
      else head = -followPath(n, n.v * dt);
      if (n.path.d >= n.path.L) { n.k = n.to; n.path = null; n.claim = null; }
    }
    else { n.s += n.v * n.dir * dt; const want = STREETS[n.k] + off, d = want - n.x, w = clamp(d * 4, -2.6, 2.6) * (n.fallT > 0 ? 0 : 1); n.x += w * dt; n.off = n.x - STREETS[n.k]; head += -Math.atan2(w, Math.max(3, n.v)) * n.dir; }
    const F = f && (f.kind == 'hill' || f.kind == 'stairs') ? f.kind : 0, y = F ? heightAt(F, u) : 0, y2 = F ? heightAt(F, u + .8 * n.dir) - heightAt(F, u - .8 * n.dir) : 0; n.y = (n.y ?? y) + (y - (n.y ?? y)) * Math.min(1, dt * 16);
    n.o.position.set(n.x, n.y, -n.s); let e = head - n.o.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); n.o.rotation.y = n.fresh === undefined ? head : n.o.rotation.y + e * Math.min(1, dt * 9); n.fresh = 1; n.o.rotation.x = F && !carry ? Math.atan2(y2, 1.6) : 0;
    n.o.userData.pose(dt, n.v, carry, clamp(e * .5, -.3, .3), n.ph, act ? -act * Math.min(1, n.t * 2.2) : 0);
    if (n.s < lo - 16 || n.s > hi + 16 || !chunks.has(Math.floor(n.s / SEG))) npcOff(n);
  }
  R.npc = L0.filter(n => !n.dead);
}
// Автопилот: едет в заставке и используется для проверки баланса.
function bot(i, u, P) {
  const cost = f => !f ? 0 : { hole: .9, hill: 1.6, stairs: 3, works: 2.6, puddle: .5, icicle: 1.6 }[f.kind];
  R.brake = false; R.boost = R.bot == 2 && R.energy > .5 && u < 16;
  if (R.path) return; if (R.giveUp == i) R.q = 0; else if (u < BLOCK && i < R.o.n - 1) { const N = plan(i + 1); let best = R.street, bc = cost(N.feats[R.street]) ; for (const d of [-1, 1]) { const k = R.street + d; if (k < 0 || k > 2) continue; const c = cost(N.feats[k]) + .55; if (c < bc - .01) { bc = c; best = k; } } R.q = best - R.street; }
  const f = P.feats[R.street]; if (f?.kind == 'hole' && f.u - u < 5.5 && f.u - u > -1.5) { R.brake = R.speed > 5; }
  const nj = R.npc.find(n => n.st == 'aim'); if (R.foe?.st == 'aim' && R.foe.t > .3) shove(); else if (nj && nj.t > .3) R.brake = true; const K = save.hero, nb = chunks.get(i); if (R.bird && !R.bird.f && R.bird.t > .5) R.brake = true;
  for (const [, c] of chunks) for (const a of c.crit) { if (a.kind == 'dog' && a.st == 1) { if (R.energy > .25 && R.speed > 5) R.boost = true; else if (R.s - a.s < 4) R.brake = true; } const d = a.s - R.s; if (a.k != R.street) continue; if (a.kind == 'cat' && a.st < 2 && d > 1.5 && d < (a.st ? 6 : 9) && R.speed > 3) R.brake = true; if (a.kind == 'ball' && !a.st && d > 1 && d < 5) { const q = (a.t + d / Math.max(R.speed, 4)) % 3, z = q < 1.5 ? q : q - 1.5; if (z > .22 && z < .92) R.brake = R.speed > 2; } }
  const c = chunks.get(i); if (c && u > 13 && u < 21.5) {
    let clash = false; const from = STREETS[R.street] + RIDE_X, w = R.q ? turnPath(STREETS[R.street], STREETS[clamp(R.street + R.q, 0, 2)], 0, c.rail).pts : null, vv = Math.max(R.speed, 6);
    for (const L of c.lanes) for (const m of L.list) for (let k = 0; k <= 16 && !clash; k++) { if (R.q && !L.ped && L.dir == R.q && (from - m.x) * L.dir > m.hl + 1) continue; let x = from, s, t; if (w) { const p = w[Math.min(28, Math.round(k * 1.75))]; x = p[0]; s = p[1]; t = (22 - u + p[2]) / vv; } else { s = 22 + k * .5; t = (s - u) / vv; } if (Math.abs(s - L.u - m.du) < m.hw + 1.15 && Math.abs(m.x + m.v * m.dir * t - x) < m.hl + .8) clash = true; }
    if (clash && 21.4 - u < R.speed ** 2 / (2 * (13 + save.up.brake * 5) * (R.o.rain && !G.dry ? .68 : 1)) + 1.2) { R.brake = true; }  if (R.speed < 1) { R.wait = (R.wait || 0) + .02; if (R.wait > 2.5) R.giveUp = i; } else R.wait = 0; if (clash) R.boost = false;
  }
}

// чаевые за скорость: полные, пока в запасе больше трети времени, потом тают
const tipNow = () => { const k = (R.o.limit - R.t) / R.o.limit; return k < 0 ? 0 : Math.max(0, Math.round(R.o.tip * clamp(.2 + .8 * k / .33, .2, 1) * (mode == 'menu' ? 1 : day.tips())) - R.fine); };
function finish() {
  delete save.trip;
  R.done = true; R.brake = R.boost = false; R.q = 0; hint.visible = false; const o = R.o, left = o.limit - R.t, ok = left >= 0;
  save.streak = ok ? save.streak + 1 : 0; const mul = 1 + Math.min(5, Math.max(0, save.streak - 1)) * .1; R.tip = Math.round(tipNow() * mul); R.sum = o.pay + R.tip; save.d.m += R.sum; R.m0 = Math.round(save.d.psy); day.done(ok, !R.hits, o.rain && !G.dry); R.r0 = rank(); R.got = [];
  const add = { time: ok, clean: !R.hits, fast: o.kind == 'Срочно', rain: !!o.rain, work: o.n }; for (const t of save.tasks) { t.p = Math.min(t.n, t.p + +add[t.k]); if (t.p >= t.n) { R.got.push(t); R.hp = Math.min(100, R.hp + TASKS[t.k].r); } } save.tasks = save.tasks.filter(t => t.p < t.n);
  save.money += R.sum; save.total += R.sum; R.jar = goal.pay(R.sum); save.done++; save.hp = Math.round(R.hp); save.best = Math.max(save.best, R.sum); makeTasks();
  const S = save.st; S.ok += +ok; S.m += o.n * 45; S.hits += R.hits; S.dodge += R.dodge; S.push += R.push || 0; S.clean += +!R.hits; const st0 = stage(); R.lv = grow(); R.stage = stage() > st0 ? stage() : 0; R.worn = wearOut(o, R.hits); G = gear(); S.streak = Math.max(S.streak, save.streak);
  save.last = [...save.last, { v: R.sum, ok }].slice(-14); save.top = [...save.top, { v: R.sum, who: o.who, d: new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }), ok, th: o.theme }].sort((a, b) => b.v - a.v).slice(0, 5); R.rec = save.top[0].v == R.sum && save.done > 1; store();
  Sound.win(ok); float(ok ? 'Успел!' : 'Доставлено'); burst(mark.position.x, 2, mark.position.z, ok ? 34 : 10, ['#ffd21f', '#ff4f6d', '#2bb3a8', '#fff', '#a45cff'], 9, 1.3); mark.visible = false;
}
function result() {
  mode = 'over'; Sound.rain(false); dress(); const o = R.o, left = o.limit - R.t, row = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`;
  $('rh').textContent = left >= 0 ? 'Доставлено вовремя!' : 'Доставлено с опозданием';
  $('rl').innerHTML = row('За заказ', rub(o.pay)) + row('Чаевые', left >= 0 ? '+' + rub(R.tip) : 'не дали') + (R.jar.n ? row(R.jar.n < Math.round(R.sum * save.goal.share / 100) ? 'До полной копилки' : `В копилку, ${save.goal.share}%`, rub(R.jar.n)) : '') + (R.jar.t ? row('Новый кусочек картинки', 'психика +8') : '') + R.got.map(t => row(TASKS[t.k].t(t.n).replace(/:.*/, ': готово'), 'ремонт ' + TASKS[t.k].r + '%')).join('') + (rank() > R.r0 ? row('Новое звание', RANKS[rank()][1]) : '') + row(left >= 0 ? 'Запас времени' : 'Опоздание', mmss(left)) + row('Столкновения', R.hits) + row('Стамина и психика', Math.round(save.d.sta) + ' и ' + Math.round(save.d.psy)) + (R.dodge ? row('Увернулся от помех', R.dodge) : '') + (R.push ? row('Толкнул ниндзя', R.push) : '') + (R.stage ? row('Новый этап', STAGES[R.stage - 1].n) : '') + R.lv.map(u => row(u.n + ' растёт', 'уровень ' + save.hero[u.k])).join('') + R.worn.map(w => row(...w)).join('') + (R.rec ? row('Личный рекорд', 'новый!') : '') + row('Состояние ' + ride() + 'а', Math.round(R.hp) + '%') + (save.streak > 1 ? row('Вовремя подряд', save.streak) : '');
  $('rs').textContent = rub(R.sum); go('res');
}

// ---------- экраны ----------
const fixN = () => { const need = 100 - Math.round(save.hp); return Math.max(0, Math.min(need, Math.floor(save.money / 2))); };
const fixMin = n => Math.max(5, Math.round(n * .5 / 5) * 5); // ремонт занимает время смены: 50 минут на полностью разбитый транспорт
function fixRes() { const n = fixN(); $('fixr').hidden = !n || save.hp > 85 || day.over; $('fixr').textContent = `Починить ${ride()}: ${rub(n * 2)}, ${fixMin(n)} мин`; }
function repair() { const n = fixN(); if (!n) return; day.spend(fixMin(n)); save.money -= n * 2; save.st.spent += n * 2; save.hp = Math.round(save.hp) + n; store(); Sound.buy(); }
const nextUI = () => { $('nextb').textContent = day.over || save.d.burn || save.d.psy <= 0 ? 'Закончить день' : 'На базу'; $('rclk').textContent = day.over ? 'Смена закончилась' : 'Сейчас ' + day.hm(); };
const SCR = ['title', 'hist', 'rec', 'shop', 'how', 'res', 'pau', 'login', 'base', 'eve', 'rules', 'pick', 'phone', 'goal']; let chosen = null, from = 'title';
function go(id) {
  if (id == 'goal' && $('goal').hidden) { from = SCR.find(s => s != 'goal' && !$(s).hidden) || (mode == 'base' ? 'base' : 'title'); goal.reset(); } // копилка открывается с базы, из меню, после заказа и вечером
  for (const s of SCR) $(s).hidden = s != id; $('hud').hidden = mode != 'ride';
  document.querySelectorAll('.cash').forEach(e => e.textContent = rub(save.money)); document.querySelectorAll('[data-nick]').forEach(e => e.textContent = e.title = nick());
  if (['title', 'hist', 'login'].includes(id) && mode != 'menu') attract();
  if (id == 'title') { const m = Account.me, d = save.d; $('who').hidden = !m; if (m) $('who').textContent = m.name + ', выйти'; $('playb').textContent = (d.clock || d.n > 1 ? 'Продолжить день ' : 'Начать день ') + d.n; $('p1').textContent = 'В кошельке ' + rub(save.money); const k = rank(), nx = RANKS[k + 1]; $('p2').textContent = RANKS[k][1]; $('p3').textContent = `Санкт-Петербург · ${day.cal().s.n}, год ${day.cal().y} · Этап ${stage()} из ${STAGES.length}`; $('rk').style.transform = `scaleX(${nx ? (save.total - RANKS[k][0]) / (nx[0] - RANKS[k][0]) : 1})`; $('rn').textContent = nx ? `До звания «${nx[1]}» ещё ${rub(nx[0] - save.total)}` : 'Выше звания нет'; }
  if (id == 'eve') day.drawEvening();
  if (id == 'res') { fixRes(); nextUI(); }
  if (id == 'shop') { delete $('wipe').dataset.sure; $('wipe').textContent = 'Начать с нуля'; drawShop(); $('shop').firstElementChild.scrollTop = 0; } if (id == 'goal') { goal.draw(); $('goal').firstElementChild.scrollTop = 0; } else goal.ui(); document.querySelectorAll('.big[data-go=shop],[data-tab=wear]').forEach(e => e.classList.toggle('dot1', shabby())); if (id == 'rec') drawRec(); if (id == 'hist') drawHist();
}
// Панорама на карточке использует тот же район и сезон, что и поездка.
function scn(theme) {
  const { district, snow } = THEMES[theme], night = district === 'night';
  const sky = night ? '#495181' : snow ? '#b9c9de' : '#92c8e1';
  const stone = snow ? '#f0f3f6' : '#b4a094', roof = snow ? '#e5ecf2' : '#526775';
  const glass = night ? '#ffdc91' : '#435874';
  const row = (n, fn) => Array.from({ length: n }, (_, j) => fn(j)).join('');
  const houses = row(9, i => {
    const y = [34, 30, 35, 33, 37, 32, 34, 29, 33][i], wall = THEMES[theme].walls[i % 5];
    return `<g transform="translate(${i*14-3} ${y})">
      <path d="M0 0L2-4H12L14 0Z" fill="${roof}"/><rect width="14" height="19" fill="${wall}"/>
      <path d="M0 0H14 M0 6H14 M1 0V17 M13 0V17" stroke="#fff1cd" stroke-width=".8"/>
      ${row(6, j => `<rect x="${2.6+j%3*3.5}" y="${1.6+Math.floor(j/3)*5.5}" width="1.8" height="3.1" rx=".7" fill="${glass}"/>`)}
    </g>`;
  });
  const colonnade = `<path d="M46 47V37L60 32L74 37V47" fill="#e1d2b7"/><path d="M46 37H74" stroke="#fff9dc"/>
    ${row(7, j => `<path d="M${48+j*4} 38v9" stroke="#855345" stroke-width="2.1"/>`)}`;
  const centre = {
    old: `<path d="M53 37V30H67V37" fill="#ab9d80"/><path d="M60 19V24 M58 21H62" stroke="#d59627"/>
      <path d="M52 30A8 7 0 0 1 68 30Z" fill="#f3b92b"/><path d="M54 29Q54 26 59 24" fill="none" stroke="#ffe9a5"/>
      ${row(6,j => `<path d="M${53+j*2.7} 30v5" stroke="#fff2ca" stroke-width="1.3"/>`)}${colonnade}`,
    sunset: row(2, j => `<g transform="translate(${46+j*27},0)"><path d="M-5 47V31H5V47Z" fill="#ca8761"/>
      <path d="M-6 31L0 19L6 31Z" fill="#396e69"/><path d="M-5 32H5M-5 39H5" stroke="#faeac5"/>
      <path d="M-2 34v3m4-3v3M-2 41v3m4-3v3" stroke="${glass}" stroke-width="1.6"/></g>`),
    island: colonnade + row(2, j => `<g transform="translate(${40+j*40},0)"><path d="M-2 47L-1.3 24H1.3L2 47Z" fill="#c54831"/>
      <path d="M-3 24h6M-4 29h8M-4 34h8M-4 39h8M-3 45h6" stroke="#34575c" stroke-width="1.6"/></g>`),
    night: `<path d="M40 47V31H80V47" fill="#61a996"/><path d="M39 31H81L72 25H48Z" fill="${roof}"/>
      ${row(7, j => `<path d="M${42+j*5.5} 44v-8a1.5 1.5 0 0 1 3 0v8" fill="#ffdb8d"/>`)}
      <path d="M40 32H80M40 45H80" stroke="#fdf0cd"/>`
  };
  return `<rect width="120" height="84" fill="${sky}"/><circle cx="92" cy="24" r="6" fill="#fff2b0"/>
    ${houses}${centre[district]}
    <rect y="47" width="120" height="37" fill="${night ? '#314975' : '#508da2'}"/>
    <path d="M0 47H120" stroke="${stone}" stroke-width="3"/>
    <path d="M0 54H32M51 53H67M86 56H110M12 59H47M65 62H97" stroke="#f7e1b5" opacity=".58"/>
    <path d="M72 55L120 49" stroke="#273d49" stroke-width="2"/>
    ${snow ? row(24, i => `<circle cx="${i*41%120}" cy="${23+i*17%27}" r=".58" fill="#fff"/>`) : ''}`;
}
const taskList = () => '<div id="tk">' + save.tasks.map(t => `<div><span>${TASKS[t.k].t(t.n)}</span><b>ремонт ${TASKS[t.k].r}%</b><div class="bar"><i style="transform:scaleX(${t.p / t.n})"></i></div></div>`).join('') + '</div>';
// ---------- рекорды ----------
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
function drawRec() {
  const S = save.st, mx = Math.max(1, ...save.last.map(l => l.v)), nm = s => s.toLocaleString('ru-RU'), lv = o => Object.values(o).reduce((a, b) => a + b, 0);
  $('rt').innerHTML = [[rub(save.total), 'заработано всего'], [nm(save.done), 'заказов'], [save.done ? Math.round(S.ok / save.done * 100) + '%' : '0%', 'вовремя'], [nm(Math.round(S.m / 100) / 10) + ' км', 'проехал'], [nm(S.streak), 'вовремя подряд'], [nm(S.dodge), 'увернулся'], [Math.round(fit() * 100) + '%', 'спортивная форма'], [lv(save.up) + ' из 30', 'прокачка деталей'], [nm(save.d.n), 'день карьеры'], [100 + save.d.form, 'предел стамины'], [stage() + ' из ' + STAGES.length, 'этап истории'], [nm(S.push), 'толкнул ниндзя']].map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('');
  $('rb').innerHTML = save.last.length ? save.last.map(l => `<i class="${l.ok ? '' : 'no'}" style="height:${Math.max(6, l.v / mx * 100)}%" title="${rub(l.v)}"></i>`).join('') : '<p>Здесь появятся твои последние заказы.</p>';
  $('ro').innerHTML = save.top.length ? save.top.map((t, i) => `<li><b>${i + 1}</b><span>${esc(t.who)}<small>${esc(t.d)}, ${THEMES[t.th]?.name || ''}</small></span><strong>${rub(+t.v)}</strong></li>`).join('') : '<li><span>Довези первый заказ, и он попадёт сюда.</span></li>';
  if (document.activeElement != $('nick')) $('nick').value = save.nick || nick(); const put = l => { const me = { me: 1, name: save.nick || nick(), total: save.total, done: save.done }; l = (l || []).filter(p => !p.me).concat(me).sort((a, b) => b.total - a.total); $('rp').innerHTML = l.slice(0, 20).map((p, i) => `<li class="${p.me ? 'me' : ''}"><b>${i + 1}</b><span>${esc(String(p.name || 'Курьер').slice(0, 16))}<small>${RANKS[rank(+p.total || 0)][1]}, заказов: ${+p.done || 0}</small></span><strong>${rub(+p.total || 0)}</strong></li>`).join(''); };
  $('nkb').hidden = $('nkn').hidden = !Cloud.claude; // без общего хранилища таблица только своя
  put(); Cloud.players().then(l => l && put(l));
}
// ---------- сюжет ----------
const newChapter = () => Comic.CH.find(c => !save.story.includes(c.id) && c.open(save));
function playStory(id, then) {
  if (id == 'sea' && !Comic.canSea(save)) return;
  if (Story.on) Story.stop(); if (R) R.brake = R.boost = false; mode = 'story'; for (const s of SCR) $(s).hidden = true; $('hud').hidden = true; $('film').hidden = false; Sound.mood(id == 'intro');
  $('film-name').textContent = Comic.CH.find(c => c.id == id)?.name || 'Вечер';
  Comic.play(id, (t, i, n, h) => { $('cap').textContent = t; const end = i == n - 1; $('film-skip').textContent = end ? 'Дальше' : 'Пропустить'; $('film-skip').classList.toggle('end', end); if (h.gay || end) Sound.mood(false); if (i) Sound.step(); }, () => {
    $('film').hidden = true; Sound.mood(false); if (Comic.isEve(id)) return then(); let news = false; if (id == 'intro' && !save.film) news = save.film = 1; if (!save.story.includes(id)) news = save.story.push(id); if (id == 'sea' && goal.full && !save.goal.day) news = save.goal.day = save.d.n; if (news) store(); then();
  });
}
function drawHist() {
  $('hl').innerHTML = '<button data-school><b>?</b><span>Школа курьера<small>Обучение в комиксе</small></span></button>' + Comic.CH.map((c, i) => { const ok = save.story.includes(c.id) || c.open(save); return `<button data-ch="${c.id}" ${ok ? '' : 'disabled'}><b>${i + 1}</b><span>${c.name}<small>${ok ? (save.story.includes(c.id) ? 'Посмотреть ещё раз' : 'Новая глава') : c.when}</small></span></button>`; }).join('');
}
let tab = 'hero';
const bikeSvg = b => b.k == 'old' ? `<svg viewBox="0 0 120 62" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#24262c" stroke-width="4"><circle cx="28" cy="52" r="6"/><circle cx="94" cy="52" r="6"/></g><path d="M28 48l7-6M42 49h40l8-4" stroke="#7a5636" stroke-width="6"/><path d="M28 46l7-36M34 44l10 5" stroke="${b.c}" stroke-width="5"/><path d="M26 9h19" stroke="#24262c" stroke-width="5"/></svg>` : `<svg viewBox="0 0 120 62" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#24262c" stroke-width="${b.k == 'mtb' ? 6 : b.k == 'road' ? 2.6 : 4}"><circle cx="25" cy="42" r="16"/><circle cx="94" cy="42" r="16"/></g>${b.k == 'cargo' ? '<path d="M78 14h34l-4 17H82z" fill="#7a5533"/>' : ''}<path d="M25 42l17-24h36L55 42zM42 18l13 24M78 18l16 24" stroke="${b.c == '#e6e6e2' ? '#8f959c' : b.c}" stroke-width="5"/>${b.k == 'e' ? '<path d="M52 25h16" stroke="#24262c" stroke-width="8"/>' : ''}<path d="M35 11h14M76 18l-3-10h${b.k == 'road' ? '12v7' : '11'}" stroke="#24262c" stroke-width="4"/></svg>`;
const card = (top, d, extra) => `<div class="up">${top}<p>${d}</p>${extra}</div>`, pips = (l, m = MAXUP) => `<div class="pips" role="img" aria-label="Уровень ${l} из ${m}">${'<i class="f"></i>'.repeat(l)}${'<i></i>'.repeat(m - l)}<b>${l}</b></div>`, bar = v => `<div class="bar"><i style="transform:scaleX(${clamp(v, 0, 1)})"></i></div>`;
const dark = (c, k) => '#' + new T.Color(c).multiplyScalar(k).getHexString();
const CLOTH = { // рисунки вещей; c: цвет
  head: c => `<path d="M14 44c0-22 14-32 30-32s30 10 32 30z" fill="${c}"/><path d="M12 44h66l6 5H16z" fill="${dark(c, .55)}"/><path d="M34 16l-6 24M46 13l-1 27M58 17l5 23" stroke="${dark(c, .45)}" stroke-width="4" fill="none"/>`,
  top: c => `<path d="M34 8h22l18 10 8 34-12 3-7-20v25H27V35l-7 20-12-3 8-34z" fill="${c}"/><path d="M45 10v50" stroke="${dark(c, .5)}" stroke-width="2.5"/><path d="M34 8l11 9 11-9" fill="none" stroke="${dark(c, .5)}" stroke-width="4"/><path d="M27 38h36" stroke="#e8e6dc" stroke-width="3.5" opacity=".85"/>`,
  legs: (c, s) => s ? `<path d="M26 8h38l5 34H50l-5-16-5 16H21z" fill="${c}"/><path d="M26 8h38v6H26z" fill="${dark(c, .55)}"/>` : `<path d="M28 5h34l5 56H50l-5-36-5 36H23z" fill="${c}"/><path d="M28 5h34v6H28z" fill="${dark(c, .55)}"/>`,
  feet: c => `<path d="M12 20c8 3 14 1 18-3l22 18c12 3 24 3 26 13H12z" fill="${c}"/><path d="M12 47h67v7H14z" fill="#f2efe6"/><path d="M32 22l7-4M39 28l7-4M46 33l7-3" stroke="${dark(c, .5)}" stroke-width="3"/>`
};
const PATCH = { // заплатка на поношенной вещи
  head: '<path d="M50 26l12 3-3 11-12-3z" fill="#b98a5a" stroke="#241d3d" stroke-width="2" stroke-dasharray="3 2"/>', top: '<path d="M50 42h13v13H50zM30 24l8 3" fill="#b98a5a" stroke="#241d3d" stroke-width="2" stroke-dasharray="3 2"/>',
  legs: '<path d="M52 18h10v11H52z" fill="#b98a5a" stroke="#241d3d" stroke-width="2" stroke-dasharray="3 2"/>', feet: '<path d="M52 36h13v9H52z" fill="#b98a5a" stroke="#241d3d" stroke-width="2" stroke-dasharray="3 2"/>'
};
function figure(w) { // курьер в выбранной одежде
  const sk = '#d9a57e', leg = x => `<path d="M${x - 13} 128h26l-2 ${w.short ? 34 : 70}h-22z" fill="${w.legs}"/>` + (w.short ? `<path d="M${x - 9} 160h18l-2 38h-14z" fill="${sk}"/>` : ''), shoe = (x, d) => `<path d="M${x - 11} 196h22v8q${d * 9} 0 ${d * 9} 9h-${22 + (d > 0 ? 9 : 0)}${d < 0 ? 'h-9q0-9 9-9' : ''}z" fill="${w.feet}"/>`;
  return `<svg viewBox="0 0 150 224" aria-hidden="true"><ellipse cx="75" cy="214" rx="50" ry="7" fill="#241d3d" opacity=".16"/><path d="M42 66h66v62H42z" fill="#e0ab12"/>${leg(61)}${leg(89)}${shoe(60, -1)}${shoe(90, 1)}<path d="M50 60q25-10 50 0l16 60-13 4-7-26v40H54V98l-7 26-13-4z" fill="${w.top}"/><path d="M75 58v78" stroke="${dark(w.top, .5)}" stroke-width="2.5"/><path d="M54 104h42" stroke="#e8e6dc" stroke-width="5"/><circle cx="38" cy="127" r="7" fill="${sk}"/><circle cx="112" cy="127" r="7" fill="${sk}"/><path d="M67 44h16v16q-8 7-16 0z" fill="${sk}"/><ellipse cx="75" cy="36" rx="18" ry="20" fill="${sk}"/><path d="M53 34c0-20 10-27 22-27s22 7 22 27z" fill="${w.head}"/><path d="M50 34h50v4H50z" fill="${dark(w.head, .55)}"/><path d="M67 9l-3 22M75 8v23M83 9l3 22" stroke="${dark(w.head, .45)}" stroke-width="3"/><path d="M68 41v2M82 41v2" stroke="#24262c" stroke-width="3" stroke-linecap="round"/><path d="M69 49q6 5 12 0" stroke="#8a4a3a" stroke-width="2.5" fill="none" stroke-linecap="round"/>${w.kit.head == 'h3' ? '<circle cx="75" cy="24" r="5" fill="#fff3c4"/>' : ''}</svg>`;
}
function stageUI() { // чем герой живёт сейчас и что откроет следующий этап
  const s = stage(), S = STAGES[s - 1], need = Object.entries(S.need || {});
  return `<section class="stg"><h3>Этап ${s} из ${STAGES.length}. ${S.n}</h3><ol>${STAGES.map((x, i) => `<li class="${i + 1 < s ? 'ok' : i + 1 == s ? 'on' : ''}">${x.n}</li>`).join('')}</ol><p>${S.d}</p>${need.length ? `<div class="sgn">${need.map(([k, v]) => `<div><span>${HERO.find(u => u.k == k).n}</span><b>${Math.min(v, save.hero[k])} из ${v}</b>${bar(prog(k) / v)}</div>`).join('')}</div>` : ''}</section>`;
}
function drawShop() {
  document.querySelector('[data-tab=wear]').classList.toggle('dot1', shabby());
  document.querySelectorAll('[data-tab]').forEach(e => e.setAttribute('aria-pressed', e.dataset.tab == tab)); const U = $('ul'); U.className = tab == 'wear' ? 'wear' : 'grid';
  if (tab == 'hero') U.innerHTML = stageUI() + '<p class="lead">Способности растут от поездок и ловкости. Купить их нельзя.</p>' + HERO.map(u => { const l = save.hero[u.k], v = GROW[u.by][0](), nx = u.need[l], left = nx - v; return card(`<strong>${ic(u.i)}${u.n}</strong>${pips(l, u.need.length)}`, u.k === 'stam' ? u.d + ' ' + sprintInfo() : u.d, nx ? `<div class="grow">${bar(v / nx)}<span>Ещё ${left} ${plural(left, GROW[u.by][1])}</span></div>` : '<div class="grow"><span>Максимум</span></div>'); }).join('');
  else if (tab == 'up') U.innerHTML = UPS.map(u => { const l = save.up[u.k], c = upCost(u), mx = l >= MAXUP; return card(`<strong>${ic(u.i)}${u.n}</strong>${pips(l)}`, u.d, `<button class="buy" data-u="${u.k}" ${mx || save.money < c ? 'disabled' : ''}>${mx ? 'Максимум' : rub(c)}</button>`); }).join('');
  else if (tab == 'bike') U.innerHTML = BIKES.map(b => { const own = save.own.includes(b.k), cur = save.bike == b.k; return card(`${bikeSvg(b)}<strong>${b.n}</strong>`, b.d, `<button class="buy" data-b="${b.k}" ${cur || !own && save.money < b.cost ? 'disabled' : ''}>${cur ? 'Выбран' : own ? 'Выбрать' : rub(b.cost)}</button>`); }).join('');
  else U.innerHTML = `<div class="me">${figure(look())}</div><div><p class="lead">Вещи изнашиваются от поездок, дождя и падений. После 70% износа бонус вдвое слабее, рваные вещи портят чаевые и настроение.</p>` + WEAR.map(w => `<h3>${w.n}</h3><div class="grid">` + w.list.map(x => { const own = !x.cost || save.wardrobe.includes(x.k), cur = worn(w.k) == x, q = cond(x), old = own && q < 70, p = renew(x); return card(`<svg viewBox="0 0 90 64" aria-hidden="true">${CLOTH[w.k](own ? aged(x) : x.c, x.short)}${own && q <= 30 ? PATCH[w.k] : ''}</svg><strong>${x.n}</strong>`, x.d, (own ? `<div class="grow${q <= 30 ? ' bad' : ''}">${bar(q / 100)}<span>${q <= 0 ? 'Изношено полностью' : `Износ ${100 - Math.ceil(q)}%`}</span></div>` : '') + (old ? `<button class="buy" data-re="${w.k} ${x.k}" ${save.money < p ? 'disabled' : ''}>Обновить: ${rub(p)}</button>` : '') + (old && cur ? '' : `<button class="buy${old ? ' alt' : ''}" data-w="${w.k} ${x.k}" ${cur || !own && save.money < x.cost ? 'disabled' : ''}>${cur ? 'Надето' : own ? 'Надеть' : rub(x.cost)}</button>`)); }).join('') + '</div>').join('') + '</div>';
  const need = 100 - Math.round(save.hp), can = fixN();
  $('ft').textContent = need ? `${Ride()} цел на ${100 - need}%` : Ride() + ' в порядке'; $('fb').style.transform = `scaleX(${save.hp / 100})`; $('fb').style.background = save.hp < 40 ? 'var(--red)' : '';
  $('fixb').textContent = !need ? 'Ремонт не нужен' : day.over ? 'Смена закончилась' : can <= 0 ? 'Нет денег на ремонт' : `${can < need ? 'Подлатать' : 'Починить'}: ${rub(can * 2)}, ${fixMin(can)} мин`; $('fixb').disabled = !need || can <= 0 || day.over;
  document.querySelectorAll('.cash').forEach(e => e.textContent = rub(save.money));
}
function attract() { // заставка: камера стоит на месте, а город вокруг живёт
  if (Story.on) Story.stop(); mode = 'menu'; const th = day.district(save.done);
  newRun({ n: 999, theme: th, rain: !THEMES[th].snow && save.done % 5 == 4, street: 1, pay: 0, tip: 0, limit: 999, seed: 1 + Math.floor(Math.random() * 1e5) }, 1); camera(0, true);
}
function start(o, bot, trip) {
  if (Story.on) Story.stop();
  mode = 'ride'; paused = false; newRun(o, bot, trip); go('');
  $('addr').textContent = addr(o);
  [...$('lanes').children].forEach((e, k) => e.classList.toggle('go', k == o.street));
  $('fx').textContent = ''; $('iceDanger').hidden = !R.iceWarn; $('tip').classList.remove('on'); btns(); boostUI();
  if (trip) {
    hero.position.set(R.x + R.off, R.y || 0, -R.s);
    camera(0, true); hud(0); setPause(true);
  } else {
    Sound.bell();
    if (!bot) { checkpoint(); Cloud.push(); }
  }
  if (R.fix > 0) tip('', 'Транспорт сломан. Сначала ремонт на месте');
}
const addr = o => `${NAMES[o.theme.split('-')[0]][o.street]}, ${o.house}`;
function setPause(p) { if (mode == 'base' && !$('base').hidden) { $('quit').textContent = 'В меню'; $('pau').hidden = !p; return; } if (mode != 'ride' || R.done) return; $('quit').textContent = 'Бросить заказ'; paused = p; R.brake = R.boost = R.boosting = false; boostUI(); document.querySelectorAll('.pad button').forEach(b => (b == $('bB') || b == $('bG')) && b.classList.remove('on')); $('pau').hidden = !p; if (p && R.t !== save.trip?.t) checkpoint(); }
function soundUI() { Sound.set(save.sound); for (const b of ['snd', 'snd2']) $(b).textContent = save.sound ? 'Звук: да' : 'Звук: нет'; }

const day = Day({ $, rub, mmss, clamp, pick, esc, offer, scn, addr, store, keep, fit, might, look, gear: () => G, rideName: ride, dress, go, get save() { return save; }, get mode() { return mode; }, set mode(v) { mode = v; }, tasks: taskList, scene: playStory, ready: () => Comic.canSea(save) && !save.goal.day, nick, put: (...a) => put(...a), fill: (...a) => fill(...a), take(o) { chosen = o; if (save.seen.how) start(o); else $('how').hidden = false; } });
const goal = Goal({ cheer: v => day.mind(v), nick, $, rub, clamp, store, get save() { return save; }, fill: (...a) => fill(...a), sea() { const m = mode, f = from; playStory('sea', () => { if (m == 'base') day.enter(); else if (m == 'over') mode = 'over'; else go('title'); go('goal'); from = f; }); } });
const openSchool = roadSchool($);
Comic.init($('page'), () => ({ fat: Math.max(0, .9 - fit()), str: might() }), nick);
// ---------- вход ----------
let fresher = !Account.names().length; // на новом устройстве сразу предлагаем создать аккаунт
function loginUI(err = '') { $('lh').textContent = fresher ? 'Новый аккаунт' : 'Вход'; $('lgo').textContent = fresher ? 'Создать и играть' : 'Войти'; $('lsw').textContent = fresher ? 'У меня уже есть аккаунт' : 'Создать новый аккаунт'; $('lerr').textContent = err; $('lpass').autocomplete = fresher ? 'new-password' : 'current-password'; $('lnote').textContent = Account.online ? 'Ник станет именем курьера, его увидят другие игроки в таблице рекордов. Прогресс откроется на любом устройстве. Пароль восстановить нельзя, запомни его.' : 'Ник станет именем курьера. Аккаунт и прогресс хранятся в этом браузере. Пароль восстановить нельзя, запомни его.'; }
async function enterGame() { // после входа: сохранение аккаунта, первый комикс, меню
  read(); if (Account.cloud) { save.nick = Account.me.name; await Cloud.connect(Account.cloud); } makeTasks(); dress(); soundUI(); if (resumeTrip()) return; if (save.film) go('title'); else playStory('intro', () => go('title'));
}
$('lform').addEventListener('submit', async e => {
  e.preventDefault(); Sound.init(); const b = $('lgo'); if (b.disabled) return; b.disabled = true; $('lerr').textContent = ''; b.textContent = 'Секунду…';
  try {
    const n = $('lname').value, p = $('lpass').value, old = peek(KEY); const m = await Account[fresher ? 'up' : 'in'](n, p), moved = m.old ?? null, s = moved !== null ? peek(KEY + ':' + moved) : fresher ? old : null; if (s) { localStorage.setItem(slot(), JSON.stringify(s)); if (s == old) localStorage.removeItem(KEY); } // прежний прогресс с этого устройства достаётся первому аккаунту
    $('lpass').value = ''; document.activeElement?.blur(); fresher = false; loginUI(); await enterGame();
  } catch (x) { loginUI(x.message || 'Не получилось. Попробуй ещё раз'); } b.disabled = false;
});
$('lsw').addEventListener('click', () => { fresher = !fresher; loginUI(); });

// Полноэкранный режим запрашивается только из жеста пользователя.
const fullscreen = () => document.fullscreenElement || document.webkitFullscreenElement;
function syncScreenButtons() {
  const full = !!fullscreen();
  for (const id of ['fullTitle','fullPause']) {
    const b = $(id);
    b.setAttribute('aria-pressed', String(full));
    b.querySelector('span').textContent = full ? 'Свернуть' : 'На весь экран';
    b.querySelector('path').setAttribute('d', full ? 'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6' : 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6');
  }
}
function screenHelp() {
  const d = $('screenHelp'), apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  d.querySelector('p').textContent = fullscreen() ? 'Чтобы выйти из полноэкранного режима, используй кнопку возврата в браузере или Esc.'
    : apple ? 'В этой вкладке браузер не разрешил полный экран. В Safari нажми «Поделиться», выбери «На экран Домой» и включи «Открыть как веб-приложение», если есть такой пункт. Запусти игру с добавленного значка.'
    : 'Браузер не разрешил полный экран. Открой игру в отдельной вкладке браузера и попробуй снова.';
  if (!d.open) d.showModal();
}
async function toggleScreen() {
  const root = document.documentElement;
  try {
    if (fullscreen()) {
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else {
      const enter = root.requestFullscreen || root.webkitRequestFullscreen;
      if (!enter || (document.fullscreenEnabled ?? document.webkitFullscreenEnabled) === false) return screenHelp();
      await enter.call(root);
    }
  } catch { screenHelp(); }
}
for (const name of ['fullscreenchange','webkitfullscreenchange']) document.addEventListener(name, () => {
  syncScreenButtons();
  requestAnimationFrame(resize);
});
for (const name of ['fullscreenerror','webkitfullscreenerror']) document.addEventListener(name, screenHelp);
syncScreenButtons();
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.hasAttribute('data-school')) return openSchool();
  if (b.closest('#school')) return;
  if (b.classList.contains('fullscreen')) return toggleScreen();
  Sound.init(); if (b.id == 'begin') { if (!b.disabled) { b.disabled = true; unload(); playStory('intro', () => go('title')); } return; }
  if (goal.click(b)) return; if (mode == 'base' && day.click(b)) return;
  if (b.id == 'film-next') return Comic.next(); if (b.id == 'film-skip') return Comic.stop();
  if (b.dataset.ch) playStory(b.dataset.ch, () => go('hist'));
  else if (b.dataset.go) {
    const id = b.dataset.go; if (id == 'title' && mode == 'base') store(); if (id == 'base' && mode == 'base') go('base'); else if (id == 'base') { const c = newChapter(); c ? playStory(c.id, () => { day.enter(); if (c.id == 'sea') go('goal'); }) : day.enter(); } // новая глава сюжета ждёт по дороге на базу
    else if (id == 'back' && !$('goal').hidden) go(from); else if (id == 'back') mode == 'base' ? go('base') : go(mode == 'over' ? 'res' : 'title'); else go(id);
  }
  else if (b.id == 'who') { Cloud.disconnect(); Account.out(); read(); day.reset(); dress(); loginUI(); go('login'); }
  else if (b.dataset.u) { const u = UPS.find(q => q.k == b.dataset.u), c = upCost(u); if (save.up[u.k] < MAXUP && save.money >= c) { save.money -= c; save.st.spent += c; save.up[u.k]++; store(); dress(); Sound.buy(); drawShop(); } }
  else if (b.dataset.tab) { tab = b.dataset.tab; drawShop(); $('shop').firstElementChild.scrollTop = 0; }
  else if (b.dataset.b) { const q = BIKES.find(x => x.k == b.dataset.b); if (!save.own.includes(q.k)) { if (save.money < q.cost) return; save.money -= q.cost; save.st.spent += q.cost; save.own.push(q.k); } save.bike = q.k; store(); Sound.buy(); drawShop(); dress(); }
  else if (b.dataset.w) { const [k, id] = b.dataset.w.split(' '), x = WEAR.find(w => w.k == k).list.find(q => q.k == id); if (x.cost && !save.wardrobe.includes(id)) { if (save.money < x.cost) return; save.money -= x.cost; save.st.spent += x.cost; save.wardrobe.push(id); save.cond[id] = 100; } save.wear[k] = id; store(); Sound.buy(); dress(); const at = $('shop').firstElementChild.scrollTop; drawShop(); $('shop').firstElementChild.scrollTop = at; }
  else if (b.dataset.re) { const [k, id] = b.dataset.re.split(' '), x = WEAR.find(w => w.k == k).list.find(q => q.k == id), p = renew(x); if (save.money < p) return; save.money -= p; save.st.spent += p; save.cond[id] = 100; store(); Sound.buy(); dress(); const at = $('shop').firstElementChild.scrollTop; drawShop(); $('shop').firstElementChild.scrollTop = at; } // новая вещь вместо изношенной
  else if (b.id == 'fixb') { if (mode == 'base') { go('base'); day.fix(fixN(), fixMin(fixN())); } else { repair(); drawShop(); } }
  else if (b.id == 'fixr') { repair(); fixRes(); nextUI(); }
  else if (b.id == 'nickb') { save.nick = $('nick').value.trim().slice(0, 16); store().then(drawRec); }
  else if (b.id == 'ride') { save.seen.how = 1; start(chosen); }
  else if (b.id == 'pause' || b.id == 'bmenu') setPause(true); else if (b.id == 'res1') setPause(false);
  else if (b.id == 'quit') { if (mode == 'base') { store(); return go('title'); } delete save.trip; save.hp = Math.round(R.hp); save.streak = 0; day.mind(-10); store(); paused = false; Sound.rain(false); mode = 'over'; day.enter(); }
  else if (b.id == 'snd' || b.id == 'snd2') { save.sound = !save.sound; try { localStorage.setItem(soundKey(), JSON.stringify(save.sound)); } catch {} soundUI(); }
  else if (b.id == 'wipe') { if (b.dataset.sure) { const s = save.sound; const gen = (save.gen || 0) + 1; save = fresh(); save.sound = s; save.gen = gen; save.film = 1; if (Account.cloud) save.nick = Account.me.name; chosen = null; day.reset(); makeTasks(); dress(); store(); delete b.dataset.sure; go('title'); } else { b.dataset.sure = 1; b.textContent = 'Точно? Нажми ещё'; setTimeout(() => { if (b.dataset.sure) { delete b.dataset.sure; b.textContent = 'Начать с нуля'; } }, 3500); } }
});
const press = (id, on, off) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); Sound.init(); try { b.setPointerCapture(e.pointerId); } catch (x) {} on(b); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => off?.(b)); };
press('bL', () => turn(-1)); press('bR', () => turn(1)); press('bN', shove);
const hold = (k, v) => {
  if (!R || mode !== 'ride' || R.done || paused && v) return;
  if (k === 'boost' && v && (R.energy < 1 || boostBlocked())) return;
  // Даже короткую последовательность касаний между двумя кадрами запоминаем до конца замаха.
  if (v) for (const n of R.npc) if (n.nj && n.st === 'aim') {
    if (k === 'boost') n.gas = true;
    if (k === 'brake' && n.gas) n.feint = true;
  }
  if (k === 'brake' && v && !R.brake && R.speed > 4) Sound.brake();
  if ((k === 'boost' && !v) || (k === 'brake' && v)) R.boost = R.boosting = false;
  R[k] = v;
  $('bB').classList.toggle('on', R.brake);
  boostUI();
};
press('bB', () => hold('brake', true), () => hold('brake', false)); press('bG', () => hold('boost', true), () => hold('boost', false));
let sw = null;
cv.addEventListener('pointerdown', e => { sw = [e.clientX, e.clientY]; Sound.init(); });
cv.addEventListener('pointermove', e => { if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy)) { sw = null; turn(Math.sign(dx)); } });
addEventListener('pointerup', () => sw = null);
const KEYS = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'boost', KeyW: 'boost', ArrowDown: 'brake', KeyS: 'brake', Space: 'brake' };
addEventListener('keydown', e => {
  if ($('syncDialog').open || $('screenHelp').open || $('school').open) return;
  if (mode == 'story') { if (e.code == 'Escape') Comic.stop(); else if (e.code == 'Space' || e.code == 'Enter' || e.code == 'ArrowRight') { e.preventDefault(); if (!e.repeat) Comic.next(); } return; }
  if (mode == 'base' && e.code == 'Escape') { for (const id of ['pick', 'phone', 'shop', 'pau']) if (!$(id).hidden) { id == 'shop' ? go('base') : $(id).hidden = true; return; } if (!$('base').hidden) setPause(true); return; }
  if (mode != 'ride') return; if (e.code == 'Escape' || e.code == 'KeyP') { setPause(!paused); return; } const k = KEYS[e.code]; if (!k || paused) return; e.preventDefault(); Sound.init();
  if (e.repeat || e.code == 'Space' && shove()) return; k == 'L' ? turn(-1) : k == 'R' ? turn(1) : hold(k, true);
});
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k == 'boost' || k == 'brake') hold(k, false); });
document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden) { if (mode == 'base') keep(); else if (!R?.bot) setPause(true); } else if (mode == 'menu') Cloud.pull(); }); addEventListener('blur', () => { hold('brake', false); hold('boost', false); });
addEventListener('pagehide', () => { if (mode == 'base') keep(); else checkpoint(); });
addEventListener('contextmenu', e => e.preventDefault()); addEventListener('resize', resize);

// ---------- кадр ----------
const seenUI = {}, put = (id, v) => { if (seenUI[id] !== v) { seenUI[id] = v; $(id).textContent = v; } }, fill = (id, v) => { v = v.toFixed(3); if (seenUI[id] !== v) { seenUI[id] = v; $(id).style.transform = `scaleX(${v})`; } }; // страницу трогаем, только когда значение поменялось
const njW = document.createElement('div'); njW.className = 'warn nj'; njW.textContent = '!'; njW.hidden = true; $('hud').append(njW);
const warns = [0, 1, 2].map(() => { const e = document.createElement('div'); e.className = 'warn'; e.textContent = '!'; e.hidden = true; $('hud').append(e); return e; });
function hud(dt) {
  const o = R.o, left = o.limit - R.t, late = left < 0; put('tm', (late ? '−' : '') + mmss(left)); put('tl', late ? 'опоздание' : 'до чаевых');
  const cl = 'chip' + (late ? ' late' : left < 10 ? ' low' : ''); if ($('clock').className != cl) $('clock').className = cl; const end = o.n * SEG + 8; fill('prog', clamp(R.s / end, 0, 1)); put('left', Math.round(Math.max(0, end - R.s) * 1.5) + ' м');
  [...$('lanes').children].forEach((e, k) => e.classList.toggle('me', k == R.pend)); if (!R.done) put('bag', rub(tipNow())); fill('hp', R.hp / 100); $('cond').classList.toggle('bad', R.hp < 40); boostUI(); if (left > 0 && left < o.limit * .33) tip('speed', 'Чаевые тают. Чем быстрее доставишь, тем их больше');
  day.bars('h'); put('ht', day.hm()); const foe = !!R.foe; if (seenUI.foe !== foe) $('bN').hidden = !(seenUI.foe = foe);
  $('iceDanger').hidden = !R.iceWarn;
  if (tipT > 0 && (tipT -= dt) <= 0) $('tip').classList.remove('on');
  // предупреждения о машинах за краем экрана
  let w = 0; const i = Math.floor(R.s / SEG), c = chunks.get(i), u = R.s - i * SEG;
  if (c && u > 2 && u < BLOCK + 5) for (const L of c.lanes) { if (L.ped || w > 2 || L.u < u - 1) continue; let best = null, bd = 13; for (const m of L.list) { const [sx, sy] = screen(m.x + m.hl * L.dir, 1, -(i * SEG + L.u)), out = L.dir > 0 ? sx < 0 : sx > innerWidth, d = (R.x - m.x) * L.dir; if (out && d > 0 && d < 22 && d - 8 < bd) { bd = d - 8; best = sy; } } if (best !== null) { const e = warns[w++]; e.hidden = false; e.style.left = (L.dir > 0 ? 26 : innerWidth - 26) + 'px'; e.style.top = best + 'px'; } }
  for (; w < 3; w++) warns[w].hidden = true;
  // ниндзя: знак над головой перед толчком, а пока он догоняет сзади, знак у нижнего края
  const nj = R.done ? null : R.npc.find(n => n.nj && (n.st == 'aim' || n.st == 'ride' && n.k == R.street && n.s < R.s && R.s - n.s < 16)); njW.hidden = !nj;
  if (nj) { const [x, y] = screen(nj.x, 2.6, -nj.s), b = innerHeight - (innerWidth < innerHeight ? 172 : 40), hit = nj.st == 'aim'; njW.classList.toggle('hit', hit); njW.style.left = clamp(x, 28, innerWidth - 28) + 'px'; njW.style.top = Math.min(y - (hit ? 20 : 0), b) + 'px'; njW.style.transform = 'scale(' + (hit ? 1 + Math.abs(Math.sin(nj.t * 13)) * .3 : .85) + ')'; if (!hit && y < innerHeight - 6) njW.hidden = true; }
}
function camera(dt, snap) {
  const k = snap ? 1 : Math.min(1, dt * 4); R.camX += (R.x * (viewW > 40 ? .3 : .42) - R.camX) * k; const ahead = viewH * (portrait ? .13 : .24), sh = R.shake * .5, tx = R.camX + (Math.random() - .5) * sh, tz = -(R.s + ahead) + (Math.random() - .5) * sh;
  const tilt = R.still ? .78 : TILT;
  cam.position.set(tx, Math.cos(tilt) * camD, tz + Math.sin(tilt) * camD); cam.lookAt(tx, 0, tz); cam.updateMatrixWorld();
  const d = Lt.dir, q = 1.5, gx = Math.round(tx / q) * q, gz = Math.round((tz - 2) / q) * q; sun.target.position.set(gx, 0, gz); sun.position.set(gx + d[0] * 50, d[1] * 50, gz + d[2] * 50);
}
let clock = 0;
function tick(dt) {
  clock += dt; const n = Math.ceil(dt / .02); for (let k = 0; k < n; k++) update(dt / n);
  if (mode == 'ride' && !R.bot && !R.done && R.t - (save.trip?.t || 0) >= 5) checkpoint();
  syncChunks(); if (mode == 'ride') daylight(); camera(dt);
  for (let i = parts.length; i--;) { const p = parts[i]; p.l -= dt; if (p.l <= 0) { scene.remove(p.m); parts.splice(i, 1); continue; } p.v[1] -= 14 * dt; p.m.position.x += p.v[0] * dt; p.m.position.y = Math.max(.12, p.m.position.y + p.v[1] * dt); p.m.position.z += p.v[2] * dt; p.m.rotation.x += dt * 7; p.m.rotation.y += dt * 5; p.m.scale.setScalar(Math.min(1, p.l * 2.5)); }
  mark.userData.pin.position.y = .7 + Math.abs(Math.sin(clock * 3)) * .9; mark.children[0].scale.setScalar(1 + Math.sin(clock * 5) * .07); hintMat.opacity = .72 + Math.sin(clock * 9) * .22;
  if (R.cust) { R.cust.position.y = .1 + Math.abs(Math.sin(clock * (R.done ? 9 : 4))) * (R.done ? .5 : .16); }
  if (snow.visible) { snow.position.set(R.camX, 0, -R.s); const a = snow.geometry.attributes.position, A = a.array; for (let i = 0; i < A.length; i += 3) { A[i + 1] -= dt * (3 + i % 5 * .4) * snow.userData.v; A[i] += Math.sin(clock + i) * dt / snow.userData.v; A[i + 2] += dt * R.speed * .9; if (A[i + 1] < 0) A[i + 1] = 26; if (A[i + 2] > 40) A[i + 2] -= 80; } a.needsUpdate = true; }
  if (rain.visible) { rain.position.set(R.camX, 0, -R.s); const a = rain.geometry.attributes.position, A = a.array; for (let i = 0; i < A.length; i += 6) { let y = A[i + 1] - dt * 34, z = A[i + 2] + dt * R.speed * .9; if (y < 0) { y += 30; A[i] = Math.random() * 80 - 40; A[i + 3] = A[i] + .12; } if (z > 40) z -= 80; A[i + 1] = y; A[i + 4] = y + 1.9; A[i + 2] = A[i + 5] = z; } a.needsUpdate = true; }
  for (const b of birds) { const d = b.userData, n = d.i; let vx = 5, vz = -1;
    if (R.still) { const a = clock * .42 + n * .16, r = viewW * .36 + 2 + n % 3 * 1.3, cz = -(R.s + viewH * .3) + Math.sin(clock * .09) * viewH * .16; b.position.set(R.camX + Math.cos(a) * r, 12 + Math.sin(a * 1.7 + n) * 1.2, cz + Math.sin(a) * viewH * .2 + n % 2 * 1.4); vx = -Math.sin(a) * r; vz = Math.cos(a) * viewH * .2; }
    else { const t = (clock * 5 + n * 1.5) % 120; b.position.set(-45 + t + n % 2 * 1.5, 11 + n * .4, -R.s - 14 - t * .2 + (n - 2) * 2.2); }
    b.rotation.y = Math.atan2(-vx, -vz); d.flap(clock * 13 + n * 1.7); }
}
let last = 0, nf = 0;
function draw() { Style.gray(mode == 'ride' || mode == 'base' ? day.gray() : 0); if (nf % LV[lvl][3] == 0) ren.shadowMap.needsUpdate = true; nf++; if (Story.on) Story.render(); else Style.render(ren, scene, cam, 8, viewH); }
function frame(now) {
  requestAnimationFrame(frame);
  if (window.__manual || document.hidden || $('syncDialog').open) { last = now; return; }
  const raw = (now - last) / 1000; last = now;
  // Медленный кадр делим на короткие шаги. После долгого зависания не догоняем целую смену.
  const dt = clamp(raw, 0, .5);
  if (mode == 'story') { Comic.tick(dt); return; }
  if (Story.on) {
    for (let left = dt; left > 1e-8 && Story.on; left -= .05) {
      const step = Math.min(left, .05);
      World.uTime.value += step;
      if (mode == 'base') day.tick(step);
      if (Story.on) Story.tick(step);
    }
  } else {
    if (!paused && dt > 0) { tick(dt); if (mode == 'ride') hud(dt); }
    World.uTime.value = clock;
  }
  draw(); if (raw > 0 && raw < .3 && !document.hidden) Tune.add(raw * 1000);
}
// Держим 60 кадров: если устройство не успевает, снижаем качество по ступенькам, если есть запас, пробуем поднять.
const Tune = {
  t: [], skip: 20, prev: 0, useless: 0, from: 0, lock: false, probe: false, calm: 0, ms: 16.7, show: /[?&]fps/.test(location.search),
  set(l) { lvl = l; resize(); this.skip = 12; this.t = []; this.calm = 0; try { localStorage.setItem(KEY + '-q', JSON.stringify({ l, b: bad })); } catch (e) {} },
  down(k) { let l = lvl; while (k-- > 0 && l < LV.length - 1) { l++; while (l < LV.length - 1 && same(l, l - 1)) l++; } return l; },
  add(ms) {
    if (this.skip > 0) { this.skip--; return; } this.t.push(ms); if (this.t.length < 48) return;
    const a = this.t.sort((x, y) => x - y).slice(0, 45), m = a.reduce((x, y) => x + y) / a.length; this.t = []; this.ms = m; if (this.show) this.label();
    if (this.probe) { this.probe = false; if (m > 18.2) { bad = lvl; this.set(this.from); return; } this.set(lvl); return; } // проба выше не удалась
    if (m > 18.2) {
      this.calm = 0; if (this.lock) return;
      if (this.prev) { if (m > this.prev * .93) this.useless++; else this.useless = 0; } else { this.from = lvl; this.useless = 0; }
      if (this.useless > 1) { this.lock = true; bad = this.from - 1; this.set(this.from); return; } // дело не в картинке: возвращаем качество
      const l = this.down(m > 50 ? 3 : m > 28 ? 2 : 1); this.prev = m; if (l != lvl) { bad = Math.max(bad, lvl); this.set(l); } else this.lock = true;
    } else {
      this.prev = 0; if (mode != 'menu' || ++this.calm < 3 || !lvl) return; let l = lvl - 1; while (l > 0 && same(l, lvl)) l--; if (l > bad && !same(l, lvl)) { this.from = lvl; this.probe = true; this.set(l); }
    }
  },
  label() { if (!this.el) { this.el = document.createElement('div'); this.el.id = 'fps'; document.body.append(this.el); const g = ren.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); this.gpu = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)).slice(0, 90); } this.el.textContent = `${Math.round(1000 / this.ms)} кадров, качество ${LV.length - lvl} из ${LV.length}, ${cv.width}×${cv.height}. ${this.gpu}`; }
};
addEventListener('resize', () => { Tune.lock = false; Tune.prev = 0; Tune.skip = 20; Tune.t = []; });
window.__game = { hurt, spawnNpc, scr: (...a) => screen(...a), playStory, day, offer, Cloud, rebuild() { dropChunks(); R.warm = 0; syncChunks(); }, start, tick, hud, go, attract, render: () => { ren.shadowMap.needsUpdate = true; Style.render(ren, scene, cam, 8, viewH); }, set level(l) { Tune.set(l); }, get level() { return lvl; }, Tune, get R() { return R; }, chunks, crit: i => chunks.get(i)?.crit[0], get save() { return save; }, get mode() { return mode; }, info: ren.info, turn };
const unload = () => { $('load').style.opacity = 0; $('load').style.pointerEvents = 'none'; setTimeout(() => $('load')?.remove(), 450); };
const boot = async () => { let room; Story.init({ ren, sky: () => (room ||= sky(World.light(.2))).texture }); resize(); makeTasks(); attract(); camera(0, true); soundUI(); go('title'); ren.render(scene, cam); requestAnimationFrame(t => { last = t; frame(t); }); setTimeout(() => Base.load(), 2000); // база тяжёлая, качаем её заранее
 
  $('title').inert = true;
  if (self.claude?.use) {
    if (Account.me) { Account.out(); read(); }
    await Cloud.init();
  }
  if (Cloud.claude) { dress(); go('title'); }
  else if (!Account.me) { $('title').inert = false; loginUI(); go('login'); return unload(); }
  else if (Account.cloud) {
    save.nick = Account.me.name;
    await Cloud.connect(Account.cloud);
    makeTasks(); dress(); go('title');
  }
  $('title').inert = false;
  if (resumeTrip() || save.film) unload(); else { $('begin').hidden = false; $('begin').focus({ preventScroll: true }); } // первый запуск: нажатие включает звук, и сразу идёт мультик
};
Promise.race([document.fonts ? document.fonts.load('800 20px Rubik', 'Пр') : 0, new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(boot);
})();
