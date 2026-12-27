/* ============================================================
   MiniScape 2D - ARTE DA LOJA DO FERREIRO
   A fachada (construção 'smithy_shop') e as peças de dentro: forja, fole, armaduras expostas, balcão, vitrine...
   • Tudo é decoração comum (CATALOG.DECOR), feita com o mesmo kit do castelo (castleart.js): aparece na lista do editor.
   • Volume na câmera inclinada: a casa em HOUSE (tiltwalls.js) e os móveis em M (tiltfurn.js).
   • Cor do metal pelo o.v: 1 bronze, 2 ferro, 3 aço, 4 mithril, 5 ouro, 6 rubro.
   ============================================================ */
(function (root) {
    'use strict';
    const A = root.Art, C = root.CATALOG, K = root.CastleArt && root.CastleArt.kit; if (!A || !A.kit || !C || !K) return;
    const { hash, shade, ell, poly, rrect, limb, lg, glow, tri, paint, OUT, PI, TAU } = A, { bricks, beam, tilesRoof, shadowBase, live, glass, smoke } = A.kit, { add, wood, flame, shadow, GOLD, GOLDD } = K, sin = Math.sin, cos = Math.cos;
    const METAL = ['#c47a38', '#8f96a2', '#d3dce6', '#6f95e0', '#e6b43c', '#b5343c'], PLUME = ['#3f8f62', '#a3243a', '#2b56b8', '#f4f4f4', '#a3243a', '#22202a'];
    const mt = (o, d) => METAL[((o && o.v ? o.v : d || 3) - 1) % METAL.length], mg = (g, x0, x1, c) => lg(g, x0, 0, x1, 0, [[0, shade(c, 0.36)], [0.45, c], [1, shade(c, -0.4)]]);
    const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    /* espada de pé, ponta para cima: x, y = ponta; n = lâmina */
    const sword = (g, x, y, n, c, r) => { g.save(); g.translate(x, y); g.rotate(r || 0); poly(g, [-2.6, 6, 0, 0, 2.6, 6, 2.6, n, -2.6, n], mg(g, -2.6, 2.6, c), OUT, 1); rect(g, -0.5, 6, 1, n - 9, shade(c, -0.3)); rrect(g, -7, n, 14, 3.4, 1.4, GOLD, OUT, 0.9); limb(g, 0, n + 4, 0, n + 11, 2.8, '#5a3420'); ell(g, 0, n + 13, 2.4, 2.4, GOLD, OUT, 0.8); g.restore(); };
    const hammer = (g, x, y, r, s) => { g.save(); g.translate(x, y); g.rotate(r || 0); g.scale(s || 1, s || 1); limb(g, 0, 0, 0, 20, 2.6, '#8a5a30'); rrect(g, -7, -5, 14, 8, 1.4, mg(g, -7, 7, '#9aa2ae'), OUT, 1); g.restore(); };
    const anvilIcon = (g, x, y, s, c) => { poly(g, [x - 11 * s, y - 6 * s, x + 9 * s, y - 6 * s, x + 9 * s, y - 2 * s, x + 3 * s, y + 1 * s, x + 4 * s, y + 5 * s, x - 5 * s, y + 5 * s, x - 4 * s, y + 1 * s, x - 7 * s, y - 2 * s], c, OUT, 0.9 * s); };
    const helm = (g, x, y, s, c, pl) => {   // elmo de frente; x = meio, y = queixo
        g.save(); g.translate(x, y); g.scale(s, s); if (pl) { g.beginPath(); g.moveTo(-1, -19); g.quadraticCurveTo(3, -29, 12, -22); g.quadraticCurveTo(15, -16, 11, -10); g.quadraticCurveTo(8, -18, 1, -17); g.closePath(); paint(g, pl, OUT, 1); }
        g.beginPath(); g.moveTo(-8, 0); g.lineTo(-8.6, -9); g.quadraticCurveTo(-8, -19, 0, -19.4); g.quadraticCurveTo(8, -19, 8.6, -9); g.lineTo(8, 0); g.lineTo(3, 2.4); g.lineTo(-3, 2.4); g.closePath(); paint(g, mg(g, -8, 8, c), OUT, 1.2); rect(g, -7, -11, 14, 3.2, '#12131a'); rect(g, -1, -17, 2, 17, shade(c, 0.42)); rect(g, -5, -5, 3, 1.4, '#22242e'); rect(g, 2.4, -5, 3, 1.4, '#22242e'); g.restore();
    };

    /* ============================ FACHADA ============================
       Mesma medida da ferraria antiga (138 x 108) e a mesma porta (meio em x = 105): a rua e a entrada continuam no lugar. */
    if (C.BUILDINGS) C.BUILDINGS.smithy_shop = { name: 'Loja do Ferreiro', w: 138, h: 108, foot: [0.04, 0.55, 0.96, 1], desc: 'Ferraria fechada, de entrar: pela vidraça se vê o Ferreiro trabalhando, e ele atende lá dentro.' };
    /* o que se vê pela vidraça é a própria loja: a mesma forja, a mesma armadura, as mesmas paredes e o mesmo Ferreiro do interior (smithshop.js), do mesmo lado.
       Pintado em pixels da arte (1 = 2 unidades do mundo); w x h = vidro */
    const smithOf = (o) => { const n = root.SmithShop && SmithShop.smithOf(o); return n === undefined ? { name: 'Ferreiro', dbKey: 'smith_npc' } : n; }, who = (o) => { const n = smithOf(o); return n ? n.dbKey + ':' + n.name : '-'; };   // o ferreiro que está dentro desta loja; null = ninguém
    function inside(g, w, h, t, o) {
        const X = root.PX, S = root.SmithShop, H = X && X.Hum; if (!X || !X.piece || !X.npcLook || !H || !S) return false;
        const tk = Math.floor(t / S.BEAT * 8) / 8, forge = X.piece('great_forge', 80, 80, tk), wallA = X.piece('castle_wall', 96, 104, 0, 2), wallB = X.piece('castle_wall', 96, 104, 0, 8), arm = X.piece('armor_display', 34, 66, 0, 3), npc = smithOf(o), db = npc && typeof npcDB !== 'undefined' && npcDB[npc.dbKey];
        const p = t / S.BEAT, me = npc && H.frameCanvas(Object.assign({}, X.npcLook(A.speciesOf(npc.dbKey, db), db, npc), { view: 'side', frame: 0, step: 0, atk: S.swing(p), sit: false, prop: null, wpn: 'hammer', wpnCol: '#aab2be' })), an = X.World.stationCv('anvil');
        if (!forge || !wallA || !wallB || !arm || (npc && !me) || !an) return false;
        const at = (c, x, y) => g.drawImage(c, Math.round(x) - 8, Math.round(y) - 8), px = (x, y, a, b, c) => rect(g, x, y, a, b, c), split = 39;
        at(wallB, split, -16); g.save(); g.beginPath(); g.rect(0, 0, split, h); g.clip(); at(wallA, -4, -16); g.restore(); px(split - 1, 0, 1, h, 'rgba(20,10,18,0.55)');
        at(forge, -4, h - 39); at(arm, w - 15, h - 31);
        const fx = 29, fy = h + 9; if (me) g.drawImage(me, fx - H.FX, fy - H.FY); const ax = fx + 7, ay = h - 9; px(ax + 4, ay + 8, 9, 8, '#5a3a20'); px(ax + 4, ay + 8, 2, 8, '#7a5230'); g.drawImage(an, ax, ay);
        px(ax + 6, ay, 5, 1, '#ffd24a'); const q = p - S.HIT; if (me && q >= 0 && q < 0.3) for (let i = 0; i < 7; i++) { const b = -PI * (0.1 + 0.8 * i / 6), r = 3 + q * 30; px(Math.round(ax + 8 + cos(b) * r), Math.round(ay + sin(b) * r * 0.8 + q * 14), 1, 1, i % 2 ? '#fff2a8' : '#ffae4a'); }
        px(0, 0, w, 1, 'rgba(16,8,16,0.55)'); px(0, 1, w, 1, 'rgba(16,8,16,0.28)');   // sombra do beiral e o reflexo do vidro
        g.fillStyle = 'rgba(230,244,255,0.13)'; for (let y = 0; y < h; y++) { g.fillRect(w - 8 - Math.round(y * 0.6), y, 4, 1); g.fillRect(w - 2 - Math.round(y * 0.6), y, 1, 1); }
    }
    A.B.smithy_shop = (g, t, o) => {
        shadowBase(g, 2, 107, 134, 5);
        /* chaminé da forja */
        bricks(g, 26, -20, 28, 60, '#8c6a58', 9, 6); rrect(g, 23, -24, 34, 7, 1.4, '#6a6e78', OUT, 1.3); rect(g, 29, -26, 22, 3, '#1a0f0c'); smoke(g, 40, -26, t, hash((o && o.id) || 4)); glow(g, 40, -24, 16, '#ff8a3a', 0.35);
        /* paredes: pedra embaixo, reboco e madeira em cima */
        bricks(g, 8, 46, 122, 60, '#8d919b', 14, 8); [[8, 0], [122, 1]].forEach(([x]) => { for (let y = 48, i = 0; y < 104; y += 9, i++) rrect(g, x - (i % 2 ? 0 : 1.5), y, i % 2 ? 8 : 11, 8, 1, i % 2 ? '#b4b7bf' : '#a5a9b3', OUT, 0.9); });
        rect(g, 8, 98, 122, 8, 'rgba(20,20,34,0.28)');
        /* vidraça grande: por ela se vê a loja */
        rrect(g, 10, 51, 73, 44, 2, '#6b4527', OUT, 1.5); rect(g, 12, 93, 69, 1.6, '#96653c'); rect(g, 13, 55, 67, 37, '#3a2212'); rect(g, 14, 56, 65, 35, '#7a4a30'); glass(g, t, [14, 56, 65, 35], 1.15, 16, inside, who);
        rrect(g, 8, 95, 76, 5, 1.2, '#7a5230', OUT, 1.2); [18, 32, 46, 60, 74].forEach((x, i) => { limb(g, x, 100, x, 102, 1, '#22242c'); ell(g, x, 104, 2.6, 2.8, null, i % 2 ? '#c8a04a' : '#c2c9d4', 1.7); });
        /* porta: arco de pedra, folhas reforçadas e o degrau */
        g.beginPath(); g.moveTo(87, 106); g.lineTo(87, 76); g.arc(105, 76, 18, PI, 0); g.lineTo(123, 106); g.closePath(); paint(g, '#b9bcc4', OUT, 1.5); for (let i = 0; i <= 6; i++) { const a = PI + PI * i / 6; g.strokeStyle = 'rgba(30,30,44,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(105 + cos(a) * 13, 76 + sin(a) * 13); g.lineTo(105 + cos(a) * 18, 76 + sin(a) * 18); g.stroke(); }
        g.save(); g.beginPath(); g.moveTo(92, 106); g.lineTo(92, 77); g.arc(105, 77, 13, PI, 0); g.lineTo(118, 106); g.closePath(); g.fillStyle = lg(g, 92, 0, 118, 0, [[0, '#9a6234'], [1, '#6a3d1e']]); g.fill(); g.strokeStyle = OUT; g.lineWidth = 2; g.stroke(); g.clip();
        [96, 100.5, 109.5, 114].forEach((x) => rect(g, x, 60, 0.9, 48, 'rgba(30,12,4,0.45)')); rect(g, 104.2, 60, 1.7, 48, '#2a1408'); [74, 94].forEach((y) => { rect(g, 92, y, 26, 3.4, '#3a3f4c'); [94.5, 101, 109, 115.5].forEach((x) => rect(g, x - 0.7, y + 1, 1.5, 1.5, '#c2c9d4')); }); g.restore();
        [101.5, 108.5].forEach((x) => ell(g, x, 86, 1.9, 2.3, GOLD, OUT, 0.8)); rrect(g, 84, 104, 42, 4.4, 1, '#c9ccd3', OUT, 1.2);
        /* lampião ao lado da porta */
        limb(g, 129, 66, 124, 66, 1.6, '#2a2d36'); rrect(g, 124, 68, 8, 10, 1.4, '#ffd878', OUT, 1.1); rect(g, 126.6, 70, 2.8, 6, '#fff6cf'); poly(g, [122.6, 68, 133.4, 68, 128, 63.6], '#3a3f4c', OUT, 0.9); glow(g, 128, 73, 15, '#ffc060', 0.4);
        /* telhado: telha escura avermelhada, cumeeira e testeira de madeira */
        const roof = (g) => { g.moveTo(-5, 51); g.lineTo(20, 10); g.lineTo(118, 10); g.lineTo(143, 51); g.closePath(); }; tilesRoof(g, roof, [-5, 10, 148, 42], '#8c3b30', 7, 10);
        rrect(g, 17, 6.6, 104, 6, 2, '#5e2620', OUT, 1.3); rrect(g, -6, 49, 150, 5, 1.4, '#7a5230', OUT, 1.4); for (let x = 2; x < 140; x += 17) rect(g, x, 50.6, 2, 2, '#2f1c0f');
        /* empena com o brasão: martelo e bigorna */
        poly(g, [80, 52, 105, 16, 130, 52], '#d8c39a', OUT, 1.5); g.strokeStyle = '#5a3a20'; g.lineWidth = 3; g.beginPath(); g.moveTo(92, 52); g.lineTo(105, 34); g.lineTo(118, 52); g.stroke();
        [[76, 54, 105, 13], [134, 54, 105, 13]].forEach((q) => limb(g, q[0], q[1], q[2], q[3], 5.4, '#6b3f20')); g.strokeStyle = 'rgba(255,220,170,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(78, 51); g.lineTo(105, 12); g.stroke();
        g.beginPath(); g.moveTo(94, 28); g.lineTo(116, 28); g.lineTo(116, 41); g.quadraticCurveTo(115, 50, 105, 54); g.quadraticCurveTo(95, 50, 94, 41); g.closePath(); paint(g, lg(g, 94, 0, 116, 0, [[0, '#c23a3a'], [1, '#8a1f2a']]), OUT, 1.6); hammer(g, 109, 32, 0.75, 0.62); anvilIcon(g, 105, 45, 0.62, GOLD);
        /* barril de espadas na frente, à esquerda */
        [[-1.5, -0.12, '#d3dce6'], [2.5, 0.02, '#c47a38'], [6, 0.14, '#d3dce6']].forEach((q) => { g.save(); g.translate(1 + q[0], 78); g.rotate(q[1]); rrect(g, -1, 0, 2, 5, 0.6, '#5a3420', OUT, 0.7); rrect(g, -4, 5, 8, 2.2, 0.8, GOLD, OUT, 0.7); rect(g, -1.4, 7, 2.8, 10, q[2]); g.restore(); });
        rrect(g, -6, 90, 18, 17, 3, lg(g, -6, 0, 12, 0, [[0, '#a4713a'], [1, '#5a3a1a']]), OUT, 1.2); [94, 102].forEach((y) => rect(g, -6, y, 18, 1.8, '#2e323c'));
    };
    if (root.TownArt && root.TownArt.HOOK) root.TownArt.HOOK.smithy_shop = [126, 58];

    /* ============================ PEÇAS DE DENTRO ============================ */
    add('great_forge', 'Forja Grande', 176, 176, [0.02, 0.72, 0.98, 1], (g, t) => {
        shadow(g, 88, 172, 86, 6);
        bricks(g, 58, 0, 60, 66, '#7f7a80', 15, 9); rect(g, 58, 0, 8, 66, 'rgba(255,255,255,0.1)'); rect(g, 108, 0, 10, 66, 'rgba(0,0,0,0.22)'); g.strokeStyle = OUT; g.lineWidth = 2; g.strokeRect(58, -2, 60, 70);
        poly(g, [54, 60, 122, 60, 158, 98, 18, 98], lg(g, 0, 60, 0, 98, [[0, '#b0693c'], [1, '#6e3b20']]), OUT, 2); g.strokeStyle = 'rgba(255,214,150,0.5)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(56, 63); g.lineTo(120, 63); g.stroke(); [[70, 40], [88, 88], [106, 136]].forEach((q) => { g.strokeStyle = 'rgba(40,16,6,0.4)'; g.beginPath(); g.moveTo(q[0], 62); g.lineTo(q[1], 97); g.stroke(); });   // coifa de cobre
        rrect(g, 12, 96, 152, 9, 2, '#4a4e5a', OUT, 1.6); for (let x = 20; x < 160; x += 14) ell(g, x, 100.5, 1.7, 1.7, '#b9c0cc', null);
        bricks(g, 6, 104, 164, 68, '#8a868e', 18, 10); g.strokeStyle = OUT; g.lineWidth = 2; g.strokeRect(6, 104, 164, 68); [6, 152].forEach((x) => { for (let y = 105, i = 0; y < 166; y += 13, i++) rrect(g, x + (i % 2 ? 0 : (x > 20 ? -4 : 0)), y, i % 2 ? 18 : 22, 12, 1.4, i % 2 ? '#a7a3ab' : '#bab6bd', OUT, 1.1); });
        const hole = () => { g.beginPath(); g.moveTo(40, 158); g.lineTo(40, 132); g.quadraticCurveTo(42, 110, 88, 109); g.quadraticCurveTo(134, 110, 136, 132); g.lineTo(136, 158); g.closePath(); };
        hole(); g.fillStyle = '#1a0a08'; g.fill(); g.save(); hole(); g.clip(); g.fillStyle = lg(g, 0, 110, 0, 158, [[0, '#3a100a'], [0.5, '#9a2f10'], [1, '#ff8a2a']]); g.fillRect(36, 106, 104, 56);
        for (let i = 0; i < 9; i++) { const x = 48 + i * 10, s = 2.1 + (i % 3) * 0.5 + (i > 2 && i < 6 ? 0.9 : 0); flame(g, x, 152, t, i * 2.1, s); }
        for (let i = 0; i < 13; i++) ell(g, 44 + i * 7.4, 155 - (i % 2) * 3, 5, 4, i % 3 ? '#3a1a14' : '#ff7a24', '#1a0806', 0.9); for (let i = 0; i < 6; i++) { const p = (t + i / 6) % 1; rect(g, 56 + i * 12 + sin(i * 9) * 5, 146 - p * 34, 2.2, 2.2, i % 2 ? '#ffe08a' : '#ffae4a'); } g.restore();
        hole(); g.strokeStyle = OUT; g.lineWidth = 2.4; g.stroke(); for (let i = 0; i <= 8; i++) { const x = 40 + i * 12, y = 109 + Math.pow(Math.abs(i - 4) / 4, 2.4) * 18; g.save(); g.translate(x, y - 3); g.rotate((i - 4) * 0.16); rrect(g, -5.6, -4, 11, 9, 1, i === 4 ? '#d3cfd6' : '#aaa6ae', OUT, 1.1); g.restore(); }
        rrect(g, 34, 157, 108, 8, 1.6, '#5a5e6a', OUT, 1.5); rrect(g, 98, 151, 26, 5, 1, lg(g, 98, 0, 124, 0, [[0, '#fff2a0'], [0.5, '#ff9a3a'], [1, '#8a3a20']]), OUT, 1.1); limb(g, 122, 153, 140, 160, 2.6, '#6a6f7c');   // barra em brasa esperando
    }, { per: 1, n: 8, light: [0.8, 190] });
    add('bellows', 'Fole', 74, 50, [0.05, 0.55, 0.95, 1], (g, t) => {
        const k = 0.5 + 0.5 * sin(t * TAU), h = 13 + k * 9; shadow(g, 37, 47, 34, 4); [14, 52].forEach((x) => rrect(g, x, 34, 6, 13, 1, '#5a3a20', OUT, 1.2)); limb(g, 60, 33, 73, 33, 5, '#8a8f9a');
        poly(g, [6, 34 - h, 60, 29, 60, 37, 6, 37], lg(g, 0, 12, 0, 37, [[0, '#a4623a'], [1, '#5e2f1a']]), OUT, 1.4); g.strokeStyle = 'rgba(30,10,4,0.55)'; g.lineWidth = 1.4; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(7, 34 - h + (h + 2) * i / 4); g.lineTo(60, 30 + i * 1.6); g.stroke(); }
        poly(g, [0, 31 - h, 62, 26, 63, 30, 0, 36 - h], '#c08a50', OUT, 1.3); rrect(g, 0, 35, 63, 5, 1.4, '#a06a38', OUT, 1.3); [[12, 33.4 - h], [30, 31.5 - h * 0.6], [48, 30 - h * 0.25]].forEach((q) => ell(g, q[0], q[1], 1.4, 1.4, GOLD, null)); limb(g, 2, 33 - h, 2, 20 - h, 2.6, '#6a4022');
    }, { per: 2.4, n: 8 });
    add('quench_barrel', 'Tina de Têmpera', 44, 50, [0.08, 0.5, 0.92, 1], (g, t) => {
        shadow(g, 22, 47, 20, 4); rrect(g, 4, 18, 36, 29, 5, lg(g, 4, 0, 40, 0, [[0, '#b07c44'], [0.4, '#8f5f30'], [1, '#4f3014']]), OUT, 1.5); [11, 18, 25, 32].forEach((x) => rect(g, x, 20, 1.2, 26, 'rgba(30,14,4,0.4)')); [25, 39].forEach((y) => rect(g, 4, y, 36, 3, '#3a3f4c'));
        ell(g, 22, 18, 18, 6, '#6e4a26', OUT, 1.4); ell(g, 22, 18, 15, 4.4, '#2f7fae', null); ell(g, 18 + sin(t * TAU) * 2, 17.4, 6, 1.5, '#8fd4f2', null); limb(g, 29, 17, 35, 3, 2.8, '#6a4022'); rect(g, 27, 13, 4, 5, '#ff9a3a');
        for (let i = 0; i < 4; i++) { const p = (t + i / 4) % 1; ell(g, 28 + sin(i * 4 + p * 4) * 4, 12 - p * 14, 2 + p * 3, 2 + p * 2.4, 'rgba(228,236,244,' + (0.95 - p * 0.3).toFixed(2) + ')', null); }
    }, { per: 1.8, n: 8 });
    add('coal_pile', 'Monte de Carvão', 64, 40, [0.06, 0.45, 0.94, 1], (g) => { shadow(g, 32, 37, 30, 4); [[12, 32], [22, 33], [33, 33], [44, 33], [53, 32], [17, 25], [28, 25], [39, 25], [48, 26], [24, 17], [35, 17], [30, 10]].forEach((q, i) => { const r = 7 + (i * 7 % 3); poly(g, [q[0] - r, q[1] + 1, q[0] - r * 0.5, q[1] - r * 0.8, q[0] + r * 0.5, q[1] - r * 0.9, q[0] + r, q[1], q[0] + r * 0.4, q[1] + r * 0.6, q[0] - r * 0.6, q[1] + r * 0.6], i % 3 ? '#2c2e3a' : '#383b4a', '#0c0c12', 1.1); rect(g, q[0] - 3, q[1] - 4, 3.6, 1.8, '#6a7088'); }); limb(g, 50, 30, 62, 3, 2.8, '#8a5a30'); poly(g, [44, 24, 56, 28, 50, 38, 41, 33], '#8a929e', OUT, 1.2); });
    add('ingot_stack', 'Pilha de Barras', 56, 36, [0.05, 0.4, 0.95, 1], (g, t, o) => { const c = mt(o, 1); shadow(g, 28, 33, 26, 3.6); const bar = (x, y) => { poly(g, [x, y + 9, x + 3, y, x + 14, y, x + 17, y + 9], shade(c, -0.08), OUT, 1.2); rect(g, x + 4, y + 1.2, 9, 2.4, shade(c, 0.4)); }; [2, 20, 37].forEach((x) => bar(x, 24)); [11, 28].forEach((x) => bar(x, 14.4)); bar(19.5, 5); });
    add('grindstone', 'Rebolo de Afiar', 60, 54, [0.08, 0.6, 0.92, 1], (g, t) => { shadow(g, 30, 51, 27, 4); [[8, 1], [52, -1]].forEach((q) => limb(g, q[0], 50, q[0] + q[1] * 11, 24, 4.6, '#7a4c28')); rrect(g, 5, 40, 50, 5, 1.4, '#6a4022', OUT, 1.2); ell(g, 30, 25, 18, 18, lg(g, 12, 0, 48, 0, [[0, '#c9c4bb'], [1, '#8d877e']]), OUT, 1.6); ell(g, 30, 25, 12, 12, null, 'rgba(60,50,44,0.45)', 1.4); const a = t * TAU; [0, 2.1, 4.2].forEach((k) => rect(g, 29 + cos(a + k) * 14, 24 + sin(a + k) * 14, 2.4, 2.4, '#7a746c')); ell(g, 30, 25, 4, 4, '#4a4e5a', OUT, 1.1); limb(g, 30, 25, 30 + cos(a) * 9, 25 + sin(a) * 9, 2.4, '#3a3f4c'); }, { per: 2.4, n: 8 });
    add('workbench', 'Bancada do Ferreiro', 116, 58, [0.02, 0.5, 0.98, 1], (g) => {
        shadow(g, 58, 55, 55, 4); [6, 98].forEach((x) => rrect(g, x, 30, 12, 25, 1.4, '#6a4022', OUT, 1.4)); rrect(g, 16, 40, 84, 5, 1, '#5a3418', OUT, 1.2); wood(g, 2, 22, 112, 12, '#a06a38'); rect(g, 4, 23.4, 108, 2, '#cf9a5c');
        rrect(g, 90, 12, 16, 12, 1.4, mg(g, 90, 106, '#8f96a2'), OUT, 1.3); rrect(g, 86, 9, 24, 5, 1, '#6a7180', OUT, 1.2);   // morsa
        g.save(); g.translate(14, 18); g.rotate(-0.04); poly(g, [0, 1, 9, -2.6, 46, -2.6, 46, 4, 9, 4], mg(g, 0, 46, '#d3dce6'), OUT, 1.1); rrect(g, 46, -6, 3.6, 13, 1.2, GOLD, OUT, 1); rrect(g, 49, -1.6, 13, 4.4, 1.4, '#7a2430', OUT, 1); g.restore(); hammer(g, 72, 14, 1.35, 0.8); [[24, 46], [36, 48], [80, 48]].forEach((q) => rrect(g, q[0], q[1] - 3, 13, 6, 1, '#c47a38', OUT, 1));
    });
    add('shop_counter', 'Balcão da Loja', 148, 62, [0.01, 0.44, 0.99, 1], (g) => {
        shadow(g, 74, 59, 72, 4); rrect(g, 4, 32, 140, 27, 1.6, lg(g, 0, 32, 0, 59, [[0, '#8a552c'], [1, '#5a3318']]), OUT, 1.6); for (let i = 0; i < 4; i++) { rrect(g, 9 + i * 33, 37, 30, 17, 1.4, '#754522', '#3a1e0c', 1.3); rect(g, 11 + i * 33, 38.4, 26, 1.4, '#a8713e'); anvilIcon(g, 24 + i * 33, 46.5, 0.6, i % 2 ? '#c2c9d4' : GOLD); }
        wood(g, 1, 24, 146, 9, '#b57c44'); rect(g, 3, 25.2, 142, 1.8, '#e0ac6c');
        helm(g, 24, 23, 0.86, METAL[2], '#a3243a');   // o que está em cima: elmo, balança, barras, adaga e moedas
        limb(g, 62, 24, 62, 6, 2.4, GOLDD); limb(g, 50, 9, 74, 9, 2, GOLD); [[50, 17], [74, 15]].forEach((q) => { limb(g, q[0], 9, q[0], q[1], 0.9, '#6a4410'); ell(g, q[0], q[1] + 1, 6, 2.6, GOLD, OUT, 1); }); rrect(g, 56, 21, 12, 3.4, 1, GOLDD, OUT, 1);
        [[88, 18], [98, 18], [93, 13]].forEach((q, i) => poly(g, [q[0], q[1] + 6, q[0] + 2, q[1], q[0] + 9, q[1], q[0] + 11, q[1] + 6], METAL[i], OUT, 1)); [[124, 21], [129, 22], [134, 21], [127, 18.4], [131, 18.4]].forEach((q) => ell(g, q[0], q[1], 3.4, 2.4, '#ffd84a', '#7a4a10', 0.9)); ell(g, 117, 18, 5, 5.6, '#8a5a34', OUT, 1.2); rect(g, 114.6, 12, 5, 2, '#c23a3a');
    });
    add('sword_case', 'Vitrine da Espada', 104, 66, [0.02, 0.46, 0.98, 1], (g, t, o) => {
        const c = mt(o, 4); shadow(g, 52, 63, 50, 4); rrect(g, 4, 38, 96, 25, 1.6, lg(g, 0, 38, 0, 63, [[0, '#7a4a28'], [1, '#4a2814']]), OUT, 1.6); [8, 54].forEach((x) => { rrect(g, x, 42, 42, 16, 1.4, '#63381c', '#2e1608', 1.2); }); rrect(g, 42, 45, 20, 9, 1, GOLD, OUT, 1.1);
        rrect(g, 2, 12, 100, 27, 2, '#5e1826', OUT, 1.5); rect(g, 5, 15, 94, 21, '#8f2338'); rect(g, 5, 15, 94, 3, '#6e1828'); [[16, 32], [88, 32]].forEach((q) => ell(g, q[0], q[1], 2, 2, GOLD, null));
        g.save(); g.translate(92, 26); g.rotate(-PI / 2); poly(g, [-4, -72, 0, -82, 4, -72, 4, -20, -4, -20], mg(g, -4, 4, c), OUT, 1.2); rect(g, -0.8, -72, 1.6, 50, shade(c, 0.5)); rrect(g, -9, -21, 18, 4, 1.6, GOLD, OUT, 1.1); limb(g, 0, -16, 0, -7, 3.4, '#2b3a78'); ell(g, 0, -4, 3, 3, '#e8405a', OUT, 1); g.restore();
        g.strokeStyle = 'rgba(214,240,255,0.85)'; g.lineWidth = 1.6; g.strokeRect(3.4, 13, 97, 25); poly(g, [16, 14, 27, 14, 14, 37, 5, 37, 5, 33], 'rgba(226,246,255,0.75)', null); poly(g, [34, 14, 38, 14, 25, 37, 21, 37], 'rgba(226,246,255,0.7)', null); [[2, 12], [98, 12]].forEach((q) => rrect(g, q[0], q[1] - 2, 5, 29, 1, GOLD, OUT, 1));
    });
    add('armor_display', 'Armadura Exposta', 54, 104, [0.05, 0.84, 0.95, 1], (g, t, o) => {
        const c = mt(o, 3), pl = PLUME[((o && o.v ? o.v : 3) - 1) % PLUME.length], D2 = shade(c, -0.18); shadow(g, 27, 101, 25, 4); rrect(g, 3, 90, 48, 12, 1.6, '#8d8a94', OUT, 1.5); rrect(g, 1, 85, 52, 7, 1.6, '#c3c0c8', OUT, 1.4); rrect(g, 17, 93, 20, 6, 1, GOLD, OUT, 1);
        limb(g, 27, 86, 27, 30, 4, '#6a4022');
        [[17, 0], [29, 0]].forEach((q) => { rrect(g, q[0] - 1, 60, 10, 14, 2, mg(g, q[0], q[0] + 9, D2), OUT, 1.2); rrect(g, q[0], 71, 8.6, 13, 2, mg(g, q[0], q[0] + 9, c), OUT, 1.2); ell(g, q[0] + 4, 71, 4, 3, shade(c, 0.2), OUT, 1); rrect(g, q[0] - 2, 82, 12, 4.6, 1.8, mg(g, q[0], q[0] + 9, D2), OUT, 1.1); });   // pernas
        [[8, 1], [46, -1]].forEach((q) => { limb(g, q[0] + q[1] * 1, 36, q[0], 50, 7, D2); rrect(g, q[0] - 4.6, 48, 9.4, 10, 2.4, mg(g, q[0] - 5, q[0] + 5, c), OUT, 1.2); });   // braços e manoplas
        poly(g, [13, 30, 41, 30, 43, 40, 38, 56, 16, 56, 11, 40], mg(g, 12, 42, c), OUT, 1.5); g.strokeStyle = shade(c, -0.5); g.lineWidth = 1.3; g.beginPath(); g.moveTo(27, 31); g.lineTo(27, 55); g.moveTo(15, 42); g.quadraticCurveTo(21, 48, 27, 44); g.quadraticCurveTo(33, 48, 39, 42); g.stroke(); poly(g, [23, 33, 31, 33, 27, 39], GOLD, OUT, 0.9);
        rrect(g, 14, 54, 26, 5, 1.2, '#6a3a20', OUT, 1.1); rrect(g, 24, 53.4, 6, 6, 1, GOLD, OUT, 1); [[15, 58], [23, 60], [31, 58]].forEach((q) => rrect(g, q[0], q[1], 8, 9, 1.6, mg(g, q[0], q[0] + 8, c), OUT, 1.1));
        [[10, 32], [44, 32]].forEach((q) => { ell(g, q[0], q[1], 8.4, 6.8, mg(g, q[0] - 8, q[0] + 8, c), OUT, 1.4); ell(g, q[0], q[1] + 3.4, 6, 3, null, shade(c, -0.45), 1.2); ell(g, q[0] - 2, q[1] - 2.6, 2.6, 1.6, shade(c, 0.5), null); }); helm(g, 27, 27, 1.12, c, pl);
    });
    /* de pendurar */
    add('shield_wall', 'Escudo de Parede', 50, 58, null, (g, t, o) => {
        const c = mt(o, 2), f = ['#2f6b4a', '#a3243a', '#2b4c9b', '#e9e3d2', '#7a2430', '#22202a'][((o && o.v ? o.v : 2) - 1) % 6], S = (k) => { g.beginPath(); g.moveTo(5 + k, 6 + k); g.quadraticCurveTo(25, 2 + k * 1.6, 45 - k, 6 + k); g.lineTo(45 - k, 28); g.quadraticCurveTo(43 - k, 46 - k, 25, 56 - k * 1.3); g.quadraticCurveTo(7 + k, 46 - k, 5 + k, 28); g.closePath(); }; S(0); paint(g, mg(g, 5, 45, c), OUT, 1.6); S(5); paint(g, f, shade(f, -0.5), 1.4);
        g.save(); S(5); g.clip(); rect(g, 21.5, 0, 7, 60, shade(c, 0.12)); rect(g, 0, 22, 50, 7, shade(c, 0.12)); g.restore(); ell(g, 25, 25.5, 6, 6, GOLD, OUT, 1.3); [[10, 11], [40, 11], [10, 30], [40, 30]].forEach((q) => ell(g, q[0], q[1], 1.6, 1.6, shade(c, 0.5), null));
    }, { wall: 1 });
    add('sword_wall', 'Armas Cruzadas', 74, 62, null, (g, t, o) => { const c = mt(o, 3); rrect(g, 18, 14, 38, 36, 4, '#6a3d1e', OUT, 1.5); rrect(g, 22, 18, 30, 28, 3, '#8a5530', '#3e200c', 1.1); sword(g, 7, 6, 42, c, -0.78); sword(g, 67, 6, 42, c, 0.78); ell(g, 37, 33, 6.6, 6.6, mg(g, 30, 44, c), OUT, 1.4); ell(g, 37, 33, 2.4, 2.4, GOLD, null); }, { wall: 1 });
    add('axe_wall', 'Machado de Parede', 44, 66, null, (g, t, o) => { const c = mt(o, 3); limb(g, 22, 62, 22, 6, 4, '#7a4c28'); [1, -1].forEach((s) => { g.beginPath(); g.moveTo(22 + s * 2, 10); g.quadraticCurveTo(22 + s * 12, 10, 22 + s * 19, 3); g.quadraticCurveTo(22 + s * 23, 18, 22 + s * 19, 33); g.quadraticCurveTo(22 + s * 12, 26, 22 + s * 2, 26); g.closePath(); paint(g, mg(g, 22 + s * 2, 22 + s * 20, c), OUT, 1.4); }); rrect(g, 17, 9, 10, 18, 2, GOLDD, OUT, 1.2); [44, 50, 56].forEach((y) => rect(g, 19.6, y, 5, 2, '#c23a3a')); }, { wall: 1 });
    add('tool_wall', 'Ferramentas na Parede', 104, 56, null, (g) => { wood(g, 2, 6, 100, 7, '#7a4c28'); for (let i = 0; i < 6; i++) { const x = 12 + i * 16; limb(g, x, 9, x, 14, 1.6, '#c2c9d4'); if (i % 3 === 0) { limb(g, x, 14, x, 40, 2.8, '#9a6838'); rrect(g, x - 8, 38, 16, 9, 1.6, mg(g, x - 8, x + 8, '#8f96a2'), OUT, 1.2); } else if (i % 3 === 1) { limb(g, x - 1, 14, x - 5, 46, 2.2, '#5a606e'); limb(g, x + 1, 14, x + 5, 46, 2.2, '#6a7180'); ell(g, x, 25, 2.4, 2.4, '#c2c9d4', OUT, 1); } else { limb(g, x, 14, x, 28, 2.8, '#9a6838'); poly(g, [x - 3.4, 28, x + 3.4, 28, x + 2.4, 50, x, 54, x - 2.4, 50], mg(g, x - 3, x + 3, '#d3dce6'), OUT, 1.1); } } }, { wall: 1 });
    add('helmet_shelf', 'Prateleira de Elmos', 132, 62, null, (g) => { [0, 1, 2, 3].forEach((i) => helm(g, 20 + i * 31, 44, 1.2, METAL[i], PLUME[i])); wood(g, 1, 46, 130, 7, '#8a5630'); rect(g, 3, 47.2, 126, 1.6, '#c08a50'); [12, 116].forEach((x) => poly(g, [x, 53, x + 6, 53, x + 3, 61], '#5a3418', OUT, 1.1)); }, { wall: 1 });
    root.ForgeArt = { METAL };
})(typeof window !== 'undefined' ? window : globalThis);
