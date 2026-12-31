'use strict';
/* Dragonmoor — junta mercenários (mercsrv.js) e caravanas (carvsrv.js) num objeto só, para o server.js ter poucos ganchos.
   Os outros sistemas do servidor leem por aqui: estrada.on('caravana' | 'carga' | 'contrato' | 'fim' | 'defesa', fn) · estrada.viagens() · estrada.falta(cidade) · estrada.parte(mapa, monstro) · estrada.forca(conta) · estrada.achou(conta, mapa, itens) */
const createMerc = require('./mercsrv.js'), createCarv = require('./carvsrv.js');
module.exports = function createEstrada(o) {   // o: { getDB, sec, invRev, persistNow, markDirty, players, mobs, mobPos, species, maxHp, mail, special, prova, golpe, soDono, junto, vivo }
    const merc = createMerc(o), carv = createCarv(Object.assign({}, o, { merc })), safe = (n, fn) => { try { return fn(); } catch (e) { console.error('[' + n + ']', e); return undefined; } };
    function tick() { safe('mercenários', () => merc.tick()); safe('caravanas', () => carv.tick()); }
    /* sync: mk e ck são os últimos números que o navegador tem. Só volta campo quando algo mudou */
    function sync(user, map, b, out) { if (b.mk !== undefined) { const v = safe('mercenários', () => merc.view(user, map, b.mk)); if (v) out.mk = v; } if (b.ck !== undefined) { const v = safe('caravanas', () => carv.view(user, map, b.ck)); if (v) out.ck = v; } }
    const onHit = (u, m, id, d) => { safe('mercenários', () => merc.onHit(u, m, id, d)); if (carv.isId(id)) safe('caravanas', () => carv.onHit(u, m, id, d)); }, onKill = (u, sp, m, id) => safe('mercenários', () => merc.onKill(u, sp, m, id));
    const on = (e, fn) => (e === 'contrato' || e === 'fim' ? merc : carv).on(e, fn);
    return { merc, carv, tick, sync, onHit, onKill, on, mob: carv.mob, isId: carv.isId, fallen: carv.fallen, viagens: carv.viagens, falta: carv.falta, parte: merc.parte, achou: (u, map, l) => { const i = safe('mercenários', () => merc.achou(u, map, l)); return i >= 0 ? i : -1; }, forca: (u) => safe('mercenários', () => merc.forca(u)) || null, store: () => { merc.store(); carv.store(); }, rebind: () => { merc.rebind(); carv.rebind(); } };
};
module.exports.cleanDB = (d, out) => { out.merc = createMerc.cleanDB(d.merc); out.carv = createCarv.cleanDB(d.carv); };
/* rotas: registradas cedo (antes do 404), quando a estrada ainda não existe; por isso get() */
module.exports.routes = (app, auth, adminOnly, userLimit, ip, sec, get) => {
    const run = (k) => (req, res) => { if (sec.lockedUntil(req.user)) return res.status(423).json({ error: 'Seu progresso está em pausa por alguns minutos. Tente mais tarde.' }); const r = get()[k].act(req.user, req.body, ip(req)); if (r.status) return res.status(r.status).json(Object.assign({ ok: false }, r, { status: undefined, L: undefined })); res.json(r); };
    const adm = (k) => (req, res) => { const r = get()[k].adminAct(req.user, req.body, ip(req)); if (r.status) return res.status(r.status).json({ error: r.error }); res.json(r); };
    for (const k of ['merc', 'carv']) { app.post('/api/' + k, auth, userLimit(k, 90, 60000), run(k)); app.get('/api/admin/' + k, auth, adminOnly, userLimit(k + 'adm', 120, 60000), (req, res) => res.json(get()[k].adminView())); app.post('/api/admin/' + k, auth, adminOnly, userLimit(k + 'adma', 120, 60000), adm(k)); }
};
