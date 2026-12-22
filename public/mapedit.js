/* ============================================================
   MiniScape 2D - EDITOR DE MAPA (Dev > Colocar)
   A visão fantasma É a peça que vai ser colocada: o mesmo objeto (tipo, espécie, tamanho, posição e id, que decide
   o modelo da árvore, a cor da flor...) é desenhado pelo mesmo caminho do jogo e, no clique, entra no mapa.
   O chão usa a mesma ideia: a prévia é o terreno já montado com a pintura nova, só naquele pedaço.
   Atalhos (Modo Construção ligado): R troca o modelo, X liga a borracha, Ctrl+Z desfaz, Esc sai.
   ============================================================ */
(function (root) {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const PAINT = { paint_dirt: '#5c4033', paint_stone: '#7f8c8d', paint_grass: '#27ae60', paint_water: '#3498db' };
    const RANK = { '#27ae60': 0, '#3498db': 2, '#5c4033': 3, '#7f8c8d': 4 };   // ordem em que o terreno é desenhado (terrain.js); cor livre = 1
    Object.keys((root.Art && Art.FLOORS) || {}).forEach((c) => { PAINT[Art.FLOORS[c].v] = c; RANK[c] = 5; });   // pisos internos (castleart.js): por cima de todos; entre eles, vale o último
    const rankOf = (c) => (c in RANK ? RANK[c] : 1);
    const G = 40, UNDO_MAX = 60;
    let ptr = null, eraser = false, look = null, ghostObj = null, prev = null, stroke = null, bar = null, barSig = '';
    const undo = [];

    const on = () => { try { return !!isDevBuildMode && userRole === 'admin'; } catch (e) { return false; } };
    const map = () => gameMaps[currentMap];
    const isPaint = (v) => !!PAINT[v];
    const modalOpen = () => { const m = $('custom-modal-overlay'); return !!m && getComputedStyle(m).display !== 'none'; };

    /* ---------- tamanho: campos L/A; vazios = tamanho natural da peça ---------- */
    function size(val) {
        if (val.startsWith('i_')) return { w: 20, h: 20 };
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
        else {
            const nm = { portal: 'Portal', fishing_spot: 'Ponto de Pesca', house: 'House', farm_plot: 'Canteiro', cauldron: 'Caldeirão', enchant_table: 'Mesa de Encantamento', furnace: 'Fornalha', anvil: 'Bigorna', bank: 'Banco' }[val];
            if (!nm) return null; n.type = val; n.name = nm; if (val === 'farm_plot') n.id = 'plot_' + id;
        }
        return n;
    }

    /* ---------- modelo (variação) ---------- */
    const DVAR = new Set(['d_boat', 'd_boulder', 'd_cactus', 'd_pillar', 'd_reeds']);   // decorações com 3 desenhos (maps2.js: hs(o, ...))
    const varies = (val) => val === 'tree' || val.startsWith('tree_') || val.startsWith('rock_') || val === 'd_flowers' || DVAR.has(val);
    function lookKey(val, id) {   // duas peças com a mesma chave têm o mesmo desenho
        if (val === 'tree' || val.startsWith('tree_')) { const o = { id, type: 'tree' }; if (val !== 'tree') o.tk = val.slice(5); return root.PX && PX.World ? PX.World.kindOf(o) : ''; }
        if (val.startsWith('rock_')) return '' + id % 5;
        return val === 'd_flowers' ? '' + id % 12 : DVAR.has(val) ? '' + id % 3 : '';
    }
    const freshId = (val) => newEntId() - (val.startsWith('i_') ? 2e5 : 0);   // item: id de 2 s atrás, senão o desenho faz o pulinho de "acabou de cair"
    function reroll(val, differ) { const old = differ && look ? lookKey(val, look.id) : null; let id = freshId(val); for (let i = 0; i < 80 && old !== null && lookKey(val, id) === old; i++) id += 7; look = { val, id }; ghostObj = null; }
    const PERIOD = 997 * 60;   // múltiplo de todos os ciclos usados pelos desenhos (997, 5, 12, 3): somar isto mantém os detalhes
    function sameLook(val, id) { const key = lookKey(val, id), min = newEntId(); let n = id + PERIOD * Math.max(1, Math.ceil((min - id) / PERIOD)); for (let i = 0; i < 400 && lookKey(val, n) !== key; i++) n += PERIOD; return n; }

    /* ---------- prévia ---------- */
    function pos() { return ptr ? getCoords(ptr) : null; }   // refeito a cada quadro: a câmera anda e a prévia continua embaixo do cursor
    function ghost() {
        const val = selectedDevEntity; if (!on() || eraser || !ptr || !val || isPaint(val) || modalOpen()) return null;
        return build(val, pos());
    }
    function build(val, p) {
        const m = map(); if (!m || !p) return null; if (!look || look.val !== val) reroll(val);
        const s = size(val), x = Math.round(p.x - s.w / 2), y = Math.round(p.y - s.h / 2);
        if (!ghostObj || ghostObj._val !== val) { const o = make(val, x, y, s.w, s.h, look.id); if (!o) return null; Object.defineProperty(o, '_val', { value: val }); ghostObj = o; }
        const o = ghostObj; o.x = x; o.y = y; o.w = s.w; o.h = s.h; if (o._a) { o._a.x = x; o._a.y = y; }   // arrastar a prévia não é "andar"
        return o;
    }
    function fits(o) { const m = map(), cx = o.x + o.w / 2, by = o.y + o.h; return !!m && cx >= 0 && cx <= (m.width || 800) && by >= 0 && by <= (m.height || 600); }
    let gc = null;
    function drawGhost(ctx, o) {   // tela à parte: a peça fica translúcida por inteiro (sem mostrar uma camada através da outra)
        const c = ctx.canvas; if (!gc) gc = document.createElement('canvas'); if (gc.width !== c.width || gc.height !== c.height) { gc.width = c.width; gc.height = c.height; }
        const g = gc.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, gc.width, gc.height); g.save(); g.setTransform(ctx.getTransform());
        try { if (o.type === 'ground_item') Art.drawGroundItem(g, o, performance.now() / 1000, itemDB[o.item] ? itemDB[o.item].icon : '?'); else { Object.defineProperty(o, '_ghost', { value: true, configurable: true }); renderEntity(g, o, true); } } finally { g.restore(); }
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = fits(o) ? 0.72 : 0.3; ctx.drawImage(gc, 0, 0); ctx.restore();
    }
    // nome/contorno por cima de tudo (inclusive da noite): chamado depois da iluminação, com o ctx já na câmera
    function drawOverlay(ctx) {
        if (!on()) return; syncBar(); const p = pos(); if (!p || modalOpen()) return;
        const TL = root.Tilt && Tilt.on(), val = selectedDevEntity;
        const box = (o, col, dash) => { ctx.save(); if (TL) Tilt.at(ctx, o.y + (o.h || 30)); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.strokeRect(o.x - 1, o.y - 1, (o.w || 30) + 2, (o.h || 30) + 2); ctx.setLineDash(dash || []); ctx.strokeStyle = col; ctx.strokeRect(o.x, o.y, o.w || 30, o.h || 30); ctx.setLineDash([]); ctx.restore(); };
        const tag = (o, txt, col) => { ctx.save(); if (TL) Tilt.at(ctx, o.y + (o.h || 30)); ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; const w = ctx.measureText(txt).width + 12, cx = o.x + (o.w || 30) / 2, y = o.y + (o.h || 30) + 6; ctx.fillStyle = 'rgba(20,12,6,.82)'; ctx.fillRect(cx - w / 2, y, w, 16); ctx.fillStyle = col; ctx.fillText(txt, cx, y + 12); ctx.restore(); };
        if (isPaint(val)) {
            const r = brush(p), pts = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]].map((q) => { if (!TL) return q; const s = Tilt.proj(q[0], q[1]); return [s.x - Tilt.S.off.x, s.y - Tilt.S.off.y]; });
            ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = eraser ? '#ff6a5a' : '#fff'; ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.stroke(); ctx.restore(); return;
        }
        if (eraser) { const t = pick(p); if (t) { box(t, '#ff6a5a', [6, 4]); tag(t, 'Apagar: ' + label(t), '#ffb4a8'); } return; }
        const wi = val && val.startsWith('i_') ? findWorldItemAt(map(), p.x, p.y) : null; if (wi) { box(wi, '#f1c40f'); tag(wi, 'Clique para editar', '#f1c40f'); return; }
        const o = ghost(); if (!o) return; const okk = fits(o); box(o, okk ? 'rgba(255,255,255,.85)' : '#ff6a5a', [4, 4]); if (!okk) tag(o, 'Fora do mapa', '#ffb4a8');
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
    const soil = (o) => o && o.type === 'paint' && !o.room && !o.hf;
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
    function endStroke() { if (!stroke) return; const s = stroke; stroke = null; if (s.ops.length) { push(s.map, s.ops); saveDataLogic(false, true); } }
    /* prévia do chão: o mesmo terreno do jogo, montado com a pincelada, só na área afetada (refeita quando a célula muda) */
    function drawGround(g, VW) {
        const val = selectedDevEntity; if (!on() || !isPaint(val) || !ptr || modalOpen()) return; const m = map(), p = pos(); if (!m || !p) return;
        const r = brush(p), col = eraser ? null : PAINT[val], cur = m.entities || [], W = m.width || 800, H = m.height || 600;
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
    function push(mk, ops) { undo.push({ map: mk, ops }); if (undo.length > UNDO_MAX) undo.shift(); }
    function undoLast() {
        if (stroke) endStroke(); const u = undo.pop(); if (!u) { setActionText('Nada para desfazer.', '#f1c40f'); return; }
        const m = gameMaps[u.map]; if (!m) return; const cur = m.entities || (m.entities = []), soils = [];
        for (let k = u.ops.length - 1; k >= 0; k--) {
            const op = u.ops[k]; let at = -1;
            for (const a of op.add) { const i = cur.findIndex((o) => o && o.id === a.id); if (i >= 0) { cur.splice(i, 1); if (at < 0 || i < at) at = i; } if (a.type === 'paint') soils.push(a); }
            if (at < 0) at = Math.min(op.i, cur.length); op.del.forEach((o, j) => { if (!cur.some((q) => q && q.id === o.id)) cur.splice(at + j, 0, o); if (o.type === 'paint') soils.push(o); });
        }
        prev = null; if (soils.length && u.map === currentMap && Art.patchGround) Art.patchGround(m, soils);
        saveDataLogic(false, true); setActionText('Desfeito' + (u.map !== currentMap ? ' em ' + (m.name || u.map) : '') + '.', '#f1c40f');
    }

    /* ---------- colocar e apagar ---------- */
    function commit(n, p) {
        const m = map(); if (!m) return; const cur = m.entities || (m.entities = []); cur.push(n); push(currentMap, [{ i: cur.length - 1, del: [], add: [n] }]);
        if (p) addFloatingText(p.x, p.y, 'Colocado', '#2ecc71'); saveDataLogic(false, true); try { ensurePlayerFree(); } catch (e) { }   // colocou em cima de si mesmo: sai de dentro
    }
    function place(p) {
        const val = selectedDevEntity, m = map(); if (!val || !m) return;
        if (isPaint(val)) { stroke = { col: PAINT[val], map: currentMap, ops: [], last: '' }; strokeAt(p); return; }
        if (val.startsWith('i_')) { const ex = findWorldItemAt(m, p.x, p.y); if (ex) { openWorldItemModal(ex); return; } }
        const g = build(val, p); if (!g) return;
        if (!fits(g)) { setActionText('Fora do mapa.', '#e74c3c'); return; }
        if ((m.entities || []).some((o) => o && o.active !== false && o.type === g.type && o.x === g.x && o.y === g.y && o.kind === g.kind && o.style === g.style && o.dbKey === g.dbKey && o.type !== 'enemy')) return;   // clique duplo não empilha duas iguais
        if (val === 'portal') {
            openModal(`<h3 style="margin-top:0;">Criar Portal</h3><label>ID Destino:</label><input type="text" id="p-dest" value="lumbridge" class="dev-input" style="margin-bottom:8px;"><div class="dev-row" style="margin-bottom:8px;"><div style="flex:1"><label>Pos X:</label><input type="number" id="p-x" value="400" class="dev-input"></div><div style="flex:1"><label>Pos Y:</label><input type="number" id="p-y" value="300" class="dev-input"></div></div><button class="dev-save-btn" onclick="finalizePortal(${g.x}, ${g.y}, ${g.w}, ${g.h})">Criar</button><button class="dev-save-btn" style="background:#555;" onclick="closeModal()">Cancelar</button>`); return;
        }
        const n = Object.assign({}, g); if (g._a) n._a = Object.assign({}, g._a);   // mesmo id, mesma pose: o que estava na prévia
        commit(n, p);
        if (val === 'tree') reroll(val); else { look = { val, id: varies(val) ? sameLook(val, look.id) : freshId(val) }; ghostObj = null; }   // "sorteia pelo mapa" sorteia a próxima; escolhida a dedo continua igual até o R
        if (n.type === 'ground_item') openWorldItemModal(n); else if (n.type === 'house_door' && root.World2) World2.editDoor(n);
    }
    function pick(p) {   // o que está visível por cima, embaixo do cursor (o chão nunca entra: ele é apagado com o pincel de chão)
        const m = map(), cur = (m && m.entities) || [], wi = findWorldItemAt(m, p.x, p.y); if (wi) return wi; const hs = houses(cur); let best = null, bs = -Infinity;
        for (const o of cur) {
            if (!o || !o.type || o.type === 'paint' || o.type === 'house_wall' || o.hf || o.wb || (!o.active && o.type !== 'tree' && !/^rock/.test(o.type))) continue;
            if (p.x < o.x || p.x > o.x + (o.w || 30) || p.y < o.y || p.y > o.y + (o.h || 30)) continue; const s = sortYOf(o, hs); if (s >= bs) { bs = s; best = o; }
        }
        return best;
    }
    function erase(p) {
        if (isPaint(selectedDevEntity)) { stroke = { col: null, map: currentMap, ops: [], last: '' }; strokeAt(p); return; }
        const m = map(), o = pick(p); if (!o) return; const i = m.entities.indexOf(o); m.entities.splice(i, 1); push(currentMap, [{ i, del: [o], add: [] }]);
        addFloatingText(p.x, p.y, 'Apagado', '#e74c3c'); saveDataLogic(false, true);
    }
    function click(p, right) { if (right || eraser) erase(p); else place(p); }

    /* ---------- barra do modo construção ---------- */
    function syncBar() {
        const act = on(); if (!bar) {
            if (!act) return; bar = document.createElement('div'); bar.id = 'mapedit-bar'; bar.innerHTML = '<span class="n"></span><button data-a="r" title="Trocar o modelo (R)">Trocar modelo</button><button data-a="x" title="Borracha (X)">Borracha</button><button data-a="u" title="Desfazer (Ctrl+Z)">Desfazer</button><button data-a="q" title="Sair (Esc)">Sair</button>';
            canvas.parentNode.appendChild(bar);
            bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; b.blur(); const a = b.dataset.a; if (a === 'r') reroll(selectedDevEntity, true); else if (a === 'x') eraser = !eraser; else if (a === 'u') undoLast(); else toggleDevBuild(); });
        }
        const v = selectedDevEntity, sig = [act, v, eraser, undo.length > 0].join(); if (sig === barSig) return; barSig = sig;
        bar.style.display = act ? '' : 'none'; const el = document.querySelector('.dev-ent-item.selected');
        bar.querySelector('.n').textContent = eraser ? (isPaint(v) ? 'Apagando chão' : 'Apagando objetos') : (el && el.dataset.name) || 'Árvore';
        bar.querySelector('[data-a=r]').style.display = !eraser && varies(v) ? '' : 'none'; bar.querySelector('[data-a=x]').classList.toggle('on', eraser); bar.querySelector('[data-a=u]').disabled = !undo.length;
    }
    function toggled() { eraser = false; endStroke(); prev = null; ghostObj = null; barSig = ''; syncBar(); }
    function selected() { eraser = false; ghostObj = null; look = null; prev = null; }

    /* ---------- entrada ---------- */
    document.addEventListener('mousemove', (e) => {
        ptr = e.target === canvas ? { clientX: e.clientX, clientY: e.clientY, pageX: e.pageX, pageY: e.pageY } : null;
        if (!stroke) return; if (!(e.buttons & 3) || !on()) { endStroke(); return; } if (ptr) strokeAt(pos());
    });
    document.addEventListener('mouseleave', () => { ptr = null; }); document.addEventListener('mouseup', endStroke); document.addEventListener('touchcancel', endStroke); document.addEventListener('touchend', endStroke); window.addEventListener('blur', endStroke);
    window.addEventListener('keydown', (e) => {
        if (!on() || modalOpen() || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '')) return; const k = (e.key || '').toLowerCase(), c = e.ctrlKey || e.metaKey;
        if (c && k === 'z') undoLast(); else if (c || e.altKey) return; else if (k === 'r' && varies(selectedDevEntity)) reroll(selectedDevEntity, true); else if (k === 'x') eraser = !eraser; else if (k === 'escape') { if (eraser) eraser = false; else toggleDevBuild(); } else return;
        e.preventDefault(); e.stopImmediatePropagation();
    }, true);

    root.MapEdit = { on, click, ghost, drawGhost, drawGround, drawOverlay, commit, toggled, selected, make, size, undo: undoLast, reroll, _state: () => ({ look, eraser, undo: undo.length }) };
})(window);
