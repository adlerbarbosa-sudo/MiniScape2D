'use strict';
/* Dragonmoor — MERCENÁRIOS no servidor: quem está livre, contrato, luta, queda, fim do contrato e o painel do Admin. Tabelas: mercdata.js. Tela: public/merc.js e public/mercadm.js.
   • Ninguém recebe posição de mercenário: ele anda na trilha de quem o contratou, e cada navegador desenha isso sozinho. Daqui saem só fatos: quem está com quem, saúde e golpes.
   • Três contratos: CHEFE (até 4, um chefe, até ele cair), ITEM (até 2, só nos monstros que soltam o item, até ele cair) e LIVRE (até 2, qualquer monstro comum, tempo curto, sem devolução).
     Fora do que foi contratado eles só seguram o monstro e curam: não tiram vida (serve). Escolta de carga e alvo da missão do Rei seguem como sempre.
   • O jogador tem de lutar. Mercenário só bate no monstro em que o contratante bateu há poucos segundos, tira no máximo uma parte da vida dele (D.SHARE) e nunca dá o golpe final:
     loot, missão e XP seguem as regras de sempre, e o XP cai junto, porque ele é pago por dano causado.
   • Ficam de fora: Colosso, invasão, ataque aos portões, Fenda, casas e salas de guilda, e a espécie de uma prova do Rei em andamento.
   • Moeda: a conta paga tudo na contratação (mochila GRAVADA, irev sobe junto, o mesmo caminho do Ferreiro). O que volta, volta pelo correio. Nada disso cria moeda.
   • O tempo do contrato só corre com o jogador no jogo. Reinício do servidor não gasta contrato.
   Guardado em db.merc = { on, d } (d = o estado em texto), fora do mundo salvo.
   • Item: equipamento quem sorteia é o servidor, e ele mesmo vê que caiu (achou). O resto quem sorteia é o navegador de quem matou, e ele avisa ({ a: 'achou' }). O contrato nunca muda a chance.
   C (contrato) = { id, u, m: [ids], alvo: { sp, n, feito } | { item } | { livre: 1 } | { carga }, dur, gasto, pago, premio, taxa, ext, map, off }. taxa: moedas por minuto e por mercenário, para estender. n > 1: contrato antigo, por quantidade, que segue até o fim
   POST /api/merc { a: 'casa' } · { a: 'preco', t: 'chefe' | 'item' | 'livre', m, sp, item } · { a: 'contrata', ..., preco } · { a: 'estende', preco } · { a: 'achou', item } · { a: 'cancela' } · { a: 'levanta', i } · { a: 'quem', i } */
const D = require('./mercdata.js'), BAL = require('./public/balance.js');
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), nul = () => Object.create(null);
const int = (v, a, b, d) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? clamp(v, a, b) : d; }, DAY24 = 86400000, SAVE_MS = 60000, SEEN = 15000, FIM = 9000, LOG = 40, ULT = 300;   // ULT: de quantas contas se lembra o último contrato
const cleanDB = (d) => (isObj(d) ? { on: d.on !== false, d: typeof d.d === 'string' && d.d.length < 200000 ? d.d : '' } : { on: true, d: '' });

module.exports = function createMerc(o) {   // o: { getDB, sec, invRev, persistNow, markDirty, players(), mobs(), mobPos(), species(m, id), maxHp(m, id), mail(user, item, q, msg), special(m, id, user), prova(user, sp), golpe(m, id, dano, user) -> dano aceito ou null, soDono(id), now, rnd }
    const now = o.now || Date.now, rnd = o.rnd || Math.random, db = () => o.getDB(), cfg = () => db().merc || (db().merc = cleanDB(null)), no = (status, error, x) => Object.assign({ status, error }, x);
    let S = null, dirtyAt = 0, last = 0, seq = 1; const spent = { n: 0, ms: 0, max: 0 }, subs = {};
    /* números que só vivem na memória: versão por mapa e por conta (o navegador só recebe o que mudou), dano por monstro e quem segura quem */
    let vm = nul(), vu = nul(), vh = nul(), dano = nul(), ev = [], segura = nul();
    const on = (e, fn) => { (subs[e] || (subs[e] = [])).push(fn); }, emit = (e, d) => { for (const fn of subs[e] || []) try { fn(JSON.parse(JSON.stringify(d))); } catch (er) { console.error('[mercenários] ' + e, er); } };
    const rule = (k) => (own(S.rule, k) ? S.rule[k] : D.RULES[k][0]), say = (x) => { S.log.push([now(), x]); if (S.log.length > LOG) S.log.shift(); };
    const map2 = (m) => { if (m) vm[m] = ++seq; }, me = (u) => { vu[u] = ++seq; };

    /* ============================ GENTE ============================ */
    const NAMED = nul(); D.NAMED.forEach((q) => { NAMED[q[0]] = q; });
    const born = (q) => ({ n: q[1], k: q[3], r: q[4], lv: D.RANKS[q[4]].lv, hp: 1, c: 200, st: 'livre', ate: 0, ami: {}, feitos: 0, quedas: 0 });
    function fresh() { const s = { v: 1, t: now(), id: 1, npc: {}, con: {}, dev: {}, led: {}, ult: {}, rule: {}, log: [], tot: { pagas: 0, devolvidas: 0, contratos: 0, cumpridos: 0, quedas: 0 } }; for (const q of D.NAMED) s.npc[q[0]] = born(q); return s; }
    function clean(d) {
        if (!isObj(d) || d.v !== 1 || !isObj(d.npc) || !isObj(d.con)) return null; const s = fresh(); s.t = int(d.t, 0, 9e15, now()); s.id = int(d.id, 1, 1e12, 1);
        for (const i of Object.keys(d.npc)) { const n = d.npc[i], q = own(s.npc, i) ? s.npc[i] : /^r\d{1,9}$/.test(i) && isObj(n) && own(D.CLASSES, n.k) ? (s.npc[i] = { n: String(n.n).slice(0, 24), k: n.k, r: 0, lv: 14, hp: 1, c: 0, st: 'livre', ate: 0, ami: {}, feitos: 0, quedas: 0, sx: n.sx === 'f' ? 'f' : 'm', look: int(n.look, 0, 1e6, 0) }) : null; if (!q || !isObj(n)) continue;
            q.lv = clamp(Number(n.lv) || q.lv, 1, D.RANKS[q.r].teto); q.hp = clamp(Number(n.hp) || 1, 0.01, 1); q.c = int(n.c, 0, 1e7, 0); q.st = ['livre', 'contrato', 'ferido', 'folga', 'estrada', 'caido'].includes(n.st) ? n.st : 'livre'; q.ate = int(n.ate, 0, 9e15, 0); q.feitos = int(n.feitos, 0, 1e9, 0); q.quedas = int(n.quedas, 0, 9, 0); if (isObj(n.ami)) for (const u of Object.keys(n.ami).slice(0, 12)) q.ami[u] = int(n.ami[u], 0, 99, 0); }
        for (const u of Object.keys(d.con)) { const c = d.con[u]; if (!isObj(c) || !Array.isArray(c.m) || !isObj(c.alvo) || c.fim) continue; const m = c.m.filter((i) => own(s.npc, i)).slice(0, D.ESCOLTA); if (!m.length) continue; s.con[u] = { id: int(c.id, 1, 1e12, 1), u, m, alvo: c.alvo.carga ? { carga: String(c.alvo.carga).slice(0, 40) } : c.alvo.livre ? { livre: 1 } : typeof c.alvo.item === 'string' ? { item: c.alvo.item.slice(0, 60) } : { sp: String(c.alvo.sp), n: int(c.alvo.n, 1, 999, 1), feito: int(c.alvo.feito, 0, 999, 0) }, dur: int(c.dur, 1000, 1e9, 6e5), gasto: int(c.gasto, 0, 1e9, 0), pago: int(c.pago, 0, 1e9, 0), premio: int(c.premio, 0, 1e9, 0), map: '', off: int(c.off, 0, 9e15, 0), dano: int(c.dano, 0, 1e12, 0), ext: int(c.ext, 0, 99, 0) }; const k = s.con[u]; k.taxa = c.taxa > 0 && c.taxa < 1e6 ? +c.taxa : k.pago / Math.max(1, k.dur / 60000) / m.length; }
        for (const i of Object.keys(s.npc)) { const n = s.npc[i]; if (n.st === 'caido') n.st = 'contrato'; if (n.st === 'contrato' && !Object.values(s.con).some((c) => c.m.includes(i))) { if (/^r\d/.test(i)) delete s.npc[i]; else n.st = 'livre'; } }
        if (isObj(d.dev)) for (const u of Object.keys(d.dev)) { const q = int(d.dev[u], 0, 1e9, 0); if (q) s.dev[u] = q; } if (isObj(d.led)) for (const u of Object.keys(d.led).slice(0, 5000)) if (Array.isArray(d.led[u])) s.led[u] = d.led[u].filter((x) => Number.isFinite(x)).slice(-100);
        if (isObj(d.ult)) for (const u of Object.keys(d.ult).slice(-ULT)) { const q = d.ult[u]; if (isObj(q) && ['chefe', 'item', 'livre'].includes(q.t) && Array.isArray(q.m)) s.ult[u] = { t: q.t, sp: q.sp ? String(q.sp).slice(0, 60) : undefined, item: q.item ? String(q.item).slice(0, 60) : undefined, m: q.m.filter((i) => typeof i === 'string' && i.length < 24).slice(0, D.ESCOLTA) }; }
        if (isObj(d.rule)) for (const k of Object.keys(D.RULES)) if (own(d.rule, k) && Number.isFinite(d.rule[k])) s.rule[k] = clamp(d.rule[k], D.RULES[k][1], D.RULES[k][2]); if (Array.isArray(d.log)) s.log = d.log.filter((l) => Array.isArray(l) && typeof l[1] === 'string').slice(-LOG); if (isObj(d.tot)) for (const k of Object.keys(s.tot)) s.tot[k] = int(d.tot[k], 0, 9e15, 0); return s;
    }
    function load() { if (S || !cfg().on || !db().npcDB || !db().worldData) return S; try { S = cfg().d ? clean(JSON.parse(cfg().d)) : null; } catch (e) { S = null; } if (!S) S = fresh(); const gap = now() - S.t; if (gap > 0) for (const c of Object.values(S.con)) if (c.off) c.off += gap; last = now(); return S; }   // servidor parado não conta como jogador sumido
    function store(force) { if (!S) return; const t = now(); if (!force && t - dirtyAt < SAVE_MS) return; dirtyAt = t; S.t = t; db().merc = { on: cfg().on, d: JSON.stringify(S) }; if (!force) o.markDirty(); }

    const rank = (n) => D.RANKS[n.r], cls = (n) => D.CLASSES[n.k], maxHp = (n) => Math.round(BAL.maxHpForLevel(n.lv) * cls(n).vida);
    const busy = () => { let c = 0; for (const n of Object.values(S.npc)) if (n.st === 'contrato' || n.st === 'caido' || n.st === 'estrada') c++; return c; };
    /* recruta: nasce quando alguém precisa e vai embora no fim do contrato */
    function recruit(k) { const used = new Set(Object.values(S.npc).map((n) => n.n)), L = D.RECRUTAS.filter((q) => !used.has(q[0])), q = L.length ? L[Math.floor(rnd() * L.length)] : D.RECRUTAS[Math.floor(rnd() * D.RECRUTAS.length)], id = 'r' + S.id++; S.npc[id] = { n: q[0], sx: q[1], look: Math.floor(rnd() * 1e6), k, r: 0, lv: D.RANKS[0].lv, hp: 1, c: 0, st: 'livre', ate: 0, ami: {}, feitos: 0, quedas: 0 }; return id; }
    const freeUp = (id) => { const n = S.npc[id]; if (!n) return; if (/^r\d/.test(id)) { delete S.npc[id]; return; } n.ate = 0; n.st = 'livre'; };
    const card = (id) => { const n = S.npc[id], q = NAMED[id]; if (!n) return null; const L = q ? { sex: q[2], race: q[5], hairStyle: q[6], hair: q[7], skin: q[8], beard: q[9] } : { sex: n.sx, race: 'human', hairStyle: n.look % 8, hair: D.HAIR[n.look % D.HAIR.length], skin: D.SKIN[(n.look >> 3) % D.SKIN.length], beard: n.sx === 'm' && n.look % 3 === 0 ? 1 : 0 }; return [id, n.n, n.k, n.r, Math.floor(n.lv), L]; };

    /* ============================ PREÇO ============================
       diária do posto x tipo x tempo + um pedaço das moedas que os alvos costumam soltar. Mais caro quando quase todos estão ocupados, mais barato para quem já trabalhou com ele */
    const defOf = (sp) => (typeof sp === 'string' && db().npcDB && own(db().npcDB, sp) ? db().npcDB[sp] : null), boss = (d) => !!d && d.group === 'chefe';
    const coinsOf = (d) => String((d && d.lootStr) || '').split('|').reduce((a, p) => { const q = p.split(','); return q[0].trim() === 'Coins' ? a + (parseFloat(q[1]) || 0) * ((parseInt(q[2]) || 1) + 1) / 2 : a; }, 0);
    const calls = () => { const named = D.NAMED.length; let b = 0; for (const i in NAMED) if (S.npc[i].st !== 'livre') b++; return b / named; };
    function priceOne(n, u, min) { const f = clamp(n.ami[u] || 0, 0, 5) * 0.02; return rank(n).base * cls(n).preco * (0.4 + 0.6 * min / 20) * (1 + 0.3 * calls()) * (1 - f); }
    const TAB = 20, PARTE = 0.12, corte = (d) => (d ? Math.round(coinsOf(d) * PARTE * rule('preco') * 10) / 10 : undefined);   // a tabela dos postos é por 20 minutos · PARTE: das moedas que o chefe costuma soltar, quanto cada mercenário cobra a mais
    function total(list, u, t, d, q) {   // d: o chefe (contrato de chefe, ou o mais rico dos que soltam o item) · q: o item
        const min = rule(t === 'livre' ? 'minLivre' : 'minutos'), a = list.reduce((s, n) => s + priceOne(n, u, t === 'livre' ? TAB : min), 0), cut = d ? coinsOf(d) * PARTE * list.length : 0, x = t === 'livre' ? rule('livre') : t === 'item' ? q.f * rule('caca') : 1;
        return { min, preco: Math.max(5, Math.round((a + cut) * x * rule('preco'))) };
    }

    /* ---------- monstros que existem no mundo, para escolher o alvo ---------- */
    let spv, spl = [], itl = [], itm = nul(); const pode = (n) => { const q = db().itemDB && own(db().itemDB, n) ? db().itemDB[n] : null; return !!q && !D.NUNCA.test(n) && !q.petId && !q.mountId && q.type !== 'pet' && q.type !== 'mount'; };
    function targets() {
        if (spv === db().mapVersion && spl.length) return spl; spv = db().mapVersion; const W = db().worldData || {}, M = nul(); for (const m of Object.keys(W)) { if (D.FORA.test(m) || !Array.isArray(W[m].entities)) continue; for (const e of W[m].entities) if (e && e.type === 'enemy') { const d = defOf(e.dbKey); if (!d || !(d.hp > 0) || !(d.maxHit > 0) || e.dbKey === 'wboss_golem') continue; const q = M[e.dbKey] || (M[e.dbKey] = {}); q[m] = (q[m] || 0) + 1; } }
        spl = Object.keys(M).map((sp) => { const d = defOf(sp), maps = Object.keys(M[sp]).sort((a, b) => M[sp][b] - M[sp][a]); return { sp, n: d.name, lv: BAL.mobLevelOf(d), ch: boss(d) ? 1 : 0, m: maps.slice(0, 3).map((k) => W[k].name || k) }; }).sort((a, b) => a.lv - b.lv || (a.n < b.n ? -1 : 1));
        /* itens que dá para caçar: o que esses monstros soltam e não cai quase sempre. itm: item -> { n, p: melhor chance, f: vezes a tabela, de: [monstros, do que mais solta para o que menos solta] } */
        itm = nul(); for (const q of spl) for (const x of String(defOf(q.sp).lootStr || '').split('|')) { const y = x.split(','), n = y[0].trim(), p = Math.min(1, parseFloat(y[1])); if (y.length < 3 || !(p > 0) || !pode(n)) continue; const I = itm[n] || (itm[n] = { n, p: 0, de: [] }), w = I.de.find((z) => z.sp === q.sp); if (w) w.p = Math.max(w.p, p); else I.de.push({ sp: q.sp, n: q.n, lv: q.lv, ch: q.ch, m: q.m, p }); I.p = Math.max(I.p, p); }
        for (const n in itm) { const I = itm[n]; if (I.p >= D.RARO.max) { delete itm[n]; continue; } I.f = Math.round(D.raridade(I.p) * 100) / 100; I.de.sort((a, b) => b.p - a.p || a.lv - b.lv); } itl = Object.keys(itm).map((n) => itm[n]).sort((a, b) => a.de[0].lv - b.de[0].lv || (a.n < b.n ? -1 : 1)); return spl;
    }
    const caca = (n) => { targets(); return typeof n === 'string' && itm[n] ? itm[n] : null; }, solta = (n, sp) => { const I = caca(n); return !!I && I.de.some((q) => q.sp === sp); }, rico = (I) => I.de.reduce((a, q) => (q.ch && (!a || coinsOf(defOf(q.sp)) > coinsOf(a)) ? defOf(q.sp) : a), null);
    const isBoss = (sp) => targets().some((q) => q.sp === sp && q.ch);

    /* ============================ CONTRATO ============================ */
    const lvlOf = (u) => { const U = own(db().users, u) ? db().users[u] : null; return BAL.combatLevel(U && U.playerData && U.playerData.stats && U.playerData.stats.skills); };
    const today = (u) => { const t = now(), l = (S.led[u] || []).filter((x) => t - x < DAY24); if (l.length) S.led[u] = l; else delete S.led[u]; return l.length; };
    const inHall = (u) => { const p = own(o.players(), u) ? o.players()[u] : null; return !!p && p.map === 'aventureiros'; };
    /* pedido: m = lista de ids da casa ou 'r:tipo' (um recruta daquele tipo) */
    function pick(u, m, max) {
        if (!Array.isArray(m) || !m.length) return no(400, 'Escolha quem vai com você.'); if (m.length > max) return no(400, 'Para este contrato vão no máximo ' + max + '.'); const L = [], lv = lvlOf(u), seen = new Set();
        for (const q of m) {
            if (typeof q !== 'string') return no(400, 'Pedido inválido.'); if (q.startsWith('r:')) { if (!own(D.CLASSES, q.slice(2))) return no(400, 'Pedido inválido.'); L.push({ id: q, n: { k: q.slice(2), r: 0, lv: D.RANKS[0].lv, ami: {} } }); continue; }
            if (!own(S.npc, q) || !NAMED[q] || seen.has(q)) return no(400, 'Pedido inválido.'); seen.add(q); const n = S.npc[q]; if (n.st !== 'livre') return no(400, n.n + ' não está livre agora.', { re: 1 }); if (lv < rank(n).pede) return no(400, n.n + ' só trabalha com quem tem nível de combate ' + rank(n).pede + ' ou mais.'); L.push({ id: q, n });
        } return { L };
    }
    function quote(u, b) {
        const t = b.t === undefined && isBoss(b.sp) ? 'chefe' : b.t; if (t !== 'chefe' && t !== 'item' && t !== 'livre') return no(400, 'Os contratos mudaram. Recarregue a página para ver os novos.'); const I = t === 'item' ? caca(b.item) : null;
        if (t === 'chefe' && !isBoss(b.sp)) return no(400, 'Esse contrato é só para chefes.'); if (t === 'item' && !I) return no(400, 'A guilda não caça esse item.'); const p = pick(u, b.m, t === 'chefe' ? D.ESCOLTA : D.DUPLA); if (p.status) return p;
        const q = total(p.L.map((x) => x.n), u, t, t === 'chefe' ? defOf(b.sp) : I && rico(I), I); return { ok: true, t, L: p.L, alvo: t === 'chefe' ? { sp: b.sp, n: 1, feito: 0 } : I ? { item: I.n } : { livre: 1 }, min: q.min, preco: q.preco, premio: t === 'chefe' ? Math.floor(q.preco * D.PREMIO) : 0, parte: share(p.L.length, t === 'chefe') };
    }
    const nomeAlvo = (a) => (a.carga ? 'carga na estrada' : a.livre ? 'ajuda livre' : a.item ? 'caça a ' + a.item : ((defOf(a.sp) || {}).name || a.sp) + (a.n > 1 ? ' ' + a.feito + '/' + a.n : ''));
    /* o último contrato de cada um, para repetir com um toque. Quem não está livre é trocado por um recruta do mesmo tipo */
    function ultimo(u) { const q = own(S.ult, u) ? S.ult[u] : null; if (!q) return undefined; const lv = lvlOf(u), troca = [], m = q.m.map((i) => { if (i.startsWith('r:')) return i; const n = own(S.npc, i) && NAMED[i] ? S.npc[i] : null; if (n && n.st === 'livre' && lv >= rank(n).pede) return i; if (!NAMED[i]) return ''; troca.push(NAMED[i][1]); return 'r:' + NAMED[i][3]; }).filter(Boolean), r = quote(u, { t: q.t, sp: q.sp, item: q.item, m }); return r.ok ? { t: q.t, sp: q.sp, item: q.item, m, preco: r.preco, min: r.min, n: r.alvo.sp ? defOf(q.sp).name : '', troca } : undefined; }
    function lembra(u, q, m) { delete S.ult[u]; S.ult[u] = { t: q.t, sp: q.alvo.sp, item: q.alvo.item, m: m.slice() }; const k = Object.keys(S.ult); if (k.length > ULT) delete S.ult[k[0]]; }
    const share = (n, ch) => Math.min(rule('parte'), D.SHARE[clamp(n, 0, 4)]) * (ch ? rule('chefe') : 1);
    const coinQty = (x) => (Number.isInteger(x.qty) && x.qty > 0 ? x.qty : 1);
    function charge(pd, q) { const inv = Array.isArray(pd.inventory) ? pd.inventory : [], C = (x) => x && x.name === 'Coins'; if (inv.reduce((a, x) => a + (C(x) ? coinQty(x) : 0), 0) < q) return false; for (let i = inv.length - 1; i >= 0 && q > 0; i--) { const x = inv[i]; if (!C(x)) continue; const h = coinQty(x); if (h > q) { x.qty = h - q; q = 0; } else { q -= h; inv.splice(i, 1); } } return true; }
    /* cobra na mochila gravada. fn() roda depois de conferir que dá, e antes de gravar */
    function pay(u, q, ip, what, fn) { const U = own(db().users, u) ? db().users[u] : null; if (!U || !isObj(U.playerData)) return no(400, 'Não deu agora. Tente de novo.'); const pd = JSON.parse(JSON.stringify(U.playerData)); if (pd.escrow || (pd.mkt && (pd.mkt.create || pd.mkt.buy || pd.mkt.gild))) return no(409, 'Termine a troca ou o anúncio antes.'); if (!charge(pd, q)) return no(400, 'Faltam moedas.'); fn(); pd.irev = o.invRev(U) + 1; U.playerData = pd; o.sec.slog('MERC', u, ip, what); store(true); o.persistNow(); return { ok: true, irev: pd.irev }; }
    const back = (u, q, msg) => { q = Math.floor(q); if (!(q > 0)) return 0; if (!own(db().users, u)) return 0; S.tot.devolvidas += q; const all = q + (S.dev[u] || 0); delete S.dev[u]; if (!o.mail(u, 'Coins', all, msg)) S.dev[u] = all; return q; };   // correio cheio: fica guardado e tenta de novo

    function open(u, L, alvo, min, preco) { const m = L.map((x) => (x.id.startsWith('r:') ? recruit(x.n.k) : x.id)), c = { id: S.id++, u, m, alvo, dur: Math.round(min * 60000), gasto: 0, pago: preco, premio: alvo.item || alvo.livre ? 0 : Math.floor(preco * D.PREMIO), taxa: preco / min / m.length, ext: 0, map: '', off: 0, dano: 0 }; for (const i of m) { const n = S.npc[i]; n.st = 'contrato'; n.hp = 1; n.quedas = 0; n.ate = 0; } S.con[u] = c; (S.led[u] || (S.led[u] = [])).push(now()); S.tot.contratos++; S.tot.pagas += preco; me(u); map2('aventureiros'); return c; }
    function hire(u, b, ip) {
        if (own(S.con, u) && !S.con[u].fim) return no(400, 'Você já tem um contrato. Termine ou cancele antes.'); if (!inHall(u)) return no(400, 'Contrate na Casa dos Aventureiros.'); if (today(u) >= rule('porDia')) return no(400, 'Chega por hoje: a guilda só faz ' + rule('porDia') + ' contratos por dia com cada um.');
        if (own(S.con, u)) drop(u); const q = quote(u, b); if (q.status) return q; if (busy() + q.L.length > rule('juntos')) return no(400, 'Todo mundo está na estrada agora. Volte daqui a pouco.'); if (b.preco !== q.preco) return no(409, 'O preço mudou. Confira e tente de novo.', { re: 1, preco: q.preco });
        const r = pay(u, q.preco, ip, 'contratou ' + q.L.map((x) => x.id).join('+') + ': ' + nomeAlvo(q.alvo) + ' por ' + q.preco, () => { const c = open(u, q.L, q.alvo, q.min, q.preco); lembra(u, q, b.m); say(u + ' contratou ' + c.m.map((i) => S.npc[i].n).join(' e ') + ': ' + nomeAlvo(q.alvo) + '.'); }); if (!r.ok) return r;
        emit('contrato', { user: u, id: S.con[u].id, alvo: S.con[u].alvo, quantos: S.con[u].m.length, preco: q.preco }); return Object.assign(r, { preco: q.preco, eu: mine(u) });
    }
    /* mais tempo no mesmo contrato, de qualquer lugar: o preço por minuto é o do próprio contrato, por quem ainda está de pé nele */
    const maisCusta = (c) => (c.fim || c.alvo.carga || c.ext >= D.ESTENDE.vezes ? 0 : Math.max(5, Math.round(c.taxa * D.ESTENDE.min * c.m.length)));
    function estende(u, b, ip) {
        const c = own(S.con, u) ? S.con[u] : null; if (!c || c.fim) return no(400, 'Esse contrato já acabou.'); const q = maisCusta(c); if (!q) return no(400, c.alvo.carga ? 'Eles vão até o fim da viagem.' : 'Este contrato já foi estendido ' + D.ESTENDE.vezes + ' vezes. Depois dele, contrate de novo.'); if (b.preco !== q) return no(409, 'O preço mudou. Confira e tente de novo.', { re: 1, preco: q });
        const r = pay(u, q, ip, 'estendeu ' + nomeAlvo(c.alvo) + ' por ' + q, () => { c.dur += D.ESTENDE.min * 60000; c.pago += q; c.ext++; S.tot.pagas += q; me(u); say(u + ' estendeu o contrato: ' + nomeAlvo(c.alvo) + '.'); }); return r.ok ? Object.assign(r, { preco: q, eu: mine(u) }) : r;
    }
    /* o item da caça caiu. l: o que o servidor acabou de pôr no chão para esta conta. Devolve a posição do item na lista (ele fica guardado para quem contratou) ou -1 */
    function achou(u, map, l) { const c = S && own(S.con, u) ? S.con[u] : null; if (!c || c.fim || !c.alvo.item || c.map !== map || D.FORA.test(map)) return -1; const i = l.indexOf(c.alvo.item); if (i >= 0) end(u, 'alvo'); return i; }
    /* o que volta. Chefe: cancelou antes de lutar, quase tudo; no meio, metade do tempo que faltava e o prêmio; tempo acabou, só o prêmio; caiu, nada. Item: igual, sem prêmio. Livre: nada */
    function refund(c, how) { const base = c.pago - c.premio, left = clamp(1 - c.gasto / c.dur, 0, 1); if (how === 'alvo' || (c.alvo.livre && how !== 'servidor')) return 0; if (how === 'tempo') return c.premio; if (how === 'cedo') return Math.floor(c.pago * 0.9); if (how === 'servidor') return c.pago; return Math.floor(base * left * 0.5) + c.premio; }
    function end(u, how) {
        const c = S.con[u]; if (!c || c.fim) return 0; const bom = how === 'alvo' || (how === 'tempo' && !!c.alvo.livre); if (how === 'cancela' && c.gasto < 90000 && !c.dano && !(c.alvo.feito > 0)) how = 'cedo'; const names = c.m.map((i) => S.npc[i].n), v = refund(c, how), earn = Math.max(0, c.pago - v) / Math.max(1, c.m.length);
        const WHY = { alvo: 'contrato cumprido', tempo: 'o tempo acabou', cancela: 'contrato cancelado', cedo: 'contrato cancelado', sumiu: 'você ficou fora', feridos: 'todos caíram', servidor: 'a guilda fechou' }; if (v) back(u, v, 'Guilda dos Aventureiros, ' + WHY[how]);
        for (const i of c.m) { const n = S.npc[i]; n.c += Math.round(earn * 0.7); if (bom) { n.feitos++; n.lv = Math.min(rank(n).teto, n.lv + 0.15); n.ami[u] = Math.min(99, (n.ami[u] || 0) + 1); const k = Object.keys(n.ami); if (k.length > 12) { k.sort((a, b) => n.ami[a] - n.ami[b]); delete n.ami[k[0]]; } } n.hp = Math.max(n.hp, 0.3); n.st = 'contrato'; }
        if (bom) { S.tot.cumpridos++; say(names.join(' e ') + ' voltaram: contrato de ' + u + ' cumprido.'); } c.fim = { how, t: now(), volta: v, nomes: names, feito: c.alvo.feito, n: c.alvo.n, sp: c.alvo.sp, porque: WHY[how] }; c.map && map2(c.map); me(u); soltar(c); store(true); o.markDirty(); emit('fim', { user: u, id: c.id, como: how, alvo: c.alvo, devolvido: v }); return v;
    }
    /* depois do adeus, cada um volta para a casa; quem juntou bastante tira folga */
    function drop(u) { const c = S.con[u]; if (!c) return; for (const i of c.m) { const n = S.npc[i]; if (!n) continue; if (n.quedas >= 2) { rest(i); continue; } if (NAMED[i] && n.c >= D.FOLGA && rnd() < 0.5) { n.st = 'folga'; n.ate = now() + 20 * 60000 * (1 + rnd()); n.c = Math.round(n.c * 0.6); say(n.n + ' juntou um bom dinheiro e tirou folga.'); } else freeUp(i); } delete S.con[u]; if (c.map) map2(c.map); me(u); map2('aventureiros'); }
    const rest = (i) => { const n = S.npc[i]; if (!NAMED[i]) { delete S.npc[i]; return; } n.st = 'ferido'; n.ate = now() + D.FERIDO; n.quedas = 0; say(n.n + ' voltou machucado e está se tratando.'); };
    const soltar = (c) => { for (const k of Object.keys(segura)) if (c.m.includes(segura[k].i)) { delete segura[k]; } };

    /* ============================ LUTA ============================ uma vez por segundo, só para quem tem contrato e está no jogo */
    const mobAt = (m, id) => { const p = o.mobPos()[m] && o.mobPos()[m][id]; return p ? { x: p.x + 20, y: p.y + 24 } : null; }, key = (m, id) => m + '|' + id;
    const push = (m, e) => { const w = donoDe(e[0]), p = w && o.players()[w]; ev.push([++seq, m, e, p ? p.x : 0, p ? p.y : 0]); vh[m] = seq; if (ev.length > 160) ev.splice(0, 60); };
    const donoDe = (i) => { for (const u in S.con) if (S.con[u].m.includes(i)) return u; return ''; };
    /* o que mudou desde o último segundo: saúde de cada um (de 5 em 5%) e quem segura qual monstro, cada qual com o número em que mudou */
    let hv = nul(), fv = nul(), pv = nul(); function marks() { const live = new Set();   // pv: grupo de cada conta, por mapa
        for (const u in S.con) { const c = S.con[u]; if (!c.map) continue; const M = pv[c.map] || (pv[c.map] = nul()), v = c.m.join() + (c.fim ? '!' : ''); if (!M[u] || M[u].v !== v) { M[u] = { v, s: ++seq }; vm[c.map] = seq; } } for (const m in pv) for (const u in pv[m]) { const c = own(S.con, u) ? S.con[u] : null; if (c && c.map === m) continue; if (pv[m][u].v) { pv[m][u] = { v: '', s: ++seq, t: now() }; vm[m] = seq; } else if (now() - (pv[m][u].t || 0) > 30000) delete pv[m][u]; }
        for (const u in S.con) { const c = S.con[u]; for (const i of c.m) { const n = S.npc[i], v = n.st === 'caido' ? 0 : Math.max(1, Math.round(n.hp * 20) * 5); live.add(i); if (!hv[i] ? v !== 100 : hv[i].v !== v) { hv[i] = { v, s: ++seq }; if (c.map) vh[c.map] = seq; } } } for (const i in hv) if (!live.has(i)) delete hv[i]; for (const k in segura) { const q = segura[k], M = fv[q.m] || (fv[q.m] = nul()), v = q.i || 0; if ((M[q.id] ? M[q.id].v : 0) !== v) { M[q.id] = { v, s: ++seq }; vh[q.m] = seq; } } for (const m in fv) for (const id in fv[m]) if (!segura[key(m, id)]) { if (fv[m][id].v) { fv[m][id] = { v: 0, s: ++seq, t: now() }; vh[m] = seq; } else if (now() - (fv[m][id].t || 0) > 30000) delete fv[m][id]; } }
    const allowed = (u, m, id) => { if (D.FORA.test(m)) return false; if (o.special && o.special(m, id, u)) return false; const sp = o.species(m, id); if (!sp) return false; return !(o.prova && o.prova(u, sp)); };
    /* este monstro está no contrato? Fora dele, mercenário não tira vida */
    const serve = (c, id, sp) => !!c.alvo.carga || !!(o.soDono && o.soDono(id)) || (c.alvo.livre ? !boss(defOf(sp)) : c.alvo.item ? solta(c.alvo.item, sp) : c.alvo.sp === sp);
    /* o que o jogador fez: chamado pelo servidor a cada golpe aceito */
    function onHit(u, m, id, dmg) { if (!S || !own(S.con, u)) return; const c = S.con[u]; if (c.fim || !(dmg > 0)) return; c.foco = { m, id: String(id), t: now() }; }
    function onKill(u, sp, m, id) {
        if (!S) return; const k = key(m, id), g = dano[k]; delete dano[k]; if (segura[k]) { delete segura[k]; if (m) map2h(m); }
        const L = new Set(); if (own(S.con, u)) { L.add(u); if (solta(S.con[u].alvo.item, sp)) S.con[u].caiu = now(); } if (g) for (const q of Object.keys(g.by)) L.add(q); for (const q of L) { const c = own(S.con, q) ? S.con[q] : null; if (!c || c.fim || !c.alvo.sp || c.alvo.sp !== sp || c.map !== m || !c.m.length) continue; c.alvo.feito++; me(q); if (c.alvo.feito >= c.alvo.n) end(q, 'alvo'); }
    }
    /* força de quem está de pé com a conta: { n, dps } ou null (as missões do Rei fazem o alvo crescer junto) */
    function forca(u) { const c = S && own(S.con, u) ? S.con[u] : null; if (!c || c.fim) return null; let n = 0, dps = 0; for (const i of c.m) { const q = S.npc[i]; if (q.st !== 'contrato') continue; n++; dps += BAL.dmgBase(q.lv, BAL.typRating(q.lv)) * cls(q).dano * 0.86 / (cls(q).ritmo / 1000) * rule('forca'); } return n ? { n, dps: Math.round(dps * 10) / 10 } : null; }
    const parte = (m, id) => { const g = dano[key(m, id)], mx = o.maxHp(m, id); return g && mx > 0 ? Math.min(1, g.tot / mx) : 0; };
    const map2h = (m) => { vh[m] = ++seq; };
    const blow = (n) => { const b = BAL.dmgBase(n.lv, BAL.typRating(n.lv)); return BAL.rollDmg(BAL.rangeOf(b * cls(n).dano), rnd) * rule('forca') * (n.hp < 0.3 ? 0.7 : 1); };
    function fall(c, i, p) {
        const n = S.npc[i]; n.quedas++; n.hp = 0.01; S.tot.quedas++; if (n.quedas >= 2) { const pr = c.premio > 0 ? D.PREMIO : 0, v = c.alvo.livre ? 0 : Math.floor(c.pago / Math.max(1, c.m.length) * (pr + (1 - pr) * clamp(1 - c.gasto / c.dur, 0, 1) * 0.5)); c.m = c.m.filter((q) => q !== i); c.pago -= v; c.premio = Math.floor(c.pago * pr); back(c.u, v, 'Guilda dos Aventureiros, ' + n.n + ' voltou ferido'); push(c.map, [i, '', 0, 0, 0, 'Não dá mais... Boa sorte!']); rest(i); map2(c.map); me(c.u); if (!c.m.length) end(c.u, 'feridos'); return; }
        n.st = 'caido'; n.ate = now() + D.QUEDA; push(c.map, [i, '', 0, 0, 0, 'Caí! Me ajuda aqui!']); for (const k of Object.keys(segura)) if (segura[k].i === i) delete segura[k]; map2h(c.map); me(c.u);
    }
    function lift(c, i, by) { const n = S.npc[i]; if (!n || n.st !== 'caido') return false; n.st = 'contrato'; n.ate = 0; n.hp = by ? 0.45 : 0.25; push(c.map, [i, '', 0, 0, 0, by ? 'Valeu! De volta.' : 'Ai... estou de pé.']); map2h(c.map); me(c.u); marks(); return true; }
    function fight(c, P, t, dt) {
        const m = P.map, M = o.mobs()[m] || {}, u = c.u, L = c.m.filter((i) => S.npc[i].st === 'contrato'); let change = false; if (!L.length) return;
        /* quem ameaça o contratante: o foco dele e até 3 que vieram atrás */
        const foes = [], f = c.foco && c.foco.m === m && t - c.foco.t < rule('agir') * 1000 ? c.foco.id : null; for (const id of Object.keys(M)) { const s = M[id]; if (s.isDead || (s.aggro !== u && id !== f)) continue; const p = mobAt(m, id); if (!p) continue; const d = Math.hypot(p.x - P.x, p.y - P.y); if (d > 460 || !allowed(u, m, id)) continue; foes.push({ id, s, d, f: id === f ? 1 : 0 }); if (foes.length > 7) break; }
        foes.sort((a, b) => b.f - a.f || a.d - b.d); foes.length = Math.min(foes.length, 4); const act = foes.length > 0; if (act && !c.luta) { c.luta = t; change = true; } else if (!act && c.luta) { c.luta = 0; change = true; }
        if (!act) { for (const i of L) { const n = S.npc[i]; if (n.hp < 1) { const a = Math.floor(n.hp * 20); n.hp = Math.min(1, n.hp + 0.02 * dt); if (Math.floor(n.hp * 20) !== a) change = true; } } if (change) map2h(m); return; }
        let foc = foes[0].f ? foes[0] : null;
        if (foc && !serve(c, foc.id, o.species(m, foc.id))) { if (t - (c.aviso || 0) > 45000) { c.aviso = t; push(m, [L[0], foc.id, 0, 0, 0, c.alvo.livre ? 'Chefe é outro contrato. Eu te cubro!' : 'Esse não está no contrato. Eu te cubro!']); } foc = null; }
        /* o golpe: só no monstro em que o contratante está batendo */
        if (foc) {
            const s = foc.s, k = key(m, foc.id), sp = o.species(m, foc.id), d = defOf(sp), ch = boss(d), mx = s.maxHp > 0 ? s.maxHp : o.maxHp(m, foc.id), lim = Math.floor(mx * share(c.m.length, ch)), top = Math.floor(mx * Math.min(rule('parte'), 0.5) * (ch ? rule('chefe') : 1)); let g = dano[k] || (dano[k] = { tot: 0, by: nul(), t }); g.t = t;
            for (const i of L) {
                const n = S.npc[i], K = cls(n); if (!n._na) n._na = t + 500 + rnd() * 700; if (t < n._na) continue; n._na = t + K.ritmo * (0.85 + rnd() * 0.3); if (s.hp <= 1) continue; const room = Math.min(lim - (g.by[u] || 0), top - g.tot, s.hp - 1); if (room < 1) { if (!g.cheio) { g.cheio = 1; push(m, [i, foc.id, 0, 0, 0, 'Agora é com você!']); } continue; }
                if (rnd() > 0.86) { push(m, [i, foc.id, -1, 0, 0]); continue; } let x = Math.max(1, Math.min(room, Math.round(blow(n)))); const r = o.golpe ? o.golpe(m, foc.id, x, u) : null; if (r === null) s.hp -= x; else if (r > 0) x = r; else continue; g.tot += x; g.by[u] = (g.by[u] || 0) + x; c.dano += x; push(m, [i, foc.id, x, 0, 0]);
            }
        }
        /* cura: contratante primeiro (o navegador dele aplica), depois o companheiro mais machucado */
        for (const i of L) { const n = S.npc[i], K = cls(n); if (!K.cura) continue; if (!n._nc) n._nc = t + 1500; if (t < n._nc) continue; const hurt = P.maxHp > 0 && P.hp > 0 && P.hp < P.maxHp * 0.92, w = c.m.map((q) => S.npc[q]).filter((q) => q !== n && q.st === 'contrato' && q.hp < 0.85).sort((a, b) => a.hp - b.hp)[0]; if (!hurt && !w && n.hp > 0.85) continue; n._nc = t + K.ritmoC; const v = hurt ? Math.max(1, Math.round(Math.min(P.maxHp, n.lv * 12 + 200) * K.cura)) : 0; if (w) w.hp = Math.min(1, w.hp + 0.12); if (n.hp < 0.85) n.hp = Math.min(1, n.hp + 0.05); push(m, [i, '', 0, 0, v]); change = true; }
        /* quem o monstro ataca: sorteio com peso, trocado a cada 4 s. 0 = o próprio jogador (o golpe nele continua sendo do navegador dele) */
        for (const q of foes) {
            if (o.soDono && o.soDono(q.id)) continue;   // alvo do Rei: só ataca quem foi chamado
            const k = key(m, q.id), d = defOf(o.species(m, q.id)); if (!d || !(d.maxHit > 0) || d.behavior === 'passive' || d.behavior === 'skittish') continue; let h = segura[k]; if (h && (h.u !== u || t >= h.ate || (h.i && !L.includes(h.i)))) h = null;
            if (!h) { let w = 1, r; for (const i of L) w += cls(S.npc[i]).alvo; r = rnd() * w - 1; let who = ''; if (r >= 0) for (const i of L) { r -= cls(S.npc[i]).alvo; if (r < 0) { who = i; break; } } const was = segura[k] && segura[k].i; h = segura[k] = { u, i: who, ate: t + 4000, na: segura[k] ? segura[k].na : t + 1200, m, id: q.id }; if (was !== who) { change = true; if (who && S.npc[who].k === 'escudeiro' && rnd() < 0.35) push(m, [who, q.id, 0, 0, 0, 'Aqui, feioso!']); } }
            if (!h.i || t < h.na) continue; h.na = t + 1250; const n = S.npc[h.i], lv = BAL.mobLevelOf(d); if (rnd() > BAL.mobHitChance(lv, n.lv)) { push(m, [h.i, q.id, 0, -1, 0]); continue; }
            const x = Math.max(1, Math.round(BAL.mobDamage(d, rnd) * BAL.levelEdge(lv, n.lv) * (1 - BAL.dmgReduction(BAL.typDefR(n.lv), lv)))); n.hp -= x / maxHp(n); push(m, [h.i, q.id, 0, x, 0]); change = true; if (n.hp <= 0) fall(c, h.i, P); if (c.fim) return;
        }
        if (change) map2h(m);
    }
    function tick() {
        if (!cfg().on || !load()) return; const a = process.hrtime.bigint(), t = now(), dt = clamp((t - last) / 1000, 0, 5), P = o.players(); last = t;
        for (const u of Object.keys(S.con)) {
            const c = S.con[u], p = own(P, u) ? P[u] : null, here = p && t - p.lastSeen < SEEN; if (c.fim) { if (t - c.fim.t > FIM) drop(u); continue; }
            if (!here) { if (!c.off) { c.off = t; if (c.map) { map2(c.map); c.map = ''; } soltar(c); } else if (t - c.off > D.LARGA) { end(u, 'sumiu'); drop(u); } continue; } if (c.off) { c.off = 0; me(u); }
            if (c.map !== p.map) { if (c.map) map2(c.map); soltar(c); c.map = p.map; c.luta = 0; c.foco = null; map2(p.map); }
            if (!c.alvo.carga) { c.gasto += dt * 1000; if (c.gasto >= c.dur) { end(u, 'tempo'); continue; } } for (const i of c.m.slice()) { const n = S.npc[i]; if (n.st === 'caido' && t >= n.ate) lift(c, i, ''); } if (!D.FORA.test(p.map)) fight(c, p, t, dt);
        }
        for (const i in NAMED) { const n = S.npc[i]; if ((n.st === 'ferido' || n.st === 'folga') && t >= n.ate) { n.hp = 1; freeUp(i); map2('aventureiros'); } } if (t - (tick.g || 0) > 20000) { tick.g = t; for (const k of Object.keys(dano)) { const s = (o.mobs()[k.split('|')[0]] || {})[k.split('|')[1]]; if (!s || s.isDead || (t - dano[k].t > 20000 && s.hp >= s.maxHp)) delete dano[k]; } for (const u of Object.keys(S.dev)) { const q = S.dev[u]; if (o.mail(u, 'Coins', q, 'Guilda dos Aventureiros')) delete S.dev[u]; } }
        marks(); store(false); const ms = Number(process.hrtime.bigint() - a) / 1e6; spent.n++; spent.ms += ms; if (ms > spent.max) spent.max = ms;
    }

    /* ============================ O QUE VAI NO SYNC ============================ since: o último número que o navegador tem (0 ao entrar no mapa). Nada mudou: nada vai */
    function mine(u) {
        const c = own(S.con, u) ? S.con[u] : null; if (!c) return 0; const a = c.alvo, I = a.item ? caca(a.item) : null, q = maisCusta(c);
        return { id: c.id, m: c.m.map(card), t: a.carga ? 'carga' : a.livre ? 'livre' : a.item ? 'item' : boss(defOf(a.sp)) ? 'chefe' : 'comum', alvo: a.sp ? [a.sp, (defOf(a.sp) || {}).name || a.sp, a.feito, a.n] : 0, item: a.item, de: I ? I.de.map((x) => [x.sp, x.n]) : undefined, carga: a.carga || undefined, resta: Math.max(0, Math.round(c.dur - c.gasto)), est: q ? [D.ESTENDE.min, q, D.ESTENDE.vezes - c.ext] : undefined, luta: c.luta ? 1 : 0, fim: c.fim ? [c.fim.how, c.fim.volta, c.fim.porque, c.fim.nomes] : undefined };
    }
    function view(u, map, since) {
        if (!cfg().on || !S) return since ? { s: 0 } : undefined; const all = !(since > 0) || since > seq, a = vm[map] || 0, b = vu[u] || 0, h = vh[map] || 0; if (!all && a <= since && b <= since && h <= since) return undefined; const out = { s: seq };
        if (all || b > since) out.eu = mine(u); const novo = new Set(); if (all) out.t = 1; if (all || a > since) { const G = {}; let k = 0; for (const q of Object.keys(pv[map] || {})) { const e = pv[map][q]; if (q === u || (all ? !e.v : e.s <= since)) continue; k++; novo.add(q); G[q] = e.v && own(S.con, q) ? S.con[q].m.map(card).concat(S.con[q].fim ? [1] : []) : 0; } if (all || k) out.p = G; if (map === 'aventureiros') out.sala = Object.keys(NAMED).filter((i) => S.npc[i].st === 'livre').slice(0, 14).map(card); }
        { const full = all, H = {}, F = {}; let nh = 0, nf = 0;   // full: a lista inteira (o navegador troca); senão, só quem mudou (o navegador junta)
            if (full || h > since || a > since || b > since) { for (const q of Object.keys(S.con)) if (S.con[q].map === map || q === u) for (const i of S.con[q].m) { const e = hv[i]; if (e && (full || novo.has(q) ? e.v !== 100 : e.s > since)) { H[i] = e.v; nh++; } } for (const id of Object.keys(fv[map] || {})) { const e = fv[map][id]; if (full ? e.v : e.s > since) { F[id] = e.v; nf++; } } } if (full || nh) out.h = H; if (full || nf) out.f = F; }
        if (!all) { const mineSet = own(S.con, u) ? S.con[u].m : [], L = ev.filter((e) => e[1] === map && e[0] > since), me0 = o.players()[u], own1 = L.filter((e) => mineSet.includes(e[2][0])).slice(-8), rest1 = L.filter((e) => !mineSet.includes(e[2][0]) && me0 && Math.abs(e[3] - me0.x) < 720 && Math.abs(e[4] - me0.y) < 560).slice(-3); if (own1.length + rest1.length) out.g = own1.concat(rest1).map((e) => e[2]); } return out;
    }

    /* ============================ PEDIDOS ============================ */
    function house(u) { const lv = lvlOf(u), t = now(); return { ok: true, lv, hoje: today(u), porDia: rule('porDia'), min: rule('minutos'), livres: Math.max(0, rule('juntos') - busy()), gente: Object.keys(NAMED).map((i) => { const n = S.npc[i], q = NAMED[i]; return { c: card(i), st: n.st, resta: n.ate > t ? n.ate - t : 0, fala: q[10], ami: n.ami[u] || 0, feitos: n.feitos, pede: rank(n).pede, preco: Math.round(priceOne(n, u, rule('minutos')) * rule('preco')) }; }), recruta: Object.keys(D.CLASSES).map((k) => ({ k, preco: Math.round(priceOne({ r: 0, k, ami: {} }, u, rule('minutos')) * rule('preco')) })), tipos: D.CLASSES, postos: D.RANKS.map((r) => r.n), roupa: D.GEAR, alvos: targets().filter((q) => q.ch).map((q) => Object.assign({ c: corte(defOf(q.sp)) }, q)), itens: itl.map((q) => ({ c: corte(rico(q)), n: q.n, p: q.p, f: Math.round(q.f * rule('caca') * 100) / 100, de: q.de.slice(0, 4), mais: Math.max(0, q.de.length - 4) })), livre: [rule('minLivre'), rule('livre') / (0.4 + 0.6 * rule('minutos') / TAB)], ult: ultimo(u), max: [D.DUPLA, D.ESCOLTA], parte: [1, 2, 3, 4].map((n) => share(n, 0)), parteCh: [1, 2, 3, 4].map((n) => share(n, 1)), premio: D.PREMIO, eu: mine(u) }; }
    function act(u, b, ip) {
        if (!isObj(b)) return no(400, 'Pedido inválido.'); if (!cfg().on || !load()) return no(400, 'A guilda não está fazendo contratos agora.', { off: 1 });
        if ((b.a === 'casa' || b.a === 'preco') && own(S.con, u) && S.con[u].fim && inHall(u)) drop(u); if (b.a === 'casa') return house(u);   // abriu o livro: quem acabou de voltar já está livre
        if (b.a === 'preco') { const q = quote(u, b); return q.status ? q : { ok: true, preco: q.preco, premio: q.premio, min: q.min, parte: q.parte }; } if (b.a === 'contrata') return hire(u, b, ip); if (b.a === 'estende') return estende(u, b, ip);
        if (b.a === 'achou') { const c = own(S.con, u) ? S.con[u] : null; if (!c || !c.alvo.item || c.alvo.item !== b.item || !(now() - (c.caiu || 0) < 20000)) return no(400, 'Pedido inválido.'); if (!c.fim) end(u, 'alvo'); return { ok: true, eu: mine(u) }; }   // só vale logo depois de derrotar quem solta o item
        const c = own(S.con, u) ? S.con[u] : null; if (b.a === 'cancela') { if (!c || c.fim) return no(400, 'Você não tem contrato.'); if (c.alvo.carga) return no(400, 'Eles vão até o fim da viagem.'); const v = end(u, 'cancela'); o.persistNow(); return { ok: true, volta: v, eu: mine(u) }; }
        if (b.a === 'levanta') { const p = own(o.players(), u) ? o.players()[u] : null; for (const q of Object.keys(S.con)) if (p && S.con[q].map === p.map && S.con[q].m.includes(b.i)) { const w = own(o.players(), q) ? o.players()[q] : null; if (!w || Math.hypot(w.x - p.x, w.y - p.y) > 700) break; return lift(S.con[q], b.i, u) ? { ok: true, n: S.npc[b.i].n } : no(400, 'Já está de pé.'); } return no(400, 'Chegue mais perto.'); }
        if (b.a === 'quem') { const n = typeof b.i === 'string' && own(S.npc, b.i) ? S.npc[b.i] : null; if (!n) return no(400, 'Já foi embora.'); const q = NAMED[b.i]; return { ok: true, c: card(b.i), tipo: cls(n).n, d: cls(n).d, posto: rank(n).n, st: n.st, hp: Math.round(n.hp * 100), feitos: n.feitos, ami: n.ami[u] || 0, fala: q ? q[10] : D.FALA[(n.look || 0) % D.FALA.length] }; }
        return no(400, 'Pedido inválido.');
    }

    /* ============================ PARA AS CARAVANAS ============================ (carvsrv.js) */
    const fretePreco = (L, u, min) => Math.max(5, Math.round(L.reduce((s, x) => s + priceOne(x.n, u, clamp(min, 5, 40)), 0) * 0.8 * rule('preco')));   // escolta de carga: 20% mais barato, porque o alvo não solta moeda para o jogador
    function empresta(k, rk) { if (!S || busy() >= rule('juntos') * 1.5) return null; const L = Object.keys(NAMED).filter((i) => S.npc[i].st === 'livre' && S.npc[i].k === k && S.npc[i].r <= rk), i = L.length && rnd() < 0.6 ? L[Math.floor(rnd() * L.length)] : recruit(k), n = S.npc[i]; n.st = 'estrada'; n.hp = 1; map2('aventureiros'); return { id: i, card: card(i), lv: n.lv }; }
    function devolve(i, r) { const n = S && own(S.npc, i) ? S.npc[i] : null; if (!n || n.st !== 'estrada') return; n.c += int(r && r.moedas, 0, 1e5, 0); if (r && r.ferido) rest(i); else { n.feitos++; freeUp(i); } map2('aventureiros'); }

    /* ============================ ADMIN ============================ */
    function adminView() { if (!cfg().on) return { ok: true, on: false }; if (!load()) return { ok: true, on: true, wait: 1 }; return { ok: true, on: true, tot: S.tot, ocup: busy(), gente: Object.keys(S.npc).map((i) => { const n = S.npc[i]; return { i, n: n.n, k: cls(n).n, r: rank(n).n, lv: +n.lv.toFixed(1), st: n.st, hp: Math.round(n.hp * 100), c: n.c, feitos: n.feitos, casa: NAMED[i] ? 1 : 0 }; }), con: Object.values(S.con).map((c) => ({ u: c.u, m: c.m.map((i) => S.npc[i].n), alvo: nomeAlvo(c.alvo), resta: Math.max(0, c.dur - c.gasto), pago: c.pago, map: c.map, off: c.off ? 1 : 0, dano: c.dano, fim: c.fim ? c.fim.how : '' })), regras: Object.keys(D.RULES).map((k) => ({ i: k, v: rule(k), a: D.RULES[k][1], b: D.RULES[k][2], t: D.RULES[k][3] })), log: S.log.slice(-25).reverse(), peso: { ms: +(spent.ms / Math.max(1, spent.n)).toFixed(3), max: +spent.max.toFixed(2), kb: +(JSON.stringify(S).length / 1024).toFixed(1) } }; }
    function adminAct(user, b, ip) {
        if (!isObj(b)) return no(400, 'Pedido inválido.'); if (b.op === 'liga') { if (!b.v && load()) { for (const u of Object.keys(S.con)) { end(u, 'servidor'); drop(u); } store(true); } db().merc = Object.assign({}, cfg(), { on: !!b.v }); if (!b.v) S = null; else load(); vm = nul(); vu = nul(); vh = nul(); hv = nul(); fv = nul(); pv = nul(); seq++; o.sec.slog('ADMIN-MERC', user, ip, b.v ? 'ligou' : 'desligou', true); o.persistNow(); return adminView(); }
        if (!cfg().on || !load()) return no(400, 'Os mercenários estão desligados.'); if (b.op === 'regra' && own(D.RULES, b.i) && Number.isFinite(Number(b.v))) { S.rule[b.i] = clamp(Number(b.v), D.RULES[b.i][1], D.RULES[b.i][2]); } else if (b.op === 'padrao') S.rule = {}; else if (b.op === 'encerra' && typeof b.u === 'string' && own(S.con, b.u)) end(b.u, 'servidor'); else if (b.op === 'cura') { for (const i in NAMED) if (S.npc[i].st === 'ferido' || S.npc[i].st === 'folga') { S.npc[i].hp = 1; freeUp(i); } map2('aventureiros'); } else return no(400, 'Não deu para fazer isso.');
        o.sec.slog('ADMIN-MERC', user, ip, JSON.stringify(b).slice(0, 120), true); store(true); o.persistNow(); return adminView();
    }
    return { on, tick, view, act, onHit, onKill, achou, parte, forca, empresta, devolve, fretePreco, adminView, adminAct, store: () => store(true), rebind: () => { S = null; vm = nul(); vu = nul(); vh = nul(); dano = nul(); segura = nul(); hv = nul(); fv = nul(); pv = nul(); ev = []; }, cleanDB, _: { S: () => load(), spent, caca, serve, estende, open, pick, share, quote, end, drop, mine, refund, pay, back, charge, segura: () => segura, dano: () => dano, setSeq: (n) => { seq = n; } } };
};
module.exports.cleanDB = cleanDB;
