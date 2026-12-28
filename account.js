// Вход в игру. Без сервера аккаунты хранятся в браузере, с Firebase работают на любом устройстве.
const Account = (() => {
  const USERS = 'dostavshik-users', ME = 'dostavshik-me', FB = self.FIREBASE?.key && self.FIREBASE?.project ? self.FIREBASE : null;
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), low = n => n.trim().replace(/\s+/g, ' ').toLowerCase(), fail = m => { throw new Error(m); };
  async function hash(pass, salt) { // пароль не хранится, только его отпечаток
    const enc = new TextEncoder(), k = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 120000 }, k, 256));
  }
  function check(name, pass) {
    if (!/^[\p{L}\p{N}][\p{L}\p{N} _-]{1,13}$/u.test(name.trim())) fail('Ник: от 2 до 14 букв или цифр'); if (pass.length < 6) fail('Пароль: не короче 6 знаков');
  }
  let me = read(ME, null); if (me && (!me.id || !me.name || !!me.fb != !!FB)) me = null;
  const keep = m => { me = m; if (!write(ME, m)) fail('Браузер не даёт сохранять данные. Отключи приватный режим'); return m; };

  // ---------- аккаунты в этом браузере ----------
  const local = {
    async up(name, pass) { const u = read(USERS, {}), k = low(name); if (Object.hasOwn(u, k)) fail('Такой ник уже занят'); const s = hex(crypto.getRandomValues(new Uint8Array(12))); u[k] = { n: name.trim(), s, h: await hash(pass, s) }; if (!write(USERS, u)) fail('Браузер не даёт сохранять данные. Отключи приватный режим'); return keep({ id: k, name: name.trim() }); },
    async in(name, pass) { const u = read(USERS, {}), k = low(name), q = Object.hasOwn(u, k) && u[k]; if (!q || await hash(pass, q.s) != q.h) fail('Неверный ник или пароль'); return keep({ id: k, name: q.n }); },
    async owns(name, pass) { const u = read(USERS, {}), k = low(name), q = Object.hasOwn(u, k) && u[k]; return q && await hash(pass, q.s) == q.h ? k : null; }
  };

  // ---------- Firebase ----------
  const TEXT = { EMAIL_EXISTS: 'Такой ник уже занят', EMAIL_NOT_FOUND: 'Неверный ник или пароль', INVALID_PASSWORD: 'Неверный ник или пароль', INVALID_LOGIN_CREDENTIALS: 'Неверный ник или пароль', WEAK_PASSWORD: 'Пароль: не короче 6 знаков', TOO_MANY_ATTEMPTS_TRY_LATER: 'Слишком много попыток. Подожди пару минут', USER_DISABLED: 'Этот аккаунт отключён' };
  async function call(url, body, opt = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const r = await fetch(url, { signal: controller.signal, method: opt.method || (body ? 'POST' : 'GET'),
        headers: { 'Content-Type': 'application/json', ...opt.headers }, body: body && JSON.stringify(body) });
      const j = await r.json().catch(() => null);
      if (r.status == 404 && opt.none) return null;
      if (!r.ok || !j) {
        const err = (Array.isArray(j) ? j[0] : j)?.error;
        const problem = new Error(TEXT[String(err?.message || '').split(' ')[0]] || 'Сервер не ответил. Попробуй ещё раз');
        problem.conflict = r.status == 409 || ['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'ABORTED'].includes(err?.status);
        throw problem;
      }
      return j;
    } catch (e) {
      if (e.name === 'AbortError' || e instanceof TypeError) fail('Нет связи с сервером. Проверь интернет');
      throw e;
    } finally { clearTimeout(timeout); }
  }
  const mail = name => 'u' + hex(new TextEncoder().encode(low(name))) + '@player.invalid', idp = 'https://identitytoolkit.googleapis.com/v1/accounts:';
  const path = () => `projects/${FB.project}/databases/(default)/documents`;
  const store = () => 'https://firestore.googleapis.com/v1/' + path();
  const seat = (j, name) => keep({ fb: 1, id: j.localId, name, t: j.idToken, r: j.refreshToken, e: Date.now() + j.expiresIn * 1000 });
  async function auth() { // свежий пропуск к данным
    const player = me;
    if (player.e - Date.now() < 90000) {
      const j = await call('https://securetoken.googleapis.com/v1/token?key=' + FB.key, { grant_type: 'refresh_token', refresh_token: player.r });
      if (player !== me) fail('Игрок сменился');
      keep({ ...player, t: j.id_token, r: j.refresh_token, e: Date.now() + j.expires_in * 1000 });
    }
    return { headers: { Authorization: 'Bearer ' + me.t } };
  }
  const S = v => ({ stringValue: String(v) }), N = v => ({ integerValue: String(Math.round(v)) });
  const cloud = {
    async up(name, pass) { const j = await call(idp + 'signUp?key=' + FB.key, { email: mail(name), password: pass, returnSecureToken: true }); return seat(j, name.trim()); },
    async in(name, pass) { const j = await call(idp + 'signInWithPassword?key=' + FB.key, { email: mail(name), password: pass, returnSecureToken: true }); return seat(j, name.trim()); },
    async load() {
      const d = await call(store() + '/saves/' + me.id, null, { ...await auth(), none: true });
      if (!d) return { json: null, version: null };
      if (!d.updateTime || !d.fields?.json?.stringValue) fail('Не удалось прочитать сохранение');
      return { json: d.fields.json.stringValue, version: d.updateTime };
    },
    async save(json, at, version, score) {
      // Сервер сверяет прочитанную версию и применяет обе записи одной операцией.
      const id = me.id, currentDocument = version ? { updateTime: version } : { exists: false };
      const writes = [{ currentDocument, update: { name: path() + '/saves/' + id, fields: { json: S(json), at: N(at) } } }];
      if (score) writes.push({ update: { name: path() + '/scores/' + id, fields: {
        name: S(score.name), total: N(score.total), done: N(score.done), best: N(score.best), at: N(at)
      } } });
      const data = await call(store() + ':commit', { writes }, await auth());
      const next = data.writeResults?.[0]?.updateTime;
      if (!next) fail('Нет подтверждения записи');
      return next;
    },
    async players() { const l = await call(store() + ':runQuery', { structuredQuery: { from: [{ collectionId: 'scores' }], orderBy: [{ field: { fieldPath: 'total' }, direction: 'DESCENDING' }], limit: 20 } }, await auth()); return l.filter(x => x.document).map(({ document: d }) => ({ me: d.name.endsWith('/' + me.id), name: d.fields.name?.stringValue, total: +d.fields.total?.integerValue || 0, done: +d.fields.done?.integerValue || 0 })); }
  };
  const P = FB ? cloud : local;
  return {
    online: !!FB, cloud: FB ? cloud : null, get me() { return me; }, names: () => Object.entries(read(USERS, {})).map(([id, u]) => ({ id, name: u.n })),
    async up(name, pass) { check(name, pass); const old = FB ? await local.owns(name, pass) : null; return { ...await P.up(name, pass), old }; }, // old: аккаунт из браузера, чей прогресс переедет на сервер
    async in(name, pass) { check(name, pass); try { return await P.in(name, pass); } catch (e) { if (FB && await local.owns(name, pass) !== null) return this.up(name, pass); throw e; } }, out() { me = null; write(ME, null); }
  };
})();
