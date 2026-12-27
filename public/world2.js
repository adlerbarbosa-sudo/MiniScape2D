/* MiniScape 2D — Etapa 5: Bestiário, Casa do Aventureiro e Catacumbas (masmorra com chefe).
   Tudo idempotente e aditivo: nada que o admin já editou é apagado. Mapas novos só são criados pelo admin (o servidor só conhece mapas salvos). */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    /* ============================ CONTEÚDO NOVO ============================ */
    const ITEMS = {
        'Lich Crown': { name: 'Lich Crown', icon: '👑', type: 'equipment', slot: 'head', defBonus: 12, stackable: false, weight: 2.2, desc: 'Coroa gélida do Lich Rei. Ainda sussurra.' },
        'Bone Blade': { name: 'Bone Blade', icon: '🗡️', type: 'equipment', slot: 'weapon', bonusDmg: 18, stackable: false, weight: 2.4, desc: 'Lâmina de osso das Catacumbas. Corta a armadura como papel.' },
        'Soul Gem': { name: 'Soul Gem', icon: '💠', type: 'resource', stackable: true, weight: 0.4, desc: 'Gema com uma alma presa dentro. Rara e muito valiosa.', value: 400 }
    };
    const CREATURES = {
        skeleton_knight: { name: 'Cavaleiro Esquelético', group: 'monstro', species: 'skeleton', behavior: 'aggressive', range: 110, speed: 1.0, w: 34, h: 50, hp: 90, maxHit: 11, xp: 140, c1: '#cfc8b0', c2: '#3a4a6a', lootStr: 'Bones,1,1|Coins,0.9,90|Steel Bar,0.3,1|Coal,0.4,2', dialog: '', shopStr: '', desc: 'Guarda das catacumbas, ainda de armadura.', biome: 'Catacumbas' },
        lich_boss: { name: 'Lich Rei Ossian', group: 'chefe', species: 'darkmage', behavior: 'aggressive', range: 230, speed: 0.8, w: 64, h: 92, hp: 700, maxHit: 26, xp: 3000, c1: '#12301f', c2: '#5dffb0', lootStr: 'Lich Crown,0.35,1|Soul Gem,1,2|Bone Blade,0.25,1|Mithril Bar,0.6,2|Coins,1,1200|Greater Health Potion,0.8,3', dialog: '', shopStr: '', desc: 'O rei morto-vivo das Catacumbas. Traga poções, aço e coragem.', biome: 'Catacumbas' }
    };
    try { if (window.Balance) Balance.applyNpcDB(CREATURES); } catch (e) { }   // balanceamento v2

    /* ============================ BESTIÁRIO ============================ */
    function record(key) {
        if (!key || typeof player === 'undefined' || !player) return;
        if (!player.bestiary || typeof player.bestiary !== 'object') player.bestiary = {};
        if (!Object.prototype.hasOwnProperty.call(player.bestiary, key)) { player.bestiary[key] = 0; try { const d = npcDB[key]; if (d) setActionText('Bestiário: nova criatura — ' + d.name + '!', '#e0b84a'); } catch (e) {} }
        player.bestiary[key]++;
        try { if (typeof saveDataLogic === 'function') saveDataLogic(); } catch (e) {}
        try { if (window.Sfx) Sfx.play('quest'); } catch (e) {}
    }
    function kills(key) { return (player && player.bestiary && player.bestiary[key]) | 0; }
    function beastList() {
        return Object.keys(npcDB).filter((k) => { const d = npcDB[k]; return d && d.hp > 0 && d.behavior !== 'npc' && d.group !== 'npc'; })
            .sort((a, b) => (npcDB[a].hp || 0) - (npcDB[b].hp || 0));
    }
    function beastProgress() { const l = beastList(); return { seen: l.filter((k) => kills(k) > 0).length, total: l.length }; }

    /* ============================ CASA ============================
       Cada casa é um espaço único por dono: o jogador sincroniza no mapa "casa_<dono>" (World2.houseKey), então dois donos nunca se cruzam.
       Editor: painel + pré-visualização (fantasma) que segue o mouse, girar com R, clicar para colocar, clicar numa peça para pegar. Móveis comprados vão para o ESTOQUE da casa. */
    const HOUSE_MAX = 60;
    const FURN = {
        bed: { n: 'Cama', c: 120, w: 58, h: 84, t: 'furniture', cat: 'Móveis', rot: 1, use: 'Descansar (recupera vida e mana)' },
        table: { n: 'Mesa', c: 60, w: 70, h: 46, t: 'furniture', cat: 'Móveis', rot: 1 },
        chair: { n: 'Cadeira', c: 25, w: 28, h: 32, t: 'furniture', cat: 'Móveis', rot: 1 },
        shelf: { n: 'Estante', c: 90, w: 76, h: 40, bf: 0.5, t: 'furniture', cat: 'Móveis', rot: 1 },
        rug_red: { n: 'Tapete vermelho', c: 40, w: 110, h: 70, t: 'paint', col: '#8a2b2b', cat: 'Decoração', rot: 1 },
        rug_blue: { n: 'Tapete azul', c: 40, w: 110, h: 70, t: 'paint', col: '#2b4a8a', cat: 'Decoração', rot: 1 },
        lamp: { n: 'Lampião', c: 35, w: 26, h: 40, bf: 0.3, t: 'decor', kind: 'lamp', cat: 'Decoração' },
        banner: { n: 'Estandarte', c: 50, w: 40, h: 60, bf: 0.32, t: 'decor', kind: 'banner', cat: 'Decoração' },
        statue: { n: 'Estátua', c: 150, w: 50, h: 70, bf: 0.38, t: 'decor', kind: 'statue', cat: 'Decoração' },
        flowers: { n: 'Flores', c: 20, w: 34, h: 30, t: 'decor', kind: 'flowers', cat: 'Decoração' },
        bush: { n: 'Arbusto', c: 20, w: 40, h: 36, t: 'decor', kind: 'bush', cat: 'Decoração' },
        barrel: { n: 'Barril', c: 30, w: 30, h: 36, t: 'decor', kind: 'barrel', cat: 'Decoração' },
        crystal: { n: 'Cristal', c: 200, w: 34, h: 44, bf: 0.5, t: 'decor', kind: 'crystal', cat: 'Decoração' },
        bank: { n: 'Baú do Banco', c: 800, w: 80, h: 48, t: 'bank', cat: 'Estações', use: 'Guarda itens como no banco' },
        chest: { n: 'Baú da casa', c: 0, w: 64, h: 44, bf: 0.6, t: 'furniture', cat: 'Estações', rot: 1, own: 1, use: 'Mais 60 espaços, só do dono' },   // own: vem com a casa, um por casa, não está à venda
        furnace: { n: 'Fornalha', c: 300, w: 48, h: 72, t: 'furnace', cat: 'Estações' },
        anvil: { n: 'Bigorna', c: 200, w: 46, h: 39, t: 'anvil', cat: 'Estações' },
        cauldron: { n: 'Caldeirão', c: 400, w: 44, h: 44, t: 'cauldron', cat: 'Estações' },
        enchant_table: { n: 'Mesa de Encantamento', c: 600, w: 54, h: 46, t: 'enchant_table', cat: 'Estações' },
        dummy: { n: 'Manequim de treino', c: 900, w: 44, h: 72, bf: 0.34, t: 'furniture', cat: 'Treino', rot: 1, sym: 1, use: 'Treina Combate' },
        archery: { n: 'Alvo de arco', c: 900, w: 56, h: 72, bf: 0.32, t: 'furniture', cat: 'Treino', rot: 1, sym: 1, use: 'Treina Arco' },
        punchbag: { n: 'Saco de pancada', c: 1100, w: 40, h: 74, bf: 0.3, t: 'furniture', cat: 'Treino', rot: 1, sym: 1, use: 'Treina Defesa' },
        library: { n: 'Biblioteca de estudos', c: 1600, w: 104, h: 54, bf: 0.55, t: 'furniture', cat: 'Treino', rot: 1, use: 'Medita e estuda: Magia' },
        hottub: { n: 'Banheira quente', c: 1800, w: 86, h: 66, t: 'furniture', cat: 'Treino', rot: 1, sym: 1, use: 'Relaxa: Vitalidade' },
        trophy_dragon: { n: 'Troféu de Dragão', c: 0, w: 60, h: 50, bf: 0.55, t: 'furniture', cat: 'Troféus', rot: 1, sym: 1, need: 'dragon_boss', needTxt: 'Derrote o Dragão Ancestral' },
        horda_banner: { n: 'Estandarte da Horda', c: 0, w: 44, h: 60, bf: 0.32, t: 'furniture', cat: 'Troféus', own: 1 },   // prêmio da invasão (horda.js): o servidor confere quem tem
        trophy_lich: { n: 'Troféu do Lich', c: 0, w: 50, h: 56, bf: 0.55, t: 'furniture', cat: 'Troféus', rot: 1, sym: 1, need: 'lich_boss', needTxt: 'Derrote o Lich Rei' }
    };
    /* móveis de treino: sessões curtas, poucas por dia, XP pequena (bônus de rotina, não um lugar para viver) */
    const TRAIN = {
        dummy: { skill: 'combat', verb: 'Treinando com o manequim', icon: '⚔️' },
        archery: { skill: 'ranged', verb: 'Praticando tiro ao alvo', icon: '🏹' },
        punchbag: { skill: 'defence', verb: 'Treinando resistência', icon: '🛡️' },
        library: { skill: 'magic', verb: 'Estudando na biblioteca', icon: '📖' },
        hottub: { skill: 'hp', verb: 'Relaxando na banheira', icon: '♨️' }
    };
    /* treino repete sozinho (AFK) até o jogador se mexer, apanhar, abrir o editor ou clicar de novo. XP FIXA por sessão, definida no painel Dev
       (guardada em gameMaps.casa.trainXp / trainSecs, que o servidor já distribui junto com o mundo). Sem limite diário. */
    const TRAIN_DEF_XP = 40, TRAIN_DEF_SECS = 8;
    const trainXpOf = (fk) => { const c = gameMaps && gameMaps.casa && gameMaps.casa.trainXp; const v = c && Number(c[fk]); return Number.isFinite(v) && v >= 0 ? Math.min(100000, Math.round(v)) : TRAIN_DEF_XP; };
    const trainSecs = () => { const v = gameMaps && gameMaps.casa && Number(gameMaps.casa.trainSecs); return Number.isFinite(v) && v >= 2 ? Math.min(120, v) : TRAIN_DEF_SECS; };
    const fixedMk = (m, k) => { if (!m.c5 || typeof m.c5 !== 'object') m.c5 = {}; if (m.c5[k]) return false; m.c5[k] = true; if (window.Content && Content.mark) Content.mark(); return true; };

    let hctx = null;   // casa em que o jogador está: { owner, items }
    const me = () => { try { return currentUser; } catch (e) { return ''; } };
    const isMine = () => !hctx || hctx.owner === me();
    function houseData() { if (!player.house || !Array.isArray(player.house.items)) player.house = { items: [] }; const h = player.house; if (!h.stock || typeof h.stock !== 'object') h.stock = {}; return h; }
    const sizeOf = (k, r) => { const f = FURN[k]; return ((r & 1) && !f.sym) ? [f.h, f.w] : [f.w, f.h]; };   // sym: peça (quase) simétrica, o espaço no chão não troca ao girar
    function furnEntity(it, i) {
        const f = FURN[it.k]; if (!f) return null; const r = it.r | 0, sz = sizeOf(it.k, r);
        const o = { id: 'hf_' + i + '_' + it.k, hf: true, hi: i, active: true, x: it.x, y: it.y, w: sz[0], h: sz[1], name: f.n, kind: it.k, rot: r };
        o.type = f.t;
        if (f.t === 'paint') o.color = f.col;
        else if (f.t === 'decor') { o.kind = f.kind; o.name = f.n; }
        if (f.t === 'furniture') o.fk = it.k;
        if (f.bf && (!(r & 1) || f.sym)) o.bf = f.bf;   // peça ALTA: só a base (parte de baixo) ocupa o chão; o resto sobe e pode encostar/sobrepor a parede
        if (f.t !== 'paint') { o.base = fpOf(o); if (o.type !== 'decor' || getHitbox(o)) o.foot = HouseFurn.foot(o); }   // base: o espaço de sempre; foot: a parte que o desenho ocupa mesmo
        return o;
    }
    /* área que a peça realmente ocupa no chão (a base). Móveis altos têm base menor que o desenho. */
    function fpOf(o) { let hb = null; if (o.type !== 'paint') { try { hb = getHitbox(o); } catch (e) { } } return hb ? { x: hb.x, y: hb.y, w: hb.w, h: hb.h } : { x: o.x, y: o.y, w: o.w || 30, h: o.h || 30 }; }
    function footOf(it) { const e = furnEntity(it, 0); return e ? fpOf(e) : null; }
    function clampItem(it) {   // põe a BASE da peça dentro do piso (o desenho pode passar sobre a parede)
        const f = footOf(it); if (!f) return; const ox = f.x - it.x, oy = f.y - it.y;
        it.x = Math.round(Math.max(HB.x0 - ox, Math.min(HB.x1 - f.w - ox, it.x))); it.y = Math.round(Math.max(HB.y0 - oy, Math.min(HB.y1 - f.h - oy, it.y)));
    }
    // reconstrói as peças da casa (só as do jogador local) dentro do mapa 'casa'
    /* ---- a sala: paredes de verdade (sólidas), janelas, lareira, piso de tábuas. Montada aqui (nunca salva): vale para todas as casas ---- */
    const HB = { x0: 60, y0: 156, x1: 840, y1: 556 };   // área do piso onde cabem móveis
    function roomEntities() {
        const W = (id, x, y, w, h) => ({ id: 'hf_w_' + id, hf: true, type: 'house_wall', name: 'Parede', x, y, w, h, active: true });
        return [{ id: 'hf_room', hf: true, type: 'paint', room: true, name: 'Casa', color: '#2a1d12', x: 0, y: 0, w: 900, h: 640, active: true },
            W('top', 30, 30, 840, 124), W('left', 30, 30, 32, 560), W('right', 838, 30, 32, 560), W('bl', 30, 560, 392, 30), W('br', 478, 560, 392, 30),
            W('fire', 410, 100, 80, 56), W('out', 30, 620, 840, 20), W('outl', 30, 590, 392, 30), W('outr', 478, 590, 392, 30)];
    }
    function refreshHouse() {
        const m = gameMaps && gameMaps.casa; if (!m) return;
        m.entities = (m.entities || []).filter((o) => o && !o.hf);
        roomEntities().forEach((e) => m.entities.push(e));
        const ex = m.entities.find((o) => o.type === 'portal'), to = player.house && player.house.exit; if (ex && to) { ex.destMap = to.m; ex.destX = to.x; ex.destY = to.y; }   // a saída leva para a rua de onde se entrou, também depois de o mundo ser recarregado
        const items = (hctx && hctx.owner !== me()) ? hctx.items : houseData().items;
        if (!(hctx && hctx.owner !== me())) items.forEach((it) => { if (FURN[it.k]) clampItem(it); });   // casas antigas (sem parede) são ajustadas para dentro da sala nova
        items.forEach((it, i) => { const e = furnEntity(it, i); if (e) m.entities.push(e); });
    }
    function inHouseBounds(m, x, y, w, h) { return x >= HB.x0 && y >= HB.y0 && x + w <= HB.x1 && y + h <= HB.y1 && !(x < 500 && x + w > 400 && y + h > 500); }   // a faixa da porta fica livre
    function canPlace(k, r, x, y) {
        const m = gameMaps.casa, f = FURN[k]; if (!m || !f) return false; const fp = footOf({ k, x, y, r });
        if (!fp || !inHouseBounds(m, fp.x, fp.y, fp.w, fp.h)) return false;
        if (f.t === 'paint') return true;
        return !m.entities.some((o) => { if (!o || o.active === false || !o.hf || o.type === 'paint') return false; const b = fpOf(o); return fp.x - 2 < b.x + b.w && fp.x + fp.w + 2 > b.x && fp.y - 2 < b.y + b.h && fp.y + fp.h + 2 > b.y; });
    }

    /* o baú vem com a casa: se ainda não há um, aparece no primeiro lugar livre junto à parede (ou no Estoque, se a sala estiver cheia). O conteúdo fica em player.chest, nunca na casa */
    function ensureChest() {
        const h = houseData(); if (!isMine() || !gameMaps.casa || stockOf('chest') || h.items.some((it) => it.k === 'chest')) return;
        const free = (x, y) => canPlace('chest', 0, x, y) && canPlace('chest', 0, x, y + 34); let at = null;   // com espaço para chegar pela frente
        if (h.items.length < HOUSE_MAX) for (let y = 140; y < 480 && !at; y += 40) for (let x = 80; x < 770; x += 15) if (free(x, y)) { at = { k: 'chest', x, y, r: 0 }; break; }
        if (at) h.items.push(at); else h.stock.chest = 1; refreshHouse(); saveSoon();
        setTimeout(() => { try { setActionText(at ? 'Sua casa tem um baú: guarde seus itens nele.' : 'Sua casa ganhou um baú: está em Decorar > Estoque.', '#f1c40f'); } catch (e) { } }, 1500);
    }

    /* ---------- editor ---------- */
    const ed = { on: false, tab: 'loja', held: null, ghost: { x: 0, y: 0 }, ok: false, el: null, saveT: 0 };
    const stockOf = (k) => (houseData().stock[k] | 0);
    const saveSoon = () => { clearTimeout(ed.saveT); ed.saveT = setTimeout(() => { try { saveDataLogic(); } catch (e) { } }, 800); };
    function css() {
        if ($('house-ed-css')) return; const s = document.createElement('style'); s.id = 'house-ed-css';
        s.textContent = '#house-ed{position:fixed;right:8px;top:56px;bottom:64px;width:min(300px,46vw);z-index:70;display:none;flex-direction:column;background:linear-gradient(#2a1d12,#1c130b);border:2px solid #c9a24a;border-radius:10px;color:#f0e2bd;font:13px/1.35 sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.6)}' +
            '#house-ed .he-h{display:flex;align-items:center;gap:6px;padding:7px 9px;border-bottom:1px solid #6a4a22}#house-ed .he-h b{flex:1;font-size:14px}#house-ed .he-x{background:#4a2a20;border:1px solid #8a4a3a;color:#f0e2bd;border-radius:6px;padding:2px 8px;cursor:pointer}' +
            '#house-ed .he-t{display:flex;gap:3px;padding:6px 6px 0}#house-ed .he-t button{flex:1;padding:5px 2px;background:#3a2a18;color:#d8c898;border:1px solid #6a4a22;border-bottom:0;border-radius:6px 6px 0 0;cursor:pointer;font-size:12px}#house-ed .he-t button.on{background:#5a3d1e;color:#fff;border-color:#c9a24a}' +
            '#house-ed .he-b{flex:1;overflow:auto;padding:8px;border-top:1px solid #6a4a22}#house-ed .he-c{margin:8px 0 4px;color:#e0b84a;font-weight:700;font-size:12px;text-transform:uppercase;letter-spacing:.04em}' +
            '#house-ed .he-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:5px}#house-ed .he-i{position:relative;text-align:left;padding:6px 7px;background:#3a2a18;color:#f0e2bd;border:1px solid #8a6a2a;border-radius:7px;cursor:pointer}#house-ed .he-i:hover:not(:disabled){background:#4c3720}#house-ed .he-i:disabled{opacity:.45;cursor:default}#house-ed .he-i small{display:block;opacity:.8;font-size:11px}#house-ed .he-i .n{position:absolute;right:5px;top:3px;background:#c9a24a;color:#2a1d12;border-radius:9px;padding:0 6px;font-weight:700;font-size:11px}' +
            '#house-ed .he-f{padding:7px;border-top:1px solid #6a4a22;display:flex;gap:5px;flex-wrap:wrap;align-items:center;font-size:12px}#house-ed .he-f button{background:#3a2a18;color:#f0e2bd;border:1px solid #8a6a2a;border-radius:6px;padding:4px 9px;cursor:pointer}#house-ed .he-f button.ok{background:#2a5a3a;border-color:#4a9a6a}' +
            '#house-ed .he-r{display:flex;gap:4px;align-items:center;margin:3px 0}#house-ed .he-r span{flex:1}#house-ed .he-r button{background:#4a2a20;color:#f0e2bd;border:1px solid #8a4a3a;border-radius:6px;padding:2px 7px;cursor:pointer;font-size:12px}' +
            '#house-ed .he-i img{display:block;width:64px;height:52px;margin:0 auto 3px}#house-ed .he-r img{width:40px;height:32px}' +
            '@media(max-width:700px){#house-ed{top:auto;bottom:60px;left:6px;right:6px;width:auto;height:42vh}}';
        document.head.appendChild(s);
    }
    const heldName = () => ed.held ? FURN[ed.held.k].n : '';
    function renderPanel() {
        if (!ed.el) return; const h = houseData(), coins = getInvCount('Coins');
        const tabs = [['loja', 'Loja'], ['estoque', 'Estoque'], ['casa', 'Na casa'], ['visitas', 'Visitas']];
        let body = '';
        if (ed.tab === 'loja' || ed.tab === 'estoque') {
            const cats = {}; Object.keys(FURN).forEach((k) => { const f = FURN[k]; if (ed.tab === 'estoque' ? !stockOf(k) : f.own) return; (cats[f.cat] = cats[f.cat] || []).push(k); });
            const ks = Object.keys(cats);
            if (!ks.length) body = '<p style="opacity:.75">Nenhum móvel no estoque. Compre na aba <b>Loja</b>.</p>';
            ks.forEach((c) => {
                body += '<div class="he-c">' + esc(c) + '</div><div class="he-g">';
                cats[c].forEach((k) => {
                    const f = FURN[k], lock = f.need && kills(f.need) < 1, st = stockOf(k);
                    if (ed.tab === 'loja') body += '<button class="he-i" data-buy="' + k + '" ' + (lock || (f.c > coins) ? 'disabled' : '') + '>' + (st ? '<span class="n">' + st + '</span>' : '') + '<img src="' + HouseFurn.thumb(k) + '" alt=""><b>' + esc(f.n) + '</b><small>' + (lock ? esc(f.needTxt) : (f.c > 0 ? f.c + ' moedas' : 'grátis')) + (f.use ? ' · ' + esc(f.use) : '') + '</small></button>';
                    else body += '<button class="he-i" data-hold="' + k + '"><span class="n">' + st + '</span><img src="' + HouseFurn.thumb(k) + '" alt=""><b>' + esc(f.n) + '</b><small>' + TT('Clique e mova o mouse') + '</small></button>';
                });
                body += '</div>';
            });
        } else if (ed.tab === 'casa') {
            body = h.items.length ? h.items.map((it, i) => '<div class="he-r">' + (FURN[it.k] ? '<img src="' + HouseFurn.thumb(it.k) + '" alt="">' : '') + '<span>' + esc((FURN[it.k] || {}).n || it.k) + '</span><button data-pick="' + i + '">Mover</button><button data-store="' + i + '">Guardar</button></div>').join('') : '<p style="opacity:.75">A casa está vazia.</p>';
        } else {
            const gl = h.guests || [];
            body = '<div class="he-c">Visitantes autorizados</div>' + (gl.length ? gl.map((g, i) => '<div class="he-r"><span>' + esc(g) + '</span><button data-gd="' + i + '">Remover</button></div>').join('') : '<p style="opacity:.75">Só você entra. Convide jogadores pelo nome.</p>') + '<div style="display:flex;gap:4px;margin-top:6px"><input id="gst-name" maxlength="20" placeholder="Nome do jogador" style="flex:1;background:#1c130b;color:#f0e2bd;border:1px solid #6a4a22;border-radius:6px;padding:4px 6px"><button class="he-i" style="padding:4px 10px" data-ga="1">Convidar</button></div>';
        }
        const sel = ed.held ? '<b>' + esc(heldName()) + '</b> — ' + TT('clique para colocar · <b>R</b> gira · <b>Esc</b> cancela') : TT('Escolha um móvel ou clique numa peça da casa para mover.');
        ed.el.innerHTML = '<div class="he-h"><b>🏠 Decorar</b><span style="opacity:.8">' + h.items.length + '/' + HOUSE_MAX + ' · ' + coins + ' 🪙</span><button class="he-x" data-close="1">✕</button></div><div class="he-t">' + tabs.map((t) => '<button data-tab="' + t[0] + '" class="' + (ed.tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div><div class="he-b">' + body + '</div><div class="he-f"><span style="flex:1">' + sel + '</span>' + (ed.held ? '<button data-rot="1">↻ Girar</button><button class="ok" data-place="1">✓ Colocar</button><button data-cancel="1">✕</button>' : '') + '</div>';
    }
    function buy(k) {
        const f = FURN[k], h = houseData(); if (!f || f.own) return;
        if (f.need && kills(f.need) < 1) { setActionText(f.needTxt + ' para ganhar este troféu.', '#e74c3c'); return; }
        if (f.c > 0 && getInvCount('Coins') < f.c) { setActionText('Faltam moedas (' + f.c + ').', '#e74c3c'); return; }
        if (stockOf(k) >= 20) { setActionText('Estoque cheio para este móvel.', '#e74c3c'); return; }
        if (f.c > 0 && !removeInvItem('Coins', f.c)) return;
        h.stock[k] = stockOf(k) + 1; setActionText(f.n + ' comprado(a): está no Estoque.', '#2ecc71'); try { updateUI(); } catch (e) { } saveSoon();
        hold(k); renderPanel();   // já segura para colocar
    }
    function hold(k, from, r) {
        if (!FURN[k]) return; ed.held = { k, r: r | 0, from: from === undefined ? null : from }; ed.tab = ed.tab === 'loja' ? 'estoque' : ed.tab;
        const sz = sizeOf(k, ed.held.r); ed.ghost = { x: Math.round(player.x - sz[0] / 2), y: Math.round(player.y - sz[1] / 2 + 50) }; checkGhost();
    }
    function checkGhost() { if (!ed.held) { ed.ok = false; return; } ed.ok = canPlace(ed.held.k, ed.held.r, ed.ghost.x, ed.ghost.y); }
    function cancelHeld() {
        if (!ed.held) return; const h = ed.held;
        if (h.from !== null && h.orig) { houseData().items.splice(Math.min(h.from, houseData().items.length), 0, h.orig); refreshHouse(); saveSoon(); }   // devolve a peça ao lugar de origem
        ed.held = null; renderPanel();
    }
    function placeHeld() {
        if (!ed.held) return; checkGhost(); if (!ed.ok) { setActionText('Aqui não cabe.', '#e74c3c'); return; }
        const h = houseData(), k = ed.held.k;
        if (h.items.length >= HOUSE_MAX) { setActionText('A casa está cheia (máx. ' + HOUSE_MAX + ' peças).', '#e74c3c'); return; }
        if (ed.held.from === null) { if (stockOf(k) < 1) { ed.held = null; renderPanel(); return; } h.stock[k] = stockOf(k) - 1; if (h.stock[k] <= 0) delete h.stock[k]; }
        h.items.push({ k, x: ed.ghost.x, y: ed.ghost.y, r: ed.held.r });
        refreshHouse(); try { if (window.Sfx) Sfx.play('quest'); } catch (e) { } saveSoon();
        const again = ed.held.from === null && stockOf(k) > 0; ed.held = null; if (again) hold(k); renderPanel();
    }
    function pickPlaced(i) {
        const h = houseData(), it = h.items[i]; if (!it) return; if (ed.held) cancelHeld();
        h.items.splice(i, 1); refreshHouse(); hold(it.k, i, it.r); ed.held.orig = it; const sz = sizeOf(it.k, it.r); ed.ghost = { x: it.x, y: it.y }; checkGhost(); renderPanel();
    }
    function storePlaced(i) {
        const h = houseData(), it = h.items[i]; if (!it) return; h.items.splice(i, 1); h.stock[it.k] = stockOf(it.k) + 1; refreshHouse(); saveSoon(); renderPanel();
    }
    function storeHeld() { if (!ed.held) return; const k = ed.held.k; if (ed.held.from !== null) { const h = houseData(); h.stock[k] = stockOf(k) + 1; ed.held = null; saveSoon(); renderPanel(); } else cancelHeld(); }
    function rotateHeld(d) { if (!ed.held || !FURN[ed.held.k].rot) return; const mid = () => { const f = footOf({ k: ed.held.k, x: 0, y: 0, r: ed.held.r }); return [f.x + f.w / 2, f.y + f.h / 2]; }, a = mid(); ed.held.r = (ed.held.r + (d || 1) + 4) & 3; const b = mid(); ed.ghost = { x: Math.round(ed.ghost.x + a[0] - b[0]), y: Math.round(ed.ghost.y + a[1] - b[1]) }; checkGhost();   // gira no lugar
        renderPanel(); }
    function openDecor() {
        if (currentMap !== 'casa' || !isMine()) { setActionText('Você só decora dentro da sua casa.', '#e74c3c'); return; }
        css(); if (!ed.el) { ed.el = document.createElement('div'); ed.el.id = 'house-ed'; document.body.appendChild(ed.el); wireEditor(); }
        try { closeModal(); } catch (e) { }
        ed.on = true; ed.el.style.display = 'flex'; ed.tab = Object.keys(houseData().stock).length ? 'estoque' : 'loja'; renderPanel();
    }
    function closeDecor() { if (ed.held) cancelHeld(); ed.on = false; ed.held = null; if (ed.el) ed.el.style.display = 'none'; try { saveDataLogic(); } catch (e) { } }
    function wireEditor() {
        ed.el.addEventListener('click', (ev) => {
            const t = ev.target.closest('button'); if (!t) return; const d = t.dataset;
            if (d.close) closeDecor(); else if (d.tab) { ed.tab = d.tab; renderPanel(); } else if (d.buy) buy(d.buy); else if (d.hold) { hold(d.hold); renderPanel(); }
            else if (d.pick !== undefined) pickPlaced(+d.pick); else if (d.store !== undefined) storePlaced(+d.store); else if (d.rot) rotateHeld(1); else if (d.place) placeHeld(); else if (d.cancel) cancelHeld();
            else if (d.gd !== undefined) { const l = (houseData().guests || []).slice(); l.splice(+d.gd, 1); setGuests(l); } else if (d.ga) { const inp = $('gst-name'), n = inp && inp.value.trim(); if (n) setGuests((houseData().guests || []).concat([n])); }
        });
        const cv = $('gameCanvas') || document.querySelector('canvas'); const at = (e) => { try { return getCoords(e); } catch (er) { return null; } };
        const move = (e) => { if (!ed.on || !ed.held) return; const p = at(e); if (!p) return; const f = footOf({ k: ed.held.k, x: 0, y: 0, r: ed.held.r }), c = [f.x + f.w / 2, f.y + f.h / 2]; ed.ghost = { x: Math.round((p.x - c[0]) / 8) * 8, y: Math.round((p.y - c[1]) / 8) * 8 }; checkGhost(); };   // a base da peça fica debaixo do cursor
        /* peça debaixo do cursor, pelo que aparece na tela; o tapete só se não houver móvel em cima */
        const hitAt = (p) => { let sx = p.sx, sy = p.sy; if (sx === undefined) { const c = getCameraOffset(); sx = p.x + c.x; sy = p.y + c.y; } return HouseRoom.pick(sx, sy, true); };
        cv.addEventListener('mousemove', (e) => { if (!ed.on || ed.held) return; const p = at(e), h = p && hitAt(p); ed.hov = h ? h.hi : -1; });
        cv.addEventListener('mousemove', move);
        cv.addEventListener('mousedown', (e) => {
            if (!ed.on) return; e.stopImmediatePropagation(); e.preventDefault();
            if (e.button === 2) { if (ed.held) cancelHeld(); return; }
            if (ed.held) { move(e); placeHeld(); return; }
            const p = at(e), m = gameMaps.casa; if (!p || !m) return;   // clicou numa peça: pega para mover
            const hit = hitAt(p);
            if (hit) pickPlaced(hit.hi);
        }, true);
        cv.addEventListener('touchstart', (e) => { if (!ed.on) return; e.stopImmediatePropagation(); e.preventDefault(); if (ed.held) move(e); else { const p = at(e), m = gameMaps.casa; const hit = p && m && hitAt(p); if (hit) pickPlaced(hit.hi); } }, { capture: true, passive: false });
        cv.addEventListener('touchmove', (e) => { if (ed.on && ed.held) { e.preventDefault(); move(e); } }, { capture: true, passive: false });
        window.addEventListener('keydown', (e) => {
            if (!ed.on) return; const tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA') return;
            const k = e.key.toLowerCase(); if (k === 'r') { rotateHeld(e.shiftKey ? -1 : 1); e.preventDefault(); e.stopImmediatePropagation(); }
            else if (k === 'escape') { if (ed.held) cancelHeld(); else closeDecor(); e.preventDefault(); e.stopImmediatePropagation(); }
            else if (k === 'delete' || k === 'x') { storeHeld(); e.preventDefault(); e.stopImmediatePropagation(); }
        }, true);
    }
    /* seta dourada que mostra a FRENTE do móvel (0 = para baixo, 1 = direita, 2 = para cima, 3 = esquerda) */
    function frontArrow(ctx, fp, r, big, T) {
        const D = [[0, 1], [1, 0], [0, -1], [-1, 0]][r & 3], cx = fp.x + fp.w / 2, cy = fp.y + fp.h / 2, ex = Math.abs(D[0]) * fp.w / 2, ey = Math.abs(D[1]) * fp.h / 2;
        const pulse = big ? 3 * Math.sin((T || 0) * 6) : 0, a0 = Math.max(ex, ey) + 4, len = (big ? 30 : 16) + pulse, hd = big ? 9 : 6, px = -D[1], py = D[0];
        const x0 = cx + D[0] * (ex + 4), y0 = cy + D[1] * (ey + 4), x1 = x0 + D[0] * len, y1 = y0 + D[1] * len;
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = big ? 1 : 0.65;
        ctx.strokeStyle = '#2a1706'; ctx.lineWidth = big ? 7 : 5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x1 + D[0] * hd, y1 + D[1] * hd); ctx.lineTo(x1 + px * hd * 0.9, y1 + py * hd * 0.9); ctx.lineTo(x1 - px * hd * 0.9, y1 - py * hd * 0.9); ctx.closePath(); ctx.stroke();
        ctx.strokeStyle = '#ffd24a'; ctx.fillStyle = '#ffd24a'; ctx.lineWidth = big ? 3.4 : 2.4; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x1 + D[0] * hd, y1 + D[1] * hd); ctx.lineTo(x1 + px * hd * 0.9, y1 + py * hd * 0.9); ctx.lineTo(x1 - px * hd * 0.9, y1 - py * hd * 0.9); ctx.closePath(); ctx.fill();
        if (big) { ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#2a1706'; const lx = x1 + D[0] * (hd + 10), ly = y1 + D[1] * (hd + 10) + 3; ctx.strokeText('frente', lx, ly); ctx.fillStyle = '#fff3c0'; ctx.fillText('frente', lx, ly); }
        ctx.restore();
    }
    // fantasma + moldura verde/vermelha, desenhado por cima do mundo (chamado pelo laço de desenho)
    function drawOverlay(ctx, T) {
        if (!gym()) return;   // a base da guilda também tem treino: golpes, flechas e a barra saem daqui
        if (ed.on && ed.held) {
            const k = ed.held.k, f = FURN[k], it = { k, x: ed.ghost.x, y: ed.ghost.y, r: ed.held.r }, fp = footOf(it); HouseRoom.ghost(ctx, furnEntity(it, 'g'), fp, ed.ok);
            if (f.rot && f.t === 'furniture') { ctx.save(); HouseRoom.onFloor(ctx, fp.x + fp.w / 2, fp.y + fp.h / 2); frontArrow(ctx, fp, ed.held.r, true, T); ctx.restore(); }
        } else if (ed.on) {   // o espaço de cada peça, deitado no chão; a que está debaixo do cursor fica acesa
            (gameMaps.casa.entities || []).forEach((o) => { if (!o || !o.hf || o.hi === undefined) return; const fp = fpOf(o), ff = o.fk && FURN[o.fk], on = o.hi === ed.hov; ctx.save(); if (!on) ctx.setLineDash([3, 5]); HouseRoom.floorPoly(ctx, fp, on ? 'rgba(255,210,74,.28)' : null, on ? '#ffd24a' : 'rgba(240,226,189,.6)', on ? 2.5 : 1.5); ctx.setLineDash([]); if (ff && ff.rot) { HouseRoom.onFloor(ctx, fp.x + fp.w / 2, fp.y + fp.h / 2); frontArrow(ctx, fp, o.rot | 0, false, T); } ctx.restore(); });
        }
        try { trainOverlay(ctx, T); } catch (e) { }
        if (tr && tr.on) { const tb = tr.fk === 'hottub' ? tr.ent.y + tr.ent.h - player.y + 6 : 20; HouseFurn.bar(ctx, player.x, player.y + tb, Math.min(1, (performance.now() - tr.t0) / (lapse() * 1000)), what(tr.fk)); }
    }

    /* ---------- treino em casa ---------- */
    let tr = null; const gym = () => currentMap === 'casa' || currentMap === 'base_guilda', gymMap = () => gameMaps[currentMap] || {};   // onde há móvel de treino: casa e base da guilda
    const inGuild = () => currentMap === 'base_guilda', GT = () => (window.GuildBase && GuildBase.gym) || null, lapse = () => (inGuild() && GT() ? GT().secs() : trainSecs()), what = (fk) => (inGuild() && GT() ? GT().label(fk) : TRAIN[fk].verb);   // na base o treino é o da guilda (guildbase.js): duração, nível e XP próprios
    const today = () => new Date().toISOString().slice(0, 10);
    /* ---- poses de treino: o personagem vai para o lugar certo de cada móvel ---- */
    function poseSpot(t) {
        const r = (t.rot | 0) & 3, D = [[0, 1], [1, 0], [0, -1], [-1, 0]][r], dx = D[0], dy = D[1];   // lado para onde o móvel está virado (0 = para baixo)
        const cx = t.x + t.w / 2, cy = t.y + t.h / 2, mw = currentMap === 'casa' ? gymMap().width || 900 : 0, box = currentMap === 'casa' ? HB : { x0: 24, y0: 104, x1: (gymMap().width || 900) - 24, y1: (gymMap().height || 640) - 24 }, bTop = t.y + t.h * (1 - (t.bf || 1)), bBot = t.y + t.h;   // bTop/bBot: topo e pé da BASE (o desenho do móvel alto sobe além dela)
        const clamp = (x, y) => [Math.max(box.x0 + 20, Math.min(box.x1 - 20, x)), Math.max(box.y0 + 24, Math.min(box.y1 - 14, y))];
        let px = player.x, py = player.y; tr.back = { x: player.x, y: player.y }; tr.rot = r; tr.face = { x: -dx, y: -dy };
        if (t.fk === 'hottub') { px = cx; py = t.y + t.h / 2 + 12; tr.back = { x: cx, y: t.y + t.h + 30 }; tr.face = { x: 0, y: 1 }; }
        else if (t.fk === 'library') { [px, py] = clamp(cx + dx * (t.w / 2 + 34), dy > 0 ? bBot + 40 : dy < 0 ? bTop - 30 : cy + 12); tr.face = { x: 0, y: 1 }; }   // senta do lado em que a estante está virada
        else if (t.fk === 'archery') { [px, py] = clamp(cx + dx * (t.w / 2 + 150), dy > 0 ? bBot + 150 : dy < 0 ? bTop - 150 : bBot - 10); }
        else if (t.fk === 'punchbag') { if (r & 1) { [px, py] = clamp(cx + dx * (t.w / 2 + 18), t.y + t.h - 6); tr.dir = -dx; tr.face = { x: -dx, y: 0 }; } else { tr.dir = cx > mw / 2 ? 1 : -1; [px, py] = clamp(cx - tr.dir * (t.w / 2 + 16), t.y + t.h - 6); tr.face = { x: tr.dir, y: 0 }; } }
        else if (t.fk === 'dummy') { if (r & 1) [px, py] = clamp(cx + dx * (t.w / 2 + 26), bBot - 6); else { tr.dir = cx > mw / 2 ? 1 : -1; [px, py] = clamp(cx - tr.dir * (t.w / 2 + 14), bBot + (dy > 0 ? 6 : -4)); tr.face = { x: tr.dir, y: 0 }; } }   // de lado: quem treina não tampa o manequim
        player.x = px; player.y = py; player.destX = px; player.destY = py;
        if (t.fk !== 'hottub') { try { ensurePlayerFree(); } catch (e) { } }   // nunca fica dentro de um móvel
        tr.x = player.x; tr.y = player.y;
    }
    const BEAT = { dummy: [1000, 480], punchbag: [560, 400], archery: [1900, 1150] };   // [ciclo, duração do golpe] em ms; o golpe encosta (ou a flecha sai) na metade dele
    const HITS = { dummy: 235, punchbag: 185, archery: 600 }, blade = (w) => (w && w.tool === 'combat' ? w : itemDB['Bronze Sword'] || w);   // no manequim, quem está sem espada treina com a de bronze
    function trainAnim() { const b = tr && BEAT[tr.fk]; if (!b || !tr.cycT) return 0; const el = performance.now() - tr.cycT; return el < b[1] ? 15 * (1 - el / b[1]) : 0; }
    const BOW = { tool: 'ranged', name: 'Shortbow' };
    /* chamado pelo desenho do personagem principal: devolve null (normal), {skip:true} (desenhado no overlay) ou ajustes de pose */
    function trainPose(op, eq) {
        if (!tr || !tr.on || !gym()) return null; const k = tr.fk;
        if (k === 'hottub') return { skip: true };   // a banheira desenha quem está dentro (housefurn.js)
        if (k === 'library') return { skip: true, draw: (c, x, y, T) => HouseFurn.reader(c, x, y, op, currentUser, true, T) };
        const body = eq && eq.body, head = eq && eq.head;
        if (k === 'archery') return { facing: tr.face, anim: trainAnim(), equip: { weapon: BOW, shield: null, body, head } };
        if (k === 'punchbag') return { facing: tr.face, anim: trainAnim(), box: 1 + (tr.cyc & 1), equip: { weapon: null, shield: null, body, head } };
        if (k === 'dummy') return { facing: tr.face, anim: trainAnim(), equip: { weapon: blade(eq && eq.weapon), shield: eq && eq.shield, body, head } };
        return null;
    }
    /* outros jogadores treinando (estado vem do sync): mesma pose do treino, só visual */
    function trainState() { if (!tr || !tr.on || !gym()) return null; return { k: tr.fk, fx: Math.sign(tr.face ? tr.face.x : 0), fy: Math.sign(tr.face ? tr.face.y : 1) }; }
    function remotePose(op, eq) {
        const t = op && op.tr; if (!t) return null; if (t.k === 'hottub') return { skip: true }; if (t.k === 'library') return { skip: true, draw: (c, x, y, T, name) => HouseFurn.reader(c, x, y, op, name, false, T) }; if (!BEAT[t.k]) return null;
        const b = BEAT[t.k]; let anim = 0; if (b) { const el = (performance.now() % b[0]); anim = el < b[1] ? 15 * (1 - el / b[1]) : 0; }
        const body = eq && eq.body, head = eq && eq.head, face = { x: t.fx || 0, y: t.fy === undefined ? 1 : t.fy };
        if (t.k === 'archery') return { facing: face, anim, equip: { weapon: BOW, shield: null, body, head } };
        if (t.k === 'punchbag') return { facing: face, anim, box: 1 + (Math.floor(performance.now() / b[0]) & 1), equip: { weapon: null, shield: null, body, head } };
        if (t.k === 'dummy') return { facing: face, anim, equip: { weapon: blade(eq && eq.weapon), shield: eq && eq.shield, body, head } };
        return null;
    }
    /* última batida num móvel de treino (para ele balançar): { dt em ms, dir }, ou null se ninguém está treinando nele */
    function hit(o) {
        if (!o.hf || !TRAIN[o.fk]) return null; const now = performance.now(), k = o.fk;
        if (tr && tr.on && tr.id === o.id) { const t0 = k === 'punchbag' ? tr.swingT : k === 'dummy' ? tr.shakeT : tr.hitT; return { dt: t0 && now >= t0 ? now - t0 : 1e9, dir: tr.dir || 1 }; }
        for (const u of Object.keys(otherPlayers)) { const p = otherPlayers[u], b = BEAT[k]; if (!p.tr || p.tr.k !== k || !b || Math.hypot(p.x - o.x - o.w / 2, p.y - o.y - o.h) > (k === 'archery' ? 260 : 90)) continue; return { dt: (now + b[0] - HITS[k] - (k === 'archery' ? 420 : 0) % b[0]) % b[0], dir: p.x < o.x + o.w / 2 ? 1 : -1 }; }
        return null;
    }
    function arrow(ctx, x, y, an) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(an); ctx.lineCap = 'round'; [['#1c120a', 4], ['#d8c090', 1.8]].forEach((q) => { ctx.strokeStyle = q[0]; ctx.lineWidth = q[1]; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(5, 0); ctx.stroke(); });
        ctx.fillStyle = '#dfe6ea'; ctx.beginPath(); ctx.moveTo(5, -2.6); ctx.lineTo(10, 0); ctx.lineTo(5, 2.6); ctx.fill(); ctx.fillStyle = '#c0392b'; ctx.fillRect(-15, -3, 6, 2); ctx.fillRect(-15, 1, 6, 2); ctx.restore();
    }
    /* efeitos do treino, por cima da cena. O ctx está em pé na linha dos pés do jogador; seen() traz para esse plano um ponto que está mais ao fundo */
    function trainOverlay(ctx, T) {
        if (!tr || !tr.on || !gym()) return; const now = performance.now(), k = tr.fk, b = BEAT[k], ent = tr.ent, px = player.x, py = player.y, r = ent.rot & 3, sh = HouseFurn.shape(ent);
        const seen = (x, y, z) => HouseRoom.toPlane(x, y, z, py);
        if (b) { const c = Math.floor((now - tr.t0b) / b[0]); if (c !== tr.cyc) { tr.cyc = c; tr.cycT = now; if (k === 'punchbag') tr.swingT = now + HITS.punchbag; else if (k === 'dummy') tr.shakeT = now + HITS.dummy; else { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * 17; tr.arrows.push({ t0: now + HITS.archery, x0: player.x + tr.face.x * 9, y0: player.y - 14 + tr.face.y * 4, u: Math.cos(a) * d, z: 46 + Math.sin(a) * d }); } } }
        const star = (x, y, dt, n, col) => { const q = dt / 260; if (dt < 0 || q > 1) return; ctx.globalAlpha = 1 - q; for (let i = 0; i < n; i++) { const a = i * 6.283 / n + 0.3, d = 5 + q * 16; ctx.fillStyle = i % 2 ? '#fff' : col; ctx.fillRect(Math.round(x + Math.cos(a) * d - 2), Math.round(y + Math.sin(a) * d * 0.8 - 2), 4 - q * 2, 4 - q * 2); } ctx.globalAlpha = 1; };
        const bits = (x, y, dt, n, cols, dir) => { const q = dt / 620; if (dt < 0 || q > 1) return; ctx.globalAlpha = Math.min(1, 2 - q * 2); for (let i = 0; i < n; i++) { const s = ((i * 37 + tr.cyc * 13) % 17) / 17, vx = (i % 2 ? 1 : -1) * (8 + s * 26) + (dir || 0) * 10; ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(Math.round(x + vx * q), Math.round(y - Math.sin(q * 2.4) * (12 + s * 18) + q * q * 34), 2 + i % 3, 2); } ctx.globalAlpha = 1; };   // palha ou poeira que salta
        if (k === 'archery') {
            const n = [[0, 1], [0.87, 0.5], [0, -1], [-0.87, 0.5]][r], ux = Math.abs(n[1]), at = (a) => seen(sh.cx + a.u * ux + n[0] * 6, sh.cy + n[1] * 6 - (r & 1 ? n[0] * a.u : 0), a.z);
            for (let i = tr.arrows.length - 1; i >= 0; i--) {
                const a = tr.arrows[i], u = (now - a.t0) / 420; if (u < 0) continue; if (u >= 1) { tr.stuck.push(a); if (tr.stuck.length > 6) tr.stuck.shift(); tr.arrows.splice(i, 1); tr.hitT = now; tr.last = a; continue; }
                const H = at(a), f = (v) => [a.x0 + (H.x - a.x0) * v, a.y0 + (H.y - a.y0) * v - Math.sin(v * Math.PI) * 18], p = f(u), q = f(u + 0.02); for (let j = 1; j < 5; j++) { const t = f(Math.max(0, u - j * 0.05)); ctx.fillStyle = 'rgba(255,245,210,' + (0.4 - j * 0.08) + ')'; ctx.fillRect(t[0] - 1, t[1] - 1, 2, 2); } arrow(ctx, p[0], p[1], Math.atan2(q[1] - p[1], q[0] - p[0]));
            }
            if (r !== 2) tr.stuck.forEach((a) => { const p = at(a), j = a === tr.last ? Math.sin((now - tr.hitT) / 22) * Math.max(0, 0.18 - (now - tr.hitT) / 2200) : 0; ctx.save(); ctx.beginPath(); const an = (r === 0 ? -1.75 : r === 1 ? 2.8 : 0.34) + j; ctx.translate(p.x, p.y); ctx.rotate(an); ctx.translate(-9, 0); ctx.beginPath(); ctx.rect(-18, -6, 26, 12); ctx.clip(); arrow(ctx, 0, 0, 0); ctx.restore(); });
            if (tr.last) { const p = at(tr.last); star(p.x, p.y, now - tr.hitT, 7, '#ffe08a'); bits(p.x, p.y, now - tr.hitT, 5, ['#d9b56a', '#a37a3c']); }
        } else if (k === 'punchbag' && tr.swingT) {
            const p = seen(sh.cx - tr.dir * 11, sh.cy + 5, 38); star(p.x, p.y, now - tr.swingT, 8, '#ffe08a'); bits(p.x, p.y, now - tr.swingT, 5, ['#e8d8c0', '#c9a27a'], tr.dir);
        } else if (k === 'dummy' && tr.shakeT) {
            const p = seen(sh.cx + tr.face.x * -8, sh.cy + 6, 38), dt = now - tr.shakeT; star(p.x, p.y, dt, 6, '#ffe08a'); bits(p.x, p.y, dt, 9, ['#e8cf8a', '#c9a24a', '#f4e6b4']);
            const q = (dt + 60) / 200; if (q > 0 && q < 1) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-0.9 + (tr.cyc % 2) * 1.4); ctx.globalAlpha = 1 - q; ctx.strokeStyle = '#fff8dc'; ctx.lineWidth = 4 * (1 - q) + 1; ctx.beginPath(); ctx.arc(0, 8, 21, -2.6, -2.6 + q * 2.4); ctx.stroke(); ctx.restore(); }   // rastro do golpe
        }
    }
    function stopTrain(msg, col) {
        if (!tr) return; const t = tr; tr = null; if (t.fk === 'hottub' && t.back) { player.x = t.back.x; player.y = t.back.y; player.destX = player.x; player.destY = player.y; }
        try { ensurePlayerFree(); } catch (e) { }
        setActionText(msg || (t.n ? 'Treino encerrado: +' + t.xp + ' XP' + (inGuild() ? ' da guilda' : '') + ' em ' + t.n + ' sessão(ões).' : 'Treino interrompido.'), col || '#bdc3c7');
    }
    function startTrain(t) {
        const T = TRAIN[t.fk]; if (!T) return false;
        if (tr && tr.on) { stopTrain(); return true; }   // clicar de novo no móvel para
        const no = inGuild() && GT() && GT().no(t.fk); if (no) { setActionText(no, '#f1c40f'); return true; }
        tr = { on: true, fk: t.fk, id: t.id, t0: performance.now(), t0b: performance.now(), cyc: -1, cycT: 0, x: player.x, y: player.y, hp: player.stats.hp, n: 0, xp: 0, arrows: [], stuck: [], dir: 1, ent: t };
        poseSpot(t);
        setActionText((inGuild() ? 'Treinando ' + what(t.fk) : T.verb + '...') + ' (repete sozinho; ande ou clique de novo para parar)', '#e0b84a'); return true;
    }
    function trainTick() {
        if (!tr || !tr.on) return; const T = TRAIN[tr.fk]; if (window.Resume && Resume.frozen()) { tr.t0 += 250; return; }   // servidor fora do ar: a sessão espera junto
        if (!gym()) { stopTrain(); return; }
        if (Math.hypot(player.x - tr.x, player.y - tr.y) > 30 || player.stats.hp < tr.hp || ed.on) { stopTrain(); return; }
        if (performance.now() - tr.t0 < lapse() * 1000) return; if (inGuild()) return guildLap();
        const fk = tr.fk, sk = player.stats.skills[T.skill]; if (!sk) { stopTrain(); return; }
        const xp = trainXpOf(fk); tr.t0 = performance.now(); tr.n++; tr.xp += xp;   // já começa a próxima sessão
        if (xp > 0) { try { addXP(T.skill, xp, true); } catch (e) { } }
        if (fk === 'hottub') { player.stats.hp = Math.min(player.stats.maxHp, player.stats.hp + Math.round(player.stats.maxHp * 0.25)); tr.hp = player.stats.hp; }
        setActionText(T.icon + ' +' + xp + ' XP de ' + Labels.skill(T.skill, sk.name) + '  (total ' + tr.xp + ')', '#2ecc71'); try { updateUI(); saveSoon(); } catch (e) { }
    }
    /* sessão na base da guilda: quem conta é o servidor, no treino da guilda. As perícias do jogador não mudam (as da casa seguem como sempre) */
    async function guildLap() {
        const t = tr, g = GT(); if (t.wait || !g) return; t.wait = true; const r = await g.lap(t.fk); if (tr !== t) return; t.wait = false; t.t0 = performance.now(); if (r.stop) { stopTrain(r.stop, '#f1c40f'); return; } if (!r.ok) return;
        t.n++; t.xp += r.x; if (t.fk === 'hottub') { player.stats.hp = Math.min(player.stats.maxHp, player.stats.hp + Math.round(player.stats.maxHp * 0.25)); t.hp = player.stats.hp; try { updateUI(); } catch (e) { } }
    }
    /* ---- voltar ao treino depois de uma atualização (resume.js): o móvel, o total da série e quanto já tinha passado da sessão ---- */
    const trainInfo = () => (tr && tr.on && gym() ? { fk: tr.fk, id: tr.id, n: tr.n, xp: tr.xp, el: Math.round(performance.now() - tr.t0) } : null);
    function trainFind(i) { const l = (gymMap().entities || []).filter((o) => o && o.hf && o.fk === i.fk && o.active !== false); return l.find((o) => o.id === i.id) || l.sort((a, b) => Math.hypot(a.x + a.w / 2 - player.x, a.y + a.h / 2 - player.y) - Math.hypot(b.x + b.w / 2 - player.x, b.y + b.h / 2 - player.y))[0] || null; }   // o dono mudou a sala: vale o móvel igual mais perto
    function trainAgain(i) {
        if (!gym() || !i || !TRAIN[i.fk]) return false; const t = trainFind(i); if (!t) return false; if (tr && tr.on) return true;
        startTrain(t); if (!tr) return false; tr.n = Math.max(0, i.n | 0); tr.xp = Math.max(0, +i.xp || 0); tr.t0 = performance.now() - Math.max(0, Math.min(+i.el || 0, lapse() * 1000 - 300)); return true;
    }
    /* a sala já está pronta? (na casa de outro, os móveis chegam do servidor um instante depois) */
    const roomReady = () => currentMap === 'base_guilda' || currentMap === 'casa' && (isMine() || !!(hctx && hctx.items.length));
    /* ---- Dev: XP de cada móvel de treino ---- */
    function ensureDevTab() {
        try { if (userRole !== 'admin') return; } catch (e) { return; }
        const bar = document.querySelector('#tab-dev .dev-sub-tabs'); if (!bar || document.getElementById('dev-train')) return;
        const btn = document.createElement('button'); btn.className = 'dev-sub-btn'; btn.id = 'btn-dev-casas'; btn.textContent = 'Casas'; btn.onclick = function () { openDevSub('dev-casas', btn); renderDevTrain(); if (window.HouseRent) HouseRent.load(); if (window.GuildBase) GuildBase.adminList(); }; bar.appendChild(btn);
        const box = document.createElement('div'); box.id = 'dev-casas'; box.className = 'dev-sub-content'; box.innerHTML = '<div id="dev-rent"></div><div id="dev-guilds"></div><h4 style="color:#ffd24a;margin:14px 0 2px">Treinos</h4><div id="dev-train"></div>'; bar.parentNode.appendChild(box);   // tudo o que é de casa fica nesta seção
        if (window.HouseRent) HouseRent.init(document.getElementById('dev-rent'));
    }
    function renderDevTrain() {
        const box = document.getElementById('dev-train'); if (!box) return; const m = gameMaps.casa;
        if (!m) { box.innerHTML = '<p style="opacity:.8">O mapa da casa ainda não existe.</p>'; return; }
        let h = '<div class="dev-form-group"><p style="margin:0 0 8px;font-size:.82rem;opacity:.85">XP <b>fixa</b> que cada móvel de treino da casa dá por sessão. O treino repete sozinho e não tem limite diário.</p>';
        Object.keys(TRAIN).forEach((k) => { h += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><span style="flex:1">' + TRAIN[k].icon + ' ' + esc(FURN[k].n) + ' <small style="opacity:.7">(' + esc(TRAIN[k].skill) + ')</small></span><input type="number" min="0" max="100000" step="1" class="dev-input" id="dt-' + k + '" value="' + trainXpOf(k) + '" style="width:90px"> XP</div>'; });
        h += '<div style="display:flex;align-items:center;gap:8px;margin:10px 0"><span style="flex:1">⏱ Segundos por sessão</span><input type="number" min="2" max="120" step="1" class="dev-input" id="dt-secs" value="' + trainSecs() + '" style="width:90px"></div><button class="dev-save-btn" id="dt-save">Salvar</button> <span id="dt-msg" style="font-size:.8rem;opacity:.85"></span></div>';
        box.innerHTML = h;
        document.getElementById('dt-save').onclick = () => {
            const xp = {}; Object.keys(TRAIN).forEach((k) => { const v = Math.round(Number(document.getElementById('dt-' + k).value)); xp[k] = Number.isFinite(v) && v >= 0 ? Math.min(100000, v) : TRAIN_DEF_XP; });
            const sc = Math.round(Number(document.getElementById('dt-secs').value)); m.trainXp = xp; m.trainSecs = Number.isFinite(sc) && sc >= 2 ? Math.min(120, sc) : TRAIN_DEF_SECS;
            try { saveDataLogic(false, true); } catch (e) { } const ms = document.getElementById('dt-msg'); if (ms) ms.textContent = 'Salvo ✔';
        };
    }
    async function setGuests(list) {
        try {
            const r = await api('/house', { a: 'guests', list });
            if (r && r.ok) { houseData().guests = r.guests; try { saveDataLogic(); } catch (e) { } const asked = list.length, got = r.guests.length; if (got < asked) setActionText('Alguns nomes não existem e foram ignorados.', '#f1c40f'); }
            else setActionText((r && r.error) || 'Não foi possível salvar os convidados.', '#e74c3c');
        } catch (e) { setActionText('Sem conexão. Tente novamente em instantes.', '#e74c3c'); }
        renderPanel();
    }
    function editDoor(o) {
        if (o.adv) return; if (o.gb) { if (window.GuildBase) GuildBase.editDoor(o); return; }   // Dev: define/troca o dono de uma porta de casa (salva ao digitar, ao teclar Enter ou ao clicar em Salvar)
        const cur = esc(o.owner || ''), mapId = currentMap, live = () => { const m = gameMaps[mapId], n = m && (m.entities || []).find((e) => e && e.type === 'house_door' && e.id === o.id); return (o = n || o); };   // o mundo pode ser recarregado com a janela aberta: edita sempre a porta que está valendo
        openModal('<h3 style="margin-top:0">Porta de Casa</h3><p style="font-size:.8rem;opacity:.85;margin:0 0 6px">Informe o nome do usuário que mora aqui (o mesmo do login; maiúsculas não importam). Só o dono decora e convida.</p><label>Dono (nome do usuário):</label><input type="text" id="hd-owner" class="dev-input" maxlength="40" value="' + cur + '" style="margin-bottom:8px"><div id="hd-msg" style="font-size:.75rem;min-height:1em;color:#f1c40f"></div><div style="text-align:right"><button class="dev-btn" id="hd-ok" style="background:#2a5a3a;color:#fff;border-radius:6px;padding:4px 14px">Salvar</button></div>');
        const inp = $('hd-owner'), ok = $('hd-ok'), msg = $('hd-msg');
        const apply = () => { live(); o.owner = (inp.value || '').trim().slice(0, 40); o.name = o.owner ? 'Casa de ' + o.owner : 'Casa'; try { saveDataLogic(false, true); } catch (e) { } if (msg) msg.textContent = o.owner ? 'Dono: ' + o.owner : ''; };
        // ao fechar, confere o nome no servidor: a plaquinha fica com o nick escrito como o jogador criou, e um nome que não existe é avisado
        const done = async () => {
            apply(); closeModal(); const typed = o.owner; if (!typed) return; let r = null; try { r = await api('/house', { a: 'enter', owner: typed }); } catch (e) { }
            if (!r || live().owner !== typed) return; if (r.ok && r.owner && r.owner !== typed) { o.owner = r.owner; o.name = 'Casa de ' + r.owner; try { saveDataLogic(false, true); } catch (e) { } } else if (!r.ok && /^Não existe/.test(r.error || '')) setActionText(r.error, '#e74c3c');
        };
        inp.addEventListener('input', apply); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); });
        ok.onclick = done; setTimeout(() => { try { inp.focus(); } catch (e) { } }, 50);
    }
    /* quem recarrega ou reabre o jogo dentro da casa de outro volta para ela, e não para uma sala com os próprios móveis. Sem convite, sai para a rua */
    const hasDoor = (u) => { u = String(u).toLowerCase(); return Object.keys(gameMaps).some((k) => (gameMaps[k].entities || []).some((o) => o && o.type === 'house_door' && String(o.owner || '').trim().toLowerCase() === u)); };
    function toStreet(msg) { const e = player.house && player.house.exit; hctx = null; if (e && gameMaps[e.m]) switchMap(e.m, e.x, e.y); else switchMap('lumbridge', 1000, 800); if (msg) setActionText(msg, '#e74c3c'); }
    async function resumeVisit() {
        let owner = player.house.at; if (!owner) { let v = ''; try { v = sessionStorage.getItem('ms_casa') || ''; } catch (e) { } if (v.indexOf(me() + '|') === 0) owner = v.slice(me().length + 1); }   // ms_casa: visitas começadas antes de o dono ir no save
        if (!owner && !hasDoor(me())) { setTimeout(() => { if (currentMap === 'casa') toStreet(); }, 0); return; }   // save antigo de uma visita: quem não tem casa ficaria sozinho numa sala vazia
        if (!owner || owner === me()) { ensureChest(); return; } hctx = { owner, items: [] }; refreshHouse(); let r = null;
        try { r = await api('/house', { a: 'enter', owner }); } catch (e) { } if (currentMap !== 'casa' || !hctx || hctx.owner !== owner) return;
        if (r && r.ok) { hctx = { owner: r.owner, items: r.items || [] }; refreshHouse(); return; }
        if (r && r.error && r._status === 200) toStreet(r.error);   // só quando o servidor recusa a visita; falha de rede ou excesso de pedidos tenta de novo no próximo ciclo
    }
    async function enterHouse(door) {
        if (!gameMaps.casa) { setActionText('Esta casa ainda não está pronta. Tente novamente mais tarde.', '#e74c3c'); return; }
        if (!door || !door.owner) { setActionText('Esta casa ainda não tem morador.', '#f1c40f'); return; }
        let r;
        try { r = await api('/house', { a: 'enter', owner: door.owner }); } catch (e) { r = null; }
        if (!r || !r.ok) { setActionText((r && r.error) || 'Não foi possível entrar agora.', '#e74c3c'); return; }
        hctx = { owner: r.owner, items: r.items || [] };
        if (r.owner !== me() && !hctx.items.length) setTimeout(() => { try { setActionText('A casa de ' + r.owner + ' ainda não tem móveis.', '#f1c40f'); } catch (e) { } }, 1200);
        if (r.owner === me()) { const h = houseData(); if (r.guests) h.guests = r.guests; }
        const exit = { m: currentMap, x: door.x + Math.round((door.w || 60) / 2) - 12, y: door.y + (door.h || 80) + 26 };
        houseData().exit = exit; houseData().at = r.owner;   // vão no save: quem recarrega ou reabre o jogo dentro da casa continua nela e sai no lugar certo
        refreshHouse();
        const m = gameMaps.casa; switchMap('casa', Math.round((m.width || 900) / 2) - 12, (m.height || 640) - 150);
        setActionText(r.owner === me() ? 'Casa, doce casa. Use o botão Decorar.' : 'Casa de ' + r.owner, '#2ecc71');
        if (r.owner === me()) ensureChest();
    }
    function useFurniture(t) {
        if (t.fk === 'bed') {
            player.stats.hp = player.stats.maxHp; player.stats.mp = player.stats.maxMp;
            setActionText('Você descansou. Vida e mana restauradas.', '#2ecc71'); try { addFloatingText && addFloatingText(player.x, player.y - 30, 'Descansado', '#7aa8ff'); updateUI(); } catch (e) { }
            return true;
        }
        if (t.fk === 'chest') { if (isMine()) Bank.open('chest'); else setActionText('Só o dono da casa abre este baú.', '#e74c3c'); return true; }
        if (TRAIN[t.fk]) return startTrain(t);
        if (t.fk === 'trophy_dragon' || t.fk === 'trophy_lich') { setActionText('Um troféu conquistado com suor e coragem.', '#e0b84a'); return true; }
        if (t.fk === 'shelf') { const p = beastProgress(); setActionText('Bestiário: ' + p.seen + '/' + p.total + ' criaturas descobertas.', '#e0b84a'); return true; }
        return true;
    }

    /* ============================ MAPAS NOVOS ============================ */
    function paint(id, color, x, y, w, h) { return { id, type: 'paint', name: 'Chão', color, x, y, w, h, active: true }; }
    function buildHouseShell() {
        return { id: 'casa', name: 'Casa do Aventureiro', catalogV: 2, isHome: true, width: 900, height: 640, color: '#2a1d12', gridX: null, gridY: null, spawn: { x: 438, y: 490 }, entities: [
            paint('c5_floor', '#8a6236', 60, 60, 780, 500), paint('c5_edge_t', '#5a3d1e', 40, 40, 820, 20), paint('c5_edge_b', '#5a3d1e', 40, 560, 820, 20), paint('c5_edge_l', '#5a3d1e', 40, 40, 20, 540), paint('c5_edge_r', '#5a3d1e', 840, 40, 20, 540),
            { id: 'c5_exit', type: 'portal', name: 'Sair da casa', x: 420, y: 560, w: 60, h: 60, active: true, destMap: 'lumbridge', destX: 1000, destY: 800 }
        ] };
    }
    function buildCatacombs() {
        const E = []; let n = 0; const id = () => 'c5_' + (n++);
        const CD = (window.CATALOG && CATALOG.DECOR) || {}; const DS = window.SCALE_DECOR || 1.3;
        const D = (kind, x, y) => ({ id: id(), type: 'decor', kind, name: CD[kind] ? CD[kind].name : kind, x, y, w: Math.round((CD[kind] ? CD[kind].w : 30) * DS), h: Math.round((CD[kind] ? CD[kind].h : 30) * DS), active: true });
        const mob = (key, x, y) => { const d = npcDB[key] || CREATURES[key]; return { id: id(), type: 'enemy', dbKey: key, name: d.name, x, y, w: d.w || 30, h: d.h || 30, hp: d.hp, maxHp: d.hp, attackCooldown: 0, active: true }; };
        const W = 1600, H = 1200;
        // salões e corredores
        E.push(paint('c5_hall0', '#34343f', 500, 860, 600, 260), paint('c5_cor0', '#2c2c36', 740, 560, 120, 320), paint('c5_hall1', '#34343f', 460, 460, 680, 180),
            paint('c5_west', '#30303a', 120, 460, 360, 340), paint('c5_east', '#30303a', 1120, 460, 360, 340), paint('c5_corW', '#2c2c36', 300, 800, 220, 100), paint('c5_corE', '#2c2c36', 1080, 800, 220, 100),
            paint('c5_cor1', '#2c2c36', 740, 300, 120, 180), paint('c5_boss', '#3c2f4c', 460, 60, 680, 260), paint('c5_altar', '#241a33', 690, 100, 220, 90));
        // paredes/decoração
        [[500, 870], [1040, 870], [500, 1080], [1040, 1080], [480, 470], [1080, 470], [480, 590], [1080, 590]].forEach((p) => E.push(D('gravestone', p[0], p[1])));
        [[200, 480], [360, 700], [1240, 480], [1360, 700], [640, 900], [940, 900]].forEach((p) => E.push(D('bones', p[0], p[1])));
        [[130, 470], [430, 470], [1130, 470], [1430, 470], [470, 70], [1080, 70], [700, 1090], [880, 1090]].forEach((p) => E.push(D('crystal', p[0], p[1])));
        [[520, 80], [1030, 80], [670, 290], [900, 290]].forEach((p) => E.push(D('statue', p[0], p[1])));
        [[470, 60], [1090, 60], [650, 60], [930, 60]].forEach((p) => E.push(D('banner', p[0], p[1])));
        // criaturas
        E.push(mob('skeleton_base', 560, 950), mob('skeleton_base', 980, 950), mob('bat_base', 700, 1000), mob('bat_base', 850, 900),
            mob('skeleton_knight', 640, 520), mob('skeleton_knight', 900, 520), mob('ghost_base', 200, 560), mob('ghost_base', 330, 690), mob('skeleton_knight', 250, 620),
            mob('ghost_base', 1300, 560), mob('ghost_base', 1200, 690), mob('darkmage_base', 1330, 620), mob('skeleton_knight', 1240, 560), mob('skeleton_knight', 780, 250),
            mob('skeleton_knight', 560, 200), mob('skeleton_knight', 1000, 200), mob('lich_boss', 740, 110));
        E.push({ id: 'c5_gi0', type: 'ground_item', item: 'Coins', qty: 120, x: 180, y: 700, w: 20, h: 20, life: 999999, active: true }, { id: 'c5_gi1', type: 'ground_item', item: 'Health Potion', qty: 2, x: 1420, y: 700, w: 20, h: 20, life: 999999, active: true });
        E.push({ id: 'c5_exit', type: 'portal', name: 'Saída das Catacumbas', x: 770, y: 1110, w: 60, h: 60, active: true, destMap: 'covil', destX: 1500, destY: 900 });
        return { id: 'catacumbas', name: 'Catacumbas Esquecidas', catalogV: 2, width: W, height: H, color: '#1a1a22', gridX: null, gridY: null, spawn: { x: 780, y: 1040 }, entities: E };
    }
    function findSpot(m, x, y, w, h) {
        const solid = (m.entities || []).filter((o) => o && o.active !== false && !(window.Content && Content.NONSOLID || []).includes(o.type) && o.type !== 'paint' && o.type !== 'portal');
        const free = (px, py) => px > 40 && py > 40 && px + w < (m.width || 800) - 40 && py + h < (m.height || 600) - 40 && !solid.some((o) => { const ow = o.w || 30, oh = o.h || 30; return px - 8 < o.x + ow && px + w + 8 > o.x && py - 8 < o.y + oh && py + h + 8 > o.y; });
        if (free(x, y)) return { x, y };
        for (let r = 24; r < 600; r += 24) for (let a = 0; a < 20; a++) { const px = Math.round(x + Math.cos(a / 20 * 6.283) * r), py = Math.round(y + Math.sin(a / 20 * 6.283) * r); if (free(px, py)) return { x: px, y: py }; }
        return null;
    }
    // só o admin cria mapas novos (o servidor só passa a conhecê-los quando o admin salva o mundo)
    function placeInWorld(maps) {
        if (!maps || typeof maps !== 'object') return;
        try { if (userRole !== 'admin') return; } catch (e) { return; }
        const lb = maps.lumbridge; if (!lb) return;
        if (!maps.casa) { maps.casa = buildHouseShell(); if (window.Content && Content.mark) Content.mark(); }
        if (!maps.catacumbas && npcDB.lich_boss) { maps.catacumbas = buildCatacombs(); if (window.Content && Content.mark) Content.mark(); }
        if (fixedMk(lb, 'housedoor_rm') && lb.entities) lb.entities = lb.entities.filter((o) => !(o && o.id === 'c5_door'));   // a casa agora é colocada pelo Dev, com dono
        const cv = maps.covil;
        if (cv && maps.catacumbas && fixedMk(cv, 'cataportal')) {
            const p = findSpot(cv, 1560, 880, 60, 60);
            if (p) { (cv.entities = cv.entities || []).push({ id: 'c5_cata_in', type: 'portal', name: 'Entrada das Catacumbas', x: p.x, y: p.y, w: 60, h: 60, active: true, destMap: 'catacumbas', destX: 780, destY: 1040 }); const ex = maps.catacumbas.entities.find((o) => o.id === 'c5_exit'); if (ex) { ex.destX = p.x; ex.destY = p.y + 90; } }
            else delete cv.c5.cataportal;
        }
        try { if (window.Fendas) window.Fendas.place(maps); } catch (e) { console.error(e); }
        try { if (window.Maps2) window.Maps2.place(maps); } catch (e) { console.error(e); }   // maps2.js: 26 mapas novos + portais
        try { if (window.Edges) window.Edges.migrate(maps); } catch (e) { console.error(e); }   // edges.js: bordas naturais, entradas de masmorra e tochas (idempotente)
    }
    function merge() {
        Object.keys(ITEMS).forEach((k) => { if (!itemDB[k]) itemDB[k] = Object.assign({}, ITEMS[k]); });
        Object.keys(CREATURES).forEach((k) => { const cur = npcDB[k]; if (!cur || !cur.species) npcDB[k] = Object.assign({}, CREATURES[k]); });
        try { if (currentMap === 'casa') refreshHouse(); } catch (e) {}
    }

    /* ============================ DESENHO ============================ */
    const drawRoom = (ctx, o, T) => HouseRoom.drawRoom(ctx, o, T || 0);   // sala e móveis com volume: houseroom.js
    function drawEntity(ctx, o, T) {
        const x = o.x, y = o.y, w = o.w || 40, h = o.h || 40, t = o.type;
        ctx.lineWidth = 2; ctx.strokeStyle = '#1c120a';
        if (t === 'house_door') {
            // porta invisível sobre a porta do prédio: com dono, mostra a plaquinha pendurada com o nick (housesign.js); sem dono, só o aviso de perto ou no modo Dev
            if (window.HouseSign) HouseSign.draw(ctx, o, T);
            let dev = false; try { dev = !!isDevBuildMode; } catch (e) {}
            const near = Math.hypot(player.x - (x + w / 2), player.y - (y + h / 2)) < 90;
            if (dev) { ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = '#f1c40f'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h); ctx.restore(); }
            if (!o.owner && !o.adv && !o.gk && !o.vago && (dev || near)) {
                const txt = o.gb ? 'Base sem guilda' : '\u{1F3E0} Porta sem dono';
                ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; const tw = ctx.measureText(txt).width + 12;
                ctx.fillStyle = 'rgba(20,12,6,.78)'; ctx.fillRect(x + w / 2 - tw / 2, y - 22, tw, 16);
                ctx.fillStyle = '#f1c40f'; ctx.fillText(txt, x + w / 2, y - 10); ctx.textAlign = 'left';
            }
            return;
        }
    }

    /* ============================ LIGAÇÕES COM O JOGO ============================ */
    function tryInteractHook(t) {
        if (!t || t.active === false) return false;
        if (t.type === 'house_door') { enterHouse(t); return true; }
        if (t.type === 'furniture') return useFurniture(t);
        return false;
    }
    let btn = null;
    function tickBtn() {
        if (!btn) {
            btn = document.createElement('button'); btn.id = 'house-btn'; btn.textContent = 'Decorar casa'; btn.className = 'dev-btn';
            btn.style.cssText = 'position:absolute;left:50%;top:54px;transform:translateX(-50%);z-index:60;display:none;padding:6px 14px;font-weight:700;background:linear-gradient(#5a3d1e,#3a2410);color:#f0e2bd;border:2px solid #c9a24a;border-radius:8px;cursor:pointer';
            btn.onclick = openDecor; (document.getElementById('game-container') || document.body).appendChild(btn);
        }
        btn.style.display = (typeof currentMap !== 'undefined' && currentMap === 'casa' && isMine()) ? '' : 'none';
    }
    function onLogin() { if (!player.house) player.house = { items: [] }; if (!player.bestiary) player.bestiary = {}; merge(); try { if (player.currentMap === 'casa') { hctx = { owner: me(), items: [] }; refreshHouse(); resumeVisit(); } } catch (e) {} }
    function wire() {
        const oi = window.tryInteract; if (typeof oi === 'function') window.tryInteract = function (t) { if (tryInteractHook(t)) { player.actionAnim = 15; return; } return oi.apply(this, arguments); };
        const od = window.applyDamage; if (typeof od === 'function') window.applyDamage = function (t, dmg, s) { const was = t && t.type === 'enemy' && t.active !== false && t.hp > 0; const r = od.apply(this, arguments); try { if (was && t.hp <= 0) record(t.dbKey); } catch (e) {} return r; };
        setInterval(tickBtn, 400); setInterval(trainTick, 250); setInterval(ensureDevTab, 2000);
        // visita: reconstrói a sala se o mundo foi recarregado por baixo (sem sala/móveis) e acompanha mudanças do dono em tempo real
        setInterval(() => { try { if (currentMap !== 'casa') return; const m = gameMaps.casa; if (m && !(m.entities || []).some((o) => o && o.room)) refreshHouse(); } catch (e) { } }, 1200);
        setInterval(async () => {
            try {
                if (currentMap !== 'casa' || !hctx || hctx.owner === me() || ed.on) return;
                const r = await api('/house', { a: 'enter', owner: hctx.owner }); if (!r || !r.ok || !Array.isArray(r.items) || currentMap !== 'casa' || !hctx || hctx.owner === me()) return;
                if (JSON.stringify(r.items) !== JSON.stringify(hctx.items)) { hctx.items = r.items; refreshHouse(); }
            } catch (e) { }
        }, 7000);
    }
    window.addEventListener('load', wire);
    window.World2 = { trainInfo, trainAgain, roomReady, decorOpen: () => ed.on, dropHeld: () => { if (ed.held) cancelHeld(); }, hasDoor, houseKey: () => (hctx && hctx.owner ? 'casa_' + String(hctx.owner).toLowerCase().replace(/[^\w\-]/g, '_').slice(0, 34) : null), ITEMS, CREATURES, FURN, HOUSE_MAX, record, kills, beastList, beastProgress, placeInWorld, merge, drawEntity, enterHouse, editDoor, openDecor, buy, refreshHouse, fpOf, canPlace, drawOverlay, onLogin, TRAIN, trainPose, trainState, remotePose, hit, furnEntity, drawRoom, inRoom: (x, y) => x > 70 && x < 830 && y > 160 && y < 552, training: () => !!(tr && tr.on), buildCatacombs, buildHouseShell };
})();
