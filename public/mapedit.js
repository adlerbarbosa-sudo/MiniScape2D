/* ============================================================
   MiniScape 2D - EDITOR DE MAPA (Dev > Colocar)
   A visão fantasma É a peça que vai ser colocada: o mesmo objeto (tipo, espécie, tamanho, posição e id, que decide
   o modelo da árvore, a cor da flor...) é desenhado pelo mesmo caminho do jogo e, no clique, entra no mapa.
   O chão usa a mesma ideia: a prévia é o terreno já montado com a pintura nova, só naquele pedaço.
   Tudo o que está no mapa pode ser editado, inclusive o que o próprio jogo criou: Selecionar (V) pega qualquer peça ou trecho de chão,
   arrastar move, arrastar no vazio seleciona uma área, Del apaga, Ctrl+C/Ctrl+V leva para outro lugar ou outro mapa.
   Todo mapa editado ganha m.ed = 1: os ajustes automáticos do login (towns.js, packauto.js, content.js, edges.js) não mexem mais nele.
   Cercas e muros são colocados em linha, com dois cliques, e grudam uns nos outros (as contas estão em mapline.js).
   Atalhos (Modo Construção ligado): V seleciona, R troca o modelo, X liga a borracha, Ctrl+Z desfaz, Esc volta/sai.
   ============================================================ */
(function (root) {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const PAINT = { paint_dirt: '#5c4033', paint_stone: '#7f8c8d', paint_grass: '#27ae60', paint_water: '#3498db' };
    // outros pisos usados nos mapas do jogo (aparecem na lista do Dev como paint_#cor)
    const FLOORS = [['#cdb57a', 'Areia clara', '🟨'], ['#b99d63', 'Areia batida', '🟨'], ['#b8a78a', 'Trilha na neve', '🟫'], ['#c9d8e5', 'Neve', '⬜'], ['#b7dcef', 'Gelo', '🟦'], ['#7a5a3a', 'Tábuas de madeira', '🟫'], ['#8a8478', 'Laje do cais', '⬜'], ['#6b5b52', 'Cinza vulcânica', '⬛'], ['#c27a4a', 'Terra vermelha', '🟧'], ['#4a3e34', 'Terra escura', '🟫'], ['#34343f', 'Pedra de masmorra', '⬛'], ['#e8602a', 'Lava', '🟥']];
    const FNAME = { '#5c4033': 'Estrada de Terra', '#7f8c8d': 'Piso de Pedra', '#27ae60': 'Grama Escura', '#3498db': 'Água' }; FLOORS.forEach((f) => { FNAME[f[0]] = f[1]; });
    const RANK = { '#27ae60': 0, '#3498db': 2, '#5c4033': 3, '#7f8c8d': 4 };   // ordem em que o terreno é desenhado (terrain.js); cor livre = 1
    Object.keys((root.Art && Art.FLOORS) || {}).forEach((c) => { PAINT[Art.FLOORS[c].v] = c; RANK[c] = 5; FNAME[c] = Art.FLOORS[c].n; });   // pisos internos (castleart.js): por cima de todos; entre eles, vale o último
    const rankOf = (c) => (c in RANK ? RANK[c] : 1);
    const G = 40, UNDO_MAX = 60, HEX = /^#[0-9a-f]{6}$/i;
    let mode = 'put', sel = [], soilSel = null, drag = null, clip = null, shift = false, touch = false;   // mode: put (colocar) | sel (selecionar) | paste (colar)
    let ptr = null, eraser = false, look = null, ghostObj = null, prev = null, stroke = null, bar = null, barSig = '';
    let line = null, lineObjs = null;   // cerca/muro sendo esticado: { a: começo, map, val, d: onde o botão desceu }
    const undo = [];

    const on = () => { try { return !!isDevBuildMode && userRole === 'admin'; } catch (e) { return false; } };
    const map = () => gameMaps[currentMap];
    const isPaint = (v) => typeof v === 'string' && v.startsWith('paint_');
    // cor do pincel; null = tira o piso (volta o terreno do mapa)
    const colOf = (v) => (PAINT[v] ? PAINT[v] : v === 'paint_custom' ? (HEX.test(($('spawn-color') || {}).value || '') ? $('spawn-color').value.toLowerCase() : '#8a8478') : HEX.test(v.slice(6)) ? v.slice(6) : null);
    const putting = () => mode === 'put';
    const modalOpen = () => { if (document.body.classList.contains('sk-open') || document.querySelector('#emo-pop.on')) return true; const m = $('custom-modal-overlay'); return !!m && getComputedStyle(m).display !== 'none'; };

    /* ---------- tamanho: campos L/A; vazios = tamanho natural da peça ---------- */
    function size(val) {
        if (val.startsWith('i_')) return { w: 20, h: 20 }; if (val === 'rift_gate') return { w: root.RiftArt.GW, h: root.RiftArt.GH }; if (val === 'wboss') { const b = npcDB.wboss_golem; return { w: b.w, h: b.h }; }
        const d = devDefaultSize(val) || { w: G, h: G }, f = (id, n) => { const v = parseInt(($(id) || {}).value); return v > 0 ? Math.max(8, Math.min(2000, v)) : n; };
        return { w: f('spawn-w', d.w), h: f('spawn-h', d.h) };
    }

    /* ---------- a peça (única receita: usada pela prévia e pelo clique) ---------- */
    function make(val, x, y, w, h, id) {
        const n = { id, x, y, w, h, active: true }, k = val.substring(2), C = root.CATALOG || {};
        if (val.startsWith('e_')) { const nb = npcDB[k]; if (!nb) return null; n.type = nb.hp > 0 ? 'enemy' : 'npc'; n.dbKey = k; n.name = nb.name; n.hp = nb.hp; n.maxHp = nb.hp; n.attackCooldown = 0; }
        else if (val.startsWith('b_')) { const bd = C.BUILDINGS && C.BUILDINGS[k]; if (!bd) return null; n.type = 'house'; n.style = k; n.name = bd.name; }
        else if (val.startsWith('d_')) { const dd = C.DECOR && C.DECOR[k]; if (!dd) return null; n.type = 'decor'; n.kind = k; n.name = dd.name; }
        else if (val.startsWith('i_')) { if (!itemDB[k]) return null; Object.assign(n, { type: 'ground_item', item: k, qty: 1, life: 999999, wi: 1, respawn: false, respawnSecs: 300 }); }
        else if (val === 'tree' || val.startsWith('tree_')) { n.type = 'tree'; n.name = 'Tree'; n.hp = 3; n.maxHp = 3; if (val !== 'tree') n.tk = val.slice(5); }
        else if (val.startsWith('rock_')) { const r = (root.Content && Content.ROCKS[val]) || {}; n.type = val; n.name = val; n.hp = r.hp || (val === 'rock_iron' ? 3 : 2); n.maxHp = n.hp; n.color = r.color || (val === 'rock_copper' ? '#d35400' : val === 'rock_iron' ? '#7f8c8d' : '#bdc3c7'); }
        else if (val === 'house_door') { n.type = val; n.name = 'Casa'; n.owner = ''; }
        else if (val === 'guild_door') { n.type = 'house_door'; n.gb = 1; n.name = 'Base de guilda'; n.guild = ''; n.owner = ''; }   // base da guilda (guildbase.js)
        else if (val === 'adv_door') { n.type = 'house_door'; n.adv = 1; n.name = 'Casa dos Aventureiros'; n.owner = ''; }
        else if (val === 'rift_gate') { n.type = val; n.name = 'Fenda Instável'; }
        else if (val === 'wboss') { const b = npcDB.wboss_golem; Object.assign(n, { type: 'enemy', dbKey: 'wboss_golem', name: b.name, hp: b.hp, maxHp: b.hp, attackCooldown: 0, wb: true }); }
        else {
            const nm = { portal: 'Portal', fishing_spot: 'Ponto de Pesca', house: 'House', farm_plot: 'Canteiro', cauldron: 'Caldeirão', enchant_table: 'Mesa de Encantamento', furnace: 'Fornalha', anvil: 'Bigorna', bank: 'Banco' }[val];
            if (!nm) return null; n.type = val; n.name = nm; if (val === 'farm_plot') n.id = 'plot_' + id;
        }
        return n;
    }

    /* ---------- modelo (variação) ---------- */
    const DVAR = new Set(['d_boat', 'd_boulder', 'd_cactus', 'd_pillar', 'd_reeds', 'd_palm', 'd_deadtree', 'd_icespire', 'd_crystal', 'd_bones', 'd_gravestone', 'd_lily', 'd_veggies', 'd_flowerarch']);   // decorações com 3 desenhos (pixelscene.js)
    const NV = { b_cottage: 4, b_townhouse: 5, b_tavern: 5, b_stone_house: 4, b_longhouse: 4, b_manor: 4, b_cabin: 4, b_tent: 4, b_market: 6, b_guildhall: 5, b_advhall: 4, d_banner: 5, d_flagpole: 5, d_bunting: 3 };   // peças cuja cor/mercadoria fica em o.v
    Object.keys((root.CATALOG && CATALOG.DECOR) || {}).forEach((k) => { if (CATALOG.DECOR[k].nv) NV['d_' + k] = CATALOG.DECOR[k].nv; });   // peças que declaram quantos modelos têm (castleart.js)
    const V1 = (val) => (val === 'b_market' || val.startsWith('d_') ? 1 : 0);   // nestas, sem v é o mesmo que v = 1
    const nextV = (val, v) => { const lo = V1(val); return lo + (((v || lo) - lo + 1) % NV[val]); };
    const setV = (o, v) => { if (v) o.v = v; else delete o.v; };
    const varies = (val) => !!NV[val] || val === 'tree' || val.startsWith('tree_') || val.startsWith('rock_') || val === 'd_flowers' || val === 'd_crates' || DVAR.has(val);
    function lookKey(val, id) {   // duas peças com a mesma chave têm o mesmo desenho
        if (val === 'tree' || val.startsWith('tree_')) { const o = { id, type: 'tree' }; if (val !== 'tree') o.tk = val.slice(5); return root.PX && PX.World ? PX.World.kindOf(o) : ''; }
        if (val.startsWith('rock_') || val === 'd_crates') return '' + id % 5;
        return val === 'd_flowers' ? '' + id % 12 : DVAR.has(val) ? '' + id % 3 : '';
    }
    const freshId = (val) => newEntId() - (val.startsWith('i_') ? 2e5 : 0);   // item: id de 2 s atrás, senão o desenho faz o pulinho de "acabou de cair"
    function reroll(val, differ) { if (NV[val] && look && look.val === val) { if (differ) look.v = nextV(val, look.v); look.id = freshId(val); ghostObj = null; return; } const old = differ && look ? lookKey(val, look.id) : null; let id = freshId(val); for (let i = 0; i < 80 && old !== null && lookKey(val, id) === old; i++) id += 7; look = { val, id, v: 0 }; ghostObj = null; }
    const PERIOD = 997 * 60;   // múltiplo de todos os ciclos usados pelos desenhos (997, 5, 12, 3): somar isto mantém os detalhes
    function sameLook(val, id) { const key = lookKey(val, id), min = newEntId(); let n = id + PERIOD * Math.max(1, Math.ceil((min - id) / PERIOD)); for (let i = 0; i < 400 && lookKey(val, n) !== key; i++) n += PERIOD; return n; }

    /* ---------- prévia ---------- */
    function pos() { return ptr ? getCoords(ptr) : null; }   // refeito a cada quadro: a câmera anda e a prévia continua embaixo do cursor
    function ghost() {
        const val = selectedDevEntity; if (!on() || !putting() || eraser || !ptr || !val || isPaint(val) || lining() || modalOpen()) return null;
        return build(val, pos());
    }
    function build(val, p) {
        const m = map(); if (!m || !p) return null; if (!look || look.val !== val) reroll(val);
        const s = size(val), x = Math.round(p.x - s.w / 2), y = Math.round(p.y - s.h / 2);
        if (!ghostObj || ghostObj._val !== val) { const o = make(val, x, y, s.w, s.h, look.id); if (!o) return null; Object.defineProperty(o, '_val', { value: val }); ghostObj = o; }
        const o = ghostObj; o.x = x; o.y = y; o.w = s.w; o.h = s.h; if (NV[val]) setV(o, look.v); if (o._a) { o._a.x = x; o._a.y = y; }   // arrastar a prévia não é "andar"
        return o;
    }
    function fits(o) { if (o.type === 'rift_gate') return Fendas.canPlace(map(), o); if (o.wb) return Life.boss.canPlace(map(), o); const m = map(), cx = o.x + o.w / 2, by = o.y + o.h; return !!m && cx >= 0 && cx <= (m.width || 800) && by >= 0 && by <= (m.height || 600); }
    /* ---------- cercas e muros em linha (mapline.js) ---------- */
    const lining = () => on() && putting() && !eraser && !!root.MapLine && MapLine.is(selectedDevEntity);
    const lift = () => (root.Tilt && Tilt.on() ? 50 : 0);
    function lineNow(p) {   // o que o próximo clique coloca; null = nada para mostrar
        if (line && (line.map !== currentMap || line.val !== selectedDevEntity || !lining())) line = null;
        const m = map(); if (!m || !lining() || (!line && !p)) return null; const val = selectedDevEntity, ents = m.entities || [];
        return MapLine.plan(val, line ? line.a : MapLine.snap(p, ents, lift()), line ? p : null, { ents, lift: lift(), W: m.width || 800, H: m.height || 600, size: (k) => ('d_' + k === val ? size(val) : devDefaultSize('d_' + k)) });
    }
    function lineGhosts(p) {
        const L = lineNow(p); if (!L) return []; const key = JSON.stringify(L.parts); if (lineObjs && lineObjs.key === key) return lineObjs.list;
        const list = L.parts.map((q) => { const o = make('d_' + q.kind, q.x, q.y, q.w, q.h, newEntId()); Object.defineProperty(o, '_line', { value: true }); return o; }); lineObjs = { key, list }; return list;
    }
    function lineClick(p) {
        const m = map(); if (!m) return; lineNow(p); if (!line) { line = { a: MapLine.snap(p, m.entities, lift()), map: currentMap, val: selectedDevEntity, d: touch ? null : p }; return; }
        const list = lineGhosts(p).map((o) => Object.assign({}, o)); line = null; lineObjs = null; if (!list.length) { setActionText('Já tem uma aí.', '#f1c40f'); return; }
        const cur = m.entities || (m.entities = []), ops = list.map((o) => { cur.push(o); return { i: cur.length - 1, del: [], add: [o] }; }); addFloatingText(p.x, p.y, 'Colocado', '#2ecc71'); done(ops);   // a linha inteira é um passo só do Desfazer
    }
    function lineDrop() { const d = line && line.d, p = d && pos(); if (line) line.d = null; if (p && lining() && Math.hypot(p.x - d.x, p.y - d.y) > 40) lineClick(p); }   // quem prefere segurar e arrastar: soltar também fecha
    function drawLine(ctx, p, TL) {
        const L = lineNow(p); if (!L) return; const pr = (q) => { if (!TL) return q; const s = Tilt.proj(q.x, q.y); return { x: s.x - Tilt.S.off.x, y: s.y - Tilt.S.off.y }; };
        const dot = (q) => { const c = pr(q); ctx.beginPath(); ctx.arc(c.x, c.y, q.on ? 7 : 4.5, 0, 7); ctx.fillStyle = q.on ? '#7dff9a' : '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.stroke(); };
        ctx.save(); if (L.guide) { const a = pr(L.b), b = pr(L.guide); ctx.setLineDash([6, 5]); ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffe27a'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]); }
        dot(L.a); if (line && !L.stub) dot(L.b); ctx.restore();   // verde e maior = grudou
    }
    let gc = null;
    function drawGhost(ctx, o) {   // tela à parte: a peça fica translúcida por inteiro (sem mostrar uma camada através da outra)
        if (o._line) { ctx.save(); ctx.globalAlpha = 0.72; renderEntity(ctx, o, true); ctx.restore(); return; }   // cerca e muro: um desenho só por peça, não precisa da tela à parte (uma linha tem dezenas)
        const c = ctx.canvas; if (!gc) gc = document.createElement('canvas'); if (gc.width !== c.width || gc.height !== c.height) { gc.width = c.width; gc.height = c.height; }
        const g = gc.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, gc.width, gc.height); g.save(); g.setTransform(ctx.getTransform());
        try { if (o.type === 'ground_item') Art.drawGroundItem(g, o, performance.now() / 1000, itemDB[o.item] ? itemDB[o.item].icon : '?'); else { Object.defineProperty(o, '_ghost', { value: true, configurable: true }); renderEntity(g, o, true); } } finally { g.restore(); }
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = fits(o) ? 0.72 : 0.3; ctx.drawImage(gc, 0, 0); ctx.restore();
    }
    // nome/contorno por cima de tudo (inclusive da noite): chamado depois da iluminação, com o ctx já na câmera
    function drawOverlay(ctx) {
        if (!on()) return; syncBar(); if (lining() && !modalOpen()) { drawLine(ctx, pos(), !!(root.Tilt && Tilt.on())); return; } const p = pos() || (touch && mode === 'sel' ? { x: -1e6, y: -1e6 } : null); if (!p || modalOpen()) return;
        const TL = root.Tilt && Tilt.on(), val = selectedDevEntity;
        const box = (o, col, dash) => { if (TL && ((root.TiltWalls && TiltWalls.is(o)) || FarmGround.is(o))) return zone(o, col, dash); ctx.save(); if (TL && !(o.type === 'house' && root.TiltWalls && TiltWalls.place(ctx, o))) Tilt.at(ctx, o.y + (o.h || 30)); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.strokeRect(o.x - 1, o.y - 1, (o.w || 30) + 2, (o.h || 30) + 2); ctx.setLineDash(dash || []); ctx.strokeStyle = col; ctx.strokeRect(o.x, o.y, o.w || 30, o.h || 30); ctx.setLineDash([]); ctx.restore(); };
        const tag = (o, txt, col) => { ctx.save(); if (TL) Tilt.at(ctx, o.y + (o.h || 30)); ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; const w = ctx.measureText(txt).width + 12, cx = o.x + (o.w || 30) / 2, y = o.y + (o.h || 30) + 6; ctx.fillStyle = 'rgba(20,12,6,.82)'; ctx.fillRect(cx - w / 2, y, w, 16); ctx.fillStyle = col; ctx.fillText(txt, cx, y + 12); ctx.restore(); };
        const zone = (r, col, dash) => {   // retângulo deitado no chão
            const pts = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]].map((q) => { if (!TL) return q; const s = Tilt.proj(q[0], q[1]); return [s.x - Tilt.S.off.x, s.y - Tilt.S.off.y]; });
            ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.setLineDash(dash || []); ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.stroke(); ctx.restore();
        };
        if (mode === 'sel') {
            if (drag && drag.kind === 'move' && drag.moved) dragTo(p);   // o mapa pode ter sido recarregado ou o monstro andado: a peça segue o cursor
            const L = picked(); L.forEach((o) => box(o, '#7dff9a')); const f = soil1(); if (f) zone(f, '#7dff9a', [8, 5]);
            if (drag && drag.kind === 'box') { if (drag.moved) zone(rectOf(drag.p, p), '#ffe27a', [6, 4]); return; }
            if (!drag) { const t = pick(p); if (t && !L.includes(t)) { box(t, 'rgba(255,255,255,.9)', [5, 4]); tag(t, label(t), '#fff'); } else if (L.length === 1) tag(L[0], label(L[0]), '#7dff9a'); } return;
        }
        if (mode === 'paste') { clipAt(p).forEach((o) => box(o, fits(o) ? 'rgba(255,255,255,.85)' : '#ff6a5a', [4, 4])); return; }
        if (isPaint(val)) { zone(brush(p), eraser || !colOf(val) ? '#ff6a5a' : '#fff'); return; }
        if (eraser) { const t = pick(p); if (t) { box(t, '#ff6a5a', [6, 4]); tag(t, 'Apagar: ' + label(t), '#ffb4a8'); } return; }
        const wi = val && val.startsWith('i_') ? findWorldItemAt(map(), p.x, p.y) : null; if (wi) { box(wi, '#f1c40f'); tag(wi, 'Clique para editar', '#f1c40f'); return; }
        const o = ghost(); if (!o) return; const okk = fits(o); box(o, okk ? 'rgba(255,255,255,.85)' : '#ff6a5a', [4, 4]); if (!okk) tag(o, o.type === 'rift_gate' || o.wb ? 'Não cabe aqui' : 'Fora do mapa', '#ffb4a8');
    }
    function label(o) {
        if (o.type === 'tree') { let k = ''; try { k = Econ.treeKind(o, currentMap); } catch (e) { } return (root.Econ && Econ.TREES[k] && Econ.TREES[k].n) || 'Árvore'; }
        if (o.type === 'ground_item') return (itemDB[o.item] && itemDB[o.item].name) || o.item;
        if (/^rock/.test(o.type)) return 'Minério';
        return o.name && o.name !== 'House' ? o.name : o.type === 'house' ? 'Casa' : o.type;
    }

    /* ---------- chão ---------- */
    function brush(p) { const s = size(selectedDevEntity); return paintRectAt(s.w, s.h, p.x, p.y, map()); }
    const hits = (o, r) => o.x < r.x + r.w && o.x + (o.w || G) > r.x && o.y < r.y + r.h && o.y + (o.h || G) > r.y;
    const soil = (o) => o && o.type === 'paint' && !o.room && !o.hf && !(typeof o.id === 'string' && o.id.startsWith('pkv_'));   // pkv_ = carimbo do pacote (packauto.js), não é chão
    // recorta o retângulo r das pinturas que passam em rank(minRank): pintar grama/terra/água por cima de pedra troca o chão de verdade, em vez de sumir por baixo
    function cut(cur, r, test, rec) {
        for (let i = cur.length - 1; i >= 0; i--) {
            const o = cur[i]; if (!soil(o) || !hits(o, r) || !test(o)) continue;
            const w = o.w || G, h = o.h || G, x1 = o.x + w, y1 = o.y + h, a = Math.max(o.y, r.y), b = Math.min(y1, r.y + r.h), parts = [];
            const add = (x, y, pw, ph) => { if (pw > 0 && ph > 0) { const c = Object.assign({}, o, { id: rec ? newEntId() : 0, x, y, w: pw, h: ph }); delete c._edge; delete c._cr; parts.push(c); } };
            add(o.x, o.y, w, r.y - o.y); add(o.x, r.y + r.h, w, y1 - (r.y + r.h)); add(o.x, a, r.x - o.x, b - a); add(r.x + r.w, a, x1 - (r.x + r.w), b - a);
            cur.splice(i, 1, ...parts); if (rec) rec.push({ i, del: [o], add: parts });
        }
    }
    function painted(cur, r, col, rec) {   // aplica a pincelada em cur; col null = apagar o chão
        if (col === null) { cut(cur, r, () => true, rec); return; }
        const rk = rankOf(col); cut(cur, r, (o) => rankOf(o.color) > rk || (o.color === col && o.x >= r.x && o.y >= r.y && o.x + (o.w || G) <= r.x + r.w && o.y + (o.h || G) <= r.y + r.h), rec);
        const n = { id: rec ? newEntId() : 0, type: 'paint', name: 'Chão', color: col, x: r.x, y: r.y, w: r.w, h: r.h, active: true }; cur.push(n); if (rec) rec.push({ i: cur.length - 1, del: [], add: [n] });
    }
    function noChange(cur, r, col) {
        const over = cur.filter((o) => soil(o) && hits(o, r)); if (col === null) return !over.length;
        return !over.some((o) => rankOf(o.color) > rankOf(col)) && over.some((o) => o.color === col && o.x <= r.x && o.y <= r.y && o.x + (o.w || G) >= r.x + r.w && o.y + (o.h || G) >= r.y + r.h && !cur.slice(cur.indexOf(o) + 1).some((q) => soil(q) && q.color !== col && hits(q, r)));
    }
    function strokeAt(p) {   // mouse rápido pula células: preenche o caminho desde o último ponto
        const a = stroke && stroke.p; if (stroke) stroke.p = p; const n = a ? Math.min(200, Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / (G / 2))) : 0;
        for (let i = 1; i < n; i++) dab({ x: a.x + (p.x - a.x) * i / n, y: a.y + (p.y - a.y) * i / n }); dab(p);
    }
    function dab(p) {
        const m = map(); if (!m || !stroke) return; const r = brush(p), k = r.x + ',' + r.y; if (stroke.last === k) return; stroke.last = k;
        const cur = m.entities || (m.entities = []); if (noChange(cur, r, stroke.col)) return;
        painted(cur, r, stroke.col, stroke.ops); prev = null; if (Art.patchGround) Art.patchGround(m, [r]);
    }
    function endStroke() { if (drag) endDrag(); if (!stroke) return; const s = stroke; stroke = null; if (s.ops.length) { push(s.map, s.ops); saveDataLogic(false, true); } }
    /* prévia do chão: o mesmo terreno do jogo, montado com a pincelada, só na área afetada (refeita quando a célula muda) */
    function drawGround(g, VW) {
        const val = selectedDevEntity; if (!on() || !putting() || !isPaint(val) || !ptr || modalOpen()) return; const m = map(), p = pos(); if (!m || !p) return;
        const r = brush(p), col = eraser ? null : colOf(val), cur = m.entities || [], W = m.width || 800, H = m.height || 600;
        if (!stroke && Art.groundRegion && !noChange(cur, r, col)) {
            const key = [currentMap, col, r.x, r.y, r.w, r.h, Art.paintSig(cur), root.PX && PX.on && PX.on()].join();
            if (!prev || prev.key !== key) { const c2 = cur.filter((o) => o && o.type === 'paint'); painted(c2, r, col, null); prev = { key, img: Art.groundRegion(m, c2, r) }; }
            if (prev.img) { g.save(); g.globalAlpha = 0.85; g.drawImage(prev.img.c, prev.img.x, prev.img.y); g.restore(); }
        }
        const x0 = Math.max(0, VW.x), y0 = Math.max(0, VW.y), x1 = Math.min(W, VW.x + VW.w), y1 = Math.min(H, VW.y + VW.h);
        g.save(); g.globalAlpha = 0.16; g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath();
        for (let x = Math.ceil(x0 / G) * G; x <= x1; x += G) { g.moveTo(x, y0); g.lineTo(x, y1); } for (let y = Math.ceil(y0 / G) * G; y <= y1; y += G) { g.moveTo(x0, y); g.lineTo(x1, y); }
        g.stroke(); g.restore();
    }

    /* ---------- desfazer: cada passo = lista de trocas (posição, saiu, entrou), desfeitas de trás para a frente ---------- */
    // op.m = outro mapa (portal do outro lado da ligação). A mesma id em del e add = peça modificada.
    function push(mk, ops) { undo.push({ map: mk, ops }); if (undo.length > UNDO_MAX) undo.shift(); touchMap(mk); ops.forEach((o) => { if (o.m) touchMap(o.m); }); }
    function touchMap(mk) { const m = gameMaps[mk]; if (m) m.ed = 1; }   // editado à mão: daqui em diante só o admin mexe
    function undoLast() {
        if (line) { line = null; return; } if (stroke) endStroke(); const u = undo.pop(); if (!u) { setActionText('Nada para desfazer.', '#f1c40f'); return; }
        const m = gameMaps[u.map]; if (!m) return; const soils = [];
        for (let k = u.ops.length - 1; k >= 0; k--) {
            const op = u.ops[k], mm = op.m ? gameMaps[op.m] : m; if (!mm) continue; const cur = mm.entities || (mm.entities = []); let at = -1;
            for (const a of op.add) { let i = cur.indexOf(a); if (i < 0) i = cur.findIndex((o) => o && o.id === a.id); if (i >= 0) { cur.splice(i, 1); if (at < 0 || i < at) at = i; } if (a.type === 'paint') soils.push(a); }
            if (at < 0) at = Math.min(op.i, cur.length); op.del.forEach((o, j) => { if (!cur.some((q) => q && q.id === o.id)) cur.splice(at + j, 0, o); if (o.type === 'paint') soils.push(o); });
        }
        prev = null; soilSel = null; if (soils.length && u.map === currentMap && Art.patchGround) Art.patchGround(m, soils);
        saveDataLogic(false, true); setActionText('Desfeito' + (u.map !== currentMap ? ' em ' + (m.name || u.map) : '') + '.', '#f1c40f');
    }

    /* ---------- colocar e apagar ---------- */
    function commit(n, p) {
        const m = map(); if (!m) return; const cur = m.entities || (m.entities = []); cur.push(n); push(currentMap, [{ i: cur.length - 1, del: [], add: [n] }]);
        if (p) addFloatingText(p.x, p.y, 'Colocado', '#2ecc71'); saveDataLogic(false, true); try { ensurePlayerFree(); } catch (e) { }   // colocou em cima de si mesmo: sai de dentro
    }
    function place(p) {
        const val = selectedDevEntity, m = map(); if (!val || !m) return;
        if (isPaint(val)) { stroke = { col: colOf(val), map: currentMap, ops: [], last: '' }; strokeAt(p); return; }
        if (val.startsWith('i_')) { const ex = findWorldItemAt(m, p.x, p.y); if (ex) { openWorldItemModal(ex); return; } }
        const g = build(val, p); if (!g) return;
        if (val === 'rift_gate') { Fendas.putAt(currentMap, g.x, g.y); return; }   // o lugar da Fenda fica com o evento (fendas.js), não no mapa
        if (val === 'wboss') { Life.boss.putAt(currentMap, g.x, g.y); return; }   // idem: o Colosso é do evento (life.js)
        if (!fits(g)) { setActionText('Fora do mapa.', '#e74c3c'); return; }
        if ((m.entities || []).some((o) => o && o.active !== false && o.type === g.type && o.x === g.x && o.y === g.y && o.kind === g.kind && o.style === g.style && o.dbKey === g.dbKey && o.type !== 'enemy')) return;   // clique duplo não empilha duas iguais
        if (val === 'portal') {
            openModal(`<h3 style="margin-top:0;">Criar Portal</h3><label>ID Destino:</label><input type="text" id="p-dest" value="lumbridge" class="dev-input" style="margin-bottom:8px;"><div class="dev-row" style="margin-bottom:8px;"><div style="flex:1"><label>Pos X:</label><input type="number" id="p-x" value="400" class="dev-input"></div><div style="flex:1"><label>Pos Y:</label><input type="number" id="p-y" value="300" class="dev-input"></div></div><button class="dev-save-btn" onclick="finalizePortal(${g.x}, ${g.y}, ${g.w}, ${g.h})">Criar</button><button class="dev-save-btn" style="background:#555;" onclick="closeModal()">Cancelar</button>`); return;
        }
        const n = Object.assign({}, g); if (g._a) n._a = Object.assign({}, g._a);   // mesmo id, mesma pose: o que estava na prévia
        if (n.type === 'house' && n.style === 'advhall') {   // a Casa dos Aventureiros já nasce com a porta dela (um passo só no desfazer)
            const d = make('adv_door', Math.round(n.x + n.w * 64 / 190 - 22), Math.round(n.y + n.h - 40), 44, 44, newEntId()), cur = m.entities || (m.entities = []); cur.push(n, d); push(currentMap, [{ i: cur.length - 2, del: [], add: [n, d] }]);
            addFloatingText(p.x, p.y, 'Colocado', '#2ecc71'); saveDataLogic(false, true); try { ensurePlayerFree(); } catch (e) { }
        } else commit(n, p);
        if (val === 'tree') reroll(val); else { look = { val, id: varies(val) ? sameLook(val, look.id) : freshId(val), v: look.v }; ghostObj = null; }   // "sorteia pelo mapa" sorteia a próxima; escolhida a dedo continua igual até o R
        if (n.type === 'ground_item') openWorldItemModal(n); else if (n.type === 'house_door' && root.World2) World2.editDoor(n);
    }
    // câmera inclinada: criatura fica em pé, então vale o desenho na tela (clicar na cabeça caía no chão atrás dela)
    function under(o, p) {
        const w = o.w || 30, h = o.h || 30;
        if (p.sx !== undefined && (o.type === 'enemy' || o.type === 'npc')) { const s = Tilt.proj(o.x + w / 2, o.y + h); return Math.abs(p.sx - s.x) <= w / 2 * s.f && p.sy <= s.y && p.sy >= s.y - h * s.f; }
        return p.x >= o.x && p.x <= o.x + w && p.y >= o.y && p.y <= o.y + h;
    }
    function pick(p) {   // o que está visível por cima, embaixo do cursor (o chão nunca entra: ele é apagado com o pincel de chão)
        const m = map(), cur = (m && m.entities) || [], wi = findWorldItemAt(m, p.x, p.y); if (wi) return wi; const hs = houses(cur); let best = null, bs = -Infinity;
        for (const o of cur) {
            if (!o || !o.type || o.type === 'paint' || o.type === 'house_wall' || o.hf || o.wb || o.nf || (!o.active && o.type !== 'tree' && !/^rock/.test(o.type))) continue;
            if (!under(o, p)) continue; const s = sortYOf(o, hs); if (s >= bs) { bs = s; best = o; }
        }
        return best;
    }
    function erase(p) {
        if (putting() && isPaint(selectedDevEntity)) { stroke = { col: null, map: currentMap, ops: [], last: '' }; strokeAt(p); return; }
        const o = pick(p); if (!o) return; if (o.type === 'rift_gate') { removeAll([o]); return; } removeAll(o.style === 'advhall' ? withDoors([o]).filter((q) => q === o || q.adv) : [o]); addFloatingText(p.x, p.y, 'Apagado', '#e74c3c');
    }
    function click(p, right) {
        if (right) { if (line) line = null; else if (mode === 'paste') setMode('sel'); else erase(p); return; }
        if (mode === 'sel') selClick(p); else if (mode === 'paste') paste(p); else if (eraser) erase(p); else if (lining()) lineClick(p); else place(p);
    }

    /* ---------- selecionar, mover e modificar o que já está no mapa ---------- */
    const SKIP = /^_|^(aggroTarget|homeX|homeY|destX|destY|attackCooldown)$/;
    function clean(o) { const c = {}; Object.keys(o).forEach((k) => { if (!SKIP.test(k) || (o.type === 'portal' && !k.startsWith('_'))) c[k] = o[k]; }); if (o.type === 'enemy') { c.attackCooldown = 0; c.hp = c.maxHp; c.active = true; } return c; }   // sem o estado de jogo (alvo, passeio, animação)
    const find = (q) => { const cur = (map() && map().entities) || []; return cur.includes(q.o) ? q.o : cur.find((o) => o && o.id === q.id) || null; };   // o mapa pode ter sido recarregado do servidor
    function picked() { sel = sel.filter((q) => { const o = find(q); if (o) q.o = o; return !!o; }); return sel.map((q) => q.o); }
    function soil1() { if (soilSel) { soilSel.o = find(soilSel); if (!soilSel.o) soilSel = null; } return soilSel && soilSel.o; }
    const setSel = (list) => { sel = list.map((o) => ({ o, id: o.id })); soilSel = null; };
    const rectOf = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
    const editable = (o) => o && o.type && o.type !== 'paint' && o.type !== 'house_wall' && !o.hf && !o.wb && !o.nf && !(o.type === 'ground_item' && !o.wi);
    function floorAt(p) { let best = null; for (const o of map().entities || []) if (soil(o) && hits(o, { x: p.x, y: p.y, w: 0.01, h: 0.01 }) && (!best || rankOf(o.color) >= rankOf(best.color))) best = o; return best; }
    function setMode(k) { if (drag) endDrag(); mode = k; eraser = false; line = null; ghostObj = null; prev = null; if (k !== 'sel') { sel = []; soilSel = null; } }
    function selClick(p) {
        const L = picked(), o = pick(p);
        if (touch) { if (!o && L.length) { const b = bounds(L); begin(L, p); dragTo({ x: p.x + p.x - (b.x + b.w / 2), y: p.y + p.y - (b.y + b.h / 2) }); endDrag(); } else setSel(o ? [o] : []); return; }   // toque: escolhe a peça e toca no lugar novo
        if (!o) { if (!shift) setSel([]); drag = { kind: 'box', p, moved: false, keep: shift ? L : [] }; return; }
        if (shift) { setSel(L.includes(o) ? L.filter((q) => q !== o) : L.concat(o)); return; }
        if (!L.includes(o)) setSel([o]); begin(picked(), p);
    }
    const bounds = (L) => { const x = Math.min(...L.map((o) => o.x)), y = Math.min(...L.map((o) => o.y)); return { x, y, w: Math.max(...L.map((o) => o.x + (o.w || 30))) - x, h: Math.max(...L.map((o) => o.y + (o.h || 30))) - y }; };
    // a porta "casa de fulano" e o portão do castelo (portal com gx/gy, castles.js) acompanham a casa
    function withDoors(L) { const out = L.slice(), cur = map().entities; L.forEach((h) => { if (h.type === 'house') cur.forEach((d) => { if (d && (d.type === 'house_door' || (d.type === 'portal' && d.gx !== undefined)) && !out.includes(d) && d.x + (d.w || 44) / 2 > h.x && d.x + (d.w || 44) / 2 < h.x + h.w && d.y + (d.h || 44) / 2 > h.y && d.y < h.y + h.h) out.push(d); }); }); return out; }
    function begin(L, p) { drag = { kind: 'move', p, moved: false, map: currentMap, items: withDoors(L).map((o) => ({ q: { o, id: o.id }, x: o.x, y: o.y, was: clean(o) })) }; }
    function dragTo(p) {
        if (!drag) return; const dx = Math.round(p.x - drag.p.x), dy = Math.round(p.y - drag.p.y); if (!drag.moved && Math.hypot(dx, dy) < 4) return; drag.moved = true; if (drag.kind === 'box') return;
        for (const it of drag.items) { const o = find(it.q); if (o) put(o, it.x + dx, it.y + dy); }
        drag.d = [dx, dy];
    }
    function put(o, x, y) { if (o._a) { o._a.x += x - o.x; o._a.y += y - o.y; } o.x = x; o.y = y; if (o.type === 'enemy') { o.homeX = x; o.homeY = y; delete o.destX; delete o.destY; delete o._ex; } }
    function endDrag() {
        const d = drag; drag = null; if (!d) return;
        if (d.kind === 'box') {
            const p = d.end || d.p; if (!d.moved) { const f = floorAt(d.p); if (f && !d.keep.length) soilSel = { o: f, id: f.id }; return; }
            const r = rectOf(d.p, p), L = (map().entities || []).filter((o) => editable(o) && o.x + (o.w || 30) / 2 >= r.x && o.x + (o.w || 30) / 2 <= r.x + r.w && o.y + (o.h || 30) >= r.y && o.y + (o.h || 30) / 2 <= r.y + r.h); setSel(d.keep.concat(L.filter((o) => !d.keep.includes(o)))); return;
        }
        if (!d.moved || !d.d || d.map !== currentMap) return; const L = d.items.map((it) => ({ it, o: find(it.q) })).filter((k) => k.o);
        if (L.some((k) => !fits(k.o))) { L.forEach((k) => put(k.o, k.it.x, k.it.y)); setActionText((L.some((k) => k.o.type === 'rift_gate') ? 'A fenda não cabe aí' : 'Fora do mapa') + ': voltou para o lugar.', '#e74c3c'); return; }
        const rg = L.find((k) => k.o.type === 'rift_gate'); if (rg) { const x = rg.o.x, y = rg.o.y; put(rg.o, rg.it.x, rg.it.y); L.splice(L.indexOf(rg), 1); Fendas.putAt(currentMap, x, y); }
        const cur = map().entities, ops = []; L.forEach((k) => { ops.push({ i: cur.indexOf(k.o), del: [k.it.was], add: [k.o] }); if (k.o.gx !== undefined && L.some((q) => q.o.type === 'house')) { k.o.gx += d.d[0]; k.o.gy += d.d[1]; } follow(k.o, k.it.x, k.it.y, d.d[0], d.d[1], ops); });
        done(ops);
    }
    function done(ops, msg) { if (!ops.length) return; push(currentMap, ops); saveDataLogic(false, true); if (msg) setActionText(msg, '#2ecc71'); try { ensurePlayerFree(); } catch (e) { } }
    // o que depende do lugar da peça: rota do morador e o ponto de chegada de quem vem pelo portal do outro lado
    function follow(o, x0, y0, dx, dy, ops) {
        if (o.walk) o.walk = String(o.walk).split(';').map((s) => { const q = s.split(',').map(Number); return Math.round(q[0] + dx) + ',' + Math.round(q[1] + dy); }).join(';');
        if (o.type !== 'portal') return; const cx = x0 + (o.w || 60) / 2, cy = y0 + (o.h || 60) / 2;
        Object.keys(gameMaps).forEach((mk) => { const es = gameMaps[mk].entities || []; es.forEach((q, i) => { if (!q || q.type !== 'portal' || q === o || q.destMap !== currentMap || Math.hypot(q.destX - cx, q.destY - cy) > 170) return; const was = clean(q); q.destX += dx; q.destY += dy; ops.push({ m: mk, i, del: [was], add: [q] }); }); });
    }
    function nudge(dx, dy) {   // setas do teclado
        const f = soil1(); if (f) { const m = map(); change(f, { x: Math.max(0, Math.min((m.width || 800) - f.w, f.x + dx * G)), y: Math.max(0, Math.min((m.height || 600) - f.h, f.y + dy * G)) }); return; }
        const L = picked(); if (!L.length) return; const k = shift ? 10 : 1; begin(L, { x: 0, y: 0 }); drag.moved = true; dragTo({ x: dx * k, y: dy * k }); endDrag();
    }
    function removeAll(L) {
        if (L.some((o) => o.type === 'rift_gate')) { L = L.filter((o) => o.type !== 'rift_gate'); setActionText('Para tirar a Fenda Instável, desligue em Dev > Eventos.', '#c88aff'); if (!L.length) return; }
        const cur = map().entities, ops = []; let soilBox = [];
        L.forEach((o) => { const i = cur.indexOf(o); if (i < 0) return; cur.splice(i, 1); ops.push({ i, del: [o], add: [] }); if (o.type === 'paint') soilBox.push(o); });
        if (soilBox.length) { prev = null; if (Art.patchGround) Art.patchGround(map(), soilBox); } done(ops);
    }
    function removeSel() { const f = soil1(), L = f ? [f] : picked(); if (!L.length) return; removeAll(L); setSel([]); setActionText(L.length > 1 ? L.length + ' peças apagadas. Ctrl+Z desfaz.' : 'Apagado. Ctrl+Z desfaz.', '#f1c40f'); }
    function change(o, props) {   // troca campos de uma peça (undefined = tira o campo)
        const m = map(), i = m.entities.indexOf(o); if (i < 0) return; if (o.type === 'rift_gate') { Fendas.putAt(currentMap, props.x === undefined ? o.x : props.x, props.y === undefined ? o.y : props.y); return; } const was = clean(o), old = { x: o.x, y: o.y, w: o.w, h: o.h }, more = withDoors([o]).slice(1);
        Object.keys(props).forEach((k) => { if (props[k] === undefined) delete o[k]; else o[k] = props[k]; }); if (props.x !== undefined || props.y !== undefined) { const x = o.x, y = o.y; o.x = old.x; o.y = old.y; put(o, x, y); }
        const ops = [{ i, del: [was], add: [o] }]; if (o.x !== old.x || o.y !== old.y) {
            const dx = o.x - old.x, dy = o.y - old.y; follow(o, old.x, old.y, dx, dy, ops);
            more.forEach((d) => { const w0 = clean(d), x = d.x, y = d.y; put(d, x + dx, y + dy); if (d.gx !== undefined) { d.gx += dx; d.gy += dy; } ops.push({ i: m.entities.indexOf(d), del: [w0], add: [d] }); follow(d, x, y, dx, dy, ops); });
        }
        if (o.type === 'paint') { prev = null; if (Art.patchGround) Art.patchGround(m, [old, o]); } done(ops);
    }
    const valOf = (o) => (o.type === 'tree' ? (o.tk ? 'tree_' + o.tk : 'tree') : o.type === 'decor' ? 'd_' + o.kind : o.type === 'house' && o.style ? 'b_' + o.style : o.type === 'enemy' || o.type === 'npc' ? 'e_' + o.dbKey : o.type);
    function nextModel() {
        const L = picked(), ops = [], cur = map().entities;
        L.forEach((o) => {
            const val = valOf(o); if (!varies(val)) return; const was = clean(o), i = cur.indexOf(o);
            if (NV[val]) { setV(o, nextV(val, o.v)); ops.push({ i, del: [was], add: [o] }); return; }
            const n = clean(o), old = lookKey(val, o.id); n.id = newEntId(); for (let k = 0; k < 80 && lookKey(val, n.id) === old; k++) n.id += 7; cur[i] = n; ops.push({ i, del: [o], add: [n] }); sel.forEach((q) => { if (q.o === o) { q.o = n; q.id = n.id; } });
        });
        done(ops);
    }
    /* copiar e colar: a cópia guarda as distâncias entre as peças e vale também em outro mapa */
    function copySel() { const L = withDoors(picked()).filter((o) => o.gx === undefined && o.type !== 'rift_gate'); if (!L.length) return; const b = bounds(L); clip = L.map((o) => { const c = clean(o); delete c.pk; if (c.type === 'house_door' && !c.adv) { c.owner = ''; c.name = c.gb ? 'Base de guilda' : 'Casa'; if (c.gb) { delete c.gk; c.guild = ''; } } return { o: c, dx: Math.round(o.x - b.x - b.w / 2), dy: Math.round(o.y - b.y - b.h / 2), x0: o.x, y0: o.y }; }); renew(); setMode('paste'); }
    function renew() { const used = new Set((map().entities || []).map((o) => o && o.id)); clip.forEach((c) => { const min = newEntId(); let n = typeof c.o.id === 'number' ? c.o.id + PERIOD * Math.max(1, Math.ceil((min - c.o.id) / PERIOD)) : min; while (used.has(n)) n += PERIOD; used.add(n); c.o = Object.assign({}, c.o, { id: c.o.type === 'farm_plot' ? 'plot_' + n : n }); delete c.o._a; }); }   // id novo, mesmo desenho
    function clipAt(p) { return p && clip ? clip.map((c) => { const o = c.o, x = Math.round(p.x) + c.dx, y = Math.round(p.y) + c.dy; if (o._a) { o._a.x += x - o.x; o._a.y += y - o.y; } o.x = x; o.y = y; return o; }) : []; }
    function paste(p) {
        const L = clipAt(p); if (!L.length) return; if (L.some((o) => !fits(o))) { setActionText('Fora do mapa.', '#e74c3c'); return; }
        const cur = map().entities || (map().entities = []), ops = []; L.forEach((o, k) => { const n = clean(o); if (n.walk) { const c = clip[k]; n.walk = String(n.walk).split(';').map((s) => { const q = s.split(',').map(Number); return Math.round(q[0] + n.x - c.x0) + ',' + Math.round(q[1] + n.y - c.y0); }).join(';'); } cur.push(n); ops.push({ i: cur.length - 1, del: [], add: [n] }); });
        addFloatingText(p.x, p.y, L.length > 1 ? L.length + ' colocadas' : 'Colocado', '#2ecc71'); done(ops); renew();
    }
    function ghosts() { if (!on() || modalOpen()) return []; if (mode === 'paste') return clipAt(pos()); if (lining()) return lineGhosts(pos()); const g = ghost(); return g ? [g] : []; }
    /* janela "Editar": os campos que fazem sentido para a peça */
    const attr = (v) => String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const SIGNS = { caneca: 'Taverna', pao: 'Padaria', pocao: 'Poções', espada: 'Armas', peixe: 'Peixaria', livro: 'Livros', cama: 'Estalagem', tecido: 'Tecidos', flor: 'Flores', queijo: 'Queijos', moeda: 'Banco', bigorna: 'Ferraria', lua: 'Magia', cenoura: 'Verduras', tesoura: 'Alfaiate' };
    function openProps() {
        const f = soil1(), o = f || picked()[0]; if (!o || (!f && sel.length !== 1)) return;
        if (o.type === 'ground_item') { touchMap(currentMap); openWorldItemModal(o); return; } if (o.type === 'house_door' && root.World2) { touchMap(currentMap); World2.editDoor(o); return; }
        const val = f ? '' : valOf(o), num = (id, t, v) => `<div style="flex:1"><label>${t}</label><input type="number" id="me-${id}" class="dev-input" value="${Math.round(v)}"></div>`; let h = `<h3 style="margin-top:0;">Editar: ${attr(f ? 'Chão' : label(o))}</h3>`;
        if (f) h += `<label>Cor do piso</label><input type="color" id="me-color" class="dev-input" style="padding:0;height:30px;margin-bottom:8px" value="${attr(o.color)}">`;
        else h += `<label>${o.kind === 'sign' ? 'Texto da placa' : 'Nome'}</label><input type="text" id="me-name" class="dev-input" maxlength="160" style="margin-bottom:8px" value="${attr(o.name)}">`;
        h += `<div class="dev-row" style="margin-bottom:8px">${num('x', 'Posição X', o.x)}${num('y', 'Posição Y', o.y)}</div><div class="dev-row" style="margin-bottom:8px">${num('w', 'Largura', o.w || 30)}${num('h', 'Altura', o.h || 30)}</div>`;
        if (NV[val]) { const lo = V1(val); h += `<label>Modelo</label><select id="me-v" class="dev-select" style="margin-bottom:8px">${Array.from({ length: NV[val] }, (_, i) => `<option value="${i + lo}"${(o.v || lo) === i + lo ? ' selected' : ''}>${i + 1}</option>`).join('')}</select>`; }
        if (o.type === 'house' && root.TownArt && TownArt.HOOK[o.style]) h += `<label>Plaquinha na parede</label><select id="me-sign" class="dev-select" style="margin-bottom:8px"><option value="">Nenhuma</option>${Object.keys(TownArt.ICON).map((k) => `<option value="${k}"${o.sign === k ? ' selected' : ''}>${SIGNS[k] || k}</option>`).join('')}</select>`;
        if (o.type === 'portal') h += `<label>Mapa de destino</label><select id="me-dest" class="dev-select" style="margin-bottom:8px">${Object.keys(gameMaps).map((k) => `<option value="${attr(k)}"${o.destMap === k ? ' selected' : ''}>${attr(gameMaps[k].name || k)}</option>`).join('')}</select><div class="dev-row" style="margin-bottom:8px">${num('dx', 'Chega em X', o.destX || 0)}${num('dy', 'Chega em Y', o.destY || 0)}</div>`;
        if (o.walk) h += '<label style="display:flex;gap:6px;align-items:center;margin-bottom:8px"><input type="checkbox" id="me-walk" checked> Passeia pela cidade</label>';
        openModal(h + '<div style="text-align:right"><button class="dev-save-btn" id="me-ok">Salvar</button><button class="dev-save-btn" style="background:#555" onclick="closeModal()">Cancelar</button></div>'); const q = { o, id: o.id };
        $('me-ok').onclick = () => {
            const t = find(q); if (!t) { closeModal(); return; } const n = (id, d) => { const v = parseFloat(($('me-' + id) || {}).value); return isFinite(v) ? Math.round(v) : d; }, ch = {}, m = map(), W = m.width || 800, H = m.height || 600;
            ch.w = Math.max(8, Math.min(f ? W : 2000, n('w', t.w || 30))); ch.h = Math.max(8, Math.min(f ? H : 2000, n('h', t.h || 30))); ch.x = Math.max(Math.round(f ? 0 : -ch.w / 2), Math.min(Math.round(f ? W - ch.w : W - ch.w / 2), n('x', t.x))); ch.y = Math.max(f ? 0 : -ch.h, Math.min(H - ch.h, n('y', t.y)));
            if ($('me-color')) ch.color = $('me-color').value.toLowerCase(); if ($('me-name')) ch.name = $('me-name').value.trim() || t.name; if ($('me-v')) ch.v = +$('me-v').value || undefined; if ($('me-sign')) ch.sign = $('me-sign').value || undefined;
            if ($('me-dest')) { ch.destMap = $('me-dest').value; ch.destX = n('dx', t.destX); ch.destY = n('dy', t.destY); } if ($('me-walk') && !$('me-walk').checked) ch.walk = undefined;
            closeModal(); change(t, ch);
        };
    }
    function useFloor() { const f = soil1(); if (!f) return; const known = Object.keys(PAINT).find((k) => PAINT[k] === f.color), v = known || 'paint_' + f.color, el = Array.from(document.querySelectorAll('.dev-ent-item')).find((e) => e.dataset.v === v); setMode('put'); if (el) setDevObj(v, el); else { document.querySelectorAll('.dev-ent-item.selected').forEach((e) => e.classList.remove('selected')); selectedDevEntity = v; const a = $('spawn-w'), b = $('spawn-h'); if (a) a.value = G; if (b) b.value = G; } barSig = ''; }

    /* ---------- barra do modo construção ---------- */
    const BTN = [['p', 'Colocar', 'Colocar a peça escolhida na lista'], ['s', 'Selecionar', 'Selecionar o que já está no mapa (V)'], ['x', 'Borracha', 'Borracha (X)'], ['u', 'Desfazer', 'Desfazer (Ctrl+Z)'], ['r', 'Trocar modelo', 'Trocar o modelo (R)'], ['e', 'Editar', 'Nome, tamanho, posição, modelo (E)'], ['c', 'Copiar', 'Copiar e colocar em outro lugar (Ctrl+C)'], ['f', 'Pintar com este', 'Usar este piso no pincel'], ['d', 'Apagar', 'Apagar a seleção (Del)'], ['q', 'Sair', 'Sair (Esc)']];
    const ACT = { p: () => setMode('put'), s: () => setMode('sel'), x: () => { const e = !eraser; setMode('put'); eraser = e; }, u: () => undoLast(), r: () => (mode === 'sel' ? nextModel() : reroll(selectedDevEntity, true)), e: openProps, c: copySel, f: useFloor, d: removeSel, q: () => toggleDevBuild() };
    function syncBar() {
        const act = on(); if (!bar) {
            if (!act) return; bar = document.createElement('div'); bar.id = 'mapedit-bar'; bar.innerHTML = '<span class="n"></span>' + BTN.map((b) => `<button data-a="${b[0]}" title="${b[2]}">${b[1]}</button>`).join('');
            canvas.parentNode.appendChild(bar);
            bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; b.blur(); ACT[b.dataset.a](); });
        }
        const v = selectedDevEntity, L = act ? picked() : [], f = act ? soil1() : null, sig = [act, v, mode, eraser, lining() && (line ? 2 : 1), undo.length > 0, L.map((o) => o.id), f && f.id, L[0] && L[0].name].join('|'); if (sig === barSig) return; barSig = sig;
        bar.style.display = act ? '' : 'none'; const el = document.querySelector('.dev-ent-item.selected'), one = L.length === 1, any = L.length > 0;
        bar.querySelector('.n').textContent = mode === 'paste' ? 'Clique para colocar a cópia' : mode === 'sel' ? (any ? (one ? label(L[0]) : L.length + ' peças') : f ? 'Chão: ' + (FNAME[f.color] || 'cor livre') : touch ? 'Toque numa peça' : 'Clique numa peça ou arraste uma área') : eraser ? (isPaint(v) ? 'Apagando chão' : 'Apagando objetos') : lining() ? (line ? (touch ? 'Toque' : 'Clique') + ' onde termina' : ((el && el.dataset.name) || 'Cerca').replace(/ \(.*/, '') + ': ' + (touch ? 'toque' : 'clique') + ' onde começa') : (el && el.dataset.name) || (isPaint(v) ? 'Chão copiado' : v === 'rift_gate' ? 'Clique onde a fenda deve ficar' : v === 'wboss' ? 'Clique onde o Colosso deve ficar' : 'Árvore');
        const show = { p: 1, s: 1, x: 1, u: 1, q: 1, r: mode === 'sel' ? L.some((o) => varies(valOf(o))) : putting() && !eraser && varies(v), e: one || f, c: any, f: f, d: any || f };
        BTN.forEach((b) => { bar.querySelector(`[data-a=${b[0]}]`).style.display = show[b[0]] ? '' : 'none'; }); const lit = (a, k) => bar.querySelector(`[data-a=${a}]`).classList.toggle('on', !!k);
        lit('p', putting() && !eraser); lit('s', mode === 'sel'); lit('x', eraser); bar.querySelector('[data-a=u]').disabled = !undo.length && !line;
    }
    function toggled() { endStroke(); setMode('put'); prev = null; ghostObj = null; barSig = ''; syncBar(); }
    function selected() { setMode('put'); look = null; }

    /* ---------- entrada ---------- */
    document.addEventListener('mousemove', (e) => {
        ptr = e.target === canvas || drag ? { clientX: e.clientX, clientY: e.clientY, pageX: e.pageX, pageY: e.pageY } : null;
        touch = false; if (!stroke && !drag) return; if (!(e.buttons & 3) || !on()) { endStroke(); return; } if (!ptr) return; if (drag) { const p = pos(); dragTo(p); if (drag.kind === 'box') drag.end = p; } else strokeAt(pos());
    });
    document.addEventListener('mousedown', (e) => { shift = e.shiftKey; touch = false; }, true); document.addEventListener('touchstart', () => { shift = false; touch = true; ptr = null; }, { capture: true, passive: true }); window.addEventListener('keyup', (e) => { shift = e.shiftKey; }, true);
    document.addEventListener('mouseleave', () => { ptr = null; }); document.addEventListener('mouseup', () => { endStroke(); lineDrop(); }); document.addEventListener('touchcancel', endStroke); document.addEventListener('touchend', endStroke); window.addEventListener('blur', endStroke);
    window.addEventListener('keydown', (e) => {
        if (!on() || modalOpen() || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '')) return; const k = (e.key || '').toLowerCase(), c = e.ctrlKey || e.metaKey, S = mode === 'sel', has = S && (sel.length > 0 || !!soilSel), AR = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]; shift = e.shiftKey;
        if (c && k === 'z') undoLast(); else if (c && k === 'c' && S && sel.length) copySel(); else if (c && k === 'v' && clip) { setMode('paste'); } else if (c || e.altKey) return;
        else if (AR && has) nudge(AR[0], AR[1]); else if ((k === 'delete' || k === 'backspace') && has) removeSel(); else if (k === 'e' && has) openProps(); else if (k === 'v') setMode(S ? 'put' : 'sel');
        else if (k === 'r' && S && sel.length) nextModel(); else if (k === 'r' && putting() && varies(selectedDevEntity)) reroll(selectedDevEntity, true); else if (k === 'x') ACT.x();
        else if (k === 'escape') { if (line) line = null; else if (eraser) eraser = false; else if (mode === 'paste') setMode('sel'); else if (has) setSel([]); else toggleDevBuild(); } else return;
        e.preventDefault(); e.stopImmediatePropagation();
    }, true);

    root.MapEdit = { on, click, ghost, ghosts, FLOORS, touchMap, setMode, setSel, picked, removeSel, copySel, change, openProps, drawGhost, drawGround, drawOverlay, commit, toggled, selected, make, size, undo: undoLast, reroll, _state: () => ({ mode, sel: sel.map((q) => q.id), soil: soilSel && soilSel.id, look, eraser, undo: undo.length, line: !!line }) };
})(window);
