'use strict';
/* MiniScape 2D — senha das contas (par de public/account.js).
   1) Trocar a senha: pede a atual; as outras sessões da conta caem na hora e quem trocou continua jogando.
   2) Código de recuperação: 16 letras e números sorteados, guardados aqui só como hash (db.recov). Com ele e o nome, quem esqueceu a senha escolhe outra. Vale uma vez; depois de usado, vem um novo.
      Trocar o próprio código pede a senha, e o anterior ainda serve por 7 dias. O Admin gera um código de 48 h para quem não tem o seu (Dev > Contas).
   3) Senha do Admin: ADMIN_PASSWORD vale quando muda no ambiente (db.adminEnv lembra a última aplicada), então trocar pelo jogo não é desfeito no próximo início. Senha aposentada é recusada em qualquer conta de Admin. */
const crypto = require('crypto');
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LEN = 16, OLD_MS = 7 * 86400000, ADM_MS = 48 * 3600000, WIN = 10 * 60000, MAX_BAD = 5;
const RETIRED = 'scrypt$481522df6f73d97dab08586870eb4746$c81594fcec00c9fd8f89118df916352a9e3017144cb4f7568edb44bf95cbc511b2731e447d295f29d7406e9c72b7f823f92411725f2677e01802f0d357e97f26';   // senha aposentada: só o hash, para recusar
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k), HEX = /^[0-9a-f]{64}$/;
const sha = (t) => crypto.createHash('sha256').update('recupera|' + t).digest('hex'), norm = (c) => (typeof c === 'string' ? c.slice(0, 60).toUpperCase().replace(/[^A-Z0-9]/g, '') : '');

function cleanDB(d, users) {
    const out = Object.create(null); if (!d || typeof d !== 'object') return out;
    for (const u of Object.keys(d)) {
        const r = d[u]; if (!hasOwn(users, u) || !r || typeof r !== 'object') continue; const o = {};
        if (HEX.test(r.h)) { o.h = r.h; o.t = Number.isFinite(r.t) ? r.t : 0; } if (HEX.test(r.ph) && Number.isFinite(r.px)) { o.ph = r.ph; o.px = r.px; } if (HEX.test(r.ah) && Number.isFinite(r.ax)) { o.ah = r.ah; o.ax = r.ax; }
        if (o.h || o.ph || o.ah) out[u] = o;
    }
    return out;
}

module.exports = function createAccounts(o) {   // o: { getDB, sec, hashPw, checkPw, findUser, persist, resume, kick(user), slot(fn), live(req) }
    const { getDB, sec } = o, recov = () => getDB().recov || (getDB().recov = Object.create(null)), of = (u) => (hasOwn(recov(), u) ? recov()[u] : null);
    const fail = (status, error, code) => ({ status, error, code }), BUSY = fail(429, 'O reino está movimentado. Tente de novo em instantes.'), STALE = fail(401, 'Sua sessão mudou. Entre de novo.', 'AUTH');
    const retired = (pw) => o.checkPw(pw, RETIRED);
    const bad = new Map(); setInterval(() => { const n = Date.now(); for (const [k, e] of bad) if (n - e.t > WIN) bad.delete(k); }, 60000).unref();
    const blocked = (k) => { const e = bad.get(k); return !!e && e.n >= MAX_BAD && Date.now() - e.t < WIN; }, miss = (k) => { const e = bad.get(k) || { n: 0, t: 0 }; if (Date.now() - e.t > WIN) e.n = 0; e.n++; e.t = Date.now(); bad.set(k, e); };
    const make = () => { let c = ''; for (let i = 0; i < LEN; i++) c += (i && i % 4 === 0 ? '-' : '') + ABC[crypto.randomInt(ABC.length)]; return c; };
    /* motivo para recusar uma senha nova, ou null */
    async function refuse(pw, user) { if (typeof pw !== 'string' || pw.length > 100) return 'A senha deve ter de 6 a 100 caracteres.'; return sec.weakPassword(pw, user) || (await retired(pw) ? 'Essa senha é fácil demais. Escolha outra.' : null); }
    /* código próprio novo. keep: o anterior ainda vale 7 dias */
    function issue(user, keep) { const code = make(), r = of(user), n = { h: sha(norm(code)), t: Date.now() }; if (keep && r) { if (r.h) { n.ph = r.h; n.px = Date.now() + OLD_MS; } if (r.ah) { n.ah = r.ah; n.ax = r.ax; } } recov()[user] = n; return code; }
    /* confere a senha de quem já está dentro do jogo. null = certa */
    async function own(req, pw, ip) {
        const k = 'own|' + req.user; if (blocked(k)) return fail(429, 'Muitas tentativas erradas. Tente em alguns minutos.');
        const u = getDB().users[req.user], was = u.password; if (typeof pw !== 'string' || !await o.checkPw(pw.slice(0, 200), was)) { miss(k); sec.slog('PASS-FAIL', req.user, ip, 'senha atual errada', true); return fail(403, 'A senha atual não confere.', 'WRONG'); }
        if (!o.live(req) || getDB().users[req.user] !== u || u.password !== was) return STALE; bad.delete(k); return null;
    }
    const run = async (fn) => { const r = await o.slot(fn); return r === undefined ? BUSY : r; };

    const change = (req, ip) => run(async () => {
        const b = req.body || {}, no = await own(req, b.current, ip); if (no) return no; const why = await refuse(b.next, req.user); if (why) return fail(400, why);
        if (b.next === b.current) return fail(400, 'A senha nova precisa ser diferente da atual.');
        const h = await o.hashPw(b.next); if (!o.live(req) || !hasOwn(getDB().users, req.user)) return STALE;
        getDB().users[req.user].password = h; o.kick(req.user, req.tokenKey); delete req.sess.rs; const back = o.resume.issue(req.sess, req.user);   // o código de volta antigo morre junto com a senha
        sec.slog('PASS-CHANGE', req.user, ip, 'senha trocada pelo jogador', true); o.persist(); return { ok: true, back, boot: o.resume.BOOT };
    });
    const mine = (req, ip) => run(async () => { const no = await own(req, (req.body || {}).password, ip); if (no) return no; const code = issue(req.user, true); sec.slog('RECOV-NEW', req.user, ip, 'código de recuperação criado', true); o.persist(); return { ok: true, code }; });
    const forPlayer = (req, ip) => run(async () => {
        const b = req.body || {}, to = o.findUser(b.user); if (!to) return fail(404, 'Jogador não encontrado.'); const no = await own(req, b.password, ip); if (no) return no; if (!hasOwn(getDB().users, to)) return fail(404, 'Jogador não encontrado.');
        const code = make(); recov()[to] = Object.assign({}, of(to), { ah: sha(norm(code)), ax: Date.now() + ADM_MS }); sec.slog('ADMIN-RECOV', req.user, ip, 'código de 48 h para ' + to, true); o.persist(); return { ok: true, user: to, code, hours: ADM_MS / 3600000 };
    });
    /* esqueceu a senha: nome + código + senha nova. A resposta de erro é a mesma para nome que não existe, conta sem código e código errado */
    const recover = (req, ip) => run(async () => {
        const b = req.body || {}, name = typeof b.username === 'string' ? b.username.trim().slice(0, 40) : '', k = 'rec|' + ip + '|' + name.toLowerCase(), kip = 'rec|' + ip; if (blocked(k) || (bad.get(kip) || { n: 0 }).n >= 20 && Date.now() - bad.get(kip).t < WIN) return fail(429, 'Muitas tentativas erradas. Tente em alguns minutos.');
        const why = await refuse(b.next, name); if (why) return fail(400, why); const h = await o.hashPw(b.next);
        const user = o.findUser(name), r = user && of(user), c = norm(b.code), q = c.length === LEN ? sha(c) : '', now = Date.now(), hit = !!r && !!q && (r.h === q ? 'próprio' : r.ph === q && r.px > now ? 'próprio, anterior' : r.ah === q && r.ax > now ? 'do Admin' : '');
        if (!hit) { miss(k); miss(kip); sec.slog('RECOV-FAIL', name, ip, 'nome ou código não confere', true); return fail(401, 'Nome ou código não confere. Confira as letras e tente de novo.'); }
        getDB().users[user].password = h; bad.delete(k); bad.delete('own|' + user); o.kick(user); const code = issue(user); sec.slog('RECOV-USE', user, ip, 'senha nova com o código (' + hit + ')', true); o.persist(); return { ok: true, username: user, code };
    });

    async function ensureAdmin(name, env) {
        const db = getDB(), say = (t) => console.log('\n[ADMIN] ' + t + '\n'), random = async (u) => { const np = crypto.randomBytes(9).toString('base64url'); u.password = await o.hashPw(np); return np; }; let old = !!env && await retired(env);
        if (!db.secV) { db.secV = 1; for (const h of Object.keys(db.sessions)) { const u = db.users[db.sessions[h].user]; if (u && u.role === 'admin') delete db.sessions[h]; } }   // uma vez só: quem é Admin entra de novo com a senha
        if (env && !old) {
            const u = hasOwn(db.users, name) ? db.users[name] : null, m = db.adminEnv, same = !!m && m.u === name && await o.checkPw(env, m.h);
            if (!u) db.users[name] = { password: await o.hashPw(env), role: 'admin', playerData: null }; else { u.role = 'admin'; if (!same && !await o.checkPw(env, u.password)) u.password = await o.hashPw(env); }
            if (!same) db.adminEnv = { u: name, h: db.users[name].password }; o.persist(); return;
        }
        if (old) {
            say('ADMIN_PASSWORD tem uma senha que foi aposentada: ela é ignorada. Defina outra no ambiente e reinicie, ou peça um código de senha a outro Admin (Dev > Contas).');
            for (const n of Object.keys(db.users)) if (db.users[n].role === 'admin' && await o.checkPw(env, db.users[n].password)) say('Senha nova da conta "' + n + '": ' + await random(db.users[n]));
        }
        if (!Object.keys(db.users).some((n) => db.users[n].role === 'admin')) { const u = db.users[name] = Object.assign({ playerData: null }, db.users[name], { role: 'admin' }); say('Conta admin -> usuário: ' + name + '  senha: ' + await random(u) + '\n[ADMIN] Anote e troque no jogo (Menu > Senha e recuperação) ou definindo ADMIN_PASSWORD no ambiente.'); }
        o.persist();
    }
    return { change, mine, forPlayer, recover, ensureAdmin, retired, refuse, first: (user) => issue(user), has: (user) => { const r = of(user); return r && r.h ? 1 : 0; } };
};
module.exports.cleanDB = cleanDB;
