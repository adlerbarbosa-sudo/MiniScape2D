/* ============================================================
   MiniScape 2D - MUNDOS INTERNOS
   Lugares em que se entra por uma porta (loja, casa, castelo) e que não são um pedaço do mapa-múndi.
   • Para um mapa ser interno basta ter o campo `inner` com o nome do grupo dele: { id: 'loja_ferreiro', inner: 'Lojas', ... }. Dois com o mesmo nome aparecem com o nome do lugar da porta.
     Ele some do mapa-múndi (tecla M) de todo mundo e aparece sozinho na aba "Mundos internos" do mapa, que só o Admin vê.
   • A casa dos jogadores já conta como interna. O castelo entra na aba e continua também no mapa-múndi, como sempre foi.
   API: is(id) · list() -> [{ id, name, group }] · outside(id) -> mapa da porta · people(id) -> moradores dos internos ligados a um mapa · go(id)
   ============================================================ */
(function (root) {
    'use strict';
    const G = () => (typeof gameMaps !== 'undefined' && gameMaps) || {}, CASTLE = /^castelo_/;
    const is = (id) => id === 'casa' || /^casa_/.test(id) || !!(G()[id] && G()[id].inner);
    const group = (id) => (id === 'casa' ? 'Casas' : CASTLE.test(id) ? 'Castelo' : String((G()[id] && G()[id].inner) || 'Outros'));
    const ORDER = ['Lojas', 'Guildas', 'Casas', 'Castelo'], rank = (g) => (ORDER.indexOf(g) + 1 || 99);   // grupo que não está aqui vai para o fim
    const list = () => Object.keys(G()).filter((id) => G()[id] && G()[id].entities && !/^casa_/.test(id) && (is(id) || CASTLE.test(id))).map((id) => ({ id, name: G()[id].name || id, group: group(id) })).map((q, i, L) => (L.filter((r) => r.name === q.name).length > 1 ? Object.assign({}, q, { name: q.name + ' (' + ((G()[outside(q.id)] || {}).name || q.id) + ')' }) : q)).sort((a, b) => rank(a.group) - rank(b.group) || a.group.localeCompare(b.group, 'pt') || a.name.localeCompare(b.name, 'pt'));
    /* mapa onde fica a porta da rua: o destino da saída (na casa, a rua de onde a pessoa entrou) */
    function outside(id) {
        if (!is(id)) return id; const seen = new Set(); let k = id;
        while (is(k) && !seen.has(k)) { seen.add(k); const m = G()[k], p = ((m && m.entities) || []).find((o) => o && o.type === 'portal' && o.active !== false && G()[o.destMap] && !seen.has(o.destMap)); if (!p) break; k = p.destMap; }
        return is(k) ? null : k;
    }
    const people = (id) => { const r = []; ((G()[id] && G()[id].entities) || []).forEach((o) => { if (!o || o.type !== 'portal' || o.active === false || o.destMap === 'casa' || !is(o.destMap)) return; ((G()[o.destMap] || {}).entities || []).forEach((n) => { if (n && n.type === 'npc' && n.active !== false) r.push(n); }); }); return r; };
    /* atalho do Admin na aba */
    function go(id) {
        const m = G()[id]; if (!m || typeof userRole === 'undefined' || userRole !== 'admin') return false;
        if (id === 'casa') { if (!root.World2) return false; World2.enterHouse({ owner: currentUser, x: player.x - 22, y: player.y - 60, w: 44, h: 44 }); return true; }
        const p = m.entities.find((o) => o && o.type === 'portal' && (o.look === 'exit' || o.look === 'up')), s = m.spawn || (p ? { x: p.x + p.w / 2, y: p.y - 40 } : { x: (m.width || 800) / 2, y: (m.height || 600) / 2 }); switchMap(id, s.x, s.y); return true;
    }
    root.Inner = { is, list, outside, people, go };
})(window);
