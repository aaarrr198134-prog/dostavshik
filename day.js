// День курьера: часы смены, база, телефон с заказами, самочувствие, вечер.
const Day = g => {
  const { $, rub, mmss, clamp, pick, esc } = g, LEN = 600, D = () => g.save.d; // смена длится 600 секунд, это время с 9:00 до 21:00
  // Календарь: в году 20 дней, по 5 на каждое время года. Начинаем осенью, как в комиксе. k: приставка темы города, wet: как часто идёт дождь
  const SEASON = 5, SEAS = [
    { k: 'a', n: 'Осень', g: 'осени', wet: .42, hi: 'Наступила осень. Дожди будут чаще' }, { k: 'w', n: 'Зима', g: 'зимы', wet: 0, hi: 'Наступила зима. На лужах лёд, тёплая одежда бережёт силы' },
    { k: 's', n: 'Весна', g: 'весны', wet: .32, hi: 'Пришла весна. Снег растаял, деревья цветут' }, { k: '', n: 'Лето', g: 'лета', wet: .2, hi: 'Наступило лето. Сухо и тепло' }], YEAR = SEASON * SEAS.length;
  const cal = (n = D().n) => ({ y: Math.floor((n - 1) / YEAR) + 1, s: SEAS[Math.floor((n - 1) % YEAR / SEASON)], d: (n - 1) % SEASON + 1 }), date = () => { const c = cal(); return `${c.d} день ${c.s.g}, год ${c.y}`; };
  const MAX = () => 100 + D().form, svg = d => `<svg class="i" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  const hm = (c = D().clock) => { const m = 540 + Math.floor(Math.min(LEN, c) * 1.2 / 5) * 5; return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
  // sta: стамина, psy: психологическое здоровье, min: сколько минут смены занимает, t: сколько секунд это видно на экране
  const FOOD = [
    { k: 'coffee', n: 'Кофе', c: 40, sta: 12, min: 10, t: 3 }, { k: 'choco', n: 'Шоколадка', c: 50, sta: 6, psy: 9, min: 5, t: 2.5 },
    { k: 'sand', n: 'Бутерброд', c: 90, sta: 30, psy: 2, min: 20, t: 5 }, { k: 'lunch', n: 'Горячий обед', c: 180, sta: 55, psy: 9, min: 40, t: 8 }
  ];
  const DEEDS = [
    { k: 'box', n: 'Разобрать коробки', d: 'Диспетчер подкинет немного денег', psy: 8, sta: -4, m: 40, min: 25, t: 11 }, { k: 'sweep', n: 'Подмести базу', d: 'Чисто вокруг, легче на душе', psy: 9, sta: -2, min: 20, t: 10 },
    { k: 'cat', n: 'Покормить кошку', d: 'Она живёт на базе и всех знает', psy: 11, min: 10, t: 7 }, { k: 'call', n: 'Позвонить маме', d: 'Давно собирался', psy: 13, min: 15, t: 9 }, { k: 'talk', n: 'Поболтать с Аней', d: 'Новости города из первых рук', psy: 10, min: 15, t: 9 }
  ];
  const EVE = [
    { k: 'gym', n: 'Спортзал', c: 200, psy: 10, form: 3, up: 'Сила', d: 'Плечи станут шире', i: 'M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10' }, { k: 'pool', n: 'Бассейн', c: 150, psy: 18, next: 15, up: 'Выносливость', d: 'Завтра сил больше обычного', i: 'M2 17q3-3 5 0t5 0 5 0 5 0M6 13l5-4 5 4M17 7.5v.1M11 9L8 6' },
    { k: 'console', n: 'Приставка', c: 0, psy: 25, next: -10, d: 'Засидишься, завтра сил чуть меньше', i: 'M7 8h10a5 5 0 0 1 4 8c-2 2-4-2-5-2H8c-1 0-3 4-5 2a5 5 0 0 1 4-8M8 10v3M6.5 11.5h3M16 11v.1' }, { k: 'bar', n: 'Бар с друзьями', c: 300, psy: 45, next: -25, d: 'Лучший отдых, но утро будет тяжёлым', i: 'M6 7h10v13H6zM16 10h3v6h-3M9 11v5M13 11v5M6 7c0-4 10-4 10 0' }
  ];
  let inbox = [], act = null, view = null, tab = 'in', wait = 4, uid = 0, note = '', noteT = 0, sec = -1, cool = {}, endT = 0, bored = 0; // bored: сколько курьер сидит без дела
  // Потолок: утром выше, к вечеру усталость копится и полностью восстановиться нельзя. bon: как прошёл прошлый вечер
  const full = k => k == 'sta' ? MAX() : 100, top = k => { const d = D(), c = Math.min(1, d.clock / LEN); return Math.round(k == 'sta' ? clamp(MAX() * (.92 - .27 * c) + (d.bon || 0) * .4, 25, MAX() - 3) : 92 - 24 * c); };
  const add = (k, v) => { const d = D(); d[k] = clamp(d[k] + v, 0, v > 0 ? Math.max(top(k), d[k]) : full(k)); };
  const lim = k => Math.max(top(k), Math.round(D()[k])); // предел для надписей
  const age = dt => { add('sta', -.035 * dt); add('psy', -.028 * dt); }; // силы и настроение убывают сами по себе
  const eff = o => [o.sta && `стамина ${o.sta > 0 ? '+' : '−'}${Math.abs(o.sta)}`, o.psy && `психика +${o.psy}`, o.m && `+${o.m} ₽`].filter(Boolean).join(', ');
  const over = () => D().clock >= LEN, say = (t, s = 4) => { note = t; noteT = s; };
  const held = () => ['shop', 'goal', 'pau', 'rules', 'eve', 'how', 'pick'].some(id => !$(id).hidden);

  const met = () => g.save.story.includes('new'); // Аня бывает на базе с первого дня, но заговорить с ней герой решится, когда придёт в форму
  let pal = Math.random() < .5, palT = 0; // Аня то на базе, то на заказах: palT отмечает по часам смены, когда это изменится
  const palIn = () => !!pal && !D().eve, turnPal = () => { pal = !pal; palT = D().clock + (pal ? 40 + Math.random() * 45 : 55 + Math.random() * 80); };
  function anya(quiet) { if (act?.k == 'talk') return; if (palT > D().clock + 140) palT = 0; let f = 0; while (D().clock >= palT && f++ < 9) { const at = palT; turnPal(); if (at) palT += at - D().clock; } if (f && !quiet && palIn() && noteT <= 0 && !act) say(met() ? 'Аня заехала на базу' : 'Та самая девушка с электросамоката заехала на базу', 3); }

  // ---------- база ----------
  const state = () => ({ act: act?.k || 'wait', k: act ? act.p : 0, clock: D().clock / LEN, news: inbox.length, fat: 1 - g.fit(), str: g.might(), look: g.look(), top: g.look().top, hp: g.save.hp, bike: g.save.bike, psy: D().psy, anya: palIn() });
  function enter(morning) {
    act = null; view = null; inbox = []; bored = 0; wait = morning ? 4 : 3 + Math.random() * 3; tab = 'in'; endT = 0; note = ''; if (D().eve) return evening(); if (D().burn || D().psy <= 0) return evening(true); if (over()) return evening();
    if (D().meal) {
      const f = FOOD.find(x => x.k == D().meal.id);
      if (f) act = { ...f, k: 'eat', food: 1, id: f.k, p: D().meal.p };
    }
    if (morning) { pal = Math.random() < .5; palT = 0; } anya(true); g.mode = 'base'; $('splat').classList.remove('on'); if (!Story.on) Story.live(Story.hub(state)); g.go('base'); const c = cal(); if (morning) say(c.d > 1 ? `Доброе утро! ${date()}` : c.s == SEAS[0] ? `Начался ${c.y}-й год. ${c.s.hi}` : c.s.hi, 6); ui(true);
    if (!g.save.seen.day) { g.save.seen.day = 1; $('rules').hidden = false; }
  }
  // Деньги резервируем при покупке. При остановке оплачена только съеденная часть.
  function stopAct() {
    if (!act) return;
    if (act.food) {
      const refund = act.c - Math.ceil(act.c * act.p - 1e-8);
      g.save.money += refund; g.save.st.spent -= refund;
      delete D().meal;
    }
    const changed = act.k != 'rest';
    act = null; if (changed) g.store(); ui(true);
  }
  function give(q) { if (act.fix) { const to = Math.min(act.fix, Math.floor((act.p + q + .001) * act.fix)), n = Math.min(to - act.did, Math.floor(g.save.money / 2)); if (n > 0) { act.did += n; g.save.money -= n * 2; g.save.st.spent += n * 2; g.save.hp = Math.min(100, Math.round(g.save.hp) + n); } } if (act.sta) add('sta', act.sta * q); if (act.psy) add('psy', act.psy * q); }
  function begin(o, k, food) { stopAct(); noteT = 0; act = { ...o, k, food, p: 0 }; ui(true); }
  function tick(dt) {
    if (held()) return; const d = D(), real = dt;
    if (d.psy <= 0) return evening(true);
    const scale = act?.min ? Math.max(1, act.min / 1.2 / act.t) : 1;
    dt = Math.min(LEN - d.clock, dt * scale); // за едой, делами и ремонтом часы бегут быстрее
    d.clock = Math.min(LEN, d.clock + dt); age(dt); if (act) bored = 0; else { /* без дела настроение падает в три с лишним раза быстрее */ bored += real; add('psy', -.075 * dt); } for (const k in cool) cool[k] -= dt; if (noteT > 0) noteT -= real; anya();
    if (act?.k == 'rest') { add('sta', 1.5 * dt); add('psy', .15 * dt); if (d.sta >= top('sta') - .1) { stopAct(); say('Отдых больше не поможет: усталость копится до вечера'); } }
    else if (act) { const q = Math.min(1 - act.p, dt / scale / act.t); give(q); act.p += q;
      if (act.food) d.meal = { id: act.id, p: act.p };
      if (act.p >= .999999) { const a = act; act = null; if (a.food) delete d.meal; if (a.m) { g.save.money += a.m; d.m += a.m; } if (a.fix) { say(`Готово: ${g.rideName()} цел на ${Math.round(g.save.hp)}%`); Sound.buy(); } else if (!a.food) { cool[a.k] = 110; if (a.k == 'talk') { g.save.st.talk++; g.dress(); } say(`${a.n}: готово. ${cap(eff(a))}`); } else say(`Вкусно! ${cap(eff(a))}`); Sound.coin(2); g.store(); } }
    if (d.psy <= 0) return evening(true);
    if (d.clock >= LEN) { if (!endT) { if (act) stopAct(); inbox = []; view = null; $('phone').hidden = true; say('21:00. Смена закончилась', 9); Sound.bell(); } if ((endT += real) > 2) evening(); }
    else { for (const m of [...inbox]) if ((m.t -= dt) <= 0) { inbox.splice(inbox.indexOf(m), 1); if (view == m) view = null; say(`Заказ «${m.o.who}» забрал другой курьер`); draw(); } if (inbox.length < 3 && (wait -= dt) <= 0) arrive(); }
    ui();
  }
  const cap = s => s[0].toUpperCase() + s.slice(1);
  function arrive() {
    const busy = inbox.map(m => m.o.who), have = inbox.map(m => m.kind), kind = pick([0, 1, 2].filter(k => !have.includes(k))), life = 45 + Math.random() * 25; wait = 8 + Math.random() * 9;
    inbox.push({ id: ++uid, kind, o: g.offer(kind, busy, theme()), t: life, life }); Sound.ring(); try { navigator.vibrate?.([110, 70, 110]); } catch (e) {} if (!$('phone').hidden) draw(); $('call').classList.remove('ring'); void $('call').offsetWidth; $('call').classList.add('ring');
  }
  const snowy = () => cal().s.k == 'w', dress = d => d + (cal().s.k && d != 'winter' ? '-' + cal().s.k : ''); // тот же район осенью, зимой и весной выглядит иначе
  const theme = () => dress(pick(D().clock / LEN > .8 ? ['night', 'night', 'old', 'sunset'] : snowy() ? ['winter', 'old', 'sunset'] : ['old', 'sunset', 'island'])); // район заказа; свет зависит от часов, а не от района
  const district = n => dress(D().clock / LEN > .84 || D().eve ? 'night' : snowy() ? ['winter', 'old', 'sunset'][n % 3] : ['old', 'sunset', 'island'][n % 3]);
  const dusk = () => { const c = D().clock / LEN, k = Math.max(0, Math.min(1, (c - .6) / .2)), n = Math.max(0, Math.min(1, (c - .78) / .1)); return `<rect width="120" height="84" fill="#ff8a4a" opacity="${(.32 * k * (1 - n)).toFixed(2)}"/><rect width="120" height="84" fill="#141a4a" opacity="${(.58 * n).toFixed(2)}"/>`; }; // на картинке заказа тоже видно время
  const status = () => noteT > 0 ? note : act ? act.k == 'rest' ? g.nick() + ' отдыхает на диване' : act.food ? `${act.n}: ${g.nick()} ест` : act.n : g.ready() ? 'Копилка полная! Аня ждёт поездку на море' : inbox.length ? 'Пришёл заказ. Открой телефон' : D().sta < 30 ? 'Сил мало. Поешь или отдохни' : D().psy < 30 ? 'На душе тяжело. Помогут отдых и полезные дела' : bored > 9 ? 'Без дела скучно, психика падает быстрее' : 'Ждём новый заказ';
  const canTake = () => D().sta >= 8 && D().psy > 0 && !D().burn && !over();
  function ui(force) {
    const d = D(), s = Math.floor(d.clock); g.put('bd', 'День ' + d.n); g.put('bse', `${cal().s.n}, год ${cal().y}`); g.put('bt', hm()); g.fill('bp', d.clock / LEN); g.put('bm', rub(g.save.money)); g.put('bs', status()); bars('b'); const work = act && act.k != 'rest'; $('ba').parentNode.hidden = !work; if (work) g.fill('ba', act.p); const n = String(inbox.length || ''); g.put('bn', n); $('bn').hidden = !n; $('brest').classList.toggle('on', act?.k == 'rest');
    if (view && tab == 'in' && !$('phone').hidden) {
      const yes = $('pc').querySelector('[data-pyes]');
      if (yes && yes.disabled === canTake()) { yes.disabled = !canTake(); $('weak').hidden = !yes.disabled; }
    }
    if (s != sec || force) { sec = s; if (!$('phone').hidden) { $('pt').textContent = hm(); if (force) draw(); else for (const m of inbox) { const e = document.querySelector(`[data-left="${m.id}"]`); if (e) e.textContent = mmss(m.t); } } }
  }
  function bars(p) { const d = D(); g.fill(p + 'sta', Math.min(1, d.sta / MAX())); g.fill(p + 'psy', d.psy / 100); for (const k of ['sta', 'psy']) { const e = $(p + k).parentNode, c = Math.round(top(k) / full(k) * 100) + '%'; if (e.dataset.c != c) { e.dataset.c = c; e.style.setProperty('--cap', c); } e.classList.toggle('bad', d[k] < 30); } if (p == 'b') { g.put('bstan', Math.round(d.sta) + ' / ' + lim('sta')); g.put('bpsyn', Math.round(d.psy) + ' / ' + lim('psy')); } }

  // ---------- телефон ----------
  function phone(open) { $('phone').hidden = !open; if (open) { document.querySelector('[data-pt=me]').textContent = g.nick(); tab = 'in'; view = null; $('pt').textContent = hm(); draw(); } }
  function draw() {
    document.querySelectorAll('[data-pt]').forEach(e => e.setAttribute('aria-pressed', e.dataset.pt == tab)); let h = ''; const T0 = World.THEMES, d = D();
    if (tab == 'in' && view) { const o = view.o, weak = !canTake();
      h = `<button class="link pb" data-pv="0">Все заказы</button><div class="ppic"><svg viewBox="0 0 120 72" preserveAspectRatio="xMidYMid slice">${g.scn(o.theme)}${dusk()}</svg><span>${o.kind}</span>${o.rain ? '<span class="wet">Дождь</span>' : ''}</div><h3>${o.who}</h3><p>Везём: ${o.what}.</p><dl><dt>Куда</dt><dd>${g.addr(o)}</dd><dt>Район</dt><dd>${T0[o.theme].name}</dd><dt>Ехать</dt><dd>${o.n * 45} м</dd><dt>Довезти за</dt><dd>${mmss(o.limit)}</dd><dt>Оплата</dt><dd>${rub(o.pay)}</dd><dt>Чаевые</dt><dd class="t">до ${rub(o.tip)}</dd></dl><p id="weak" class="warnp" ${weak ? '' : 'hidden'}>Нет сил ехать. Поешь или отдохни на диване.</p><div class="pact"><button class="buy" data-pno="${view.id}">Отказаться</button><button class="buy y" data-pyes="${view.id}" ${weak ? 'disabled' : ''}>Принять</button></div><p class="pleft">Ответить за <b data-left="${view.id}">${mmss(view.t)}</b></p>`; }
    else if (tab == 'in') h = inbox.length ? inbox.map(m => `<button class="msg" data-pv="${m.id}"><span class="dot ${m.seen ? '' : 'new'}"></span><span><b>Новый заказ: ${m.o.who}</b><small>${m.o.kind}, ${m.o.n * 45} м${m.o.rain ? ', дождь' : ''}</small></span><span class="pr"><b>${rub(m.o.pay)}</b><small data-left="${m.id}">${mmss(m.t)}</small></span></button>`).join('') : `<div class="none">${svg('M4 13h4l2 3h4l2-3h4M4 13l3-8h10l3 8v6H4z')}<p>Пока тихо. Новый заказ придёт с минуты на минуту.</p></div>`;
    else if (tab == 'task') h = '<p>За выполненное задание починят транспорт бесплатно.</p>' + g.tasks();
    else h = `<div class="vit"><span>Стамина</span><b>${Math.round(d.sta)} из ${lim('sta')}</b><div class="bar" style="--cap:${top('sta') / MAX() * 100}%"><i style="transform:scaleX(${Math.min(1, d.sta / MAX())})"></i></div><p>Тратится в дороге, на рывках быстрее. Мало стамины: ход медленнее, рывок копится дольше, а на душе тяжелее.</p></div><div class="vit"><span>Психологическое здоровье</span><b>${Math.round(d.psy)} из ${lim('psy')}</b><div class="bar psy" style="--cap:${top('psy')}%"><i style="transform:scaleX(${d.psy / 100})"></i></div><p>Падает от столкновений, опозданий и усталости. Ниже 30 чаевые меньше на треть, а на нуле ${esc(g.nick())} уходит домой.</p></div><p>Обе шкалы убывают весь день, а без дела психика падает быстрее. Заштрихованное уже не восстановить: усталость копится до вечера, её снимает только сон.</p><dl><dt>Заказов сегодня</dt><dd>${d.o}</dd><dt>Вовремя</dt><dd>${d.ok}</dd><dt>Заработано сегодня</dt><dd>${rub(d.m)}</dd></dl>`;
    $('pc').innerHTML = h; $('pc').scrollTop = 0;
  }
  function menu(kind) { // еда или полезные дела
    $('pick').hidden = false; $('kh').textContent = kind == 'food' ? 'Поесть' : 'Полезное дело'; $('kc').textContent = rub(g.save.money);
    $('kl').innerHTML = kind == 'food' ? FOOD.map(f => `<button data-food="${f.k}" ${g.save.money < f.c ? 'disabled' : ''}><span>${f.n}<small>${cap(eff(f))}</small></span><b>${rub(f.c)}<small>${f.min} мин</small></b></button>`).join('') + '<p class="note">Если прервёшь еду, деньги за оставшуюся часть вернутся.</p>' : DEEDS.map(f => { const shy = f.k == 'talk' && !met(), away = f.k == 'talk' && !palIn(), c = cool[f.k] > 0 || away || shy; return `<button data-deed="${f.k}" ${c ? 'disabled' : ''}><span>${shy ? 'Заговорить с той девушкой' : f.n}<small>${shy ? 'Пока стесняется. Сначала Ноги и Выносливость до 5 уровня' : away ? 'Сейчас она на заказе, загляни попозже' : c ? 'Уже сделано, загляни попозже' : f.d}</small></span><b>${c ? '' : cap(eff(f)).replace(/, /g, '<br>') + `<small>${f.min} мин</small>`}</b></button>`; }).join('');
  }

  // ---------- вечер ----------
  function evening(burn) {
    const d = D(); if (act) stopAct(); $('phone').hidden = $('pick').hidden = true; if (burn) d.burn = 1; d.eve = 1; g.mode = 'base'; if (!Story.on) Story.live(Story.hub(state)); g.store(); g.go('eve');
  }
  function drawEvening() {
    const d = D(), s = g.save;
    $('eh').textContent = d.burn ? g.nick() + ' выгорел' : `День ${d.n} закончен`; $('ese').textContent = date(); $('ep').textContent = d.burn ? 'Сил радоваться не осталось, и он ушёл со смены раньше. Вечером надо отдохнуть как следует.' : 'Смена закончилась в 21:00.';
    $('es').innerHTML = [[d.o, 'заказов'], [d.ok, 'вовремя'], [rub(d.m), 'заработано'], [Math.round(d.psy), 'психика']].map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('');
    $('el').innerHTML = EVE.map(e => { const no = s.money < e.c; return `<button data-eve="${e.k}" ${no ? 'disabled' : ''}>${svg(e.i)}<span>${e.n}<small>${e.d}</small><small class="ef">Психика +${e.psy}${e.up ? `, растёт ${e.up}` : ''}${e.form && d.form < 30 ? `, предел стамины +${e.form}` : ''}${e.next ? `, стамина утром ${e.next > 0 ? '+' : '−'}${Math.abs(e.next)}` : ''}</small></span><b>${e.c ? rub(e.c) : 'Бесплатно'}</b></button>`; }).join('');
  }
  function rest(k) {
    const e = EVE.find(x => x.k == k), d = D(), s = g.save; if (!e || !d.eve || s.money < e.c) return; s.money -= e.c; s.st.spent += e.c; if (k in s.st) s.st[k]++; Sound.buy(); // спортзал и бассейн растят навыки
    d.form = Math.min(30, d.form + (e.form || 0)); d.psy = d.psy + e.psy + 5; const slept = Math.round(MAX() - 30 + Math.min(30, d.sta * .5)); d.n++; d.clock = d.o = d.m = d.ok = d.eve = d.burn = 0; d.bon = e.next || 0; d.sta = Math.min(top('sta'), slept + d.bon); d.psy = Math.min(top('psy'), d.psy); cool = {}; g.dress(); g.store(); g.scene(k, () => enter(true));
  }

  // ---------- влияние на поездку ----------
  const api = {
    reset() { act = view = null; inbox = []; cool = {}; bored = palT = endT = noteT = 0; sec = -1; },
    LEN, hm, theme, district, cal, date, drawEvening, wet: () => cal().s.wet, enter, tick, bars, phone, get over() { return over(); }, get inbox() { return inbox; }, arrive,
    get left() { return LEN - D().clock; },
    spend(min) { const d = D(); d.clock = Math.min(LEN, d.clock + min / 1.2); age(min / 1.2); if (g.mode == 'base') ui(true); }, // время уходит сразу
    fix(n, min) { if (n > 0) begin({ n: `${g.nick()} чинит ${g.rideName()}`, fix: n, did: 0, min, t: 4 + min / 12 }, 'fix'); },
    pace: () => D().sta < 30 ? .74 + .26 * D().sta / 30 : 1, breath: () => D().sta < 30 ? .25 + .75 * D().sta / 30 : 1, daze: () => D().psy < 30 ? 1.5 : 1, tips: () => D().psy < 30 ? .65 : 1, gray: () => D().psy < 30 ? .65 * (1 - D().psy / 30) : 0, get tired() { return D().sta <= 0; },
    tire(v) { if (g.mode == 'ride') add('sta', -v); }, // падение отнимает силы
    mind(v) { const was = D().psy; add('psy', v); if (g.mode == 'ride' && D().psy <= 0) D().burn = 1; return was > 0 && D().psy <= 0; },
    ride(dt, fast, boost, carry) { // время и силы в дороге; true, когда смена только что закончилась
      const d = D(), was = d.clock; d.clock = Math.min(LEN, d.clock + dt); add('psy', -.028 * dt); if (fast) { const b = g.save.bike; add('sta', -dt * (.28 + (boost ? 1.5 : 0) + (carry ? 1.1 : 0)) * (b == 'old' ? 1.15 : b == 'e' ? .6 : 1) * (1 - g.save.hero.stam * .05) * (1 - g.gear().sta) * (snowy() || d.clock > LEN * .75 ? 1 - g.gear().warm : 1)); } if (fast && d.sta < 15) add('psy', -.12 * dt); if (d.psy <= 0) d.burn = 1; return was < LEN && d.clock >= LEN;
    },
    done(ok, clean, rain) { const d = D(); d.o++; d.ok += +ok; add('psy', (ok ? 3 : -7) + (clean ? 2 : 0) - 4 - (rain ? 2 : 0) - g.gear().torn * 2); if (d.psy <= 0) d.burn = 1; },
    click(b) { // нажатия на базе; true, если кнопка наша
      const s = b.dataset; if (b.id == 'call') phone(true); else if (b.id == 'px') phone(false); else if (s.pt) { tab = s.pt; view = null; draw(); }
      else if (s.pv) { view = inbox.find(m => m.id == s.pv) || null; if (view) view.seen = 1; draw(); } else if (s.pno) { inbox = inbox.filter(m => m.id != s.pno); view = null; draw(); }
      else if (s.pyes) { const m = inbox.find(x => x.id == s.pyes); if (!m || !canTake()) return true; stopAct(); $('phone').hidden = true; g.take(m.o); }
      else if (b.id == 'beat') menu('food'); else if (b.id == 'bdeed') menu('deed'); else if (b.id == 'kx') $('pick').hidden = true; else if (b.id == 'brest') act?.k == 'rest' ? stopAct() : begin({ n: 'Отдых', t: 1 }, 'rest');
      else if (s.food) { const f = FOOD.find(x => x.k == s.food); if (g.save.money < f.c) return true; g.save.money -= f.c; g.save.st.spent += f.c; $('pick').hidden = true; begin({ ...f, id: f.k }, 'eat', 1); D().meal = { id: f.k, p: 0 }; Sound.buy(); g.store(); }
      else if (s.deed) { $('pick').hidden = true; if (!(cool[s.deed] > 0) && (s.deed != 'talk' || met() && palIn())) begin(DEEDS.find(x => x.k == s.deed), s.deed); } else if (s.eve) rest(s.eve); else if (b.id == 'ruleok') $('rules').hidden = true; else return false; return true;
    }
  };
  return api;
};
