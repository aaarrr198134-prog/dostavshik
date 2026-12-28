// Главная цель: копилка на мотоцикл. Открытка с поездкой на море раскрашивается по кусочку за каждый 1% суммы.
const Goal = g => {
  const { $, rub, clamp } = g, N = 100, PSY = 8, SHARES = [10, 20, 30, 50], G = () => g.save.goal, W = 60, H = 40;
  const cell = i => [(i % 10) * W, Math.floor(i / 10) * H], near = i => { const [x, y] = cell(i); return Math.max(0, 1 - Math.hypot(x + 30 - 300, (y + 20 - 95) * 1.3) / 190); };
  const ORDER = [...Array(N).keys()].map(i => [i, Math.abs(Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1 + near(i) * 1.7]).sort((a, b) => a[1] - b[1]).map(q => q[0]); // лица открываются последними
  const tiles = () => Math.min(N, Math.floor(G().s / G().need * N + 1e-6)), left = () => Math.max(0, G().need - G().s), full = () => left() <= 0;
  const ready = () => Comic.canSea(g.save);
  const jar = '<svg class="i" viewBox="0 0 24 24"><path d="M6 6h12M7 3h10v3a4 4 0 0 1 2 3v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a4 4 0 0 1 2-3zM5 13h14"/></svg>';
  const GRID = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `M${i * W} 0V400M0 ${i * H}H600`).join('');
  let shown = 0, news = 0;
  function put(sum) { // кладёт деньги и возвращает, сколько легло и сколько кусочков открылось
    const s = g.save, n = clamp(Math.floor(sum), 0, Math.min(s.money, left())), was = tiles(); if (n <= 0) return { n: 0, t: 0 };
    s.money -= n; G().s += n; const t = tiles() - was; if (t > 0) g.cheer(PSY * t); return { n, t };
  }
  function pic() {
    const t = tiles(), done = full(), art = Comic.art('coast').replace(/^<svg[^>]*>|<\/svg>$/g, '');
    const open = ORDER.slice(0, t), rect = (i, a = '') => { const [x, y] = cell(i); return `<rect x="${x}" y="${y}" width="${W}" height="${H}"${a}/>`; };
    return `<svg viewBox="0 0 600 400" stroke-linejoin="round" stroke-linecap="round" role="img" aria-label="${g.nick()} и Аня едут на мотоцикле вдоль моря. Открыто кусочков: ${t} из ${N}">` + (done ? art : `<g class="gray">${art}</g><rect width="600" height="400" fill="#fffaf0" opacity=".5"/><path d="${GRID}" fill="none" stroke="#241d3d" stroke-width="1.6" stroke-dasharray="2 8" opacity=".38"/>${t ? `<clipPath id="gclip">${open.map(i => rect(i)).join('')}</clipPath><g clip-path="url(#gclip)">${art}</g>` : ''}${open.slice(shown).map(i => rect(i, ' class="fresh" fill="#fff"')).join('')}`) + '</svg>';
  }
  function draw() {
    const o = G(), t = tiles(), done = full(), next = Math.ceil(o.need * (t + 1) / N - o.s), m = g.save.money, sums = [500, 1000, 5000];
    $('gpic').className = done ? 'full' : ''; $('gpic').innerHTML = pic(); shown = t; $('gj').innerHTML = Comic.jar(clamp(o.s / o.need * .97 + .03, .03, 1)) + '<i></i>'; g.fill('gb', o.s / o.need); $('gs').textContent = rub(o.s); $('gn').textContent = 'из ' + rub(o.need);
    $('gt').textContent = o.day ? `Мечта сбылась в день ${o.day}. ${g.nick()} и Аня ездили на море!` : done ? ready() ? 'Копилка полная. Аня уже собрала рюкзак!' : 'Копилка полная! Для поездки познакомься с Аней и пройди главу «Отпор».' : `Открыто ${t} из ${N}. До следующего кусочка ${rub(next)}`;
    $('gx').innerHTML = done ? !ready() ? '' : `<button class="big y" data-g="sea">${o.day ? 'Посмотреть ещё раз' : 'Поехать на море!'}</button>` : `<h3>Положить сейчас</h3><div class="gr">${sums.map(v => `<button class="buy" data-g="${v}" ${m < v ? 'disabled' : ''}>${rub(v)}</button>`).join('')}<button class="buy" data-g="all" ${m < 1 ? 'disabled' : ''}>Всё</button></div><h3>С каждого заказа</h3><div class="gr seg">${SHARES.map(v => `<button data-gs="${v}" aria-pressed="${o.share == v}">${v}%</button>`).join('')}</div><p class="note">За каждый новый кусочек картинки психика +${PSY}. Забрать деньги обратно нельзя.</p>`;
    document.querySelectorAll('.cash').forEach(e => e.textContent = rub(m)); ui();
  }
  const ui = () => { const o = G(), k = o.s / o.need; document.querySelectorAll('[data-goal]').forEach(e => { const [b, i] = e.querySelectorAll('b,.bar i'), w = o.day ? 'Мечта сбылась' : full() ? ready() ? 'Пора на море!' : 'Накоплено!' : e.dataset.goal == 's' ? Math.floor(k * 100) + '%' : `${rub(o.s)} из ${rub(o.need)}`; if (b.textContent != w) b.textContent = w; i.style.transform = `scaleX(${clamp(k, 0, 1)})`; e.classList.toggle('ready', ready() && !o.day); }); };
  return {
    jar, draw, ui, put, get full() { return full(); }, reset() { shown = tiles(); },
    pay(sum) { return full() ? { n: 0, t: 0 } : put(Math.round(sum * G().share / 100)); }, // доля с заказа
    click(b) {
      const s = b.dataset; if (s.gs) { G().share = +s.gs; g.store(); draw(); return true; } if (!s.g) return false; if (s.g == 'sea') { if (ready()) g.sea(); return true; }
      const r = put(s.g == 'all' ? g.save.money : +s.g); if (!r.n) return true; g.store(); draw(); $('gj').classList.remove('drop'); void $('gj').offsetWidth; $('gj').classList.add('drop'); Sound.coin(3); if (r.t) Sound.win(true); if (full()) $('goal').firstElementChild.scrollTop = 0; return true;
    }
  };
};
