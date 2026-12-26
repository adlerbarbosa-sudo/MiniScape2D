'use strict';
/* MiniScape 2D — a conversa do jogo (par de public/fala.js).
   Cada linha leva a hora (t, sempre crescente: serve também de número da linha) e, quando foi um jogador que falou, o nome dele (u), que o navegador usa para o balão.
   Quem entra com a senha começa com a conversa limpa: só recebe o que foi dito depois (cs, guardado na sessão). Quem volta sozinho depois de uma atualização
   continua na mesma conversa, porque não saiu do jogo. Linha para uma pessoa só (to: convite de casa) espera ela entrar e aparece uma vez, com a data em que foi mandada. */
const MAX = 50, HARD = 200, OLD_MS = 12 * 3600000, WAIT_MS = 30 * 24 * 3600000;   // guarda as últimas 50 linhas por até 12 h (o prazo do código de volta); recado ainda não lido, por até 30 dias
const waiting = (c) => !!c.to && !c.rd;

/* linhas lidas do banco ou de uma cópia de segurança */
function clean(list) {
    if (!Array.isArray(list)) return [];
    return list.slice(-HARD).filter((c) => c && typeof c.msg === 'string').map((c) => {
        const o = { sender: String(c.sender || '?').slice(0, 40), msg: c.msg.slice(0, 200), color: /^#[0-9a-f]{3,8}$/i.test(c.color) ? c.color : '#ecf0f1' };
        for (const k of ['u', 'to', 'party', 'guild']) if (typeof c[k] === 'string') o[k] = c[k].slice(0, 40);   // to/party/guild: linha particular continua particular depois de reiniciar
        for (const k of ['t', 'rd']) if (Number.isFinite(c[k])) o[k] = c[k]; return o;
    });
}

module.exports = function createChat({ getDB, markDirty, visible }) {
    const from = new Map(); let last = 0;   // conta -> começo da conversa dela
    const next = () => { if (!last) { const db = getDB(); for (const c of db.chat) last = Math.max(last, c.t || 0); for (const k of Object.keys(db.sessions)) last = Math.max(last, db.sessions[k].cs || 0); } return (last = Math.max(Date.now(), last + 1)); };
    function trim() {
        const db = getDB(), now = Date.now(); let n = 0; const l = db.chat.filter((c) => (waiting(c) ? !c.t || now - c.t < WAIT_MS : now - (c.t || 0) < OLD_MS));   // recado sem hora: de antes desta versão, ainda não entregue
        for (let i = l.length - 1; i >= 0; i--) if (!waiting(l[i]) && ++n > MAX) l.splice(i, 1);
        db.chat = l.slice(-HARD);
    }
    function push(o) { const db = getDB(); db.chat.push(Object.assign(o, { t: next() })); trim(); db.chatVer++; markDirty(); }
    /* sessão nova: com senha, conversa limpa; pelo código de volta (old = a sessão de antes), a mesma conversa */
    function start(user, s, old) { const cs = old ? old.cs : next(); if (cs !== undefined) s.cs = cs; from.set(user, cs === undefined ? -1 : cs); }
    function since(user) {
        if (!from.has(user)) { const S = getDB().sessions; let cs = -1; for (const k of Object.keys(S)) if (S[k].user === user && !S[k].rep && S[k].cs !== undefined) cs = Math.max(cs, S[k].cs); from.set(user, cs); }
        return from.get(user);
    }
    function view(user) {
        const cs = since(user), out = [];
        for (const c of getDB().chat) {
            if (c.to) { if (c.to !== user || (c.rd && c.rd !== cs)) continue; if (!c.rd) { c.rd = cs; markDirty(); } }   // entregue: só volta nesta mesma visita
            else if ((c.t || 0) <= cs || !visible(user, c)) continue;
            const o = { sender: c.sender, msg: c.msg, color: c.color }; if (c.t) o.t = c.t; if (c.u) o.u = c.u; if (c.party) o.ch = 'p'; else if (c.guild) o.ch = 'g'; out.push(o);
        }
        return out;
    }
    return { push, start, view };
};
module.exports.clean = clean;
