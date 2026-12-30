'use strict';
/* MiniScape 2D — mercado entre jogadores, correio, ranking e horário do chefe de mundo.
   Como nos outros sistemas, os itens vivem no cliente: o mercado usa CORREIO com confirmação (ack) para nada se perder ou duplicar:
   - quem vende tira o item da mochila, grava "pendente" e só então publica (o mesmo "nonce" nunca publica duas vezes);
   - quem compra paga, grava "pendente" e só então compra (o mesmo "nonce" nunca compra duas vezes);
   - o item comprado, o dinheiro da venda e as devoluções chegam pelo correio; o cliente entrega, salva e só depois confirma. */
const MIMIC = require('./mimicnames');
const RELIC_NAMES = require('./public/royalitems').NAMES;
const HORDA = require('./public/horda').NAMES;   // peças da invasão: também são pessoais
const { okDrop } = require('./itemlevelsrv.js');
const ITEM_RE = /^[\p{L}\p{N}_.'’()+%!:\- ]{1,40}$/u;
const NONCE_RE = /^[A-Za-z0-9_\-]{6,40}$/;
const perksOf = require('./public/balance.js').perks;   // perks(cargo).ads: anúncios ao mesmo tempo (8; mais no VIP)
const LIST_MS = 3 * 86400000, FEE = 0.05, MAX_MAIL = 60, MAIL_HARD = 1000, MAIL_SOFT = 900;   // MAIL_SOFT: acima disso o mercado recusa novas entregas para esse correio (nada é descartado em silêncio)
const BOSS_PERIOD = 3600000, BOSS_OPEN_MS = 25 * 60000;
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/* preço de n unidades de um anúncio (qty unidades, preço total price): o lote inteiro custa exatamente o preço; uma parte custa o teto proporcional (nunca 0 e nunca o preço todo).
   BigInt evita estouro de inteiro (preço e quantidade chegam a 2^31). Devolve null se não dá para comprar em partes. */
function lotCost(price, qty, n) {
    if (!Number.isSafeInteger(price) || !Number.isSafeInteger(qty) || !Number.isSafeInteger(n) || price < 1 || qty < 1 || n < 1 || n > qty) return null;
    if (n === qty) return price; if (price < 2) return null;
    let c = Number((BigInt(price) * BigInt(n) + BigInt(qty) - 1n) / BigInt(qty)); return Math.max(1, Math.min(price - 1, c));
}

/* normaliza o mercado vindo do disco: objetos sem protótipo (um jogador chamado "isPrototypeOf" não pode quebrar nada), só entradas bem formadas, números inteiros seguros */
const MAXQ = 2147483647;
const stampOf = (v) => { const t = v.iid ? okDrop(v.item, v) : {}; return t.iid && v.qty === 1 && (t.il || t.rd) ? { il: t.il, rd: t.rd, iid: t.iid } : null; };   // peça com nível ou raridade (itemlevelsrv.js)
function cleanMarket(m) {
    const out = { listings: Object.create(null), mail: Object.create(null), done: Object.create(null) };
    if (!m || typeof m !== 'object') return out;
    if (m.listings && typeof m.listings === 'object') for (const id of Object.keys(m.listings)) {
        const l = m.listings[id]; if (!l || typeof l !== 'object' || typeof l.seller !== 'string' || typeof l.item !== 'string' || l.item.length > 60) continue;
        const qty = Math.floor(Number(l.qty)), price = Math.floor(Number(l.price)); if (!(qty >= 1 && qty <= MAXQ && price >= 1 && price <= MAXQ)) continue;
        out.listings[id] = { id, seller: l.seller, item: l.item, qty, price, t: Number.isFinite(l.t) ? l.t : Date.now(), ...stampOf(l) };
    }
    if (m.mail && typeof m.mail === 'object') for (const u of Object.keys(m.mail)) {
        if (!Array.isArray(m.mail[u])) continue; const arr = [];
        for (const e of m.mail[u].slice(-MAIL_HARD)) { if (!e || typeof e !== 'object' || typeof e.id !== 'string' || typeof e.item !== 'string' || e.item.length > 60) continue; const qty = Math.floor(Number(e.qty)); if (!(qty >= 1)) continue; arr.push({ id: e.id.slice(0, 60), item: e.item, qty: Math.min(MAXQ, qty), why: typeof e.why === 'string' ? e.why.slice(0, 160) : '', t: Number.isFinite(e.t) ? e.t : Date.now(), ...stampOf(e) }); }
        if (arr.length) out.mail[u] = arr;
    }
    if (m.done && typeof m.done === 'object') { const ks = Object.keys(m.done).slice(-4000); for (const k of ks) if (k.length <= 120) out.done[k] = 1; }
    return out;
}

module.exports = function createExtras(ctx) {
    let db = ctx.db; const { markDirty, activePlayers } = ctx;
    function ensure() {
        if (!db.market || typeof db.market !== 'object' || Object.getPrototypeOf(db.market.listings || {}) !== null || Object.getPrototypeOf(db.market.mail || {}) !== null || Object.getPrototypeOf(db.market.done || {}) !== null) db.market = cleanMarket(db.market);
        return db.market;
    }
    ensure();
    const err = (e, code) => (code ? { error: e, code } : { error: e });
    const itemlv = () => (ctx.itemlv ? ctx.itemlv() : null);
    /* t = { il, rd, iid } da peça com nível ou raridade: a marca já passa a ser de quem recebe, e a peça chega com ela */
    const pushMail = (user, item, qty, why, t) => {
        if (t && t.iid && itemlv()) itemlv().give(user, item, t); else t = null;
        const m = ensure(); const arr = hasOwn(m.mail, user) ? m.mail[user] : (m.mail[user] = []);
        arr.push({ id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), item, qty, why, t: Date.now(), ...(t ? { il: t.il, rd: t.rd, iid: t.iid } : null) });
        if (arr.length > MAIL_HARD) arr.splice(0, arr.length - MAIL_HARD);   // limite de segurança (a entrada normal para antes, em MAIL_SOFT/250)
    };
    /* o que o jogador JÁ gravou no servidor (último save aceito): o mercado só age sobre operações que o save confirmou, então um save recusado/suspenso nunca duplica nem perde */
    const savedPD = (user) => { const u = hasOwn(db.users, user) ? db.users[user] : null; return u && u.playerData && typeof u.playerData === 'object' ? u.playerData : null; };
    const pendingMkt = (user) => { const pd = savedPD(user); return pd && pd.mkt && typeof pd.mkt === 'object' && !Array.isArray(pd.mkt) ? pd.mkt : null; };
    const mailLen = (u) => (hasOwn(db.market.mail, u) ? db.market.mail[u].length : 0);
    /* pedido já atendido: não vale de novo. A lista guarda os últimos 3000 e, por mais antigos que sejam, os que ainda estão pendentes no save de alguém */
    const mark = (k) => {
        const d = db.market.done; d[k] = 1; const ks = Object.keys(d); if (ks.length <= 4000) return; const keep = new Set();
        for (const u of Object.keys(db.users)) { const p = pendingMkt(u); if (p && p.create) keep.add('c:' + u + ':' + p.create.nonce); if (p && p.buy) keep.add('b:' + u + ':' + p.buy.nonce); }
        for (const o of ks.slice(0, ks.length - 3000)) if (!keep.has(o)) delete d[o];
    };
    const pub = (l) => ({ id: l.id, seller: l.seller, item: l.item, qty: l.qty, price: l.price, exp: l.t + LIST_MS, il: l.il, rd: l.rd });

    function market(user, b) {
        const m = ensure(); if (!b || typeof b.a !== 'string') return err('Não foi possível concluir. Tente de novo.');
        switch (b.a) {
            case 'browse': {
                const q = typeof b.q === 'string' ? b.q.toLowerCase().slice(0, 30) : '';
                const list = Object.values(m.listings).filter((l) => !q || l.item.toLowerCase().includes(q)).sort((x, y) => x.price / x.qty - y.price / y.qty).slice(0, 80).map(pub);
                return { ok: true, listings: list, mine: Object.values(m.listings).filter((l) => l.seller === user).map(pub), mail: mailLen(user) };
            }
            case 'create': {
                const item = b.item, qty = Math.floor(Number(b.qty)), price = Math.floor(Number(b.price));
                if (typeof item !== 'string' || !ITEM_RE.test(item) || !(qty >= 1 && qty <= 2147483647) || !(price >= 1 && price <= 2147483647)) return err('Anúncio inválido. Confira o item, a quantidade e o preço.');
                if (MIMIC.NAMES.has(item)) return err('Itens Mímicos são pessoais e não podem ser vendidos.');
                if (RELIC_NAMES.has(item)) return err('Relíquias do Rei são pessoais e não podem ser vendidas.');
                if (HORDA.has(item)) return err('Peças da Horda são pessoais e não podem ser vendidas.');
                { const h = ctx.held && !m.done['c:' + user + ':' + b.nonce] ? ctx.held(user, item, 0) : ''; if (h) return err(h); }   // comprada na vila viva há menos de 3 dias
                if (typeof b.nonce !== 'string' || !NONCE_RE.test(b.nonce)) return err('Não foi possível concluir. Tente de novo.');
                const id = user + ':' + b.nonce;
                if (hasOwn(m.listings, id) || m.done['c:' + id]) return { ok: true, id };   // repetido: já publicado (ou já vendido/retirado: o nonce nunca vale duas vezes)
                if (ctx.knownItem && !ctx.knownItem(item)) return err('Esse item não pode ser anunciado.');
                const pc = (pendingMkt(user) || {}).create;   // o cliente tira o item da mochila e GRAVA o pendente antes de anunciar: sem pendente salvo, não há anúncio
                if (!pc || pc.nonce !== b.nonce || pc.item !== item || pc.qty !== qty || pc.price !== price || (pc.iid || '') !== (b.iid || '')) return err('Guardando o seu progresso. Tente de novo em instantes.', 'PENDING');
                const ads = perksOf(hasOwn(db.users, user) ? db.users[user].role : '').ads; if (Object.values(m.listings).filter((l) => l.seller === user).length >= ads) return err('Você já tem ' + ads + ' anúncios.');
                let tg = null; if (b.iid) { tg = qty === 1 && itemlv() ? itemlv().free(user, item, b.iid) : null; if (!tg) return err('O nível dessa peça não foi confirmado. Ela voltou para você.'); }   // a marca sai de quem anuncia e fica no anúncio
                m.listings[id] = Object.assign({ id, seller: user, item, qty, price, t: Date.now() }, tg); markDirty(); return { ok: true, id };
            }
            case 'buy': {
                if (typeof b.nonce !== 'string' || !NONCE_RE.test(b.nonce) || typeof b.id !== 'string') return err('Não foi possível concluir. Tente de novo.');
                const dk = 'b:' + user + ':' + b.nonce; if (m.done[dk]) return { ok: true, dup: true };
                const l = hasOwn(m.listings, b.id) ? m.listings[b.id] : null; if (!l) return err('Esse anúncio já foi vendido ou retirado.');
                if (l.seller === user) return err('Você não pode comprar o próprio anúncio.');
                // compra em quantidade: qty (inteiro de 1 ao que resta no anúncio); sem qty = o anúncio inteiro. cost = o que o comprador já pagou; tem que bater com a conta do servidor.
                let n = l.qty;
                if (b.qty !== undefined) { if (typeof b.qty !== 'number' || !Number.isInteger(b.qty) || b.qty < 1) return err('Quantidade inválida.'); n = b.qty; }
                if (n > l.qty) return err('O anúncio só tem ' + l.qty + ' unidade(s) agora.');
                const cost = lotCost(l.price, l.qty, n); if (cost === null) return err('Esse anúncio só pode ser comprado inteiro.');
                if (b.cost !== undefined && b.cost !== cost) return err('O preço mudou. Atualize a lista e tente de novo.');
                const pb = (pendingMkt(user) || {}).buy;   // pagamento gravado no servidor antes da compra (mesma regra do anúncio)
                if (!pb || pb.nonce !== b.nonce || pb.id !== b.id || pb.price !== cost || (pb.qty !== undefined ? pb.qty !== n : n !== l.qty)) return err('Guardando o seu progresso. Tente de novo em instantes.', 'PENDING');
                if (mailLen(user) >= MAIL_SOFT) return err('Seu correio está cheio. Esvazie-o antes de comprar.');
                if (mailLen(l.seller) >= MAIL_SOFT) return err('O correio do vendedor está cheio. Tente outro anúncio.');
                mark(dk); const whole = n === l.qty;
                if (whole) { delete m.listings[b.id]; mark('c:' + b.id); }
                else { l.qty -= n; l.price -= cost; }   // o resto continua à venda; a soma dos preços se conserva
                pushMail(user, l.item, n, 'Compra no mercado', l);
                const net = cost - Math.floor(cost * FEE); if (net > 0) pushMail(l.seller, 'Coins', net, 'Venda de ' + n + '× ' + l.item + ' (já descontada a taxa do mercado)');
                markDirty(); return { ok: true, price: cost, qty: n, left: whole ? 0 : l.qty };
            }
            case 'cancel': {
                const l = typeof b.id === 'string' && hasOwn(m.listings, b.id) ? m.listings[b.id] : null; if (!l || l.seller !== user) return err('Anúncio não encontrado.');
                delete m.listings[b.id]; mark('c:' + b.id); pushMail(user, l.item, l.qty, 'Anúncio cancelado', l); markDirty(); return { ok: true };
            }
            case 'mail': return { ok: true, mail: (hasOwn(m.mail, user) ? m.mail[user] : []).slice(0, MAX_MAIL) };
            case 'ack': {
                /* só se confirma o que o save do jogador já traz em mailDone: se o save foi recusado/suspenso, o correio continua guardado e nada se perde */
                const pd = savedPD(user); const saved = new Set(pd && Array.isArray(pd.mailDone) ? pd.mailDone : []);
                const ids = Array.isArray(b.ids) ? b.ids.filter((x) => typeof x === 'string' && saved.has(x)).slice(0, MAX_MAIL) : []; const set = new Set(ids);
                if (hasOwn(m.mail, user) && set.size) { m.mail[user] = m.mail[user].filter((e) => !set.has(e.id)); if (!m.mail[user].length) delete m.mail[user]; markDirty(); }
                return { ok: true };
            }
            default: return err('Não foi possível concluir. Tente de novo.');
        }
    }
    setInterval(() => {   // anúncios vencidos voltam pelo correio
        const m = ensure(), now = Date.now(); let ch = false;
        for (const id of Object.keys(m.listings)) { const l = m.listings[id]; if (now - l.t > LIST_MS) { delete m.listings[id]; mark('c:' + id); pushMail(l.seller, l.item, l.qty, 'Anúncio expirado', l); ch = true; } }
        if (ch) markDirty();
    }, 60000).unref();

    /* ---------- ranking (calculado dos personagens salvos; guardado 30 s) ---------- */
    let rankCache = { t: 0, data: null };
    function computeRanks() {
        const rows = [];
        for (const u of Object.keys(db.users)) {
            const p = db.users[u].playerData; if (!p || typeof p !== 'object' || !p.stats || !p.stats.skills) continue;
            const sk = p.stats.skills; let total = 0, xp = 0; const per = {};
            const ci = (v) => (typeof v === 'number' && Number.isFinite(v)) ? Math.max(0, Math.min(1e12, Math.floor(v))) : 0;
            for (const k of Object.keys(sk)) { const s = sk[k]; if (!s || typeof s.level !== 'number') continue; total += ci(s.level); xp += ci(s.xp); per[k] = { level: ci(s.level), xp: ci(s.xp) }; }
            let kills = 0; if (p.bestiary && typeof p.bestiary === 'object') for (const k of Object.keys(p.bestiary)) kills += ci(p.bestiary[k]);
            rows.push({ u, total, xp, per, kills, title: typeof p.title === 'string' ? p.title.slice(0, 28) : '' });
        }
        return rows;
    }
    function ranking(user, b) {
        const now = Date.now(); if (!rankCache.data || now - rankCache.t > 30000) rankCache = { t: now, data: computeRanks() };
        const rows = rankCache.data; const key = typeof b.k === 'string' && /^[a-z_]{2,20}$/.test(b.k) ? b.k : 'total';
        const val = (r) => key === 'total' ? r.total : key === 'kills' ? r.kills : (r.per[key] ? r.per[key].level : 0);
        const sub = (r) => key === 'kills' ? 0 : key === 'total' ? r.xp : (r.per[key] ? r.per[key].xp : 0);
        const list = rows.filter((r) => val(r) > 0).sort((a, c) => val(c) - val(a) || sub(c) - sub(a) || (a.u < c.u ? -1 : 1));
        const idx = list.findIndex((r) => r.u === user);
        return { ok: true, k: key, top: list.slice(0, 20).map((r, i) => ({ pos: i + 1, u: r.u, v: val(r), title: r.title, on: !!activePlayers[r.u] && now - activePlayers[r.u].lastSeen < 6000 })), me: idx >= 0 ? { pos: idx + 1, v: val(list[idx]) } : null, total: list.length };
    }

    /* ---------- chefe de mundo (Colosso de Pedra): evento do admin (Dev > Eventos), db.toggles.colosso / colossoEm = { m, x, y } / colossoT = quando foi ligado ----------
       Desperta na hora em que é ligado, fica 25 min e volta a cada 1 h contada dali. h = início da vez atual (ms): serve de "número" da vez. */
    const bossT = () => { const g = db.toggles; return g && g.colosso === true && g.colossoEm ? g : null; };
    function bossHour(t) { const g = bossT(); t = t == null ? Date.now() : t; const t0 = (g && g.colossoT) || 0; return t0 + Math.floor((t - t0) / BOSS_PERIOD) * BOSS_PERIOD; }
    function bossInfo() { const g = bossT(); if (!g) return { on: false }; const t = Date.now(), h = bossHour(t), el = t - h, open = el < BOSS_OPEN_MS; return { on: true, h, open, left: open ? BOSS_OPEN_MS - el : 0, next: open ? 0 : BOSS_PERIOD - el, m: g.colossoEm.m, x: g.colossoEm.x, y: g.colossoEm.y }; }
    function bossHere(map) { const i = bossInfo(); return i.on && i.open && i.m === map; }


    // ---- casas de jogadores (porta colocada pelo Dev, vinculada a um dono) ----
    const findUser = (n) => { if (typeof n !== 'string') return null; n = n.trim().slice(0, 40); if (!n) return null; if (Object.prototype.hasOwnProperty.call(db.users, n)) return n; const l = n.toLowerCase(); return Object.keys(db.users).find((k) => k.toLowerCase() === l) || null; };
    const houseOf = (u) => { const pd = db.users[u] && db.users[u].playerData; if (!pd || typeof pd !== 'object') return null; if (!pd.house || typeof pd.house !== 'object') pd.house = { items: [] }; if (!Array.isArray(pd.house.items)) pd.house.items = []; if (!Array.isArray(pd.house.guests)) pd.house.guests = []; return pd.house; };
    function house(user, b) {
        b = b || {};
        if (b.a === 'enter') {
            const owner = findUser(b.owner); if (!owner) return { ok: false, error: (typeof b.owner === 'string' && b.owner.trim()) ? 'Não existe jogador chamado "' + b.owner.trim().slice(0, 30) + '". O Dev precisa informar o nome exato do usuário.' : 'Esta casa ainda não tem morador.' };
            const isAdmin = db.users[user] && db.users[user].role === 'admin', shut = !isAdmin && ctx.whyShut && ctx.whyShut(owner, user); if (shut) return { ok: false, error: shut };   // aluguel vencido (houserent.js)
            const h = houseOf(owner); if (!h) return owner === user ? { ok: true, owner, items: [], guests: [] } : { ok: false, error: 'O morador ainda não arrumou a casa.' };
            const me = user.toLowerCase();
            if (owner !== user && !isAdmin && !h.guests.some((g) => String(g).toLowerCase() === me)) return { ok: false, error: 'Casa de ' + owner + ': você não foi convidado.' };
            return { ok: true, owner, items: h.items.slice(0, 80), guests: owner === user ? h.guests.slice(0, 30) : undefined };
        }
        if (b.a === 'guests') {
            const h = houseOf(user); if (!h) return { ok: false, error: 'Aguarde alguns segundos e tente de novo.' };
            const list = []; (Array.isArray(b.list) ? b.list : []).slice(0, 30).forEach((n) => { const u = findUser(n); if (u && u !== user && !list.includes(u)) list.push(u); });
            const had = h.guests.map((g) => String(g).toLowerCase()), fresh = list.filter((g) => !had.includes(g.toLowerCase())); h.guests = list; const uu = db.users[user]; if (uu && uu.playerData) uu.playerData = Object.assign({}, uu.playerData); markDirty(); if (ctx.onGuest) fresh.forEach((g) => ctx.onGuest(user, g)); return { ok: true, guests: list };
        }
        return { ok: false, error: 'Não foi possível concluir. Tente de novo.' };
    }

    /* ---------- pets e montarias: só ids conhecidos (lista branca) e números limitados ---------- */
    const PETD = require('./public/petdata'), PET_IDS = new Set(PETD.PET_IDS), MOUNT_IDS = new Set(PETD.MOUNT_IDS), PET_MAX = PETD.PET_MAX;   // níveis, curvas e bônus: o mesmo arquivo do navegador
    const PET_RIDE = new Set(PETD.PET_IDS.filter((k) => PETD.PETS[k][0] >= PETD.PET_RIDE_RAR));   // montáveis: só de raro para cima
    const PET_MODES = new Set(['follow', 'attack', 'items', 'coins', 'all']);
    const pInt = (v, a, b, d) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
    function cleanPetSync(p) { if (!p || typeof p !== 'object' || Array.isArray(p) || typeof p.id !== 'string' || !PET_IDS.has(p.id)) return null; const l = pInt(p.l, 1, PET_MAX, 1); return { id: p.id, l, m: (p.m && l >= PET_MAX && PET_RIDE.has(p.id)) ? 1 : 0 }; }   // m: 1 = o jogador está montado no pet (só na forma final e raro para cima)
    const MOUNT_MAXLVL = PETD.MOUNT_MAX, mountNeed = PETD.mountNeed;
    function cleanMountStage(v) { return pInt(v, 0, 3, 0); }
    function cleanMountId(m) { return typeof m === 'string' && MOUNT_IDS.has(m) ? m : null; }
    function cleanPetData(pd) {
        if (!pd || typeof pd !== 'object') return;
        PETD.migrate(pd);   // save de uma aba com o jogo antigo: níveis na escala nova (petdata.js)
        const nm = (s) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 14) : '');
        const st = (v) => { if (!v || typeof v !== 'object' || Array.isArray(v)) return null; const o = { lvl: pInt(v.lvl, 1, PET_MAX, 1), xp: pInt(v.xp, 0, 1e9, 0) }; if (o.lvl >= PET_MAX) o.xp = 0; const n = nm(v.name); if (n) o.name = n; return o; };
        if (pd.pets !== undefined) { const out = {}; if (pd.pets && typeof pd.pets === 'object' && !Array.isArray(pd.pets)) for (const k of Object.keys(pd.pets)) { if (!PET_IDS.has(k)) continue; const s = st(pd.pets[k]); if (s) out[k] = s; } pd.pets = out; }
        if (pd.pet !== undefined) {
            let o = null; const v = pd.pet;
            if (v && typeof v === 'object' && !Array.isArray(v) && typeof v.id === 'string' && PET_IDS.has(v.id)) { o = st(v) || { lvl: 1, xp: 0 }; o.id = v.id; o.mode = PET_MODES.has(v.mode) ? v.mode : 'follow'; }
            pd.pet = o;
        }
        if (pd.mounts !== undefined) {   // montarias: {lvl 1..100, xp, name?}; o formato antigo (1) vira nível 1
            const out = {}; if (pd.mounts && typeof pd.mounts === 'object' && !Array.isArray(pd.mounts)) for (const k of Object.keys(pd.mounts)) {
                if (!MOUNT_IDS.has(k) || !pd.mounts[k]) continue; const v = pd.mounts[k];
                if (typeof v !== 'object' || Array.isArray(v)) { out[k] = { lvl: 1, xp: 0 }; continue; }
                const o = { lvl: pInt(v.lvl, 1, MOUNT_MAXLVL, 1), xp: pInt(v.xp, 0, 1e9, 0) }; if (o.lvl >= MOUNT_MAXLVL) o.xp = 0; else o.xp = Math.min(o.xp, mountNeed(o.lvl) - 1);
                const n = nm(v.name); if (n) o.name = n; out[k] = o;
            } pd.mounts = out;
        }
        if (pd.mount !== undefined) pd.mount = cleanMountId(pd.mount);
        if (pd.mountPct !== undefined) { const n = Math.floor(Number(pd.mountPct)); pd.mountPct = Number.isFinite(n) ? Math.floor(Math.max(0, Math.min(40, n)) / 5) * 5 : 0; }   // % do XP do jogador que vai para a montaria equipada: 0..40, passos de 5
        if (pd.petsOpts !== undefined) { const v = pd.petsOpts; pd.petsOpts = (v && typeof v === 'object' && !Array.isArray(v)) ? { auto: v.auto === false ? false : true } : { auto: true }; }
    }

    /* presente do admin: entra no mesmo correio do mercado (id único, entrega com confirmação, fica na fila se a mochila estiver cheia) */
    function giveMail(user, item, qty, msg) {
        const m = ensure(); const arr = hasOwn(m.mail, user) ? m.mail[user] : []; if (arr.length >= 250) return null;
        if (qty > 1 && ctx.stackable && ctx.stackable(item) === false) qty = 1;   // última defesa: item não empilhável nunca sai em lote por presente/missão (as rotas já recusam antes)
        const why = 'Presente' + (msg ? ': ' + msg : ''); pushMail(user, item, qty, why); markDirty();
        const a = m.mail[user]; return a[a.length - 1].id;
    }
    /* painel do admin: correio pendente de um jogador e remoção de entradas (o item some antes de o jogador resgatar) */
    function mailOf(user) { const m = ensure(); return hasOwn(m.mail, user) ? m.mail[user] : []; }
    function mailRemove(user, id, item, qty) {   // tira qty unidades (ou a entrada inteira) de uma entrada do correio; devolve quantas saíram
        const m = ensure(); if (!hasOwn(m.mail, user)) return 0; const arr = m.mail[user]; const i = arr.findIndex((e) => e && e.id === id && e.item === item); if (i < 0) return 0;
        const e = arr[i]; const n = Math.min(e.qty, qty); if (n >= e.qty) arr.splice(i, 1); else e.qty -= n;
        if (!arr.length) delete m.mail[user]; markDirty(); return n;
    }
    /* presentes antigos de item NÃO empilhável com quantidade > 1 (ex.: 999 espadas) nunca cabem na mochila e ficam presos no correio: viram 1 */
    function fixGiftStacks(log) {
        const m = ensure(); let n = 0; if (!ctx.stackable) return 0;
        for (const u of Object.keys(m.mail)) for (const e of m.mail[u]) {
            if (!e || !(e.qty > 1) || !/^(Presente|Missão especial)/.test(e.why || '') || ctx.stackable(e.item) !== false) continue;
            if (log) try { log(u, e); } catch (er) { }
            e.qty = 1; n++;
        }
        if (n) markDirty(); return n;
    }
    function rebind(nd) { db = nd; ensure(); rankCache = { t: 0, data: null }; }
    return { giveMail, pushMail: (user, item, qty, why) => { ensure(); pushMail(user, item, qty, why); markDirty(); }, mailOf, mailRemove, fixGiftStacks, findUser, house, market, ranking, rebind, lotCost, cleanPetSync, cleanMountId, cleanMountStage, mountNeed, MOUNT_MAXLVL, cleanPetData, bossInfo, bossHour, bossHere, cleanTitle: (s) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 28) : '') };
};
module.exports.cleanMarket = cleanMarket;
