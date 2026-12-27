/* ============================================================
   MiniScape 2D - PIXEL ART: mobs de duas pernas com cara própria
   Bandidos, piratas, cavaleiros, mortos-vivos, múmias, espantalho, lobisomem, minotauro, yeti, rainhas e bruxas.
   Todos usam o esqueleto animado de pixelhum.js (buildMob); aqui só mudam roupa, rosto, arma, jeito de andar e as
   peças extras (over). Quem usa o quê fica em mobkinds.js.
     add(nome, largura, jeito de andar, st => opções, { over, big, alpha })
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX || !PX.Mob || !PX.Hum || !PX.Hum.GAIT) return;
    const M = PX.M, G = PX.Hum.GAIT, SP = PX.Mob.SP, mix = PX.mix, rnd = Math.round;
    const gaitOf = (name, base, o) => { G[name] = Object.assign({}, G[base], o); };
    gaitOf('man', 'skeleton', { low: 0.3, lean: 0.8, arm: 2, bob: 0.6 });
    gaitOf('thief', 'goblin', { legN: 7, low: 1, lean: 1.8, bow: 0 });
    gaitOf('dwarf', 'orc', { legN: 4, low: 0, lean: 0.8, S: 5, Sr: 7.5, sway: 1.4 });
    gaitOf('undead', 'skeleton', { low: 1, lean: 2.4, hd: [1.4, 1], S: 5, Sr: 7, sway: 1.8, arm: 0.6, hand: [4.4, 1.6], atk: 'stab' });
    gaitOf('beastman', 'orc', { low: 1.6, lean: 3, hd: [1.8, 0.6], S: 8.5, Sr: 12, arm: 3, hand: [2.6, 5], atk: 'stab' });
    gaitOf('ape', 'troll', { atk: 'smash', hand: [2.8, 5.6] });
    gaitOf('lady', 'darkmage', { sway: 0.8 });

    const EYE = '#1a1424';
    function add(name, w, gait, opt, x) {
        x = x || {};
        SP[name] = {
            hum: true, w, cyc: PX.Hum.cycOf(gait), big: x.big, alpha: x.alpha, draw(st) {
                const o = Object.assign({ sex: 'm', race: 'human', hairStyle: 0, hair: '#3a2618', skin: '#dba878', shirt: st.c1, pants: '#4a3a2c' }, opt(st), { view: st.view, gait, oid: name, br: st.br | 0, mob: { w: st.w, run: st.run, act: st.act } });
                if (x.over) o.over = (k) => x.over(k, st); return PX.Hum.frameCanvas(o);
            }
        };
    }
    const side = (k) => k.view === 'side', back = (k) => k.view === 'back', bite = (k) => k.act >= 4 && k.act <= 7;
    const px = (k, list, ox, oy) => list.forEach((q) => k.B.set(ox + q[0], oy + q[1], q[2]));

    /* ---------------- acessórios ---------------- */
    function bandana(k, c) { const R = PX.ramp(c), x = k.xh, y = k.yh; k.B.rect(x + 1, y - 1, 6, 1, R[3]); k.B.rect(x, y, 8, 2, R[2]); k.B.rect(x, y + 2, 8, 1, R[1]); if (side(k)) { k.B.rect(x - 2, y + 2, 2, 1, R[2]); k.B.rect(x - 3, y + 3, 2, 2, R[1]); } else if (back(k)) { k.B.rect(x + 3, y + 3, 2, 3, R[1]); k.B.set(x + 2, y + 5, R[2]); k.B.set(x + 5, y + 5, R[2]); } else { k.B.set(x + 2, y + 1, '#ffffff'); k.B.set(x + 5, y + 1, '#ffffff'); } }
    function scarf(k, c) { const R = PX.ramp(c), x = k.xh, y = k.yh; if (back(k)) { k.B.rect(x, y + 6, 8, 2, R[1]); k.B.rect(x + 3, y + 8, 2, 3, R[2]); return; } if (side(k)) { k.B.rect(x + 3, y + 5, 5, 2, R[2]); k.B.rect(x + 2, y + 7, 5, 2, R[1]); k.B.rect(x + 3, y + 5, 5, 1, R[3]); } else { k.B.rect(x, y + 5, 8, 2, R[2]); k.B.rect(x, y + 5, 8, 1, R[3]); k.B.rect(x + 1, y + 7, 6, 2, R[1]); } }
    function turban(k, c, gem) { const R = PX.ramp(c), x = k.xh, y = k.yh; k.B.rect(x + 1, y - 3, 6, 1, R[3]); k.B.rect(x, y - 2, 8, 2, R[3]); k.B.rect(x - 1, y, 10, 2, R[2]); k.B.rect(x, y + 2, 8, 1, R[1]); k.B.line(x, y + 1, x + 6, y - 2, R[1]); if (!back(k)) k.B.rect(x + (side(k) ? 6 : 3), y, 2, 2, gem || '#e0503a'); if (side(k)) k.B.rect(x - 1, y + 2, 2, 6, R[1]); if (back(k)) k.B.rect(x + 2, y + 3, 4, 6, R[2]); }
    function tricorn(k, c, trim) { const R = PX.ramp(c), x = k.xh, y = k.yh; k.B.rect(x, y - 4, 8, 3, R[2]); k.B.rect(x + 1, y - 5, 6, 1, R[3]); k.B.rect(x - 3, y - 1, 14, 2, R[2]); k.B.rect(x - 3, y - 1, 14, 1, trim); k.B.set(x - 4, y - 2, R[3]); k.B.set(x + 11, y - 2, R[3]); if (!back(k) && !side(k)) { k.B.rect(x + 3, y - 4, 2, 2, '#f3eee2'); k.B.set(x + 3, y - 2, '#f3eee2'); k.B.set(x + 4, y - 2, '#f3eee2'); } if (side(k)) { k.B.line(x, y - 3, x - 4, y - 6, '#e0503a'); k.B.line(x, y - 4, x - 3, y - 7, '#f08a6a'); } }
    const patch = (k) => { if (back(k)) return; if (side(k)) { k.B.rect(k.xh + 4, k.yh + 4, 3, 2, EYE); k.B.line(k.xh, k.yh + 4, k.xh + 4, k.yh + 4, EYE); } else { k.B.rect(k.xh + 4, k.yh + 4, 3, 2, EYE); k.B.line(k.xh, k.yh + 2, k.xh + 5, k.yh + 4, EYE); } };
    function crown(k, c, gem, tall) { const R = PX.ramp(c), x = k.xh, y = k.yh, h = tall || 3; k.B.rect(x, y - 1, 8, 2, R[2]); k.B.rect(x, y, 8, 1, R[1]); for (let i = 0; i < 8; i += side(k) ? 3 : 2) k.B.line(x + i + (i > 5 && !side(k) ? 1 : 0), y - 2, x + i + (i > 5 && !side(k) ? 1 : 0), y - h + (i === 0 || i > 5 ? 1 : 0), R[3]); if (!back(k)) k.B.set(x + (side(k) ? 6 : 4), y - 1, gem); }
    function cape(k, c) { const R = PX.ramp(c), sw = k.W >= 0 ? Math.sin(k.W / 12 * Math.PI * 2) : 0, x = k.x, y = k.y, n = Math.min(14, 38 - rnd(y)); if (side(k)) for (let j = 0; j < n; j++) k.B.rect(rnd(x + 1 - j * 0.28 - (k.W >= 0 ? j * 0.15 : 0) + sw * j * 0.05), y + 9 + j, 4, 1, j > 11 ? R[0] : (j & 3) ? R[1] : R[2]); else for (let j = 0; j < n; j++) { const w = 10 + (j >> 2); k.B.rect(rnd(x + 4 - w / 2 + sw * j * 0.06), y + 9 + j, w, 1, j > 12 ? R[0] : back(k) ? R[2] : R[1]); if (back(k)) { k.B.set(rnd(x + 2 + sw * j * 0.06), y + 9 + j, R[1]); k.B.set(rnd(x + 6 + sw * j * 0.06), y + 9 + j, R[1]); k.B.set(rnd(x + 4 - w / 2 + sw * j * 0.06), y + 9 + j, R[3]); } } }
    function longHair(k, c) { const R = PX.ramp(c), x = k.xh, y = k.yh; if (back(k)) { for (let j = 0; j < 13; j++) k.B.rect(x - (j < 10 ? 1 : 0), y + j, j < 10 ? 10 : 8, 1, j & 3 ? R[2] : R[1]); for (let i = 1; i < 8; i += 2) k.B.line(x + i, y + 2, x + i, y + 12, R[1]); k.B.line(x + 2, y, x + 2, y + 5, R[3]); } else if (side(k)) { for (let j = 0; j < 12; j++) k.B.rect(x - 1 - (j > 5 ? 1 : 0), y + 2 + j, j < 4 ? 3 : 4, 1, R[2]); if (side(k)) { k.B.line(x, y + 4, x - 1, y + 12, R[1]); k.B.line(x - 1, y + 3, x - 2, y + 9, R[3]); } } else { for (let j = 0; j < 11; j++) { k.B.rect(x - 2, y + 2 + j, 2, 1, j & 3 ? R[2] : R[3]); k.B.rect(x + 8, y + 2 + j, 2, 1, R[1]); } } }
    function wraps(k, c) {   // faixas de múmia no corpo, no rosto e nas pernas
        const R = PX.ramp(c), d = mix(R[0], '#2a1a10', 0.2), x = k.x, y = k.y, xh = k.xh, yh = k.yh;
        if (k.when === 'body') { for (let i = 0; i < 4; i++) k.B.line(x + (side(k) ? 1 : 0), y + 9 + i * 2, x + (side(k) ? 6 : 7), y + 8 + i * 2 + (i & 1), i & 1 ? R[1] : d); if (!side(k)) for (let i = 0; i < 3; i++) { k.B.line(x + 1, y + 16 + i * 2, x + 3, y + 17 + i * 2, d); k.B.line(x + 4, y + 17 + i * 2, x + 6, y + 16 + i * 2, d); } }
        if (k.when === 'head') { const n = side(k) ? 7 : 7; for (let i = 0; i < 4; i++) k.B.line(xh, yh + 1 + i * 2, xh + n, yh + (i & 1 ? 2 : 0) + i * 2, i & 1 ? d : R[1]); if (!back(k)) { const g = PX.ramp(k.glow || '#ffd23a')[3]; if (side(k)) { k.B.rect(xh + 4, yh + 4, 4, 2, EYE); k.B.set(xh + 6, yh + 4, g); } else { k.B.rect(xh + 1, yh + 4, 6, 2, EYE); k.B.set(xh + 2, yh + 4, g); k.B.set(xh + 5, yh + 4, g); } } k.B.line(xh - 1, yh + 6, xh - 4, yh + 9 + (k.W >= 0 ? k.W >> 2 & 1 : 0), R[2]); }
    }
    const sockets = (k, g) => { if (back(k)) return; const x = k.xh, y = k.yh; (side(k) ? [5] : [1, 5]).forEach((q) => { k.B.rect(x + q, y + 4, 2, 2, EYE); k.B.set(x + q + (q === 1 ? 1 : 0), y + 4, g); }); k.B.rect(x + (side(k) ? 5 : 3), y + 6, side(k) ? 3 : 3, bite(k) ? 2 : 1, '#3a1018'); };
    const slit = (k, g) => { if (back(k)) return; if (side(k)) { k.B.rect(k.xh + 4, k.yh + 4, 4, 1, EYE); k.B.set(k.xh + 6, k.yh + 4, g); } else { k.B.rect(k.xh + 1, k.yh + 4, 6, 1, EYE); k.B.set(k.xh + 2, k.yh + 4, g); k.B.set(k.xh + 5, k.yh + 4, g); } };
    const horns = (k, c, big) => { const R = PX.ramp(c), x = k.xh, y = k.yh, h = big ? 5 : 3; if (side(k)) { k.B.line(x + 2, y - 1, x, y - h, R[2]); k.B.line(x + 3, y - 1, x + 1, y - h, R[3]); } else [-1, 1].forEach((m) => { const x0 = m < 0 ? x : x + 7; k.B.line(x0, y, x0 + m * 3, y - 1, R[2]); k.B.line(x0 + m * 3, y - 1, x0 + m * 3, y - h, R[3]); k.B.line(x0 + m * 2, y - 1, x0 + m * 2, y - 2, R[1]); }); };
    // cavaleiro: elmo fechado e tapado, couraça inteira
    const knight = (c, x) => (st) => Object.assign({ skin: mix(c || st.c1, '#1a1418', 0.35), shirt: c || st.c1, pants: PX.ramp(c || st.c1)[1], armor: c || st.c1, helm: 'visor', helmCol: c || st.c1, bald: true, wpn: 'long', wpnCol: '#c8d0da', shield: 'heater', shieldCol: st.c2 }, x);

    /* ================= GENTE ================= */
    add('bandit', 36, 'thief', (st) => ({ hairStyle: 2, hair: '#4a2e1a', skin: '#c89060', shirt: st.c1, helm: 'hood', helmCol: st.c1, wpn: 'short', wpnCol: '#b8c0ca' }), { over(k) { if (k.when === 'head') scarf(k, '#8a2a2a'); } });
    add('desertbandit', 36, 'thief', (st) => ({ skin: '#a8703f', shirt: '#e6d2a0', pants: '#7a4a2c', bald: true, wpn: 'curved', wpnCol: '#d8dce2' }), { over(k, st) { if (k.when === 'head') { scarf(k, '#a83a2a'); turban(k, '#e6d2a0'); } } });
    add('pirate', 36, 'man', (st) => ({ hairStyle: 0, bald: true, skin: '#d8a070', shirt: '#e8e2d4', pants: '#2e4a6a', beard: '#3a2418', wpn: 'curved', wpnCol: '#c8d0da' }), { over(k, st) { if (k.when === 'body') { const R = PX.ramp(st.c1); for (let j = 0; j < 5; j++) if (side(k)) k.B.rect(k.x + 1, k.y + 9 + j, 3, 1, R[2]); else if (back(k)) k.B.rect(k.x, k.y + 9 + j, 8, 1, R[j > 3 ? 1 : 2]); else { k.B.rect(k.x, k.y + 9 + j, 2, 1, R[2]); k.B.rect(k.x + 6, k.y + 9 + j, 2, 1, R[1]); if (j & 1) k.B.rect(k.x + 2, k.y + 9 + j, 4, 1, '#3a5a8a'); } } if (k.when === 'head') { bandana(k, st.c1); patch(k); } } });
    add('smuggler', 40, 'thief', (st) => ({ hairStyle: 0, bald: true, skin: '#c89060', shirt: st.c1, pants: '#2a2620', beard: '#5a4a3a', helm: 'cap', helmCol: '#4a3a30', wpn: 'dagger', wpnCol: '#c8d0da' }), { over(k) { if (k.when === 'body' && !back(k)) { k.B.line(k.x + (side(k) ? 2 : 1), k.y + 9, k.x + (side(k) ? 5 : 6), k.y + 13, '#8a6a42'); } } });
    add('captain', 46, 'man', (st) => ({ hairStyle: 4, hair: '#1a1418', skin: '#d8a070', shirt: '#7a1e22', pants: '#2a2430', beard: '#1a1418', wpn: 'curved', wpnCol: '#f0d060' }), { over(k, st) { if (k.when === 'under') cape(k, '#2a2430'); if (k.when === 'body' && !back(k)) { for (let j = 0; j < 3; j++) k.B.set(k.x + (side(k) ? 5 : 3), k.y + 9 + j * 2, '#fbe38a'); } if (k.when === 'head') { tricorn(k, st.c1, '#e6c24a'); patch(k); } } });
    add('raider', 36, 'man', (st) => ({ hairStyle: 6, hair: '#1c1410', skin: '#c08a5a', shirt: st.c1, pants: '#5a3a24', beard: '#1c1410', wpn: 'curved', wpnCol: '#c8d0da', shield: 'round', shieldCol: '#8a5a34' }), { over(k) { const R = PX.ramp('#c8b090'), x = k.xh, y = k.yh; if (k.when === 'head') { k.B.rect(x - 1, y - 1, 10, 3, R[2]); k.B.rect(x, y - 2, 8, 1, R[3]); for (let i = -1; i < 9; i += 2) k.B.set(x + i, y + 2, R[1]); k.B.rect(x + 2, y - 5, 4, 3, '#7a3a24'); k.B.set(x + 3, y - 6, '#b85a34'); } if (k.when === 'body') for (let i = 0; i < (side(k) ? 6 : 9); i++) k.B.rect(k.x + i - (side(k) ? 0 : 0), k.y + 8, 1, 1 + (i & 1), R[i & 1 ? 1 : 2]); } });
    add('chief', 46, 'man', (st) => ({ hairStyle: 0, bald: true, skin: '#c08a5a', shirt: st.c1, pants: '#4a3426', armor: '#8a8f98', helm: 'horned', helmCol: '#8a8f98', wpn: 'axe', wpnCol: '#c8d0da' }), { over(k) { if (k.when === 'under') cape(k, '#7a2a20'); if (k.when === 'head' && !back(k)) { const y = k.yh + 6; for (let i = side(k) ? 4 : 1; i < (side(k) ? 8 : 7); i++) k.B.set(k.xh + i, y, i & 1 ? '#ffffff' : '#8a93a0'); } } });
    add('corrupted', 36, 'man', (st) => ({ hairStyle: 2, hair: '#1c2414', skin: mix(st.c1, '#a8c08a', 0.45), shirt: '#6a4a2c', pants: '#3a4a2a', wpn: 'spear', wpnCol: '#4ad08a' }), { over(k) { if (k.when === 'head' && !back(k)) { px(k, side(k) ? [[6, 4, '#7dff9a'], [4, 5, '#2a5a3a'], [5, 6, '#2a5a3a'], [4, 2, '#2a5a3a']] : [[2, 4, '#7dff9a'], [5, 4, '#7dff9a'], [1, 5, '#2a5a3a'], [1, 6, '#2a5a3a'], [6, 5, '#2a5a3a'], [3, 1, '#2a5a3a'], [4, 2, '#2a5a3a']], k.xh, k.yh); } if (k.when === 'body' && !back(k)) k.B.line(k.x + 2, k.y + 10, k.x + 5, k.y + 13, '#4ad08a'); } });
    add('warlord', 42, 'orc', (st) => ({ race: 'orc', skin: '#6a7a4a', shirt: st.c1, pants: '#2a2428', armor: st.c1, bald: true, helm: 'horned', helmCol: st.c1, wpn: 'great', wpnCol: '#d8dce2' }), { big: 1.1, over(k, st) { if (k.when === 'under') cape(k, st.c2); if (k.when === 'head') slit(k, '#ff4a3a'); if (k.when === 'body') { const R = PX.ramp(st.c2); if (!back(k)) k.B.rect(k.x + (side(k) ? 3 : 2), k.y + 14, side(k) ? 3 : 4, 5, R[2]); } } });
    add('soldier', 36, 'man', knight(null, { wpn: 'spear' }), { over(k, st) { if (k.when === 'head') slit(k, st.c2); if (k.when === 'body' && !back(k)) k.B.line(k.x + (side(k) ? 3 : 2), k.y + 10, k.x + 5, k.y + 13, st.c2); } });
    add('servant', 30, 'man', (st) => ({ hairStyle: 0, hair: '#1a1418', skin: '#d8d0cc', shirt: '#2a2228', pants: '#1e1a20', wpn: 'dagger', wpnCol: '#d0d8e0' }), { over(k, st) { if (k.when === 'body' && !back(k)) { const x = k.x + (side(k) ? 5 : 3); k.B.rect(x, k.y + 9, side(k) ? 1 : 2, 4, st.c2); k.B.set(x, k.y + 9, '#f0ece8'); } if (k.when === 'head' && !back(k)) px(k, side(k) ? [[6, 4, '#ff3a3a'], [7, 7, '#ffffff']] : [[2, 4, '#ff3a3a'], [5, 4, '#ff3a3a'], [2, 7, '#ffffff'], [5, 7, '#ffffff']], k.xh, k.yh); } });

    /* ================= MORTOS ================= */
    add('zombie', 36, 'undead', (st) => ({ hairStyle: 1, hair: '#3a3a2a', skin: st.c1, shirt: st.c2, pants: '#3a3228' }), { over(k, st) { const S = PX.ramp(st.c1); if (k.when === 'head') sockets(k, '#ffe27a'); if (k.when === 'body') { px(k, [[1, 10, S[2]], [2, 11, S[2]], [5, 12, S[1]], [4, 9, '#7a1e22'], [5, 10, '#7a1e22'], [2, 15, S[1]]], k.x, k.y); } } });
    add('drowned', 30, 'undead', (st) => ({ hairStyle: 4, hair: '#2a5a3a', skin: st.c1, shirt: st.c2, pants: '#22343e' }), { over(k, st) { if (k.when === 'head') { sockets(k, '#c8fff0'); k.B.line(k.xh, k.yh, k.xh - 1, k.yh + 7, '#3a7a4a'); k.B.line(k.xh + 6, k.yh - 1, k.xh + 8, k.yh + 5, '#2a5a3a'); } if (k.when === 'body') px(k, [[1, 10, '#3a7a4a'], [2, 11, '#3a7a4a'], [3, 12, '#4a9a5a'], [5, 9, '#d8c8a8'], [6, 12, '#d8c8a8']], k.x, k.y); } });
    add('drownedcaptain', 36, 'undead', (st) => ({ hairStyle: 4, hair: '#2a5a4a', skin: mix(st.c1, '#a8d8c8', 0.4), shirt: st.c1, pants: '#1e2a34', beard: '#2a5a4a', wpn: 'curved', wpnCol: '#9ac8b8' }), { over(k, st) { if (k.when === 'under') cape(k, '#22343e'); if (k.when === 'head') { sockets(k, '#7dffd0'); tricorn(k, '#22343e', st.c2); } } });
    add('mummy', 30, 'undead', (st) => ({ skin: mix(st.c1, '#d8ccaa', 0.35), shirt: mix(st.c1, '#d8ccaa', 0.35), pants: mix(st.c1, '#d8ccaa', 0.25), bald: true }), { over(k, st) { k.glow = '#7dffb0'; wraps(k, mix(st.c1, '#d8ccaa', 0.35)); if (k.when === 'body' && !back(k)) k.B.rect(k.x + 3, k.y + 10, 2, 2, st.c1); } });
    add('pharaoh', 30, 'undead', (st) => ({ skin: '#d8ccaa', shirt: '#d8ccaa', pants: '#c8b890', bald: true, wpn: 'staff', wpnCol: st.c2 }), {
        over(k, st) {
            k.glow = '#7fe0ff'; wraps(k, '#d8ccaa'); const g = '#e6b83a', b = st.c2, x = k.xh, y = k.yh;
            if (k.when === 'body') for (let i = 0; i < (side(k) ? 6 : 8); i++) { k.B.set(k.x + i, k.y + 8, i & 1 ? g : b); k.B.set(k.x + i, k.y + 9, i & 1 ? b : g); }
            if (k.when === 'head') { for (let j = 0; j < 10; j++) { const c = j & 1 ? b : g, w = j > 2 ? 2 : 0; if (back(k)) k.B.rect(x - 1 - (j > 3 ? 1 : 0), y - 2 + j, 10 + (j > 3 ? 2 : 0), 1, c); else if (side(k)) k.B.rect(x - 1 - (j > 4 ? 1 : 0), y - 2 + j, j < 3 ? 8 : 4, 1, c); else if (j < 3) k.B.rect(x - 1, y - 2 + j, 10, 1, c); else { k.B.rect(x - 2, y - 2 + j, w + 1, 1, c); k.B.rect(x + 7, y - 2 + j, w + 1, 1, c); } } if (!back(k)) { const cx = x + (side(k) ? 6 : 3); k.B.rect(cx, y - 4, 2, 3, g); k.B.set(cx, y - 5, '#e0503a'); k.B.rect(x + (side(k) ? 6 : 3), y + 8, 2, 3, b); } }
        }
    });
    add('scarecrow', 30, 'undead', (st) => ({ skin: '#c8a868', shirt: '#7a3a2a', pants: '#4a5a7a', bald: true, wpn: 'spear', wpnCol: '#8a8f98' }), {
        over(k) {
            const x = k.xh, y = k.yh, s = '#e8c85a', d = '#b8902a';
            if (k.when === 'head') { if (!back(k)) { const e = '#ff8a2a'; if (side(k)) { k.B.rect(x + 5, y + 3, 2, 2, EYE); k.B.set(x + 6, y + 4, e); k.B.rect(x + 4, y + 6, 4, 1, EYE); k.B.set(x + 5, y + 7, EYE); } else { k.B.rect(x + 1, y + 3, 2, 2, EYE); k.B.rect(x + 5, y + 3, 2, 2, EYE); k.B.set(x + 2, y + 4, e); k.B.set(x + 5, y + 4, e); k.B.rect(x + 1, y + 6, 6, 1, EYE); [2, 4, 6].forEach((i) => { k.B.set(x + i, y + 5, EYE); k.B.set(x + i - 1, y + 7, EYE); }); } } k.B.rect(x - 3, y, 14, 1, '#4a3420'); k.B.rect(x - 3, y + 1, 14, 1, '#33241a'); k.B.rect(x, y - 3, 8, 3, '#6a4a2c'); k.B.rect(x, y - 1, 8, 1, '#a83a2a'); k.B.rect(x + 1, y - 5, 5, 2, '#6a4a2c'); k.B.rect(x, y - 6, 3, 1, '#7a5a34'); }
            if (k.when === 'body') { for (let i = 0; i < 8; i++) if (!side(k) || i < 6) k.B.rect(k.x + i, k.y + 7, 1, 1 + (i * 3 % 4 > 1 ? 2 : 1), i & 1 ? s : d); k.B.rect(k.x + 1, k.y + 11, 2, 2, '#d8a634'); }
            if (k.when === 'top' && !side(k)) [[-3, 14], [-2, 15], [-1, 14], [8, 14], [9, 15], [10, 14]].forEach((q, i) => k.B.set(k.x + q[0], k.y + q[1], i & 1 ? s : d));
        }
    });
    const skel = (st, x) => Object.assign({ face: 'skull', ribs: true, skin: '#e0d8c0', hair: '#e0d8c0', shirt: '#e0d8c0', pants: '#e0d8c0', helm: 'none' }, x);
    add('skelknight', 30, 'skeleton', (st) => skel(st, { ribs: false, bald: true, glow: '#6ab8ff', armor: '#8a94a8', shirt: '#5a6478', helm: 'open', helmCol: '#8a94a8', wpn: 'long', wpnCol: '#c8d0da', shield: 'heater', shieldCol: st.c2 }));
    add('cryptguard', 30, 'skeleton', (st) => skel(st, { ribs: false, bald: true, glow: '#c86aff', armor: '#6a6470', shirt: '#3a3440', helm: 'horned', helmCol: '#6a6470', wpn: 'spear', wpnCol: '#c8d0da', shield: 'heater', shieldCol: st.c2 }), { over(k, st) { if (k.when === 'under') cape(k, st.c2); if (k.when === 'head') slit(k, '#c86aff'); } });
    add('skelking', 30, 'skeleton', (st) => skel(st, { glow: '#d08aff', skin: st.c1, wpn: 'great', wpnCol: '#e6c24a' }), { over(k, st) { if (k.when === 'under') cape(k, st.c2); if (k.when === 'body') for (let i = 0; i < (side(k) ? 5 : 9); i++) k.B.rect(k.x + i, k.y + 8, 1, 2, (i % 3) ? '#f0ece0' : '#2a2430'); if (k.when === 'head') crown(k, '#e6b83a', '#e0503a', 4); } });
    add('sailorbones', 30, 'skeleton', (st) => skel(st, { skin: '#c8c4ac', wpn: 'curved', wpnCol: '#9aa8a0' }), { over(k) { if (k.when === 'head') bandana(k, '#7a2a2a'); if (k.when === 'body') px(k, [[1, 13, '#3a7a4a'], [2, 14, '#3a7a4a'], [5, 10, '#3a7a4a']], k.x, k.y); } });
    add('ember', 30, 'skeleton', (st) => skel(st, { skin: '#5a4238', shirt: '#5a4238', pants: '#5a4238', hair: '#5a4238', glow: '#ffd23a', wpn: 'short', wpnCol: '#ff8a3a', shield: 'round', shieldCol: '#5a3a30' }), { over(k, st) { if (k.when === 'head') { const f = (k.W >= 0 ? k.W : k.act) & 1; [[1, 3], [3, 5], [5, 4], [6, 2]].forEach((q, i) => { k.B.line(k.xh + q[0], k.yh, k.xh + q[0] - (side(k) ? 1 : 0), k.yh - q[1] + (i & 1 ? f : 0), i & 1 ? '#ffd23a' : st.c2); }); } if (k.when === 'body') px(k, [[2, 10, st.c2], [5, 11, st.c2], [3, 13, '#ffd23a'], [4, 9, '#ffd23a']], k.x, k.y); } });
    add('deadwarrior', 28, 'dwarf', (st) => skel(st, { ribs: false, race: 'dwarf', bald: true, skin: st.c1, glow: '#7fe0ff', shirt: '#5a4a3a', pants: '#3a2c22', armor: '#8a7a5a', beard: '#b8b0a0', helm: 'winged', helmCol: '#a8884a', wpn: 'axe', wpnCol: '#c8d0da' }));
    add('dwarfking', 44, 'dwarf', (st) => skel(st, { ribs: false, race: 'dwarf', bald: true, skin: '#d8c8a8', glow: st.c2, shirt: st.c1, pants: '#3a2414', armor: '#d8a23a', beard: '#e8e0d0', wpn: 'hammer', wpnCol: '#ffcc5a' }), { big: 1.25, over(k) { if (k.when === 'under') cape(k, '#7a1e22'); if (k.when === 'head') { crown(k, '#ffcc3a', '#e0503a', 5); if (!back(k)) { const x = k.xh + (side(k) ? 4 : 2); k.B.rect(x, k.yh + 9, side(k) ? 3 : 4, 3, '#d8d0c0'); k.B.rect(x + 1, k.yh + 12, 2, 1, '#b8b0a0'); } } } });
    add('specsmith', 30, 'dwarf', (st) => ({ race: 'dwarf', bald: true, skin: '#ffc890', shirt: mix(st.c1, '#8a4a2a', 0.3), pants: '#a8643a', beard: '#fff0d0', wpn: 'hammer', wpnCol: '#ffe0a0' }), { alpha: 0.82, over(k) { if (k.when === 'body' && !back(k)) k.B.rect(k.x + (side(k) ? 4 : 2), k.y + 9, side(k) ? 2 : 4, 7, '#8a4a2a'); if (k.when === 'head' && !back(k)) (side(k) ? [6] : [2, 5]).forEach((i) => k.B.rect(k.xh + i, k.yh + 4, 1, 2, '#ffffff')); } });
    add('knight_dark', 32, 'man', knight(null), { over(k, st) { if (k.when === 'under') cape(k, st.c2); if (k.when === 'head') { slit(k, '#ff4a3a'); horns(k, '#6a6a76'); } } });
    add('knight_red', 32, 'man', knight('#7a1420', { shieldCol: '#d8b04a', wpn: 'great', shield: null }), { over(k, st) { if (k.when === 'under') cape(k, '#2a0a10'); if (k.when === 'head') slit(k, st.c2); if (k.when === 'body' && !back(k)) k.B.rect(k.x + 3, k.y + 9, 2, 3, st.c2); } });
    add('knight_storm', 32, 'man', knight(null, { wpnCol: '#7fe3ff' }), { over(k, st) { if (k.when === 'under') cape(k, '#2b4a8a'); if (k.when === 'head') { slit(k, '#ffffff'); const y = k.yh; if (side(k)) { k.B.line(k.xh + 1, y, k.xh - 3, y - 4, '#e8f4ff'); } else [-1, 1].forEach((m) => k.B.line(k.xh + (m < 0 ? -1 : 8), y + 1, k.xh + (m < 0 ? -3 : 10), y - 3, '#e8f4ff')); } if (k.when === 'body' && !back(k)) px(k, [[4, 9, '#fff6a0'], [3, 10, '#fff6a0'], [4, 11, '#fff6a0'], [3, 12, '#fff6a0']], k.x, k.y); } });
    add('knight_fallen', 30, 'undead', knight(null, { wpn: 'long', shield: null, helm: 'open' }), { over(k, st) { if (k.when === 'under') cape(k, '#3a2a4a'); if (k.when === 'head') sockets(k, st.c2); if (k.when === 'body') px(k, [[2, 10, '#2a2430'], [3, 11, '#2a2430'], [3, 12, st.c2], [5, 9, '#7a4a30']], k.x, k.y); } });
    add('knight_crystal', 30, 'man', knight('#8accf0', { wpnCol: '#e0faff' }), { over(k, st) { const c = '#e0faff', d = '#5aa8e0'; if (k.when === 'head') { slit(k, '#ffffff'); (side(k) ? [[1, 4], [4, 6]] : [[1, 4], [3, 6], [6, 4]]).forEach((q) => { k.B.line(k.xh + q[0], k.yh, k.xh + q[0], k.yh - q[1], c); k.B.line(k.xh + q[0] + 1, k.yh, k.xh + q[0] + 1, k.yh - q[1] + 2, d); }); } if (k.when === 'top') (side(k) ? [[2, 1]] : [[-2, -1], [9, 1]]).forEach((q) => { k.B.line(k.x + q[0], k.y + 9, k.x + q[0] + q[1] * 2, k.y + 4, c); k.B.line(k.x + q[0] + q[1], k.y + 9, k.x + q[0] + q[1] * 2, k.y + 6, d); }); } });
    add('abyssal', 30, 'undead', (st) => ({ skin: st.c1, shirt: PX.ramp(st.c1)[1], pants: PX.ramp(st.c1)[1], bald: true, helm: 'hood', helmCol: PX.ramp(st.c1)[1] }), { over(k, st) { if (k.when === 'head') sockets(k, st.c2); if (k.when === 'body' && !back(k)) k.B.line(k.x + 2, k.y + 9, k.x + 5, k.y + 14, st.c2); if (k.when === 'hand') { k.B.line(k.x + 1, k.y, k.x + 4, k.y - 1, st.c2); k.B.line(k.x + 1, k.y + 1, k.x + 4, k.y + 1, st.c2); } } });
    add('executioner', 34, 'man', (st) => ({ skin: '#8a7a9a', shirt: '#8a7a9a', pants: st.c1, bald: true, wpn: 'axe', wpnCol: '#c8d0da' }), { big: 1.12, over(k, st) { const x = k.xh, y = k.yh, R = PX.ramp(st.c1); if (k.when === 'body') { k.B.line(k.x, k.y + 9, k.x + 6, k.y + 14, R[1]); if (!side(k)) k.B.line(k.x + 7, k.y + 9, k.x + 1, k.y + 14, R[1]); } if (k.when === 'head') { k.B.rect(x + 1, y - 2, 6, 1, R[3]); k.B.rect(x, y - 1, 8, 9, R[2]); k.B.rect(x + 6, y, 2, 8, R[1]); k.B.rect(x + 1, y + 8, 6, 1, R[0]); k.B.set(x + 3, y - 3, R[2]); if (!back(k)) (side(k) ? [5] : [1, 5]).forEach((i) => k.B.rect(x + i, y + 3, 2, 2, st.c2)); } } });

    /* ================= MAGOS, BRUXAS E RAINHAS ================= */
    add('sorceress', 32, 'lady', (st) => ({ sex: 'f', hairStyle: 4, mane: true, hair: '#1e1418', skin: '#e8d4cc', shirt: st.c1, pants: st.c1, robe: true, wpn: 'staff', wpnCol: st.c2 }), { over(k, st) { if (k.when === 'head') { longHair(k, '#2a161c'); if (!back(k)) { px(k, side(k) ? [[6, 4, '#ff3a5a'], [7, 6, '#c81e3a']] : [[2, 5, '#ff3a5a'], [5, 5, '#ff3a5a'], [3, 6, '#c81e3a'], [4, 6, '#c81e3a']], k.xh, k.yh); } } } });
    add('witch', 32, 'lady', (st) => ({ sex: 'f', hairStyle: 4, mane: true, hair: '#6a7a5a', skin: '#9ab87a', shirt: st.c1, pants: st.c1, robe: true, helm: 'wizard', helmCol: st.c1, wpn: 'staff', wpnCol: st.c2 }), { over(k) { if (k.when === 'head' && side(k)) { k.B.set(k.xh + 8, k.yh + 5, '#8aa86a'); k.B.set(k.xh + 9, k.yh + 6, '#6a8a4a'); } } });
    add('icequeen', 32, 'lady', (st) => ({ sex: 'f', hairStyle: 4, mane: true, hair: '#f0f8ff', skin: '#cfe2f4', shirt: '#7ab8ea', pants: '#7ab8ea', robe: true, iris: '#2a6ad8', wpn: 'staff', wpnCol: '#bff0ff' }), { over(k) { if (k.when === 'under') cape(k, '#e8f6ff'); if (k.when === 'head') { longHair(k, '#e4f0fa'); const c = '#bff0ff'; (side(k) ? [[2, 4], [4, 6], [6, 5]] : [[0, 3], [2, 5], [4, 7], [6, 5], [7, 3]]).forEach((q, i) => k.B.line(k.xh + q[0], k.yh, k.xh + q[0], k.yh - q[1], i & 1 ? '#5ab0f0' : c)); k.B.rect(k.xh, k.yh, 8, 1, '#5ab0f0'); } } });
    add('eclipsequeen', 32, 'lady', (st) => ({ sex: 'f', hairStyle: 4, mane: true, hair: '#1a1020', skin: '#dcc8e0', shirt: '#4a1e6a', pants: '#4a1e6a', robe: true, wpn: 'staff', wpnCol: st.c2 }), { over(k, st) { if (k.when === 'under') { cape(k, '#1e0e2e'); if (!side(k)) for (let i = 0; i < 28; i++) { const t = i / 28 * Math.PI * 2, r = i % 4 ? 9 : 11; k.B.set(rnd(k.xh + 3.5 + Math.cos(t) * r), rnd(k.yh + 2 + Math.sin(t) * r), i % 4 ? '#ffb03a' : '#fff0a0'); } } if (k.when === 'head') { longHair(k, '#2a1836'); crown(k, '#ffb03a', st.c2, 5); if (!back(k)) px(k, side(k) ? [[6, 4, st.c2]] : [[2, 5, st.c2], [5, 5, st.c2]], k.xh, k.yh); } } });
    add('banshee', 30, 'lady', (st) => ({ sex: 'f', hairStyle: 4, mane: true, hair: '#f0ecff', skin: st.c1, shirt: '#e8e0f8', pants: '#c8b8e8', robe: true }), { alpha: 0.85, over(k, st) { if (k.when === 'head') { longHair(k, '#f4f0ff'); crown(k, '#c8b0f0', st.c2, 4); if (!back(k)) { const x = k.xh, y = k.yh; (side(k) ? [5] : [1, 5]).forEach((i) => k.B.rect(x + i, y + 4, 2, 2, '#3a1e5a')); k.B.rect(x + (side(k) ? 5 : 3), y + 6, 2, bite(k) ? 4 : 2, '#3a1e5a'); } } } });
    add('lichking', 32, 'darkmage', (st) => ({ face: 'skull', glow: st.c2, bald: true, skin: '#d8d4bc', hair: '#d8d4bc', shirt: st.c1, pants: st.c1, robe: true, helm: 'none', wpn: 'staff', wpnCol: st.c2 }), { over(k, st) { if (k.when === 'under') cape(k, PX.ramp(st.c1)[1]); if (k.when === 'head') crown(k, '#d8a634', st.c2, 5); if (k.when === 'body') { const c = PX.ramp(st.c2); for (let i = 0; i < (side(k) ? 6 : 8); i++) k.B.set(k.x + i, k.y + 8, i & 1 ? '#d8a634' : '#fbe38a'); if (!back(k)) k.B.line(k.x + (side(k) ? 5 : 4), k.y + 10, k.x + (side(k) ? 5 : 4), k.y + 20, c[1]); } } });
    add('madmage', 32, 'darkmage', (st) => ({ skin: '#e0b890', hairStyle: 2, mane: true, hair: '#e8e4f0', beard: '#e8e4f0', shirt: st.c1, pants: st.c1, robe: true, helm: 'wizard', helmCol: st.c1, wpn: 'staff', wpnCol: st.c2 }), { over(k, st) { if (k.when === 'head' && !back(k)) { px(k, side(k) ? [[6, 4, '#ffffff'], [7, 4, st.c2]] : [[1, 4, '#ffffff'], [2, 4, st.c2], [5, 4, st.c2], [6, 4, '#ffffff'], [2, 5, '#ffffff']], k.xh, k.yh); } if (k.when === 'body') px(k, [[2, 10, '#ffe27a'], [5, 12, '#ffe27a'], [3, 18, '#ffe27a'], [6, 20, '#ffe27a']], k.x, k.y); } });
    add('serpentpriest', 32, 'darkmage', (st) => ({ skin: '#7ab07a', bald: true, shirt: st.c1, pants: st.c1, robe: true, wpn: 'staff', wpnCol: st.c2 }), { over(k, st) { const R = PX.ramp(st.c1), E = PX.ramp(st.c2), x = k.xh, y = k.yh; if (k.when === 'head') { if (side(k)) { k.B.rect(x - 2, y - 2, 8, 3, R[2]); k.B.rect(x - 2, y + 1, 4, 8, R[1]); k.B.rect(x + 4, y - 3, 4, 2, R[3]); k.B.set(x + 7, y - 2, '#ffd23a'); k.B.set(x + 6, y + 4, '#ffd23a'); } else { k.B.rect(x - 3, y, 14, 7, back(k) ? R[2] : R[1]); k.B.rect(x - 2, y - 2, 12, 2, R[2]); for (let j = 0; j < 7; j += 2) { k.B.rect(x - 3, y + j, 2, 1, E[2]); k.B.rect(x + 9, y + j, 2, 1, E[2]); } if (!back(k)) { k.B.rect(x, y + 1, 8, 7, '#7ab07a'); k.B.rect(x + 1, y + 1, 6, 1, '#9ad08a'); k.B.set(x + 2, y + 4, '#ffd23a'); k.B.set(x + 5, y + 4, '#ffd23a'); k.B.set(x + 3, y + 6, EYE); k.B.set(x + 4, y + 6, EYE); } k.B.rect(x + 2, y - 4, 4, 3, R[3]); if (!back(k)) { k.B.set(x + 2, y - 3, '#ffd23a'); k.B.set(x + 5, y - 3, '#ffd23a'); } } } } });
    add('sunpriest', 32, 'darkmage', (st) => ({ skin: '#b8784a', bald: true, shirt: '#f6ecd0', pants: '#f6ecd0', robe: true, wpn: 'staff', wpnCol: st.c1 }), { over(k, st) { const g = PX.ramp(st.c1); if (k.when === 'under' && !side(k)) for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; k.B.line(k.xh + 3.5 + Math.cos(t) * 6, k.yh + 2 + Math.sin(t) * 6, k.xh + 3.5 + Math.cos(t) * (i & 1 ? 8 : 10), k.yh + 2 + Math.sin(t) * (i & 1 ? 8 : 10), g[i & 1 ? 1 : 2]); } if (k.when === 'body') for (let i = 0; i < (side(k) ? 6 : 8); i++) k.B.rect(k.x + i, k.y + 8, 1, 2, i & 1 ? g[1] : g[2]); if (k.when === 'head') { crown(k, st.c1, '#e0503a', 3); if (!back(k)) (side(k) ? [6] : [2, 5]).forEach((i) => k.B.set(k.xh + i, k.yh + 4, '#fff6c0')); } } });
    add('stormlord', 32, 'darkmage', (st) => ({ skin: '#a8c8e8', hairStyle: 4, mane: true, hair: '#e8f4ff', beard: '#e8f4ff', shirt: st.c1, pants: st.c1, robe: true, wpn: 'staff', wpnCol: st.c2 }), { over(k, st) { if (k.when === 'under') cape(k, '#5a7ab0'); if (k.when === 'head') { crown(k, '#c8d8f0', st.c2, 5); if (!back(k)) (side(k) ? [6] : [2, 5]).forEach((i) => k.B.rect(k.xh + i, k.yh + 4, 1, 2, '#ffffff')); } if (k.when === 'body' && !back(k)) px(k, [[4, 10, st.c2], [3, 11, st.c2], [4, 12, st.c2], [5, 13, st.c2], [4, 14, st.c2]], k.x, k.y); } });

    /* ================= HOMENS-FERA ================= */
    const WW_S = M(`
|..aa..........|
|.aCca.........|
|.aCccaCC......|
|aCCCCCCCC.....|
|aCCCCCYeCCCC..|
|cCCCCCCCCCCCCz|
|cCCCCCCCqqqqq.|
|cCCCCwqwqwq...|
|.cCCqqqqq.....|
|cCCCcqq.......|`), WW_SA = M(`
|..aa..........|
|.aCca.........|
|.aCccaCC......|
|aCCCCCCCC.....|
|aCCCCCReCCCCCz|
|cCCCCCCCCCCCC.|
|cCCCCrwrrwrw..|
|cCCCCrrrr.....|
|.cCCqwqwqw....|
|cCCCcqqqqq....|`), WW_F = M(`
|aa........aa|
|aCa......aCa|
|aqCa.CC.aCqa|
|.aCCCCCCCCa.|
|.CCCCCCCCCC.|
|.CYeCCCCeYC.|
|cCCCCCCCCCCc|
|.cCCqqqqCCc.|
|..cqqzzqqc..|
|...wqqqqw...|
|....qqqq....|`), WW_FA = M(`
|aa........aa|
|aCa......aCa|
|aqCa.CC.aCqa|
|.aCCCCCCCCa.|
|.CCCCCCCCCC.|
|.CReCCCCeRC.|
|cCCCqzzqCCCc|
|.cCwrrrrwCc.|
|..crrrrrrc..|
|...wrrrrw...|
|....qqqq....|`), WW_B = M(`
|aa........aa|
|aCa......aCa|
|aCCa.CC.aCCa|
|.aCCCCCCCCa.|
|.CCCCCCCCcc.|
|.CCCCCCCCcc.|
|cCCCCCCCcccc|
|.cCCCCCcccc.|
|..cCCCcccc..|`);
    const BU_S = M(`
|.w...........|
|.ww..........|
|..wwwu.......|
|aa..uCCC.....|
|.aCCCCCCC....|
|.aCCCCCeCC...|
|..CCCCCCCCC..|
|..cCCCCCqqqq.|
|...cCCCqqqqz.|
|...ccCCqqyqq.|
|....cccqqq...|`), BU_F = M(`
|w............w|
|ww..........ww|
|.wwu......uww.|
|..wwuCCCCuww..|
|aaa.CCCCCC.aaa|
|.aCCCCCCCCCCa.|
|...CRCCCCRC...|
|...CCCCCCCC...|
|...cCqqqqCc...|
|...cqzqqzqc...|
|....qqyyqq....|
|.....qyyq.....|`), BU_B = M(`
|w............w|
|ww..........ww|
|.wwu......uww.|
|..wwuCCCCuww..|
|aaa.CCCCCC.aaa|
|.aCCCCCCCCcca.|
|...CCCCCCcc...|
|...CCCCCCcc...|
|...cCCCCccc...|`);
    const beastPal = (c1, c2, x) => { const R = PX.ramp(c1); return PX.pal({ c1, c2, extra: Object.assign({ C: mix(R[2], R[3], 0.25), Y: '#ffd23a', R: '#ff4a3a', z: '#1a1014', w: '#f4ecd8', r: '#6a1a22', u: '#a8987a' }, x) }); };
    const claws = (k) => { if (k.when === 'hand') { [0, 1, 2].forEach((i) => k.B.set(k.x + 2, k.y - 1 + i, '#f4ecd8')); } if (k.when === 'top' && !side(k)) [-2, 0, 8, 10].forEach((i) => k.B.set(k.x + i, k.y + 15, '#f4ecd8')); };
    function pelt(k, c, chest) { const R = PX.ramp(c); if (k.when !== 'body') return; for (let j = 0; j < 7; j++) for (let i = 0; i < (side(k) ? 6 : 8); i++) if ((i * 3 + j * 5) % 7 === 0) k.B.set(k.x + i, k.y + 8 + j, R[1]); if (!back(k) && chest) k.B.rect(k.x + (side(k) ? 4 : 2), k.y + 9, side(k) ? 2 : 4, 4, chest); if (!side(k)) [-3, 10].forEach((i) => { k.B.set(k.x + i, k.y + 10, R[1]); k.B.set(k.x + i, k.y + 12, R[1]); }); }
    add('werewolf', 58, 'beastman', (st) => ({ skin: st.c1, shirt: st.c1, pants: '#4a3a5a', boots: mix(st.c1, '#6a5648', 0.4), bald: true }), {
        big: 1.45, over(k, st) {
            const c = mix(st.c1, '#6a5648', 0.4), P = beastPal(c, st.c2); claws(k); pelt(k, st.c1, st.c2);
            if (k.when === 'under') { const s = k.W >= 0 ? Math.sin(k.W / 12 * Math.PI * 2) : 0, R = PX.ramp(c), D = k.B; if (side(k)) for (let i = 0; i < 9; i++) D.rect(rnd(k.x + 1 - i), rnd(k.y + 14 + i * 0.8 + s), 2, i > 5 ? 2 : 3, i > 6 ? R[3] : R[1]); }
            if (k.when === 'head') { if (side(k)) k.B.map(bite(k) ? WW_SA : WW_S, k.xh - 2, k.yh - 2, P); else k.B.map(back(k) ? WW_B : bite(k) ? WW_FA : WW_F, k.xh - 2, k.yh - 2, P); }
            if (k.when === 'top' && back(k)) { const s = k.W >= 0 ? Math.sin(k.W / 12 * Math.PI * 2) : 0, R = PX.ramp(c); for (let i = 0; i < 8; i++) k.B.rect(rnd(k.x + 3 + s * i * 0.3), k.y + 14 + i, i > 5 ? 2 : 3, 1, i > 5 ? R[3] : R[1]); }
        }
    });
    /* orc: testa baixa, queixo para a frente com presas, orelhas pontudas e rabo de cavalo; '' ombreira de ferro · alturas manto de pele · trovao pintura de raio */
    const OR_S = M(`
|...hHh........|
|..hHHHh.......|
|.hHhtt........|
|.hh.CLLLLC....|
|hh.CCLLLLLC...|
|h.cCCCCaaaaa..|
|aCccaCCCzYzC..|
|.aCCacCCCCCCC.|
|..aacCCCCCCaC.|
|...ccCCCcCCwC.|
|...ccCCcaaawL.|
|....ccCCCCCCC.|
|.....ccCCCCc..|`), OR_SA = M(`
|...hHh........|
|..hHHHh.......|
|.hHhtt........|
|.hh.CLLLLC....|
|hh.CCLLLLLC...|
|h.cCCCCaaaaa..|
|aCccaCCCzRzC..|
|.aCCacCCCCCCC.|
|..aacCCCrwrwr.|
|...ccCCrrrrr..|
|...ccCCrwrrw..|
|....ccCCCCCwL.|
|.....ccCCCCC..|`), OR_F = M(`
|......hH......|
|.....hHHh.....|
|.....httH.....|
|....CLLLCC....|
|...CLLLLCCc...|
|a..CLLLCCCc..a|
|aCcaaaCCaaacCa|
|.aCCzYaaYzCca.|
|..aCCCCCCCca..|
|...CLcaacCc...|
|...wCCCCCCw...|
|...wLaaaacw...|
|...cCLLCCCc...|
|....ccCCcc....|`), OR_FA = M(`
|......hH......|
|.....hHHh.....|
|.....httH.....|
|....CLLLCC....|
|...CLLLLCCc...|
|a..CLLLCCCc..a|
|aCcaaaCCaaacCa|
|.aCCzRaaRzCca.|
|..aCCCCCCCca..|
|...CrwrrwrC...|
|...wrrrrrrw...|
|...wrrrrrrw...|
|...cCLLCCCc...|
|....ccCCcc....|`), OR_B = M(`
|......hH......|
|.....hHHh.....|
|.....httH.....|
|....ChHhCC....|
|...CLhHhCCc...|
|a..CLhHhCCc..a|
|aCcCLhHhCCccCa|
|.aCCChHhCCcca.|
|..aCCChHCCca..|
|...CCChhCCc...|
|...cCCChCCc...|
|...ccCCCCcc...|
|....cccccc....|`);
    add('orc', 40, 'orc', (st) => ({ race: 'orc', brute: true, bald: true, skin: st.c1, shirt: st.c1, pants: '#4a3426', fur: st.v === 'alturas' ? '#d8d4cc' : '#6a5642', wpn: 'axe', wpnCol: st.v === 'trovao' ? '#8ad8ff' : '#aab0ba' }), {
        big: 1.25, over(k, st) {
            const R = PX.ramp(st.c1), I = PX.ramp('#7a808c'), x = k.x, y = k.y, s = side(k), b = back(k), v = st.v;
            const P = { a: R[0], c: R[1], C: R[2], L: R[3], h: '#17100e', H: '#4a3428', t: v === 'trovao' ? '#7fe3ff' : '#c8463a', z: '#120c10', Y: '#ffcf3a', R: '#ff5a3a', w: '#f6efdc', r: '#6a1420' };
            if (k.when === 'body') {   // peito nu e largo, correia atravessada, cinto com fivela
                if (!b) { if (s) { k.B.rect(x + 3, y + 9, 3, 2, R[3]); k.B.rect(x + 3, y + 11, 3, 1, R[1]); } else { k.B.rect(x + 1, y + 9, 2, 2, R[3]); k.B.rect(x + 5, y + 9, 2, 2, R[2]); k.B.rect(x + 1, y + 11, 6, 1, R[1]); k.B.line(x + 4, y + 9, x + 4, y + 13, R[1]); } }
                k.B.line(x + (b ? 7 : 0), y + 9, x + (b ? 0 : s ? 5 : 7), y + 14, '#4a2c1a'); k.B.rect(x, y + 14, s ? 6 : 8, 1, '#2e1c12'); if (!b) k.B.rect(x + (s ? 4 : 3), y + 14, 2, 1, '#e0b04a');
                if (v === 'trovao' && !b) { const c = '#aef0ff', q = s ? 4 : 5; k.B.set(x + q, y + 9, c); k.B.set(x + q - 1, y + 10, c); k.B.set(x + q, y + 11, c); k.B.set(x + q - 1, y + 12, c); }
            }
            if (k.when === (s ? 'body' : 'top') && v !== 'alturas') {   // ombreira de ferro com espinhos
                const c = s ? x + 1 : b ? x - 2 : x + 9; k.B.rect(c - 1, y + 8, 3, 1, I[3]); k.B.rect(c - 2, y + 9, 5, 1, I[2]); k.B.rect(c - 2, y + 10, 5, 1, I[1]); k.B.set(c - 1, y + 9, I[3]); k.B.set(c, y + 7, '#f6efdc');
            }
            if (k.when === 'head') { const oy = k.yh - 6; if (s) k.B.map(bite(k) ? OR_SA : OR_S, k.xh - 3, oy, P); else k.B.map(b ? OR_B : bite(k) ? OR_FA : OR_F, k.xh - 3, oy - (b ? 0 : 1), P); if (v === 'trovao' && !b) { const c = '#aef0ff', q = s ? k.xh + 4 : k.xh + 5; k.B.set(q, oy + 3 , c); k.B.set(q + 1, oy + 4, c); k.B.set(q, oy + 5, c); } }
        }
    });
    add('minotaur', 56, 'orc', (st) => ({ skin: st.c1, shirt: st.c1, pants: '#5a3a24', bald: true, wpn: 'axe', wpnCol: '#c8d0da' }), {
        big: 1.6, over(k, st) { const P = beastPal(st.c1, st.c2, { y: '#e6c24a' }); pelt(k, st.c1); if (k.when === 'body') { k.B.line(k.x, k.y + 9, k.x + (side(k) ? 5 : 7), k.y + 13, '#5a3a24'); k.B.rect(k.x + (side(k) ? 1 : 0), k.y + 13, side(k) ? 6 : 8, 2, '#8a5a34'); k.B.rect(k.x + 3, k.y + 13, 2, 2, '#e6c24a'); } if (k.when === 'head') { if (side(k)) k.B.map(BU_S, k.xh - 2, k.yh - 3, P); else k.B.map(back(k) ? BU_B : BU_F, k.xh - 3, k.yh - 3, P); } }
    });
    const YT_F = M(`
|...ccCCcc...|
|..cCWWCCCc..|
|.cCWWCCCCcc.|
|.cCbbbbbbCc.|
|cCbBBBBBBbCc|
|cCbBeBBeBbCc|
|cCbBBddBBbCc|
|.cbwrrrrwbc.|
|.cCbBBBBbCc.|
|..cCcCcCcc..|`), YT_FA = YT_F.slice(0, 7).concat(M(`
|.cbwrrrrwbc.|
|.cbrrrrrrbc.|
|..cbwrrwbc..|`)), YT_B = M(`
|...ccCCcc...|
|..cCWWCCCc..|
|.cCWWCCCCcc.|
|.cCWCCCCCCc.|
|cCCCCCcCCCcc|
|cCCcCCCCcCcc|
|cCCCCCCCCccc|
|.cCCCcCCccc.|
|.cCcCCCcCcc.|
|..cCcCcCcc..|`), YT_S = M(`
|...cCCCcc..|
|..CWWCCCCc.|
|.cWWCCCCCC.|
|.cCCCCCbbbb|
|cCCCCCbBBBB|
|cCCcCCbBBeB|
|cCCCCCbBBBd|
|.cCCCCbwrrw|
|.cCcCCCbBBb|
|..cCcCcCc..|`), YT_SA = YT_S.slice(0, 7).concat(M(`
|.cCCCCbwrrw|
|.cCcCCbrrrr|
|..cCcCcbwwb|`));
    add('yeti', 57, 'ape', (st) => ({ skin: '#dfe9f2', shirt: '#dfe9f2', pants: '#c2d0de', boots: '#7a9ac0', bald: true }), {
        big: 1.85, over(k) {
            const R = ['#8ba0b8', '#b4c6da', '#e4ecf4', '#ffffff'], B = k.B, P = { c: R[1], C: R[2], W: R[3], b: '#5a7aa4', B: '#86a6cc', e: EYE, d: '#3f5a80', w: '#ffffff', r: '#4a1a2a' }, x = k.x, y = k.y;
            const tuft = (x0, y0, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (j === h - 1 && (i & 1)) continue; B.set(x0 + i, y0 + j, j >= h - 2 || i === w - 1 ? R[1] : i === 0 || j === 0 ? R[3] : (i * 2 + j) % 5 === 0 ? R[1] : R[2]); } };
            if (k.when === 'body') { if (side(k)) tuft(x, y + 8, 8, 10); else { tuft(x - 1, y + 8, 10, 10); if (!back(k)) { B.rect(x + 2, y + 11, 4, 3, '#86a6cc'); B.rect(x + 2, y + 13, 4, 1, '#5a7aa4'); } } }
            if (k.when === 'head') B.map(side(k) ? (bite(k) ? YT_SA : YT_S) : back(k) ? YT_B : bite(k) ? YT_FA : YT_F, k.xh - 2, k.yh - 1, P);
            if (k.when === 'top' && !side(k)) { const w = k.W >= 0 ? rnd(Math.cos(k.W / 12 * Math.PI * 2)) : 0; [[-4, 0, w], [9, 1, -w]].forEach((q) => { const up = k.act >= 3 && k.act <= 4 ? -6 : k.act >= 5 && k.act <= 7 ? 1 : 0; tuft(x + q[0], y + 9 + up + q[2], 3, 8); B.rect(x + q[0], y + 17 + up + q[2], 3, 2, '#7a9ac0'); B.set(x + q[0], y + 19 + up + q[2], '#ffffff'); B.set(x + q[0] + 2, y + 19 + up + q[2], '#ffffff'); }); }
            if (k.when === 'hand') { B.rect(k.x - 1, k.y - 1, 3, 3, '#7a9ac0'); [0, 1, 2].forEach((i) => B.set(k.x + 2, k.y - 1 + i, '#ffffff')); }
        }
    });
    add('icegiant', 57, 'troll', (st) => ({ race: 'orc', skin: '#8ab4dc', shirt: '#8ab4dc', brute: true, bald: true, pants: '#3a4a62', fur: '#e4ecf4', wpn: 'mace', wpnCol: '#bff0ff', iris: '#ffffff', beard: '#f0f8ff', helm: 'horned', helmCol: '#6a7a94' }), { big: 1.9, over(k) { if (k.when === 'head') { slit(k, '#ffffff'); if (!back(k)) { const x = k.xh + (side(k) ? 3 : 1); k.B.rect(x, k.yh + 6, side(k) ? 5 : 6, 4, '#f0f8ff'); for (let i = 0; i < 5; i += 2) k.B.line(x + i, k.yh + 9, x + i, k.yh + 11 + (i & 2 ? 1 : 0), '#a8c8e8'); } } } });
})(typeof window !== 'undefined' ? window : globalThis);
