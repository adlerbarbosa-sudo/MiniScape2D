'use strict';
/* MiniScape 2D — voltar ao jogo depois de uma atualização ou queda (par de public/resume.js).
   1) Fechar: ao receber o sinal de parada, o servidor avisa quem está jogando, espera cada navegador salvar pela última vez e só então fecha.
   2) Código de volta: quem estava com o jogo aberto entra de novo sem digitar a senha. É aleatório, vale uma vez, fica aqui só como hash dentro da sessão da conta
      e morre com ela: sair, ser desconectado, entrar em outro lugar ou trocar a senha cancela. Serve só em /api/resume.
   3) live.json: o que existia apenas na memória (vida e lugar dos monstros, itens no chão, recursos esgotados, grupos, corridas da Fenda, relógio de quem está parado). */
const { okDrop } = require('./itemlevelsrv.js'), stampOf = (g) => { const t = g.q === 1 ? okDrop(g.i, g) : {}; if (!t.iid) return {}; for (const k of ['il', 'rd']) if (!t[k]) delete t[k]; return t; };
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const CODE_MS = 12 * 3600000, CODE_STEP = 30 * 60000, REPLAY_MS = 2 * 60000;   // validade contada do último sinal de vida; renovada no máx. a cada 30 min; REPLAY: a resposta se perdeu no caminho
const LIVE_MAX_MS = 10 * 60000, LIVE_EVERY = 15000, KEEP_MS = 90000;            // KEEP: tempo que mapas e grupos esperam os jogadores voltarem depois de o servidor subir
const QUIET_MS = 2500, CLOSE_MAX = 15000;                                        // fechar: desiste de quem não responde 2,5 s depois do último save que chegou
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k), nul = () => Object.create(null), isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const SID_RE = /^[a-z0-9]{6,14}$/, MAP_RE = /^[\w\-]{1,40}$/, ID_RE = /^[A-Za-z0-9_\-.]{1,40}$/, BAD = new Set(['__proto__', 'constructor', 'prototype']);
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');

/* ---------- a ação em andamento, que vai junto em cada save (playerData.act): só números e textos curtos conhecidos ---------- */
const ACT = { train: { fk: 'w', id: 'i', n: 'n', xp: 'n', el: 'n' }, seat: { sx: 'n', sy: 'n', bx: 'n', by: 'n' }, fish: { md: 'w', id: 'i', sx: 'n', sy: 'n', w: 'n', bt: 's', fk: 'w', fs: 'w', ft: 'n', fd: 'n' }, gather: { id: 'i', ty: 'w', sx: 'n', sy: 'n' }, smelt: { id: 'i', ty: 'w', sx: 'n', sy: 'n' }, cook: { id: 'i', ty: 'w', sx: 'n', sy: 'n' }, fight: { id: 'i', r: 'n', go: 'n' }, go: { id: 'i', ty: 'w', sx: 'n', sy: 'n' }, walk: { sx: 'n', sy: 'n' } };
const FIELD = { n: (v) => (Number.isFinite(v) && Math.abs(v) < 1e9 ? Math.round(v * 100) / 100 : undefined), w: (v) => (typeof v === 'string' && /^\w{1,24}$/.test(v) ? v : undefined), i: (v) => { v = String(v); return ID_RE.test(v) ? v : undefined; }, s: (v) => (typeof v === 'string' && v.length <= 40 ? v : undefined) };
const pick = (o, shape) => { const out = {}; for (const k of Object.keys(shape)) if (o[k] !== undefined && o[k] !== null) { const v = FIELD[shape[k]](o[k]); if (v !== undefined) out[k] = v; } return out; };
const HEX = /^#[0-9a-fA-F]{3,8}$/;
function cleanAct(a, knownItem) {
    if (!isObj(a)) return undefined; const out = { t: Number.isFinite(a.t) ? Math.min(a.t, Date.now()) : Date.now() };
    if (typeof a.m === 'string' && MAP_RE.test(a.m)) out.m = a.m;
    if (isObj(a.a) && hasOwn(ACT, a.a.k)) out.a = Object.assign({ k: a.a.k }, pick(a.a, ACT[a.a.k]));
    if (a.f !== undefined) { const f = FIELD.i(a.f); if (f) out.f = f; }
    if (a.q) out.q = 1; if (a.mt === 'mount' || a.mt === 'pet') out.mt = a.mt; if (a.ui === 'bank' || a.ui === 'chest' || a.ui === 'decor') out.ui = a.ui;
    if (Array.isArray(a.fire)) { out.fire = a.fire.slice(0, 5).filter(isObj).map((f) => pick(f, { x: 'n', y: 'n', l: 'n' })).filter((f) => f.x !== undefined && f.y !== undefined && f.l > 0).map((f) => ({ x: f.x, y: f.y, l: Math.min(18000, f.l) })); }
    if (Array.isArray(a.gi)) { out.gi = a.gi.slice(0, 30).filter((g) => isObj(g) && typeof g.i === 'string' && g.i.length <= 40 && knownItem(g.i) && Number.isInteger(g.q) && g.q >= 1 && g.q <= 2147483647).map((g) => Object.assign({ i: g.i, q: g.q }, pick(g, { x: 'n', y: 'n', l: 'n' }), typeof g.s === 'string' && SID_RE.test(g.s) ? { s: g.s } : {}, stampOf(g))); }
    if (Array.isArray(a.bf)) { out.bf = a.bf.slice(0, 12).filter(isObj).map((b) => { const o = Object.assign(pick(b, { id: 'w', left: 'n', max: 'n', dmg: 'n', name: 's', ic: 'w' }), {}); if (HEX.test(b.col)) o.col = b.col; if (isObj(b.st)) { o.st = {}; for (const k of Object.keys(b.st).slice(0, 8)) if (/^[a-zA-Z]{1,12}$/.test(k) && Number.isFinite(b.st[k])) o.st[k] = b.st[k]; } return o; }).filter((b) => b.id && b.left > 0 && b.left <= 40000); }
    if (isObj(a.br)) { const b = pick(a.br, { hp: 'n', max: 'n', left: 'n' }); if (b.hp > 0 && b.max >= b.hp && b.left > 0) { if (HEX.test(a.br.col)) b.col = a.br.col; out.br = b; } }
    return out;
}

module.exports = function createResume(ctx) {
    const { getDB, dataDir, activePlayers, markDirty, slog } = ctx;
    const BOOT = crypto.randomBytes(6).toString('hex'), bootAt = Date.now();   // muda a cada início: o navegador sabe que o servidor reiniciou

    /* ---------------- código de volta ---------------- */
    const pwMark = (user) => { const db = getDB(); return hasOwn(db.users, user) ? sha('volta|' + db.users[user].password).slice(0, 16) : ''; };   // muda quando a senha muda
    function issue(s, user) { const code = crypto.randomBytes(32).toString('base64url'); s.rh = sha(code); s.rx = Date.now() + CODE_MS; s.pf = pwMark(user); return code; }
    /* chamada com a sessão já conferida: a sessão nova está em uso, então o código antigo não serve mais nem para repetir; e a validade anda junto com o jogo aberto */
    function touch(s) {
        const now = Date.now(); let ch = false;
        if (s.ph) { delete s.ph; delete s.pt; ch = true; }
        if (s.rh && s.rx < now + CODE_MS - CODE_STEP) { s.rx = now + CODE_MS; ch = true; }
        if (ch) markDirty();
    }
    function cancel(user) { const S = getDB().sessions; for (const h of Object.keys(S)) if (S[h].user === user) for (const k of ['rh', 'rx', 'pf', 'ph', 'pt']) delete S[h][k]; markDirty(); }
    /* { s, key, h } ou { why }: a sessão dona do código. Aceita o código anterior por 2 min enquanto a sessão nova não foi usada */
    function find(code) {
        if (typeof code !== 'string' || !/^[\w-]{40,50}$/.test(code)) return { why: 'formato' };
        const db = getDB(), h = sha(code), now = Date.now();
        for (const key of Object.keys(db.sessions)) {
            const s = db.sessions[key], again = s.ph === h && now - s.pt < REPLAY_MS; if (s.rh !== h && !again) continue;
            if (s.rep) return { why: 'outro login', replaced: true };
            if (!hasOwn(db.users, s.user) || s.exp < now || !(s.rx > now)) return { why: 'vencido' };
            if (s.pf !== pwMark(s.user)) return { why: 'senha trocada' };
            return { s, key, h };
        }
        return { why: 'desconhecido' };
    }

    /* ---------------- fechar sem perder nada ---------------- */
    const able = new Map();   // conta -> último contato de um navegador que sabe salvar e voltar
    const seen = (user) => { able.set(user, Date.now()); };
    const C = { on: false, shut: false, wait: new Set(), late: new Set(), last: 0, end: null, n: 0 };
    function done(user) { if (!C.on || !C.wait.delete(user)) return; C.last = Date.now(); if (!C.wait.size && C.end) C.end(); }
    /* tell(n): avisa as conexões abertas; openWs(): contas com conexão aberta */
    async function close(tell, openWs) {
        const now = Date.now(), who = new Set(openWs()); for (const u of Object.keys(activePlayers)) if (now - activePlayers[u].lastSeen < 6000) who.add(u);
        C.n = who.size; for (const u of who) if (able.has(u)) C.wait.add(u); C.on = true; C.last = now; if (!C.wait.size) { tell(C.n); return { n: C.n, late: [] }; }
        await new Promise((res) => { C.end = res; tell(C.n); const t = setInterval(() => { const q = Date.now(); if (!C.wait.size || q - C.last > QUIET_MS || q - now > CLOSE_MAX) { clearInterval(t); res(); } }, 100); });
        return { n: C.n, late: [...C.wait] };
    }

    /* ---------------- live.json: o que só existia na memória ---------------- */
    const FILE = path.join(dataDir, 'live.json'), TAKEN = path.join(dataDir, 'live.taken'); let parts = [];
    const add = (name, get, set) => { parts.push({ name, get, set }); };
    let sealed = false;   // o retrato do fechamento é o último: a cópia de rotina (a cada 15 s, sem os itens do chão) não passa por cima dele nos instantes até o servidor sair
    function save(clean) {
        if (sealed && !clean) return;
        try {
            const now = Date.now(), o = { v: 1, t: now, clean: clean ? 1 : 0, n: Math.max(Object.keys(activePlayers).length, clean ? C.n : 0) }; for (const p of parts) { const v = p.get(!!clean); if (v !== undefined) o[p.name] = v; }
            fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(o), 'utf8'); fs.renameSync(FILE + '.tmp', FILE); if (clean) sealed = true;
        } catch (e) { console.error('[volta] live.json:', e.message); }
    }
    /* itens do chão já pegos (sid): se o servidor cair sem aviso, quem largou publica de novo o que ainda está no chão dele, e o que alguém pegou não volta */
    const taken = new Set(); let takenN = 0;
    function noteTaken(sid) { taken.add(sid); try { if (++takenN > 4000) { const keep = [...taken].slice(-1500); taken.clear(); keep.forEach((s) => taken.add(s)); fs.writeFileSync(TAKEN, keep.join('\n') + '\n'); takenN = keep.length; } else fs.appendFileSync(TAKEN, sid + '\n'); } catch (e) { } }
    let back = 0;   // quantos estavam jogando quando o servidor parou
    function load() {
        try { if (Date.now() - fs.statSync(TAKEN).mtimeMs < LIVE_MAX_MS) for (const s of fs.readFileSync(TAKEN, 'utf8').split('\n').slice(-3000)) if (SID_RE.test(s)) taken.add(s); fs.writeFileSync(TAKEN, taken.size ? [...taken].join('\n') + '\n' : ''); takenN = taken.size; } catch (e) { }
        let d = null; try { d = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return null; }
        if (!isObj(d) || d.v !== 1 || !Number.isFinite(d.t)) return null; const off = Math.max(0, Date.now() - d.t); if (off > LIVE_MAX_MS) return null;
        back = Math.max(0, Math.min(5000, d.n | 0));
        for (const p of parts) if (d[p.name] !== undefined && p.set) { try { p.set(d[p.name], off, !!d.clean); } catch (e) { console.error('[volta] ' + p.name + ':', e.message); } }
        console.log('[volta] ' + (d.clean ? 'fechado normalmente' : 'parou sem aviso') + ' há ' + Math.round(off / 1000) + ' s, com ' + back + ' jogando.'); return { off, clean: !!d.clean };
    }
    let had = false; setInterval(() => { const on = Object.keys(activePlayers).length > 0; if (on || had) save(false); had = on; for (const [u, t] of able) if (Date.now() - t > 3600000) able.delete(u); }, LIVE_EVERY).unref();

    return {
        BOOT, CODE_MS, players: activePlayers, issue, find, touch, cancel, seen, close, done, add, save, load, noteTaken, wasTaken: (sid) => taken.has(sid), cleanAct,
        warming: () => Date.now() - bootAt < KEEP_MS, expected: () => (Date.now() - bootAt < KEEP_MS ? back : 0),
        get closing() { return C.on; }, get shut() { return C.shut; }, set shut(v) { C.shut = v; }, slog
    };
};
module.exports.cleanAct = cleanAct; module.exports.CODE_MS = CODE_MS;
module.exports.util = { hasOwn, nul, isObj, BAD, MAP_RE, ID_RE, SID_RE };
