/* ============================================================
   MiniScape 2D - ARTE DA GUILDA
   • Construções novas do editor: 'guildhall' (Castelo da Guilda) e 'advhall' (Casa dos Aventureiros).
   • O estandarte que balança: GuildArt.hang desenha o da guilda dona da base, ou o neutro no castelo sem guilda.
   • Peças de dentro: balcão da recepção, quadro de missões, arca da guilda, estandarte de parede.
   O volume na câmera inclinada fica em tiltwalls.js (HOUSE) e tiltfurn.js (M), como nas outras construções e móveis.
   ============================================================ */
(function (root) {
    'use strict';
    const A = root.Art, C = root.CATALOG, CA = root.CastleArt, GF = root.GuildFlag; if (!A || !A.kit || !C || !CA || !GF) return;
    const { shade, ell, poly, rrect, limb, lg, paint, glow, OUT, PI } = A, { bricks, plaster, beam, tilesRoof, win, door, shadowBase, flag, pick } = A.kit, { add, wood, shadow, flame, GOLD, GOLDD } = CA.kit, B = A.B, U = 2;
    const crenels = (g, x, y, w, n, h, c) => { const cw = w / (n * 2 - 1); for (let i = 0; i < n; i++) { bricks(g, x + i * cw * 2, y - h, cw, h, c, 6, 5); g.strokeStyle = OUT; g.lineWidth = 1; g.strokeRect(x + i * cw * 2, y - h, cw, h); } };
    const swords = (g, x, y, s, col) => [[-1, 1], [1, -1]].forEach((q) => { limb(g, x + q[0] * 7 * s, y - 7 * s, x + q[1] * 5 * s, y + 5 * s, 2.6 * s, OUT); limb(g, x + q[0] * 7 * s, y - 7 * s, x + q[1] * 5 * s, y + 5 * s, 1.4 * s, col || '#e4e8f0'); limb(g, x + q[1] * 1.6 * s, y + 5.4 * s, x + q[1] * 5.8 * s, y + 1.6 * s, 1.5 * s, GOLD); limb(g, x + q[1] * 5 * s, y + 5 * s, x + q[1] * 7 * s, y + 7 * s, 2 * s, '#6a3f20'); });
    const lamp = (g, x, y) => { limb(g, x, y - 6, x, y - 2, 1.4, '#2a2a2e'); rrect(g, x - 3, y - 3, 6, 8, 1.4, '#ffd98a', OUT, 1); g.fillStyle = '#2a2a2e'; g.fillRect(x - 3.6, y - 4, 7.2, 2); g.fillRect(x - 3.6, y + 4, 7.2, 1.6); glow(g, x, y + 1, 11, '#ffb84a', 0.35); };

    /* ============================ CONSTRUÇÕES ============================ */
    const ROOFH = ['#38586e', ['#8a3428', '#3a5f45', '#5a3a6a', '#7a5a2a']], ROOFA = ['#a8452f', ['#3f6fa8', '#4f7a5a', '#6a4a7a']];
    C.BUILDINGS.guildhall = { name: 'Castelo da Guilda', w: 240, h: 214, foot: [0.04, 0.66, 0.96, 1], desc: 'Mini castelo para uma guilda, com um estandarte enorme na frente. Vira base quando ganha a Entrada da Base da Guilda.' };
    C.BUILDINGS.advhall = { name: 'Casa dos Aventureiros', w: 190, h: 142, foot: [0.04, 0.6, 0.97, 1], desc: 'Gerenciamento de aventureiros: quem entra cria a guilda e desenha o estandarte dela.' };
    B.guildhall = (g, t, o) => {
        const roof = pick(o, ROOFH[0], ROOFH[1]), stone = '#aeb0b6';
        shadowBase(g, 8, 212, 224, 7);
        // torre de menagem: andar de reboco e madeira sobre a pedra, com o telhado de ponta
        bricks(g, 74, 96, 92, 30, '#9a9ca4', 13, 7); plaster(g, 70, 56, 100, 46, '#efe0c0');
        [70, 164].forEach((x) => beam(g, x, 56, 6, 46)); beam(g, 66, 53, 108, 5); beam(g, 66, 99, 108, 5); [[76, 101, 90, 58], [164, 101, 150, 58]].forEach((q) => { g.strokeStyle = '#4a2f18'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); g.stroke(); });
        win(g, 78, 66, 11, 20, { lit: true, arch: true }); win(g, 151, 66, 11, 20, { lit: true, arch: true });
        tilesRoof(g, (g) => { g.moveTo(58, 62); g.lineTo(120, 6); g.lineTo(182, 62); g.quadraticCurveTo(120, 52, 58, 62); g.closePath(); }, [58, 6, 124, 58], roof, 6, 9);
        ell(g, 120, 36, 11, 11, '#5a3a20', OUT, 1.4); ell(g, 120, 36, 8.6, 8.6, '#f0dca8', OUT, 1); swords(g, 120, 36, 0.72, '#7a8090');
        flag(g, 120, 9, 20, 10, GOLD, t, 1);
        // corpo de pedra com ameias
        bricks(g, 36, 110, 168, 102, stone, 15, 8); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(36, 200, 168, 12); crenels(g, 48, 110, 144, 9, 11, '#bfc1c8'); rrect(g, 34, 108, 172, 6, 1, '#8a8c94', OUT, 1.2);
        [[62, 150], [166, 150]].forEach((q) => win(g, q[0], q[1], 12, 24, { lit: true, arch: true }));
        // torres de canto
        [4, 188].forEach((x, k) => {
            g.beginPath(); g.moveTo(x, 211); g.lineTo(x, 84); g.lineTo(x + 48, 84); g.lineTo(x + 48, 211); g.closePath(); paint(g, lg(g, x, 0, x + 48, 0, [[0, '#a4a6ae'], [0.42, '#cfd1d8'], [1, '#84868e']]), OUT, 1.6);
            g.save(); g.clip(); for (let r = 0; r < 18; r++) for (let c = 0; c < 6; c++) { const v = A.hash(r * 9 + c * 3 + k * 7); g.fillStyle = v > 0.5 ? 'rgba(255,255,255,' + ((v - 0.5) * 0.24).toFixed(2) + ')' : 'rgba(0,0,0,' + ((0.5 - v) * 0.3).toFixed(2) + ')'; g.fillRect(x + c * 10 + (r % 2) * 5 - 5, 84 + r * 7.2, 9, 6.2); g.fillStyle = 'rgba(30,28,38,0.28)'; g.fillRect(x + c * 10 + (r % 2) * 5 - 6, 84 + r * 7.2, 1, 7.2); g.fillRect(x, 84 + r * 7.2, 48, 0.9); } g.restore();
            win(g, x + 18, 106, 11, 22, { lit: true, arch: true }); win(g, x + 18, 156, 11, 22, { arch: true, lit: !!k });
            rrect(g, x - 4, 80, 56, 8, 2, '#8a8c94', OUT, 1.2); beam(g, x, 142, 48, 4);
            tilesRoof(g, (g) => { g.moveTo(x - 7, 83); g.lineTo(x + 24, 24); g.lineTo(x + 55, 83); g.quadraticCurveTo(x + 24, 76, x - 7, 83); g.closePath(); }, [x - 7, 24, 62, 60], roof, 6, 9); flag(g, x + 24, 27, 15, 9, k ? '#d8dce6' : GOLD, t, k + 2);
        });
        // portão: arco de pedra, folhas de madeira ferradas, degraus e lampiões
        rrect(g, 90, 206, 60, 7, 1.4, '#9a9ca4', OUT, 1.2); g.beginPath(); g.moveTo(92, 208); g.lineTo(92, 178); g.arc(120, 178, 28, PI, 0); g.lineTo(148, 208); g.closePath(); paint(g, '#83858e', OUT, 1.6); for (let i = 0; i < 7; i++) { const a = PI + PI * (i + 0.5) / 7; limb(g, 120 + Math.cos(a) * 22, 178 + Math.sin(a) * 22, 120 + Math.cos(a) * 28, 178 + Math.sin(a) * 28, 1.2, 'rgba(30,28,38,0.55)'); }
        door(g, 98, 156, 44, 52, '#7a4a28', { double: true }); [[78, 182], [162, 182]].forEach((q) => lamp(g, q[0] + (q[0] < 120 ? 4 : -4), q[1] + 8));
        glow(g, 120, 190, 60, '#ffb84a', 0.12);
    };
    B.advhall = (g, t, o) => {
        const roof = pick(o, ROOFA[0], ROOFA[1]);
        shadowBase(g, 6, 140, 178, 6);
        // ala do balcão, à direita
        bricks(g, 116, 104, 66, 36, '#9a948a', 12, 7); plaster(g, 114, 82, 70, 26, '#f2e2bc'); beam(g, 112, 104, 74, 4); beam(g, 112, 80, 74, 4); [128, 156].forEach((x) => win(g, x, 88, 13, 13, { lit: true })); win(g, 156, 114, 13, 15, { lit: true });
        tilesRoof(g, (g) => { g.moveTo(108, 87); g.lineTo(148, 58); g.lineTo(192, 87); g.quadraticCurveTo(150, 80, 108, 87); g.closePath(); }, [108, 58, 84, 30], shade(roof, -0.08), 5, 8);
        // corpo principal
        bricks(g, 10, 100, 108, 40, '#a59e92', 13, 7); plaster(g, 6, 54, 116, 48, '#f2e2bc'); beam(g, 4, 52, 120, 4); beam(g, 4, 98, 120, 5); [6, 44, 78, 116].forEach((x) => beam(g, x, 54, 5, 46)); [[12, 97, 40, 58], [116, 97, 88, 58]].forEach((q) => { g.strokeStyle = '#4a2f18'; g.lineWidth = 3; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); g.stroke(); });
        win(g, 20, 66, 14, 19, { lit: true, shut: '#3f5f4a' }); win(g, 94, 66, 14, 19, { lit: true, shut: '#3f5f4a' });
        bricks(g, 88, 10, 15, 36, '#9a6a52', 7, 5); rrect(g, 86, 8, 19, 5, 1, '#6a4a3a', OUT, 1);
        tilesRoof(g, (g) => { g.moveTo(-6, 60); g.lineTo(64, 6); g.lineTo(134, 60); g.quadraticCurveTo(64, 50, -6, 60); g.closePath(); }, [-6, 6, 140, 54], roof, 6, 9);
        // porta dupla com lampiões
        door(g, 49, 100, 30, 40, '#6a4326', { double: true }); [41, 87].forEach((x) => lamp(g, x, 114));
        // placa grande: escudo com as espadas
        rrect(g, 47, 60, 34, 32, 3, '#6a4326', OUT, 1.6); rrect(g, 49.5, 62.5, 29, 27, 2, '#8a5a30', null); g.beginPath(); g.moveTo(54, 65); g.lineTo(74, 65); g.lineTo(74, 77); g.quadraticCurveTo(73, 85, 64, 89); g.quadraticCurveTo(55, 85, 54, 77); g.closePath(); paint(g, '#2b4c9b', GOLD, 1.6); swords(g, 64, 75, 0.95);
        // quadro de avisos ao lado da porta e caixotes
        rrect(g, 13, 108, 22, 20, 1.4, '#6a4326', OUT, 1.2); [[16, 111, 7, 8], [25, 110, 7, 6], [17, 121, 8, 5], [26, 118, 6, 8]].forEach((q, i) => { g.fillStyle = i % 2 ? '#f4ecd0' : '#e8dcb0'; g.fillRect(q[0], q[1], q[2], q[3]); }); [18, 30].forEach((x) => limb(g, x, 128, x, 139, 2, '#5a3a20'));
        wood(g, 122, 124, 16, 15, '#9a6a3a'); wood(g, 140, 128, 12, 11, '#8a5a30'); flag(g, 64, 9, 17, 9, '#2b4c9b', t, 1);
        glow(g, 64, 124, 46, '#ffb84a', 0.12);
    };

    /* ============================ ESTANDARTE ============================
       Pintado quadradinho por quadradinho, com onda que cresce para a ponta. k = pixels de arte por quadradinho (2 = grande, 1 = pequeno). 1 pixel de arte = 2 do mundo. */
    const FR = 14, PER = 2.8, cache = new Map(), num = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], RGB = GF.PAL.map(num);
    function bake(b, k, f) {
        const w = GF.W * k, h = GF.H * k, M = 3 * k + 2, R = 4, CW = w + M * 2, CH = h + R + 3 * k + 3, c = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'), id = g.createImageData(CW, CH), d = id.data, op = new Uint8Array(CW * CH), ph = f / FR * PI * 2;
        const put = (i, r, q, s) => { d[i * 4] = r; d[i * 4 + 1] = q; d[i * 4 + 2] = s; d[i * 4 + 3] = 255; };
        for (let y = R; y < CH; y++) for (let x = 0; x < CW; x++) {
            const v = Math.max(0, (y - R) / h), dx = Math.round(Math.sin(ph - v * 4.2) * v * v * 2.6 * k), sx = x - M - dx, u = sx / w, dy = Math.round(Math.sin(ph + u * 5.5) * v * 0.9 * k), sy = y - R - dy; if (sx < 0 || sx >= w || sy < 0 || sy >= h) continue;
            const cx = Math.floor(sx / k), cy = Math.floor(sy / k); if (GF.cut(cx, cy)) continue; const q = b.d[cy * GF.W + cx], p = RGB[q === '.' ? b.c : GF.KEYS.indexOf(q)], l = Math.sin(ph - v * 5 + u * 6.2) * (0.35 + v * 0.65), m = l > 0.55 ? 1.14 : l < -0.55 ? 0.8 : l < -0.15 ? 0.91 : 1, i = y * CW + x;
            op[i] = 1; put(i, Math.min(255, p[0] * m + (m > 1 ? 8 : 0)), Math.min(255, p[1] * m + (m > 1 ? 8 : 0)), Math.min(255, p[2] * m + (m > 1 ? 8 : 0)));
        }
        for (let y = 1; y < CH - 1; y++) for (let x = 1; x < CW - 1; x++) { const i = y * CW + x; if (op[i] || !(op[i - 1] || op[i + 1] || op[i - CW] || op[i + CW])) continue; put(i, 24, 14, 20); }
        g.putImageData(id, 0, 0);
        // vara dourada com as pontas
        g.fillStyle = '#18100c'; g.fillRect(M - 4, 0, w + 8, 5); g.fillRect(M - 6, 0, 3, 5); g.fillRect(M + w + 3, 0, 3, 5); g.fillStyle = GOLDD; g.fillRect(M - 5, 1, w + 10, 3); g.fillStyle = '#ffe08a'; g.fillRect(M - 5, 1, w + 10, 1);
        const b2 = document.createElement('canvas'); b2.width = CW * 2; b2.height = CH * 2; const q = b2.getContext('2d'); q.imageSmoothingEnabled = false; q.drawImage(c, 0, 0, CW * 2, CH * 2); return b2;
    }
    function frame(b, k, t) {
        const f = ((Math.floor(t / PER * FR) % FR) + FR) % FR, key = k + '|' + f + '|' + b.c + b.d; let c = cache.get(key); if (!c) { c = bake(b, k, f); cache.set(key, c); if (cache.size > 160) cache.delete(cache.keys().next().value); } return c;
    }
    /* cx = meio, y = topo da vara, em unidades do mundo */
    function cloth(ctx, b, cx, y, k, t) { const c = frame(b, k, t), pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = !!(root.Tilt && Tilt.on()); ctx.drawImage(c, Math.round((cx - c.width / 2) / U) * U, Math.round(y / U) * U); ctx.imageSmoothingEnabled = pre; }

    /* de quem é cada construção: a porta de base (house_door com gb) que está em cima dela */
    let own = new Map(), ownAt = -1e9, ownMap = null, far = new Map(), farAt = -1e9;
    function base(o) {
        const now = performance.now(), m = root.gameMaps || gameMaps; if (now - ownAt > 700 || ownMap !== currentMap) { ownAt = now; ownMap = currentMap; own = new Map(); const E = (m[currentMap] && m[currentMap].entities) || []; if (root.HouseSign) for (const d of E) if (d && d.type === 'house_door' && d.gb && d.active !== false) { const h = HouseSign.home(d, E); if (h) own.set(h.id, d); } }
        if (now - farAt > 15000) {   // castelo de um mapa vizinho, visto além da borda (scenery.js)
            farAt = now; far = new Map(); if (root.HouseSign) for (const k of Object.keys(m)) { const E = (m[k] && m[k].entities) || []; for (const d of E) if (d && d.type === 'house_door' && d.gb && d.active !== false) { const h = HouseSign.home(d, E); if (h) far.set(h.id, d); } }
        }
        return own.get(o.id) || far.get(o.id) || null;
    }
    /* onde o pano fica em cada construção: no castelo da guilda, enorme e no meio; nas outras, pequeno, ao lado da porta. */
    const SIDE = { cottage: -34, townhouse: -36, tavern: -46, stone_house: -30, longhouse: -44, cabin: 30, barn: -46, smithy: -46, church: -34, manor: -62, watchtower: 0, wizard_tower: 0, windmill: 0, castle: -52, advhall: -40, tent: 30, market: -34 };
    function spot(o) {
        const d = C.BUILDINGS[o.style] || C.BUILDINGS.cottage, kx = o.w / d.w, ky = o.h / d.h; if (o.style === 'guildhall') return { x: o.x + 120 * kx, y: o.y + 66 * ky, k: 2 };
        const st = (root.HouseSign && HouseSign.DOOR[o.style]) ? o.style : 'cottage', D = root.HouseSign ? HouseSign.DOOR[st] : [d.w / 2, d.h * 0.5]; return { x: o.x + (D[0] + (SIDE[st] || 0)) * kx, y: o.y + Math.min(D[1] * ky - 14, o.h - 92) - (SIDE[st] === 0 ? 70 : 0), k: 1 };
    }
    function hang(ctx, o, t) {
        if (o._ghost && o.style !== 'guildhall') return; const d = base(o); if (!d && o.style !== 'guildhall') return; const b = d ? (root.GuildBase && GuildBase.flag(d.gk)) || GF.NEUTRAL : GF.NEUTRAL, p = spot(o); cloth(ctx, b, p.x, p.y, p.k, t + (o.x * 0.013) % 3);
    }

    /* ============================ PEÇAS DE DENTRO ============================ */
    add('guild_desk', 'Balcão da Recepção', 190, 60, [0.01, 0.4, 0.99, 1], (g, t, o) => {
        shadow(g, 95, 58, 93, 4); wood(g, 3, 25, 184, 33, '#7a4a28'); [10, 45, 80, 115, 150].forEach((x) => { rrect(g, x, 30, 30, 23, 1.4, '#925c34', OUT, 1); g.fillStyle = 'rgba(255,230,180,0.18)'; g.fillRect(x + 1.5, 31.5, 27, 1.6); }); rrect(g, 78, 28, 34, 27, 2, '#2b4c9b', OUT, 1.2); swords(g, 95, 41, 1.05);
        rrect(g, 0, 17, 190, 11, 2, '#b07a45', OUT, 1.4); g.fillStyle = 'rgba(255,240,200,0.3)'; g.fillRect(2, 18.4, 186, 2);
        poly(g, [18, 15, 44, 13, 47, 23, 20, 25], '#f8ecc8', OUT, 0.9); g.fillStyle = '#7a6a5a'; [16.5, 19, 21.5].forEach((y) => g.fillRect(23, y, 17, 1)); limb(g, 52, 21, 60, 6, 1.8, '#fff'); rrect(g, 49, 16, 7, 7, 1.2, '#2a3a5a', OUT, 0.9);
        ell(g, 138, 20, 8, 4, GOLDD, OUT, 1); g.beginPath(); g.arc(138, 18, 6.4, PI, 0); g.closePath(); paint(g, GOLD, OUT, 1); ell(g, 138, 10.6, 1.6, 1.6, '#fff3c0', OUT, 0.7);   // sineta
        [[160, 17, '#9b2233'], [161, 12.6, '#2f7a3c'], [159, 8.2, '#2b4c9b']].forEach((b) => rrect(g, b[0], b[1], 18, 4.6, 0.8, b[2], OUT, 0.8)); });
    add('quest_board', 'Quadro de Missões', 118, 78, null, (g, t, o) => {
        rrect(g, 1, 6, 116, 71, 3, '#5a3a20', OUT, 1.6); rrect(g, 6, 11, 106, 61, 2, '#c49a62', OUT, 1.1); for (let i = 0; i < 40; i++) { g.fillStyle = A.hash(i) > 0.5 ? 'rgba(90,50,20,0.22)' : 'rgba(255,240,200,0.2)'; g.fillRect(8 + A.hash(i * 3) * 100, 13 + A.hash(i * 7) * 56, 2, 2); }
        [[11, 24, 20, 25, '#f8ecc8', -0.06, '#d83a3a'], [35, 23, 22, 18, '#f4e2b0', 0.04, '#2b4c9b'], [61, 25, 18, 26, '#fff6dc', -0.03, '#2f7a3c'], [83, 23, 24, 20, '#f8ecc8', 0.05, '#e8c04a'], [14, 53, 24, 16, '#fff6dc', 0.03, '#6a3a9a'], [42, 45, 16, 24, '#f8ecc8', -0.05, '#d83a3a'], [63, 55, 22, 14, '#f4e2b0', 0.02, '#e8862a'], [89, 47, 18, 22, '#fff6dc', -0.04, '#2b4c9b']].forEach((q, i) => {
            g.save(); g.translate(q[0] + q[2] / 2, q[1] + q[3] / 2); g.rotate(q[5]); rrect(g, -q[2] / 2, -q[3] / 2, q[2], q[3], 0.6, q[4], OUT, 0.9); g.fillStyle = '#8a7a62'; for (let l = 0; l < 3; l++) g.fillRect(-q[2] / 2 + 3, -q[3] / 2 + 5 + l * 3.4, q[2] - 6 - (l === 2 ? 5 : 0), 1.1); if (q[3] > 20) { ell(g, 0, q[3] / 2 - 5, 3.2, 3.2, i % 3 ? '#8a4a4a' : '#5a7a4a', OUT, 0.6); } ell(g, 0, -q[3] / 2 + 1.4, 1.7, 1.7, q[6], OUT, 0.6); g.restore(); });
        rrect(g, 28, 0, 62, 14, 2, '#7a4a28', OUT, 1.4); g.fillStyle = '#ffe9b0'; g.font = 'bold 9px Arial'; g.textAlign = 'center'; g.fillText('MISSÕES', 59, 10.4); g.textAlign = 'start'; }, { wall: true });
    add('guild_chest', 'Arca da Guilda', 84, 62, [0.03, 0.46, 0.97, 1], (g) => {
        shadow(g, 42, 60, 41, 4); g.beginPath(); g.moveTo(3, 32); g.quadraticCurveTo(3, 6, 42, 6); g.quadraticCurveTo(81, 6, 81, 32); g.closePath(); paint(g, lg(g, 0, 6, 0, 32, [[0, '#4a6ab8'], [1, '#22397a']]), OUT, 1.6); [14, 42, 70].forEach((x, i) => { g.beginPath(); g.moveTo(x - 4, 32); g.lineTo(x - 4, i === 1 ? 6 : 11); g.lineTo(x + 4, i === 1 ? 6 : 11); g.lineTo(x + 4, 32); g.closePath(); paint(g, GOLD, OUT, 0.9); });
        wood(g, 2, 31, 80, 28, '#2b4c9b'); [10, 66].forEach((x) => rrect(g, x, 31, 8, 28, 0.8, GOLD, OUT, 0.9)); rrect(g, 1, 29, 82, 6, 1.4, GOLD, OUT, 1.1); rrect(g, 1, 54, 82, 5, 1, GOLDD, OUT, 1); rrect(g, 32, 28, 20, 22, 3, '#ffe08a', OUT, 1.3); swords(g, 42, 38, 0.72, '#7a8090'); [[4, 34], [80, 34], [4, 56], [80, 56]].forEach((q) => ell(g, q[0], q[1], 1.3, 1.3, '#fff3c0', null)); });
    add('honor_board', 'Quadro de Honra', 118, 78, null, (g, t) => {
        rrect(g, 1, 6, 116, 71, 3, '#22397a', OUT, 1.6); rrect(g, 5, 10, 108, 63, 2, '#2b4c9b', GOLD, 1.4);
        [[59, 24, '#ffe08a', GOLD, 13], [27, 32, '#eef1f5', '#c9c8d2', 11], [91, 34, '#e8a868', '#c0763a', 11]].forEach((q, i) => {
            poly(g, [q[0] - 7, q[1] + 6, q[0] - 1, q[1] + 6, q[0] - 3, q[1] + 24, q[0] - 10, q[1] + 22], '#d83a3a', OUT, 0.9); poly(g, [q[0] + 7, q[1] + 6, q[0] + 1, q[1] + 6, q[0] + 3, q[1] + 24, q[0] + 10, q[1] + 22], '#9b2233', OUT, 0.9);
            ell(g, q[0], q[1] + 4, q[4], q[4], q[3], OUT, 1.2); ell(g, q[0], q[1] + 4, q[4] - 3, q[4] - 3, q[2], q[3], 0.8); g.fillStyle = '#3a2410'; g.font = 'bold 11px Arial'; g.textAlign = 'center'; g.fillText(String(i + 1), q[0], q[1] + 8); });
        [[14, 60, 26], [46, 60, 26], [78, 60, 26]].forEach((q) => { rrect(g, q[0], q[1], q[2], 8, 1, '#f8ecc8', OUT, 0.8); g.fillStyle = '#7a6a5a'; g.fillRect(q[0] + 4, q[1] + 3.4, q[2] - 8, 1.4); });
        rrect(g, 34, 0, 50, 13, 2, GOLD, OUT, 1.4); g.fillStyle = '#3a2410'; g.font = 'bold 9px Arial'; g.fillText('HONRA', 59, 9.8); g.textAlign = 'start'; }, { wall: true });
    add('don_box', 'Cofre de Doações', 46, 60, [0.05, 0.6, 0.95, 1], (g) => {
        shadow(g, 23, 58, 21, 4); rrect(g, 8, 34, 30, 24, 2, '#6a4326', OUT, 1.4); rrect(g, 11, 38, 24, 16, 1.4, '#8a5a30', OUT, 0.9); rrect(g, 3, 14, 40, 22, 3, '#2b4c9b', OUT, 1.5); [5, 35].forEach((x) => rrect(g, x, 14, 6, 22, 0.8, GOLD, OUT, 0.9)); rrect(g, 1, 9, 44, 8, 2, GOLD, OUT, 1.3); rrect(g, 15, 11.4, 16, 3, 1, '#1c120a', null);
        ell(g, 23, 26, 6.4, 6.4, GOLDD, OUT, 1); ell(g, 23, 26, 4, 4, '#ffe08a', null); ell(g, 23, 6, 5, 4.6, GOLD, OUT, 1); ell(g, 23, 6, 2.6, 2.4, '#ffe9a0', null); });
    /* estandarte pendurado na parede, dentro da base: sempre o da guilda da sala */
    add('guild_banner', 'Estandarte da Guilda', 60, 88, null, (g) => { g.fillStyle = '#4a4654'; g.fillRect(6, 4, 48, 66); g.fillStyle = GOLD; g.fillRect(2, 0, 56, 4); }, { wall: true });
    C.DECOR.guild_banner.own = (ctx, o, t) => { const b = (root.GuildBase && GuildBase.here()) || GF.NEUTRAL; cloth(ctx, b, o.x + (o.w || 60) / 2, o.y, 1, t + (o.x * 0.013) % 3); };
    if (root.LOS && root.LOS.LOW) ['guild_desk', 'guild_chest', 'don_box'].forEach((k) => root.LOS.LOW.add(k));

    root.GuildArt = { hang, cloth, frame, base, spot, swords };
})(typeof window !== 'undefined' ? window : globalThis);
