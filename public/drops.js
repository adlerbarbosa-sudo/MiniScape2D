/* MiniScape 2D — itens no chão compartilhados entre jogadores do mesmo mapa.
   Quem gera o drop (loot de monstro, item largado) o publica no próximo sync; os outros o veem como item normal (marca sh) e disputam: quem confirma primeiro em /api/drop leva.
   Cada item tem uma marca só (sid), do começo ao fim, e o servidor entrega cada marca uma vez. Todo jeito de pegar (clique, Espaço, botão do celular, pet) passa por DropSync.pick.
   O que saiu da mochila (np) só aparece para os outros depois que o servidor gravou a mochila já sem ele. */
(function () {
    'use strict';
    const mine = Object.create(null), redo = [];   // sid -> entidade publicada por mim; redo: a publicar de novo
    const sid = () => { let s = ''; for (let i = 0; i < 9; i++) s += 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]; return s; };
    const late = (o) => o.type === 'ground_item' && !!o.np && !o.sh && !o.wi && !o.sid && !o._sv;   // late: saiu da mochila e o servidor ainda não gravou a mochila sem ele
    const offline = () => typeof isOfflineMode !== 'undefined' && isOfflineMode;
    /* grava a mochila e só então libera o que foi largado (no máx. 1 save a cada 1,2 s: o servidor aceita 12 em 10 s) */
    let settling = false, settleAt = 0;
    async function settle() {
        const t = Date.now(); if (settling || t < settleAt) return; settling = true; settleAt = t + 1200;
        try {
            const l = []; for (const k of Object.keys(gameMaps)) for (const o of (gameMaps[k] && gameMaps[k].entities) || []) if (o && late(o)) l.push(o);
            if (l.length && (await saveDataNow(false, { wait: true })) === true) l.forEach((o) => { o._sv = 1; }); else settleAt = Date.now() + 3000;
        } catch (e) { settleAt = Date.now() + 3000; } finally { settling = false; }
    }
    /* fogueira acesa por alguém: dura segundos e é compartilhada. A fogueira fixa é do mapa: todos já têm a sua, então nunca é publicada, guardada no save nem levada de um mapa para outro */
    const lit = (o) => o.type === 'fire' && o.life < 1e5, spot = (o) => Math.round(o.x) + '|' + Math.round(o.y);
    const fireAt = (m, q) => m.entities.some((o) => o && o.type === 'fire' && o.active !== false && spot(o) === spot(q));
    const say = (t, c) => { try { setActionText(t, c); } catch (e) { } };
    const DropSync = {
        lit, fireAt,
        /* chamado ao montar o sync: devolve { drops, drel } a enviar */
        collect() {
            const out = { drops: [], drel: [], dep: [] };
            try {
                const m = typeof gameMaps !== 'undefined' && gameMaps[currentMap]; if (!m || !m.entities || /^casa_/.test(currentMap) || currentMap === 'casa') return out;
                const now = Date.now(); let hold = false;
                for (const o of m.entities) {
                    if (!o) continue;
                    if ((o.type === 'tree' || (typeof o.type === 'string' && o.type.indexOf('rock') === 0)) && o.id != null) {   // recurso esgotado por mim: avisa os outros
                        if (o.active === false) { if (!o._rd && !o._dpub && out.dep.length < 8) { o._dpub = 1; out.dep.push({ i: String(o.id), s: 10 }); } } else if (o._dpub) delete o._dpub;
                        if (o._rd && now >= o._rd) { o.active = true; if (o.maxHp) o.hp = o.maxHp; delete o._rd; }
                        continue;
                    }
                    if (o.type === 'fire') { if (!lit(o) || o.active === false || o.sh || o.sid) continue; if (out.drops.length < 6) { o.sid = sid(); mine[o.sid] = o; out.drops.push({ s: o.sid, k: 'fire', x: Math.round(o.x), y: Math.round(o.y), ttl: Math.max(5, Math.min(300, Math.round((o.life || 3000) / 60))) }); } continue; }
                    if (o.type !== 'ground_item' || o.wi || o.sh || o.sid || o.active === false || typeof o.item !== 'string') continue;
                    if (late(o)) { hold = true; continue; } if (o.mq) continue;   // achado pelos meus mercenários: guardado, não vai para os outros (merc.js)
                    if (out.drops.length >= 6) break; o.sid = DropSync.mark(o); mine[o.sid] = o;
                    out.drops.push({ s: o.sid, item: o.item, iid: o.iid, qty: Math.max(1, Math.floor(o.qty || 1)), x: Math.round(o.x), y: Math.round(o.y), ttl: Math.max(5, Math.min(300, Math.round((o.life || 3000) / 60))) });
                }
                if (hold) settle();
                if (redo.length) for (const k of redo.splice(0, 6)) { const o = mine[k]; if (o && o.active !== false && o.type === 'ground_item' && m.entities.indexOf(o) >= 0) out.drops.push({ s: k, item: o.item, iid: o.iid, qty: Math.max(1, Math.floor(o.qty || 1)), x: Math.round(o.x), y: Math.round(o.y), ttl: Math.max(5, Math.min(300, Math.round((o.life || 3000) / 60))) }); }
                for (const k of Object.keys(mine)) { const o = mine[k]; if (!o || o.active === false || m.entities.indexOf(o) < 0) { if (out.drel.length < 20) { out.drel.push(k); delete mine[k]; } } }
            } catch (e) { }
            return out;
        },
        /* resposta do sync: lista de drops dos outros jogadores neste mapa */
        onDep(list) {
            try { if (!Array.isArray(list)) return; const m = gameMaps[currentMap]; if (!m || !m.entities) return; const now = Date.now(); for (const d of list) { if (!d || typeof d.i !== 'string') continue; const o = m.entities.find((e) => e && e.id != null && String(e.id) === d.i && (e.type === 'tree' || (typeof e.type === 'string' && e.type.indexOf('rock') === 0))); if (o && o.active !== false && !o._dpub) { o.active = false; o._rd = now + Math.max(3, d.s | 0) * 1000; } } } catch (e) { }
        },
        onSync(list, live) {
            try {
                if (Array.isArray(live)) { const L = Object.create(null); live.forEach((k) => { L[k] = 1; }); for (const k of Object.keys(mine)) { const o = mine[k]; if (L[k]) o._ack = 1; else if (o && o._ack) { o.active = false; delete mine[k]; } } }
                if (!Array.isArray(list)) return; const m = gameMaps[currentMap]; if (!m) return; if (!m.entities) m.entities = [];
                const want = Object.create(null); list.forEach((d) => { if (d && typeof d.s === 'string') want[d.s] = d; });
                const have = Object.create(null);
                for (let i = m.entities.length - 1; i >= 0; i--) { const o = m.entities[i]; if (o && o.sh && o.sid) { if (want[o.sid] && o.active !== false) have[o.sid] = 1; else m.entities.splice(i, 1); } }
                for (const k of Object.keys(want)) { if (have[k]) continue; const d = want[k]; if (d.k !== 'fire' && (typeof d.item !== 'string' || !(typeof itemDB !== 'undefined' && itemDB[d.item]))) continue;
                    if (d.k === 'fire') { m.entities.push({ id: (typeof newEntId === 'function' ? newEntId() : 'sd_' + k), type: 'fire', name: 'Fire', x: +d.x, y: +d.y, w: 30, h: 30, active: true, sh: 1, sid: k, np: 1, life: Math.max(300, (d.ttl | 0) * 60 + 60) }); continue; }
                    m.entities.push({ id: (typeof newEntId === 'function' ? newEntId() : 'sd_' + k), type: 'ground_item', item: d.item, il: d.il, rd: d.rd, qty: Math.max(1, d.qty | 0), x: +d.x, y: +d.y, w: 20, h: 20, active: true, np: 1, sh: 1, sid: k, life: Math.max(300, (d.ttl | 0) * 60 + 60) }); if (d.mq && window.Merc && Merc.quarry) Merc.quarry(m.entities[m.entities.length - 1]); }
            } catch (e) { }
        },
        /* o servidor reiniciou com a página aberta: publica de novo, com a mesma marca, o que ainda está no chão (o que alguém já pegou o servidor recusa) */
        restarted() { redo.length = 0; for (const k of Object.keys(mine)) { if (!mine[k]) continue; mine[k]._ack = 0; redo.push(k); } },
        waiting() { try { const m = gameMaps[currentMap]; return !/^casa/.test(currentMap) && !!m && (m.entities || []).some((o) => o && o.type === 'ground_item' && !o.wi && !o.sh && !o.sid && !o.mq && !late(o) && o.active !== false && typeof o.item === 'string'); } catch (e) { return false; } },
        /* o mundo foi trocado com o jogo aberto (o Admin salvou, cidade nova): o que eu larguei e ainda está no chão passa para o mapa novo, em vez de sumir */
        carry(old, now) {
            try { for (const k of Object.keys(old || {})) { const a = old[k] && old[k].entities, b = now && now[k]; if (!Array.isArray(a) || !b) continue; if (!b.entities) b.entities = [];
                for (const o of a) if (o && !o.sh && !o.wi && o.active !== false && ((o.type === 'ground_item' && (o.np || o.owner || !(o.life >= 50000))) || lit(o)) && !b.entities.some((e) => e === o || (e && o.sid && e.sid === o.sid))) b.entities.push(o); } } catch (e) { }
        },
        /* a página recarregou: os itens que eu larguei e ainda estão no chão voltam a aparecer para mim */
        adopt(list) {
            for (const d of Array.isArray(list) ? list : []) {
                const m = d && gameMaps[d.map]; if (!m || (d.k !== 'fire' && !itemDB[d.item])) continue; if (!m.entities) m.entities = []; if (m.entities.some((o) => o && o.sid === d.s) || (d.k === 'fire' && fireAt(m, d))) continue;
                const o = d.k === 'fire' ? { id: newEntId(), type: 'fire', name: 'Fire', x: +d.x, y: +d.y, w: 30, h: 30, active: true, np: 1, sid: d.s, _ack: 1, life: Math.max(300, (d.ttl | 0) * 60) } : { id: newEntId(), type: 'ground_item', item: d.item, il: d.il, rd: d.rd, qty: Math.max(1, d.qty | 0), x: +d.x, y: +d.y, w: 20, h: 20, active: true, np: 1, sid: d.s, _ack: 1, life: Math.max(300, (d.ttl | 0) * 60) };
                m.entities.push(o); if (d.map === currentMap) mine[d.s] = o;
            }
        },
        /* marca do item: nasce antes de ele ser publicado e vai junto no save (resume.js), para a mesma peça nunca voltar com outra marca */
        mark(o) { return o.sid || o.bk || (o.bk = sid()); },
        /* confirma a coleta no servidor: Promise<'ok' | 'gone' (alguém pegou antes) | 'far' | 'net'> (offline ou nunca publicado: sempre 'ok') */
        async take(o) {
            if (!o || !o.sid || offline()) return 'ok'; let r = null;
            try { r = await api('/drop', { a: 'take', s: o.sid, own: o.sh ? undefined : 1, item: o.iid && !o.sh ? o.item : undefined, iid: o.sh ? undefined : o.iid }); } catch (e) { return 'net'; }
            if (r && r.ok) { delete mine[o.sid]; o.il = r.il; o.rd = r.rd; o.iid = r.iid; return 'ok'; } if (r && r.gone) { o.active = false; return 'gone'; } return r && r.far ? 'far' : 'net';
        },
        /* pegar um item do chão, para todos os jeitos de pegar. Devolve false se nem dá para tentar */
        pick(o) {
            if (!o || !o.active || o._taking || o.type !== 'ground_item') return false; const item = o.item, qty = o.qty;
            if (!invSpaceFor(item, qty)) { say('Mochila cheia!', '#e74c3c'); return false; }
            const done = () => {
                o.active = false; if (window.onGroundTaken) onGroundTaken(o);
                if (window.ItemLv ? ItemLv.give(item, qty, o) : addInvItem(item, qty)) { addPickupText(item, qty); updateUI(); saveDataLogic(); return true; }
                if (window.ItemLv && ItemLv.toBank(o)) return true;   // peça com marca não volta para o chão
                const m = gameMaps[currentMap]; if (m && m.entities) m.entities.push({ id: newEntId(), type: 'ground_item', item, qty, x: player.x - 10, y: player.y - 10, w: 20, h: 20, active: true, np: 1, life: 18000 });   // a mochila encheu enquanto o servidor confirmava: volta para o chão
                say('Mochila cheia!', '#e74c3c'); return false;
            };
            if (!o.sid || offline()) return done();
            o._taking = true; DropSync.take(o).then((r) => { o._taking = false; if (r === 'ok') done(); else say(r === 'gone' ? 'Alguém pegou antes de você.' : r === 'far' ? 'Chegue mais perto para pegar.' : 'Não deu para pegar agora. Tente de novo.', '#bdc3c7'); }); return true;
        }
    };
    window.DropSync = DropSync;
})();
