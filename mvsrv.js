'use strict';
/* Dragonmoor — MISSÕES VIVAS no servidor: o que cada navegador recebe, aceitar, cumprir, cobrar, pagar, o painel do Admin e o que as outras frentes podem ler.
   Regras em mvmotor.js; mundo em mvmundo.js; números em mvdata.js; textos em mvfatos.js e mvvoz.js. Tela: public/mv.js e public/mvadm.js.
   • Guardado em db.mv = { on, d } (d = o estado em texto): fora do mundo salvo e da conta do jogador, trocado no máximo 1 vez por minuto e junto de toda missão aceita ou fechada.
   • Entrega e pagamento: conferidos e cobrados na mochila GRAVADA, e o irev sobe junto (o mesmo caminho da vila viva e do Ferreiro). Pedido repetido, aba antiga ou queda no meio não duplica nem some.
   • Derrotas contadas pelo servidor (onKill). Lugares e conversas: conferidos pela posição do jogador.
   • As missões de história (quests.js), da guilda, diárias e especiais não passam por aqui e não mudam.
   POST /api/mv { a: 'ver', i } · { a: 'aceitar', k, n, t } · { a: 'desistir', id } · { a: 'ponto', id } · { a: 'entregar', k, id } · { a: 'conversa', k, c } · { a: 'presente', k, n } */
const D = require('./mvdata.js'), createMundo = require('./mvmundo.js'), createMotor = require('./mvmotor.js'), F = require('./mvfatos.js'), P = require('./mvpt.js'), PF = require('./public/mvperfil.js'), BAL = require('./public/balance.js'), ENG = require('./public/engage.js');
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), INV = 100, NEAR = 620, SAVE = 60000;
const cleanDB = (d) => (isObj(d) && typeof d.d === 'string' && d.d.length < 3e6 ? { on: d.on !== false, d: d.d } : { on: !(isObj(d) && d.on === false), d: '' });
const HK = Object.keys(D.HUMOR);

/* estado do disco: o que estiver torto é descartado peça por peça, para um defeito não apagar a amizade de todo mundo */
function clean(d) {
    const S = createMotor.novo(1); if (!isObj(d) || d.v !== 1) return null; S.seed = (d.seed >>> 0) || 1; S.rn = Number.isFinite(d.rn) ? Math.floor(d.rn) : 0; if (Array.isArray(d.ids)) S.ids = d.ids.map(String).slice(0, 6000);
    const num = (v) => Number.isFinite(v), obj = (k, f) => { if (isObj(d[k])) for (const u of Object.keys(d[k])) { const v = f(d[k][u]); if (v !== null && u !== '__proto__') S[k][u] = v; } };
    obj('rel', (m) => { if (!isObj(m)) return null; const o = {}; for (const i of Object.keys(m)) if (S.ids[i] !== undefined && Array.isArray(m[i]) && num(m[i][0])) o[i] = m[i].slice(0, 10).map((x) => (num(x) ? x : 0)); return Object.keys(o).length ? o : null; });
    obj('fam', (m) => { if (!isObj(m)) return null; const o = {}; for (const c of Object.keys(m)) if (num(m[c]) && m[c] > 0) o[c] = m[c]; return o; }); obj('led', (l) => (Array.isArray(l) ? l.filter((e) => Array.isArray(e) && num(e[0]) && num(e[1])).slice(-300) : null));
    obj('at', (l) => { const r = Array.isArray(l) ? l.filter((m) => isObj(m) && num(m.id) && typeof m.k === 'string' && D.VERBOS.includes(m.v) && num(m.t0) && num(m.fim) && num(m.coins) && num(m.q) && (!m.item || own(D.ITENS, m.item)) && (!m.pts || Array.isArray(m.pts))).slice(0, 6) : []; return r.length ? r : null; });
    obj('res', (r) => (isObj(r) && num(r.t) && Array.isArray(r.by) ? r : null)); obj('marca', (r) => (Array.isArray(r) && num(r[0]) && num(r[1]) && typeof r[2] === 'string' ? r : null)); obj('abate', (r) => (Array.isArray(r) && r.length === 3 && r.every(num) ? r : null)); obj('off', (v) => (v ? 1 : null)); obj('forca', (f) => (isObj(f) && typeof f.ev === 'string' ? f : null)); obj('rule', (v) => (num(v) ? v : null));
    for (const k of Object.keys(S.rule)) if (!own(D.REGRAS, k)) delete S.rule[k]; if (Array.isArray(d.fatos)) S.fatos = d.fatos.filter((f) => isObj(f) && num(f.ate) && own(F.CIDADE, f.tipo)).slice(-60); if (Array.isArray(d.log)) S.log = d.log.filter(Array.isArray).slice(-60); return S;
}

module.exports = function createMV(o) {   // o: { getDB, sec, invRev, persistNow, markDirty, playerAt, guild(user), isNew(user), vivo(): vila viva | null, now, label(item) }
    const now = o.now || Date.now, db = () => o.getDB(), cfg = () => db().mv || (db().mv = cleanDB(null)), vivo = () => (o.vivo ? o.vivo() : null), VD = (() => { try { return require('./vivodata.js'); } catch (e) { return null; } })(), LB = o.label || (() => ''); let G = null, W = null, dirtyAt = 0, sujo = false, spent = { n: 0, ms: 0, max: 0 };
    const V = () => { const v = vivo(); try { return v && v._ ? v._.V() : null; } catch (e) { return null; } }, ready = () => { const w = db().worldData; return !!(w && db().npcDB && db().itemDB && Object.keys(w).length); };
    const moradores = () => { const v = V(); if (!v || !VD) return []; return Object.keys(VD.NPCS).filter((i) => !VD.NPCS[i].fixo && v.S.npc[i]).map((i) => ({ map: VD.VILLAGE, id: 'vv_' + i, dbKey: 'vv_' + i, name: VD.NPCS[i].n, vv: i, vida: { of: JOB[v.S.npc[i].job] } })); };
    const JOB = { cacador: 'cacador', lenhador: 'lenhador', minerador: 'minerador', lavrador: 'lavrador', aprendiz: 'ferreiro', guarda: 'guarda' }, jobs = () => { const v = V(); return v && VD ? Object.keys(VD.NPCS).map((i) => v.S.npc[i].job[0] + v.S.npc[i].job[2]).join('') : ''; };
    const skills = (u) => { const x = own(db().users, u) ? db().users[u].playerData : null; return (x && x.stats && x.stats.skills) || {}; }, skl = (u, k) => { const s = skills(u)[k]; return s && s.xp > 0 ? BAL.levelForXp(s.xp) : Math.max(1, (s && s.level) | 0); }, nivel = (u) => { const S = {}; for (const k of ['combat', 'ranged', 'magic', 'defence', 'hp', 'prayer']) S[k] = { level: skl(u, k) }; return Math.max(1, BAL.combatLevel(S) || 1); };
    function load() {
        if (G || !ready() || !cfg().on) return G; let S = null; try { S = cfg().d ? clean(JSON.parse(cfg().d)) : null; } catch (e) { S = null; } if (!S) S = createMotor.novo((now() / 1000) >>> 0);
        W = createMundo({ world: () => db().worldData, ver: () => db().mapVersion + '|' + jobs() + '|' + npcSig(), npcs: () => db().npcDB, items: () => db().itemDB, extra: moradores });
        G = createMotor(W, S, { now, nivel, sk: skl, guilda: (u) => o.guild(u) || ['', []], novato: (u) => o.isNew(u), mobName: (k) => { const d = db().npcDB; return d && own(d, k) ? d[k].name : ''; }, label: LB, morador, cidade: cidadeViva, chuva: (m) => !!(vivo() && m === (VD && VD.VILLAGE) && V() && V().S.wet) }); G.limpar(now(), (u) => own(db().users, u)); return G;
    }
    let nRef = null, nSig = 0; const npcSig = () => { if (db().npcDB !== nRef) { nRef = db().npcDB; nSig++; } return nSig; };   // ficha de NPC mudada no Dev: refaz quem é quem
    const store = (force) => { if (!G || (!force && (!sujo || now() - dirtyAt < SAVE))) return; dirtyAt = now(); sujo = false; db().mv = { on: cfg().on, d: JSON.stringify(G.S) }; if (!force) o.markDirty(); }, suja = () => { sujo = true; };

    /* ============================ A VILA VIVA CONTA O DIA DE VERDADE ============================ */
    const VID = (c) => c.vv || (VD && c.map === 'loja_ferreiro' && c.dbKey === 'smith_npc' ? 'ferreiro' : VD && c.map === VD.VILLAGE && c.dbKey === 'barkeep_npc' ? 'taverneiro' : '');
    const latch = new Map();   // o fato do dia fica até o próximo turno de trabalho: não muda enquanto se conversa
    function morador(c) {
        const i = VID(c), v = i ? V() : null, n = v && v.S.npc[i]; if (!n || !n.act) return null; const S = v.S, th = [], job = n.job, day = S.day, x = {}; let ev = '', cara = '';
        const got = n.got ? Object.values(n.got).reduce((a, b) => a + b, 0) : -1, feras = ['wolf_base', 'boar_base'], falta = (k) => v.ratio(k) < 0.35, L = S.log.filter((l) => S.t - l.t < VD.DAY * 1.2), nome = VD.NPCS[i].n, disse = (re) => L.some((l) => l.x.startsWith(nome) && re.test(l.x));
        if (n.act.k === 'caido') return { ev: '', th: [['Está no chão, precisa de socorro', -20]], cara: 'ferido', t: 'c' };
        if (n.hp < 50 || disse(/ferimentos|caiu/)) { if (job === 'cacador') { ev = 'ferida'; x.sp = feras.includes(n.presa) ? n.presa : 'wolf_base'; x.map = n.reg || 'floresta'; } else if (job === 'lenhador') ev = 'medo'; else if (job === 'minerador') ev = 'galeria'; else ev = job === 'guarda' ? 'noite' : 'doente'; if (n.hp < 60) cara = 'ferido'; }
        else if (job === 'cacador') { if (n.tool <= 0) ev = 'arco'; else if (disse(/mãos vazias/) || got === 0) ev = 'nada'; else if (Object.keys(n.bag).length && Object.values(n.bag).reduce((a, b) => a + b, 0) >= 7 || n.c > 150) ev = 'boa'; if (ev === 'boa' || ev === 'nada') { x.map = n.reg || 'floresta'; } }
        else if (job === 'lenhador') ev = n.tool <= 0 ? 'machado' : falta('Logs') ? 'lenha' : got > 15 ? 'boa' : ''; else if (job === 'minerador') ev = n.tool <= 0 ? 'picareta' : got > 16 ? 'veio' : n.fome < 45 ? 'cansaco' : ''; else if (job === 'lavrador') ev = got > 14 ? 'colheita' : falta('Wheat') || falta('Potato') ? 'seca' : '';
        else if (job === 'ferreiro' || job === 'aprendiz') { if (falta('Iron Ore')) { ev = 'ferro'; } else if (falta('Coal')) ev = 'carvao'; else if (S.shop.forja.vit.length >= 5) ev = 'prima'; else if (S.shop.forja.vit.length < 2) ev = 'encomenda'; }
        else if (job === 'taverneiro') { const m = Object.values(S.prato).reduce((a, b) => a + b, 0); ev = m < 14 ? 'panela' : m > 38 ? 'cheia' : ''; } else if (job === 'guarda') { const r = S.fimRaid; ev = n.tool <= 0 ? 'fio' : r && L.some((l) => l.k === 'perigo' && /portão/.test(l.x)) ? (r.win ? 'noite' : 'parceiro') : 'calma'; }
        if (n.fome < 35) { th.push(['Está de barriga vazia', -7]); if (!ev) { ev = 'fome'; } } else if (n.fome > 90) th.push(['Comeu bem', 3]); if (n.hp < 60 && ev !== 'ferida') th.push(['Ainda sente os ferimentos', -6]); if (n.c < 12) th.push(['Está sem moedas', -4]); else if (n.c > 160) th.push(['Juntou um bom dinheiro', 4]); if (n.humor === 2) th.push(['Tirou o dia para descansar', 5]); if (n.eq) th.push(['Orgulho da peça que comprou', 2]);
        const f = Math.floor(v.frac() / 0.34), p = latch.get(i); if (p && p.day === day && p.f === f && p.of === job && !(cara && !p.cara)) return { ev: p.ev, x: p.x, th, cara: p.cara, t: p.t }; const r = { day, f, of: job, ev, x, cara, t: 'd' + day + f }; latch.set(i, r); return { ev, x, th, cara, t: r.t };
    }
    function cidadeViva(city) {
        const v = VD && city === VD.VILLAGE ? V() : null; if (!v) return []; const S = v.S, out = []; const L = Object.keys(VD.RAW).concat(Object.keys(VD.DISH)).filter((k) => v.ratio(k) < 0.35 && own(D.ITENS, k)), com = L.find((k) => own(VD.DISH, k) || VD.RAW[k].shop === 'taverna'), mat = L.find((k) => own(VD.RAW, k) && VD.RAW[k].shop === 'forja');
        if (com) out.push({ tipo: 'fome', item: com }); if (mat) out.push({ tipo: 'material', item: mat }); const l = S.log.filter((x) => S.t - x.t < VD.DAY * 1.2), r = l.filter((x) => x.k === 'perigo' && /portão|Portão/.test(x.x)).pop(); if (r && S.fimRaid) out.push({ tipo: S.fimRaid.win ? 'defesa' : 'ataque', t: r.t, sp: S.raid ? S.raid.sp : '' }); else if (S.raid) out.push({ tipo: 'ataque', t: S.t, sp: S.raid.sp }); const c = l.filter((x) => x.k === 'caravana').pop(); if (c) out.push({ tipo: 'caravana', t: c.t }); return out;
    }
    /* a ajuda mexe na vila de verdade: o que foi entregue entra no estoque (pelo registro, a conta continua fechando) e quem recebeu cuidado melhora */
    function naVila(m, c) { const v = V(); if (!v || !VD) return; try { const i = VID(c), t = m.to && W.npc(m.to); if (m.item && (own(VD.RAW, m.item) || own(VD.DISH, m.item)) && W.city(c.map) === VD.VILLAGE) v.admin({ op: 'item', i: m.item, q: m.n }); const cura = (k) => { const n = k && v.S.npc[k]; if (n) { n.hp = Math.min(100, n.hp + 25); n.fome = Math.min(100, n.fome + 30); n.s = ++v.S.seq; } }; if (i && (m.v === 'trazer' || m.v === 'matar')) cura(i); if (t && m.v === 'socorro') cura(VID(t)); latch.delete(i); } catch (e) { console.error('[missões vivas] vila', e); } }

    /* ============================ PARA A TELA ============================ */
    const pos = (c) => { if (c.vv) { const v = V(), n = v && v.S.npc[c.vv]; if (!n || !n.act) return null; const p = v.place(n); return { map: p.m, x: p.x, y: p.y }; } return { map: c.map, x: c.x, y: c.y }; };
    const perto = (u, c) => { const p = o.playerAt(u), q = pos(c); return !!p && !!q && p.map === q.map && Math.hypot(p.x - q.x, p.y - q.y) < NEAR; };
    const serve = (k, c) => { if (k === c.k) return true; const x = W.npc(k); return !!x && x.dbKey === c.dbKey && W.city(x.map) === W.city(c.map); };   // "leve ao Guarda Real": qualquer um deles na cidade recebe
    const onde = (k) => { const c = W.npc(k); return c ? { k, n: c.nome, m: c.map, id: c.id, vv: c.vv || undefined, l: W.nome(c.map).n } : null; };
    function alvo(m) { const N = W.npc(m.k), to = m.to && W.npc(m.to), l = (k) => W.nome(k).no, it = m.item && G.item(m.item); if (m.v === 'matar') return 'Derrote ' + G.mob(m.sp).n(m.n) + ' ' + l(m.map); if (m.v === 'trazer') return 'Traga ' + it.n(m.n); if (m.v === 'socorro') return 'Leve ' + it.n(m.n) + ' ' + to.r.ao + ', ' + l(to.map); if (m.v === 'levar') return 'Entregue ' + m.obj + ' ' + to.r.ao + ', ' + l(to.map); if (m.v === 'recado') return 'Fale ' + to.r.com + ', ' + l(to.map); return m.v === 'achar' ? 'Procure ' + m.ob + ' ' + l(m.map) : 'Veja três lugares ' + l(m.map); }
    const premio = (m) => { const f = m.item ? D.ITENS[m.item][4].split(':')[0] : m.v; return { c: m.coins, x: D.XP[f] || 'combat' }; };
    const cardN = (m) => ({ t: m.t, p: m.p, v: m.v, al: alvo(m), pr: premio(m), dif: m.dif, al3: Math.round(m.alvo / 60000), cf: m.cf || undefined, item: m.item, n: m.n, sp: m.sp });
    const cardA = (m) => { const e = G.estado(m), g = onde(m.k), em = onde(e.em); return { id: m.id, k: m.k, t: m.t, p: m.p, v: m.v, al: alvo(m), pr: premio(m), dif: m.dif, q: m.q, n: m.v === 'matar' || m.item ? m.n : m.pts ? m.pts.length : 0, item: m.item, sp: m.sp, map: m.map, pts: m.pts, ok: m.ok, ob: m.ob, g, em, pronta: e.pronta ? 1 : 0, ida: e.ida || undefined, t0: m.t0, t3: m.t0 + m.alvo, fim: m.fim }; };
    /* a ficha: quem é, como está e por quê, o que diz e o que pede */
    function ficha(u, c, t) {
        const of = G.oferta(c, u, t), v = of.v, h = D.HUMOR[v.humor], r = G.laco(u, c.k), q = G.cota(u, t), A = G.ativas(u), ent = A.filter((m) => { const e = G.estado(m); return serve(e.em, c); }).map(cardA), minha = A.filter((m) => m.k === c.k && !ent.some((e) => e.id === m.id)).map(cardA), g = c.pf.g, am = r ? r[0] : 0;
        const fz = r && r[5] === v.tn, tomado = (G.S.rel[u] && r && r[7] === v.tn), inv = have(u);
        return { ok: true, k: c.k, id: c.id, vv: c.vv || undefined, n: c.nome, of: c.pf.titulo, je: PF.JEITO[c.pf.je][g === 'f' ? 'f' : 'n'], jd: PF.JEITO[c.pf.je].d, h: v.humor, hn: h[g === 'f' ? 1 : 0], hv: h[2], hd: h[3], th: v.th, fala: G.fala(c, u, of, t), l: of.l.map(cardN), pq: of.porque, ent, minha, am, laco: am >= 60 ? 'Amizade de casa' : am >= 25 ? 'Amizade' : am > 0 ? 'Conhecido' : am <= -10 ? 'Mágoa' : '', cv: fz ? 0 : 1, gosta: c.pf.go.filter((x) => own(D.ITENS, x)).map((x) => [x, inv(x)]), pres: tomado ? 0 : 1, resta: q.n, max: q.max, fama: (G.nome(u)[v.city] || 0), cidade: W.nome(v.city).n, muda: G.fimTurno(c.k, t) };
    }
    const have = (u) => { const pd = own(db().users, u) ? db().users[u].playerData : null, I = pd && Array.isArray(pd.inventory) ? pd.inventory : []; return (n) => I.reduce((a, x) => a + (x && x.name === n && !x.ench && !x.enchanted ? qty(x) : 0), 0); };

    /* o sync: humor e aviso de quem está neste mapa, e as missões aceitas. Só vai quando muda (assinatura) */
    const vis = new Map(), LIM = 24;
    function view(u, map, sig) {
        if (!cfg().on || !load()) return sig ? { s: '' } : undefined; const t = now(), ver = G.ver() + '|' + map + '|' + db().mapVersion; let c = vis.get(u);
        if (!c || c.ver !== ver || t - c.at > 15000) {
            const a0 = process.hrtime.bigint(), late = G.vencidas(u, t); if (late.length) suja(); const n = [], A = G.ativas(u), L = W.at(map).concat(VD && map !== VD.VILLAGE ? W.at(VD.VILLAGE).filter((x) => x.vv && (pos(x) || {}).map === map) : []); let falas = 0;
            for (const x of L) { const v = G.vida(x, t, u), e = A.some((m) => { const s = G.estado(m); return serve(s.em, x) && (s.pronta || s.item); }) ? 2 : A.some((m) => m.k === x.k) ? 3 : 0, r = G.laco(u, x.k), of = !e && v.fato && !x.pf.fora && !G.S.off[x.k] && v.fato.e[3].length && !(G.S.res[x.k] && G.S.res[x.k].t === v.tn && G.S.res[x.k].by.includes(u)) && !(r && r[8] === v.tn) ? 1 : 0; if (x.pf.fora) continue; const row = [x.id, HK.indexOf(v.humor), e || of]; if (v.fato && falas < LIM && !(x.ord > 2)) { falas++; row.push(v.fato.e[1]); } n.push(row); }
            const d = { n, a: A.map(cardA) }, s = PF.hash(JSON.stringify(d)).toString(36); c = { ver, at: t, s, d, late }; vis.set(u, c); if (vis.size > 400) vis.delete(vis.keys().next().value); const ms = Number(process.hrtime.bigint() - a0) / 1e6; spent.n++; spent.ms += ms; if (ms > spent.max) spent.max = ms;
        }
        if (c.late && c.late.length) { const l = c.late.map((m) => m.t); c.late = null; return { s: c.s, n: c.d.n, a: c.d.a, l }; } return sig === c.s ? undefined : { s: c.s, n: c.d.n, a: c.d.a };
    }
    const mexeu = (u) => vis.delete(u);

    /* ============================ O QUE O JOGADOR FAZ ============================ */
    const no = (status, error, x) => Object.assign({ status, error }, x), qty = (x) => (Number.isInteger(x.qty) && x.qty > 0 ? x.qty : 1);
    function charge(pd, name, q) { const inv = Array.isArray(pd.inventory) ? pd.inventory : [], ok = (x) => x && x.name === name && !x.ench && !x.enchanted; if (inv.reduce((a, x) => a + (ok(x) ? qty(x) : 0), 0) < q) return false; for (let i = inv.length - 1; i >= 0 && q > 0; i--) { const x = inv[i]; if (!ok(x)) continue; const h = qty(x); if (h > q) { x.qty = h - q; q = 0; } else { q -= h; inv.splice(i, 1); } } return true; }
    function give(pd, name, q) { const b = own(db().itemDB, name) ? db().itemDB[name] : null; if (!b) return false; const inv = Array.isArray(pd.inventory) ? pd.inventory : (pd.inventory = []); if (b.stackable) { const s = inv.find((x) => x && x.name === name && x.stackable && !x.ench && qty(x) + q <= 2147483647); if (s) { s.qty = qty(s) + q; return true; } if (inv.length >= INV) return false; inv.push(Object.assign({}, b, { qty: q })); return true; } if (inv.length + q > INV) return false; for (let i = 0; i < q; i++) inv.push(Object.assign({}, b)); return true; }
    const locked = (pd) => pd.escrow || (pd.mkt && (pd.mkt.create || pd.mkt.buy || pd.mkt.gild));
    const xpOf = (u, sk, dif) => { const r = G.rule('xp'); if (!(r > 0)) return 0; const key = sk === 'combat' ? ['combat', 'ranged', 'magic'].sort((a, b) => skl(u, b) - skl(u, a))[0] : sk, L = skl(u, key), span = L >= 99 ? 400000 : BAL.xpForLevel(L + 1) - BAL.xpForLevel(L); return { skill: key, n: Math.round(Math.max(20 + 12 * L, span * (0.006 + 0.004 * dif)) * r) }; };
    const subs = {}, on = (ev, fn) => { (subs[ev] || (subs[ev] = [])).push(fn); }, emit = (ev, d) => { for (const fn of subs[ev] || []) try { fn(JSON.parse(JSON.stringify(d))); } catch (e) { console.error('[missões vivas] ' + ev, e); } };
    function act(u, b, ip) {
        if (!isObj(b)) return no(400, 'Pedido inválido.'); if (!cfg().on || !load()) return no(400, 'Hoje ninguém tem nada a pedir.', { off: 1 }); const t = now(); if (G.vencidas(u, t).length) { mexeu(u); suja(); }
        if (b.a === 'ver') { const p = o.playerAt(u), k = p && (typeof b.i === 'string' || typeof b.i === 'number') ? /^vv_/.test(String(b.i)) ? VD && W.byId(VD.VILLAGE, b.i) : W.byId(p.map, b.i) : ''; const c = k && W.npc(k); if (!c || c.pf.fora) return no(400, 'Ninguém aqui com isso.'); return ficha(u, c, t); }
        if (b.a === 'desistir') { const r = G.desistir(u, b.id, t); if (!r) return no(400, 'Essa missão já acabou.'); mexeu(u); suja(); store(true); o.markDirty(); return { ok: true, fala: r.fala, n: (W.npc(r.m.k) || {}).nome || '' }; }
        if (b.a === 'ponto') { const m = G.ponto(u, b.id, o.playerAt(u)); if (!m) return no(400, 'Ainda não é aqui.'); mexeu(u); suja(); o.markDirty(); return { ok: true, m: cardA(m), fim: m.q >= m.pts.length ? 1 : 0 }; }
        const c = typeof b.k === 'string' ? W.npc(b.k) : null; if (!c || c.pf.fora) return no(400, 'Essa pessoa não está mais aqui.'); if (!perto(u, c)) return no(400, 'Chegue mais perto.');
        if (b.a === 'aceitar') { const of = G.oferta(c, u, t), m0 = of.l[b.n]; if (!m0 || m0.t !== b.t) return no(409, 'O pedido mudou. Veja de novo.', { re: 1, f: ficha(u, c, t) }); const m = G.aceitar(c, u, b.n, t); if (!m) return no(400, 'Agora não dá.'); mexeu(u); store(true); o.markDirty(); return { ok: true, m: cardA(m), f: ficha(u, c, t) }; }
        if (b.a === 'conversa') { const r = G.conversar(c, u, String(b.c), t); if (!r) return no(400, 'Vocês já conversaram. Deixe a pessoa pensar um pouco.'); mexeu(u); suja(); o.markDirty(); return { ok: true, ef: r.ef, fala: r.fala, f: ficha(u, c, t) }; }
        const x = own(db().users, u) ? db().users[u] : null; if (!x || !isObj(x.playerData)) return no(400, 'Não deu agora. Tente de novo.'); const pd = JSON.parse(JSON.stringify(x.playerData)); if (locked(pd)) return no(409, 'Termine a troca ou o anúncio antes.');
        const commit = (what) => { pd.irev = o.invRev(x) + 1; x.playerData = pd; o.sec.slog('MISSAO-VIVA', u, ip, what); mexeu(u); store(true); o.persistNow(); return pd.irev; };
        if (b.a === 'presente') { if (!have(u)(b.n)) return no(400, 'Você não tem isso na mochila.'); if (!charge(pd, b.n, 1)) return no(400, 'Você não tem isso na mochila.'); const r = G.presente(c, u, b.n, t); if (!r) return no(400, 'Hoje a pessoa já ganhou um presente seu.'); if (r.cheio) return no(400, 'Você já deu presentes demais hoje.'); return { ok: true, irev: commit('deu ' + b.n + ' a ' + c.nome), tira: [b.n, 1], fala: r.fala, f: ficha(u, c, t) }; }
        if (b.a === 'entregar') {
            const m = G.achar(u, b.id); if (!m) return no(400, 'Essa missão já acabou.'); const e = G.estado(m); if (!serve(e.em, c)) return no(400, 'Não é aqui que ela termina.'); if (!e.item && !e.pronta) return no(400, 'Ainda falta uma parte.');
            if (e.ida) { m.q = 1; mexeu(u); store(true); o.markDirty(); return { ok: true, ida: 1, m: cardA(m), fala: recebe(m, c), n: c.nome, f: ficha(u, c, t) }; }
            if (m.item && !charge(pd, m.item, m.n)) return no(400, 'Falta na mochila: ' + G.item(m.item).n(m.n) + '.'); const ck = G.nota(m, t), g0 = W.npc(m.k), pre = Math.min(G.cota(u, t).moedas, Math.round(m.coins * (ck === 3 ? 1.2 : ck === 1 ? 0.8 : 1))); if (pre > 0 && !give(pd, 'Coins', pre)) return no(400, 'Mochila cheia: libere espaço.');
            const r = G.fechar(u, m, t); let brinde = null; if (r.marco && own(db().itemDB, r.marco.item) && give(pd, r.marco.item, r.marco.q)) brinde = { i: r.marco.item, q: r.marco.q, fala: r.marco.fala }; const xp = xpOf(u, r.xp, m.dif); naVila(m, g0); if (r.city === (VD && VD.VILLAGE) && vivo() && vivo().addFama) vivo().addFama(u, r.fama, 'missão de ' + g0.nome); emit('feita', r.feita); const longe = c.k !== m.k && !serve(m.k, c);
            return { ok: true, irev: commit('fechou "' + m.t + '" de ' + g0.nome + ' (nota ' + r.n + ', ' + r.coins + ' moedas)'), fim: 1, t: m.t, nota: r.n, coins: r.coins, xp, tira: m.item ? [m.item, m.n] : null, brinde, fala: longe ? recebe(m, c) : r.fala, depois: longe ? { n: g0.nome, fala: r.fala } : null, am: r.amizade, fama: r.fama, total: r.nomeCidade, cidade: W.nome(r.city).n, f: ficha(u, c, t) };
        }
        return no(400, 'Pedido inválido.');
    }
    /* quem recebe a entrega também fala */
    const RECEBE = { levar: ['Para mim? Que surpresa. Diga que eu agradeço.', 'Ah, eu estava esperando por isto! Chegou inteiro.', 'Deixe aqui. E obrigado pelo cuidado.'], recado: ['Entendi. Diga que está tudo certo do meu lado.', 'Foi isso que ele mandou dizer? Está bem. Pode levar a resposta: sim.', 'Hum. Eu já imaginava. Diga que eu apareço.'], socorro: ['Isto é para mim? Agora mesmo eu pensava em comer alguma coisa.', 'Você não sabe como veio em boa hora.', 'Que gentileza. Vou me lembrar de quem trouxe.'] };
    const recebe = (m, c) => { const L = RECEBE[m.v] || RECEBE.levar, i = PF.hash(m.id + c.k) % L.length, g = W.npc(m.k); return L[i].replace('ele mandou', (g && g.pf.g === 'f' ? 'ela' : 'ele') + ' mandou').replace('obrigado', c.pf.g === 'f' ? 'obrigada' : 'obrigado'); };
    function onKill(u, sp, map) { if (!cfg().on || !load() || !sp) return; G.abater(map); if (G.matou(u, sp, map)) { mexeu(u); suja(); } }
    function tick() { if (!cfg().on || !load()) return; const t = now(); if (t - lastClean > 600000) { lastClean = t; G.limpar(t, (u) => own(db().users, u)); } store(false); } let lastClean = 0;

    /* ============================ PARA AS OUTRAS FRENTES ============================ (README, "Missões vivas") */
    const conhecido = (u) => { if (!load()) return { total: 0, cidades: {}, melhor: '', feitas: 0 }; const f = Object.assign({}, G.nome(u)); let best = '', tot = 0, n = 0; for (const k of Object.keys(f)) { tot += f[k]; if (!best || f[k] > f[best]) best = k; } const r = G.S.rel[u] || {}; for (const i of Object.keys(r)) n += r[i][3] || 0; return { total: tot, cidades: f, melhor: best, feitas: n }; };

    /* ============================ ADMIN ============================ */
    function adminView(b) {
        if (!cfg().on) return { ok: true, on: false }; if (!load()) return { ok: true, on: true, wait: 1 }; const t = now(), S = G.S, city = b && typeof b.c === 'string' ? b.c : '', X = W.get(), cities = {}; for (const c of X.cast.values()) { const k = W.city(c.map); (cities[k] || (cities[k] = [])).push(c); }
        const CL = Object.keys(cities).map((k) => { const L = cities[k]; let ruim = 0, ped = 0; for (const c of L) { const v = G.vida(c, t); if (G.tom(v) === 0) ruim++; if (v.fato && v.fato.e[3].length && !c.pf.fora) ped++; } return { k, n: W.nome(k).n, q: L.length, ruim, ped }; }).sort((a, b2) => b2.q - a.q), sel = cities[city] ? city : CL.length ? CL[0].k : '', LV = [5, 20, 45];
        const npc = (cities[sel] || []).map((c) => { const v = G.vida(c, t), h = D.HUMOR[v.humor]; const as = (L) => { const l = []; if (v.fato) for (const q of v.fato.e[3]) { const m = G.montar(c, v.fato, q, L, () => L, c.k + v.tn + 'adm'); if (m) l.push([m.t, alvo(m), m.coins]); } return l.slice(0, 3); }; return { k: c.k, n: c.nome, l: W.nome(c.map).n, of: c.pf.of, on: c.pf.titulo, je: c.pf.je, jn: PF.JEITO[c.pf.je].n, h: v.humor, hn: h[c.pf.g === 'f' ? 1 : 0], hv: h[2], th: v.th, ev: v.fato ? v.fato.ev : '', of1: as(LV[0]), of2: as(LV[2]), off: S.off[c.k] ? 1 : 0, fora: c.pf.fora, fc: S.forca[c.k] ? 1 : 0, vv: c.vv ? 1 : 0 }; });
        const evs = {}; for (const o2 of Object.keys(F.OFICIO)) evs[o2] = Object.entries(F.OFICIO[o2]).map(([k, e]) => [k, P.fill(e[1], {}, 'm'), e[0]]); evs._ = Object.entries(F.GERAL).map(([k, e]) => [k, P.fill(e[1], {}, 'm'), e[0]]);
        const d1 = Object.values(S.led).reduce((a, l) => { for (const e of l) if (t - e[0] < 86400000) { a[0]++; a[1] += e[1]; } return a; }, [0, 0]); return { ok: true, on: true, cidades: CL, sel, npc, evs, regras: Object.keys(D.REGRAS).map((k) => ({ i: k, v: G.rule(k), a: D.REGRAS[k][1], b: D.REGRAS[k][2], t: D.REGRAS[k][3] })), log: S.log.slice(-40).reverse().map((l) => ({ t: l[0], u: l[1], n: l[2], m: l[3], nota: l[4], c: l[5], l: W.nome(l[6]).n })), hoje: { n: d1[0], c: d1[1], ab: Object.values(S.at).reduce((a, l) => a + l.length, 0) }, peso: { ms: +(spent.ms / Math.max(1, spent.n)).toFixed(3), max: +spent.max.toFixed(2), kb: +(JSON.stringify(S).length / 1024).toFixed(1) } };
    }
    function adminAct(u, b, ip) {
        if (!isObj(b)) return no(400, 'Pedido inválido.'); const log = (w) => o.sec.slog('ADMIN-MISSAO', u, ip, w, true);
        if (b.op === 'liga') { if (!b.v) store(true); db().mv = Object.assign({}, cfg(), { on: !!b.v }); if (!b.v) G = null; vis.clear(); log(b.v ? 'ligou' : 'desligou'); o.persistNow(); return adminView(b); }
        if (!load()) return no(400, 'As missões vivas estão desligadas.'); const S = G.S, c = typeof b.k === 'string' ? W.npc(b.k) : null;
        if (b.op === 'regra' && own(D.REGRAS, b.i) && Number.isFinite(Number(b.v))) { const r = D.REGRAS[b.i]; S.rule[b.i] = Math.max(r[1], Math.min(r[2], Number(b.v))); log(b.i + ' = ' + S.rule[b.i]); }
        else if (b.op === 'npc' && c) { if (b.v) delete S.off[c.k]; else S.off[c.k] = 1; log(c.k + (b.v ? ' ligado' : ' desligado')); }
        else if (b.op === 'fato' && c) { if (b.v && (own(F.OFICIO[c.pf.of] || {}, b.v) || own(F.GERAL, b.v))) { S.forca[c.k] = { ev: b.v }; delete S.res[c.k]; } else delete S.forca[c.k]; log(c.k + ' fato: ' + (b.v || 'automático')); }
        else if (b.op === 'cidade' && own(F.CIDADE, b.v) && typeof b.c === 'string') { G.fato({ cidade: b.c, tipo: b.v, item: b.i, horas: 1 }); log('cidade ' + b.c + ': ' + b.v); } else return no(400, 'Não deu para fazer isso.');
        G.bump(); vis.clear(); store(true); o.persistNow(); return adminView(b);
    }
    return { view, act, onKill, tick, adminView, adminAct, on, fato: (f) => (load() ? G.fato(f) : false), conhecido, store: () => store(true), rebind: () => { G = null; vis.clear(); }, _: { G: () => load(), W: () => (load(), W), spent, ficha, latch } };
};
module.exports.cleanDB = cleanDB; module.exports.clean = clean;
