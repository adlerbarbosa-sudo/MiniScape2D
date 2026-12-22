'use strict';
/* MiniScape 2D — raça draconiana no servidor. Quem ascendeu fica em db.draco[conta] = { at, c: cor das escamas, snap: como era antes }: o save do jogador nunca decide isso.
   POST /api/ascend { c }: volta todas as perícias ao nível 1, apaga as árvores comuns, guarda o equipamento no banco e marca a raça. Itens, moedas, banco, missões, favores, pets, casa e estrelas de Prestígio ficam.
   POST /api/ascend/undo (só admin): devolve perícias e árvores de como estavam na hora da ascensão (serve para testar). */
const BAL = require('./public/balance.js'), SN = require('./public/skillnodes.js');
const COLORS = ['#d0342c', '#2fae6a', '#3a78d8', '#e0a82a', '#5a5f70', '#9a4ad0'], SLOTS = ['head', 'body', 'weapon', 'shield', 'ammo', 'amulet', 'ring'], BANK = 120, INV = 100;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), copy = (v) => JSON.parse(JSON.stringify(v));

function cleanDB(d, users) {
    const out = Object.create(null); if (!isObj(d)) return out;
    for (const u of Object.keys(d)) { const e = d[u]; if (!isObj(e) || !Object.prototype.hasOwnProperty.call(users, u) || !COLORS.includes(e.c)) continue; out[u] = { at: Number.isFinite(e.at) ? e.at : 0, c: e.c, snap: isObj(e.snap) ? e.snap : null }; }
    return out;
}

module.exports = function createDraco(o) {   // o: { getDB, sec, hasVault(user), playerAt(user), invRev, persistNow, say(msg, cor) }
    const get = (user) => { const d = o.getDB().draco; return d && Object.prototype.hasOwnProperty.call(d, user) ? d[user] : null; };
    /* a marca do servidor manda: raça, escamas e árvore do save são corrigidas antes da validação */
    function stamp(user, pd) {
        if (!isObj(pd)) return pd; const e = get(user);
        if (e) { pd.draco = { c: e.c, at: e.at }; pd.race = 'dragon'; if (isObj(pd.look)) pd.look.dr = e.c; }
        else { delete pd.draco; if (pd.race === 'dragon') pd.race = isObj(pd.look) && typeof pd.look.race === 'string' ? pd.look.race : 'human'; if (isObj(pd.look)) delete pd.look.dr; }
        return pd;
    }
    function look(user, l) { if (!l) return l; const e = get(user); if (e) l.dr = e.c; return l; }
    function nearAltar(user) {   // o altar é uma peça do mundo com ascend: 1; o jogador precisa estar perto dele
        const p = o.playerAt(user), w = o.getDB().worldData, m = p && w && Object.prototype.hasOwnProperty.call(w, p.map) ? w[p.map] : null; if (!m || !Array.isArray(m.entities)) return false;
        return m.entities.some((e) => e && e.type === 'decor' && (e.ascend === 1 || e.kind === 'dragon_altar') && Math.hypot(e.x + (e.w || 150) / 2 - p.x, e.y + (e.h || 130) - p.y) < 320);
    }
    function level1(pd) {
        const sk = {}; for (const k of BAL.SKILL_KEYS) sk[k] = { level: 1, xp: 0, next: BAL.xpNext(1), name: BAL.SKILL_NAMES[k] }; return sk;
    }
    function vitals(pd) {
        const s = pd.stats.skills, b = SN.bonusAll(pd.skillTree); pd.stats.maxHp = BAL.maxHp(s.hp ? s.hp.level : 1, pd.cls, pd.race, b.maxHp || 0); pd.stats.maxMp = BAL.maxMp(s.magic ? s.magic.level : 1, pd.cls, pd.race, b.maxMp || 0);
        pd.stats.hp = pd.stats.maxHp; pd.stats.mp = pd.stats.maxMp; pd.skillTree.ap = { hp: Math.round(b.maxHp || 0), mp: Math.round(b.maxMp || 0) };
    }
    const levels = (sk) => { const r = {}; for (const k of ['combat', 'ranged', 'magic']) r[k] = sk[k] ? sk[k].level : 1; return r; };
    function stow(pd) {   // equipamento vai para o banco (ou para a mochila): no nível 1 quase nada pode ser usado
        pd.bank = Array.isArray(pd.bank) ? pd.bank : []; pd.inventory = Array.isArray(pd.inventory) ? pd.inventory : []; const eq = isObj(pd.equipment) ? pd.equipment : {}, n = SLOTS.filter((s) => eq[s] && eq[s].name).length;
        if (n > Math.max(0, BANK - pd.bank.length) + Math.max(0, INV - pd.inventory.length)) return false;
        for (const s of SLOTS) { const it = eq[s]; if (!it || !it.name) { eq[s] = null; continue; } const same = it.stackable && Number.isFinite(it.qty) && !it.ench && !it.enchanted ? pd.bank.find((x) => x && x.name === it.name && Number.isFinite(x.qty) && !x.ench && !x.enchanted) : null; if (same) same.qty = Math.min(2147483647, same.qty + it.qty); else (pd.bank.length < BANK ? pd.bank : pd.inventory).push(it); eq[s] = null; }
        pd.equipment = eq; return true;
    }
    function ascend(user, role, body, ip) {
        const db = o.getDB(), u = db.users[user], c = isObj(body) && COLORS.includes(body.c) ? body.c : null;
        if (!u || !isObj(u.playerData) || !isObj(u.playerData.stats)) return { status: 400, error: 'Seu progresso ainda não foi salvo. Espere alguns segundos e tente de novo.' };
        if (get(user)) return { status: 409, error: 'Você já é um draconiano.' };
        if (!c) return { status: 400, error: 'Escolha a cor das suas escamas.' };
        if (role !== 'admin') { if (!o.hasVault(user)) return { status: 403, error: 'O altar não responde. Só quem recebeu o favor do rei pode ascender.' }; if (!nearAltar(user)) return { status: 400, error: 'Chegue mais perto do altar.' }; }
        const pd = copy(u.playerData), snap = { skills: copy(pd.stats.skills || {}), skillTree: copy(pd.skillTree || {}), race: pd.race || null, look: pd.look && pd.look.race };
        if (!stow(pd)) return { status: 409, error: 'Seu banco e sua mochila estão cheios. Libere espaço para guardar o que você está usando.' };
        pd.stats.skills = level1(); db.draco[user] = { at: Date.now(), c, snap }; stamp(user, pd);
        pd.skillTree = SN.clean({ hint: true }, levels(pd.stats.skills), Date.now(), true).tree; pd.activeSpell = 'wind_strike'; vitals(pd);
        pd.irev = o.invRev(u) + 1; u.playerData = pd;   // saves antigos (outra aba, rede atrasada) passam a ser recusados
        o.sec.slog('ASCEND', user, ip, 'ascendeu a draconiano (' + c + ')', true); o.say(user + ' tocou o altar e despertou o sangue de dragão!', '#ff8a4a'); o.persistNow(); return { ok: true, playerData: pd };
    }
    function undo(user, ip) {
        const db = o.getDB(), u = db.users[user], e = get(user); if (!e || !u || !isObj(u.playerData)) return { status: 409, error: 'Esta conta não é draconiana.' };
        const pd = copy(u.playerData), s = e.snap || {}, sk = level1(); for (const k of Object.keys(isObj(s.skills) ? s.skills : {})) if (sk[k] && isObj(s.skills[k])) { const xp = Math.max(0, Math.min(BAL.MAX_XP, Math.floor(s.skills[k].xp) || 0)), l = BAL.levelForXp(xp); sk[k] = { level: l, xp, next: BAL.xpNext(l), name: BAL.SKILL_NAMES[k] }; }
        if (!stow(pd)) return { status: 409, error: 'Libere espaço no banco antes de voltar.' };
        pd.stats.skills = sk; delete db.draco[user]; if (typeof s.race === 'string') pd.race = s.race; stamp(user, pd); pd.skillTree = SN.clean(s.skillTree, levels(sk), Date.now(), false).tree; vitals(pd);
        pd.irev = o.invRev(u) + 1; u.playerData = pd; o.sec.slog('ASCEND-UNDO', user, ip, 'voltou à raça anterior (admin)', true); o.persistNow(); return { ok: true, playerData: pd };
    }
    return { get, stamp, look, ascend, undo, nearAltar };
};
module.exports.cleanDB = cleanDB; module.exports.COLORS = COLORS;
