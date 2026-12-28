// Синхронизация карьеры. Один канал на игрока, один запрос на запись за раз.
// Версия документа и признак неподтверждённой записи существуют только на устройстве.
const ProgressSync = ({ $, slot, peek, current, apply, inMenu, names }) => {
  let session = null;
  const notice = $('syncNotice'), dialog = $('syncDialog');
  const status = msg => { notice.textContent = msg; notice.hidden = !msg; };
  const id = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  const scoreKey = s => JSON.stringify([s.gen || 0, s.nick, s.total, s.done, s.best]);
  const summary = s => 'День ' + (s.d?.n || 1) + ', заказов ' + (s.done || 0) + ', в кошельке ' + (s.money || 0).toLocaleString('ru-RU') + ' ₽, в копилке ' + (s.goal?.s || 0).toLocaleString('ru-RU') + ' ₽';
  const newer = (a, b) => {
    for (const k of ['gen', 'total', 'at']) if ((a[k] || 0) !== (b[k] || 0)) return (a[k] || 0) > (b[k] || 0);
    return false;
  };
  function choose(head, text, primary, secondary) {
    $('syncHead').textContent = head; $('syncText').textContent = text;
    $('syncPrimary').textContent = primary; $('syncSecondary').textContent = secondary;
    return new Promise(resolve => {
      const finish = answer => { dialog.close(); resolve(answer); };
      $('syncPrimary').onclick = () => finish(true);
      $('syncSecondary').onclick = () => finish(false);
      dialog.oncancel = e => e.preventDefault();
      dialog.showModal();
    });
  }
  const write = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { status('Не удалось сохранить на устройстве. Проверь свободное место'); return false; }
  };
  function cache(s, data, replace = false) {
    if (s !== session) return;
    const value = { ...data, _sync: { version: s.version, dirty: !!s.pending } };
    // Другая вкладка могла обновить локальный слот, пока этот запрос был в пути.
    const existing = peek(s.key);
    if (!replace && existing?.change && existing.change !== s.localId && existing.change !== value.change) {
      if (s.pending) write(s.key + ':conflict', value);
      return;
    }
    if (write(s.key, value)) s.localId = value.change;
  }
  function keep() {
    const data = current();
    data.at = Date.now(); data.change = id();
    const s = session;
    if (!s) return write(slot(), data);
    // В очередь попадает законченный снимок, а не изменяемая ссылка на текущую поездку.
    s.pending = JSON.parse(JSON.stringify(data));
    cache(s, s.pending);
  }
  function schedule(s) {
    if (session !== s) return;
    s.ready = false; s.read = true;
    clearTimeout(s.timer);
    status('Нет синхронизации. Повторить');
    s.timer = setTimeout(() => drain(s), s.delay);
    s.delay = Math.min(60000, s.delay * 2);
  }
  async function reconcile(s) {
    const { json, version } = await s.back.load();
    if (session !== s) return;
    const remote = json && JSON.parse(json);
    if (remote && (!remote.d && !Number.isFinite(remote.done))) throw Error('Неверный формат прогресса');
    const local = s.pending || current();
    s.score = remote ? scoreKey(remote) : '';
    const same = remote && remote.change && remote.change === local.change;
    const acknowledged = remote?.change && remote.change === s.sent;
    const legacy = s.version === undefined;
    let useServer = !!remote && !same && !s.pending && inMenu();
    if (same) s.pending = null;
    if (remote && !same && !acknowledged) {
      const diverged = s.pending && (legacy || version !== s.version);
      const unsentLegacy = legacy && (local.done || local.gen || local.d?.clock) && newer(local, remote);
      const active = !inMenu() && version !== s.version;
      if (diverged || unsentLegacy || active) {
        useServer = await choose('Две версии карьеры',
          'На сервере и на устройстве разный прогресс. Выбери, какую версию продолжить. Вторую сохраним на устройстве.',
          'С сервера · ' + summary(remote), 'С устройства · ' + summary(local));
        if (session !== s) return;
        if (!write(s.key + ':conflict', useServer ? current() : remote)) throw Error('Не удалось сохранить копию');
        if (!useServer) {
          const data = current();
          data.gen = Math.max(data.gen || 0, remote.gen || 0);
          keep();
        }
      } else if (s.pending || version === s.version && !legacy) useServer = false;
    } else if (!remote && !s.pending && (local.done || local.gen || local.film)) {
      keep();
    }
    s.version = version;
    s.sent = null;
    if (useServer) {
      s.pending = null;
      apply(remote);
      cache(s, current(), true);
    } else if (s.pending || same) cache(s, s.pending || local);
    s.ready = true;
  }
  function drain(s) {
    if (!s || session !== s) return Promise.resolve();
    if (s.running) return s.running;
    clearTimeout(s.timer);
    s.running = (async () => {
      let conflicts = 0;
      while (session === s && (s.read || s.pending)) {
        if (s.read) {
          s.read = false;
          await reconcile(s);
          if (session !== s) return;
        }
        if (!s.pending) continue;
        const data = s.pending;
        const score = data.nick && (data.done || data.gen) && scoreKey(data) !== s.score
          ? { name: data.nick, total: data.total, done: data.done, best: data.best, at: data.at } : null;
        try {
          s.sent = data.change;
          const version = await s.back.save(JSON.stringify(data), data.at, s.version, score);
          if (session !== s) return;
          s.version = version; s.score = scoreKey(data); s.sent = null;
          if (data === s.pending) s.pending = null;
          cache(s, s.pending || data);
        } catch (e) {
          if (!e.conflict || ++conflicts > 2) throw e;
          s.read = true;
        }
      }
      if (session === s) { s.delay = 2500; status(''); }
    })().catch(() => schedule(s)).finally(() => { s.running = null; });
    return s.running;
  }
  function disconnect() {
    if (session) clearTimeout(session.timer);
    session = null; status('');
  }
  async function connect(back, claude = false) {
    disconnect();
    const key = slot(), cached = peek(key), meta = cached?._sync;
    const s = session = {
      key, back, claude, ready: false, read: true, delay: 2500, version: meta?.version,
      localId: cached?.change, pending: meta?.dirty ? JSON.parse(JSON.stringify(current())) : null
    };
    status('Сверяем прогресс…');
    await drain(s);
    while (session === s && !s.ready) {
      clearTimeout(s.timer);
      const again = await choose('Сервер недоступен',
        'Не удалось сверить прогресс. Можно играть на этом устройстве. После восстановления связи мы проверим обе версии.',
        'Повторить', 'Играть без сети');
      if (!again) { schedule(s); break; }
      await drain(s);
    }
  }
  const pull = () => {
    if (!session) return Promise.resolve();
    session.read = true;
    return drain(session);
  };
  notice.addEventListener('click', () => { if (!dialog.open) pull(); });
  addEventListener('online', () => { if (session && !session.ready && !dialog.open) pull(); });
  return {
    connect, disconnect, newer, keep, pull, push: () => drain(session),
    get ready() { return !!session?.ready; }, get busy() { return !!session?.running; },
    get claude() { return !!session?.claude; }, get back() { return session?.back; },
    async players() { try { return session ? await session.back.players() : names(); } catch { return null; } },
    // Поддержка старого варианта запуска со встроенным хранилищем.
    async init() {
      if (!self.claude?.use) return;
      try {
        const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
        if (!db || !user) return;
        const id = await user.id(); if (!id) return;
        const doc = db.doc('data/users/' + id + '/progress');
        await connect({
          async load() {
            const snap = await doc.get();
            if (snap.metadata?.fromCache) throw Error('Нет сети');
            const json = snap.exists ? snap.data()?.json : null;
            return { json, version: json || null };
          },
          async save(json, at, version, score) {
            const check = snap => {
              if ((snap.exists ? snap.data()?.json : null) !== version) throw Object.assign(Error('Конфликт'), { conflict: true });
            };
            if (db.runTransaction) await db.runTransaction(async tx => {
              check(await tx.get(doc)); tx.set(doc, { json, at });
              if (score) tx.set(db.doc('scores/' + id), score);
            });
            else {
              check(await doc.get()); await doc.set({ json, at });
              if (score) await db.doc('scores/' + id).set(score);
            }
            return json;
          },
          async players() {
            const snap = await db.collection('scores').orderBy('total', 'desc').limit(20).get();
            return snap.docs.map(d => ({ me: d.id == id, ...d.data() }));
          }
        }, true);
      } catch { /* В обычном браузере используется Firebase. */ }
    }
  };
};
