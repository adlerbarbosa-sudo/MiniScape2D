/* ============================================================
   MiniScape 2D - BICHOS NOVOS NOS MAPAS QUE JÁ EXISTIAM
   Raposa, urso, caranguejo, crocodilo, vespa, planta carnívora e minotauro. Nível e camada ficam em balance.js (MOBS); o desenho,
   em mobkinds.js. A espécie daqui diz como o bicho se mexe (voa, nada) e como ele aparece no modo Clássico.
   Entram uma vez por mapa (marca m.nm1), no login do admin e depois de tudo (pacotes, cidades, biomas, retoques), em lugar livre,
   alcançável a pé e longe das portas. Bicho apagado depois no Dev não volta; mapa editado (m.ed) ou que veio de cópia fica como está.
   ============================================================ */
(function (root) {
    'use strict';
    const VER = 1;
    // chave, nome, espécie, comportamento, w, h, visão, velocidade, cor 1, cor 2, drops, descrição, bioma, extras
    const ROWS = [
        ['raposa_vermelha', 'Raposa', 'wolf', 'skittish', 36, 26, 90, 1.5, '#d8682a', '#f6ecdc', 'Raw Meat,0.7,1|Bones,0.4,1', 'Só chega perto quando você olha para o outro lado.', 'Campos e florestas'],
        ['urso_pardo', 'Urso Pardo', 'boar', 'neutral', 60, 44, 100, 0.95, '#6a4428', '#c89a6a', 'Raw Meat,1,3|Bones,0.8,2|Healing Herb,0.15,1', 'Não quer briga. Quer mel, peixe e sossego, nessa ordem.', 'Florestas'],
        ['caranguejo_gigante', 'Caranguejo Gigante', 'spider', 'neutral', 50, 30, 90, 0.9, '#d8502a', '#f6d8a8', 'Raw Fish,0.8,2|Coins,0.6,35|Water Rune,0.4,4', 'A casca já quebrou muita espada de bronze.', 'Litoral', { aquatic: true }],
        ['crocodilo', 'Crocodilo', 'snake', 'aggressive', 80, 30, 120, 1.0, '#5a7a3a', '#d8cc90', 'Raw Meat,1,2|Bones,0.8,1|Leather Body,0.05,1|Coins,0.4,50', 'Parece um tronco. Não é um tronco.', 'Pântanos e mangues'],
        ['vespa_gigante', 'Vespa Gigante', 'bat', 'aggressive', 38, 34, 130, 1.5, '#4a3018', '#f0b82a', 'Mana Blossom,0.2,1|Healing Herb,0.3,1|Coins,0.4,45', 'Dá para ouvir antes de ver. Aí já é tarde.', 'Matas fechadas'],
        ['planta_carnivora', 'Planta Carnívora', 'spider', 'aggressive', 56, 50, 85, 0.4, '#4a8a3a', '#c8325a', 'Healing Herb,0.7,2|Herb Seed,0.3,2|Mana Seed,0.1,1|Coins,0.5,60', 'Cheira a fruta madura. Arrasta as raízes atrás de quem chega perto.', 'Selva de Jade'],
        ['minotauro', 'Minotauro', 'orc', 'aggressive', 66, 72, 130, 1.05, '#7a4a2c', '#c89a78', 'Cowhide,0.8,2|Bones,1,2|Coins,1,180|Steel Bar,0.3,1|Greater Health Potion,0.1,1', 'Guarda os corredores que ninguém mais lembra como percorrer.', 'Ruínas e minas antigas']
    ];
    const CREATURES = {};
    ROWS.forEach((r) => { CREATURES[r[0]] = Object.assign({ name: r[1], group: r[0] === 'minotauro' ? 'monstro' : 'fera', species: r[2], behavior: r[3], w: r[4], h: r[5], range: r[6], speed: r[7], hp: 50, maxHit: r[3] === 'skittish' ? 0 : 5, xp: 10, c1: r[8], c2: r[9], lootStr: r[10], dialog: '', shopStr: '', desc: r[11], biome: r[12] }, r[13]); });
    try { if (root.Balance) root.Balance.applyNpcDB(CREATURES); } catch (e) { }

    // mapa -> bichos e quantos
    const WHERE = {
        campos: { raposa_vermelha: 2 }, estrada_rei: { raposa_vermelha: 1 }, floresta: { raposa_vermelha: 2, urso_pardo: 2 }, trilha_elfica: { urso_pardo: 1 }, silvaluz: { raposa_vermelha: 2, urso_pardo: 2 }, trilha_serra: { urso_pardo: 1 },
        praia_naufragios: { caranguejo_gigante: 4 }, falesias: { caranguejo_gigante: 3, raposa_vermelha: 2 }, baia_piratas: { caranguejo_gigante: 3 },
        pantano: { crocodilo: 3 }, mangue: { crocodilo: 4, planta_carnivora: 1 }, selva_jade: { vespa_gigante: 3, planta_carnivora: 4, crocodilo: 1 }, clareira_fadas: { vespa_gigante: 3, raposa_vermelha: 2 },
        ruinas: { minotauro: 2 }, mina_abandonada: { minotauro: 1 }
    };
    const SHORE = { crocodilo: 1, caranguejo_gigante: 1 };   // preferem a beira da água

    function merge() {
        if (typeof npcDB === 'undefined' || !npcDB) return;
        Object.keys(CREATURES).forEach((k) => { const cur = npcDB[k]; if (!cur || !cur.species) npcDB[k] = Object.assign({}, CREATURES[k]); });
    }
    merge();
    const W2 = root.World2; if (W2 && W2.merge && !W2.merge._newmobs) { const om = W2.merge; W2.merge = function () { const r = om.apply(this, arguments); merge(); return r; }; Object.assign(W2.merge, om, { _newmobs: true }); }

    /* sorteio sempre igual para o mesmo mapa */
    function rng(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }

    /* chão alcançável a pé a partir das portas, saídas e do ponto de chegada do mapa */
    function reach(m) {
        const W = m.width || 800, H = m.height || 600, g = pfBlockedFn(m.entities, W, H), seen = new Uint8Array(g.cols * g.rows), q = [], C = PF_CELL;
        const add = (cx, cy) => { if (cx < 0 || cy < 0 || cx >= g.cols || cy >= g.rows) return; const i = cy * g.cols + cx; if (!seen[i] && !g.grid[i]) { seen[i] = 1; q.push(i); } };
        const near = (x, y) => { const cx = Math.floor(x / C), cy = Math.floor(y / C); for (let r = 0; r < 6 && !q.length; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) add(cx + a, cy + b); };
        if (m.spawn) near(m.spawn.x, m.spawn.y);
        for (const o of m.entities) { if (q.length) break; if (o && o.active && o.type === 'portal') near(o.x + (o.w || 60) / 2, o.y + (o.h || 60) + 24); }
        if (!q.length) near(W / 2, H / 2);
        for (let k = 0; k < q.length; k++) { const x = q[k] % g.cols, y = (q[k] / g.cols) | 0; add(x + 1, y); add(x - 1, y); add(x, y + 1); add(x, y - 1); }
        return { at: (x, y) => { const cx = Math.floor(x / C), cy = Math.floor(y / C); return cx >= 0 && cy >= 0 && cx < g.cols && cy < g.rows && seen[cy * g.cols + cx] === 1; }, seen, g };
    }
    const KEEP = { portal: 230, npc: 190, bank: 190, house_door: 170, fishing_spot: 70, farm_plot: 120, ground_item: 40 };   // distância mínima de cada coisa
    function fill(id, m) {
        const R = rng(id), can = reach(m), W = m.width, H = m.height, out = [];
        const busy = m.entities.filter((o) => o && o.active !== false && (KEEP[o.type] || o.type === 'enemy')).map((o) => [o.x + (o.w || 30) / 2, o.y + (o.h || 30) / 2, o.type === 'enemy' ? 95 : KEEP[o.type]]);
        const wet = (x, y) => Art.isWater(m, x, y);
        const free = (x, y, d) => {   // x, y = pé do bicho
            for (const dx of [-d.w / 2 - 6, 0, d.w / 2 + 6]) for (const dy of [-22, 0, 10]) if (!can.at(x + dx, y + dy)) return false;
            return !wet(x, y) && busy.every((b) => Math.hypot(b[0] - x, b[1] - y) > b[2]);
        };
        const shore = (x, y) => { for (let a = 0; a < 12; a++) for (const r of [60, 110]) if (wet(x + Math.cos(a * 0.5236) * r, y + Math.sin(a * 0.5236) * r)) return true; return false; };
        Object.keys(WHERE[id]).forEach((key) => {
            const d = npcDB[key] || CREATURES[key];
            for (let i = 0; i < WHERE[id][key]; i++) for (let t = 0; t < 900; t++) {
                const x = Math.round(130 + R() * (W - 260)), y = Math.round(150 + R() * (H - 280)); if (!free(x, y, d) || (SHORE[key] && t < 600 && !shore(x, y))) continue;
                busy.push([x, y, 170]); out.push({ id: 'nm1_' + id + '_' + key + '_' + i, type: 'enemy', dbKey: key, name: d.name, x: Math.round(x - d.w / 2), y: Math.round(y - d.h), w: d.w, h: d.h, hp: d.hp, maxHp: d.hp, attackCooldown: 0, active: true }); break;
            }
        });
        return out;
    }
    const pending = (maps) => Object.keys(WHERE).filter((id) => maps[id] && Array.isArray(maps[id].entities) && !(maps[id].nm1 >= VER));
    function apply(maps) {
        return pending(maps).map((id) => {
            const m = maps[id]; let add = [];
            if (!m.ed && !m.c9x && !m.c10x) try { add = fill(id, m); } catch (e) { console.error('[bichos] ' + id, e); add = []; }
            m.entities.push(...add); m.nm1 = VER; return { id, n: add.length };
        });
    }
    let running = false;
    async function run() {
        if (running || typeof userRole === 'undefined' || userRole !== 'admin' || typeof gameMaps === 'undefined') return null; running = true;
        try {
            const ids = pending(gameMaps); if (!ids.length) return []; const snap = {}; ids.forEach((id) => { snap[id] = JSON.stringify(gameMaps[id]); });
            merge(); const done = apply(gameMaps); let ok = false; try { ok = await saveDataLogic(true, true); } catch (e) { }
            if (ok !== true) { ids.forEach((id) => { gameMaps[id] = JSON.parse(snap[id]); }); console.warn('[bichos] o servidor não aceitou; os mapas ficaram como estavam'); return null; }
            try { buildDevEntityList(); updateUI(); } catch (e) { } return done;
        } finally { running = false; }
    }
    const PA = root.PackAuto; if (PA && PA.run && !PA.run._newmobs) { const op = PA.run; PA.run = async function () {
        root._worldHold = (root._worldHold || 0) + 1;
        try { return await op.apply(this, arguments); } finally { try { await run(); } catch (e) { console.error('[bichos]', e); } finally { root._worldHold--; } }
    }; Object.assign(PA.run, op, { _newmobs: true }); }
    root.NewMobs = { VER, CREATURES, WHERE, pending, apply, run, reach };
})(window);
