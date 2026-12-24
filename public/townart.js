/* ============================================================
   MiniScape 2D - ARTE DAS CIDADES
   Desenhos que dão vida às cidades (usados por towns.js e pelo editor):
   • chafariz de dois andares com água caindo, barracas de feira por mercadoria (o.v) e estandartes que balançam;
   • placa de loja pendurada na parede de qualquer casa (o.sign), que balança de leve;
   • decoração de rua: bancos, floreiras, canteiros, varais, bandeirolas, quadro de avisos, mesas, horta, espantalho…
   Tudo em desenho vetorial; o pixelbuild.js converte para pixel art. Os que se mexem têm ciclo fechado (sem "pulo" no fim).
   ============================================================ */
(function (root) {
    'use strict';
    const A = root.Art, C = root.CATALOG; if (!A || !A.kit || !C) return;
    const { hash, shade, ell, poly, rrect, limb, lg, rg, glow, tri, paint, OUT, PI, TAU } = A, { bricks, beam, live, shadowBase } = A.kit, B = A.B, D = A.D;
    const sin = Math.sin, cos = Math.cos, abs = Math.abs;
    const shadow = (g, x, y, rx, ry) => ell(g, x, y, rx, ry, 'rgba(0,0,0,0.25)');
    const seedOf = (o) => (typeof (o && o.id) === 'number' ? o.id : 1);
    const FLOWER = ['#ff5f7e', '#ffd54a', '#ff8f3a', '#fff4f4', '#c66bff', '#ff9ac8', '#6ab8ff'];
    const blooms = (g, x, y, w, h, n, sd, r) => { for (let i = 0; i < n; i++) { const px = x + (i + 0.5) / n * w + (hash(sd + i) - 0.5) * 3, py = y + hash(sd + i * 3 + 1) * h; ell(g, px, py + 1.4, r + 0.9, r + 0.4, '#2f7a38', null); ell(g, px, py, r, r, FLOWER[Math.floor(hash(sd + i * 7 + 2) * FLOWER.length)], null); ell(g, px, py, r * 0.36, r * 0.36, '#fff0a0', null); } };

    /* ---------- placas penduradas ---------- */
    const ICON = {
        caneca(g) { rrect(g, -4.4, -4, 7, 9, 1.4, '#e0a84a', OUT, 0.9); rrect(g, -4.8, -6, 7.8, 3, 1.4, '#fffbe8', OUT, 0.7); g.strokeStyle = OUT; g.lineWidth = 1.6; g.beginPath(); g.arc(3.4, 0.6, 2.4, -1.3, 1.3); g.stroke(); },
        pao(g) { ell(g, 0, 0.6, 6.4, 3.8, '#d98f3f', OUT, 1); g.strokeStyle = '#f7d79a'; g.lineWidth = 1.4; [-3, 0, 3].forEach((x) => { g.beginPath(); g.moveTo(x - 1, -1.6); g.lineTo(x + 1, 1.8); g.stroke(); }); },
        pocao(g) { ell(g, 0, 2, 4.6, 4.4, '#b04ae0', OUT, 1); rrect(g, -1.7, -6, 3.4, 5, 0.6, '#d8c8f0', OUT, 0.8); rrect(g, -2.2, -7, 4.4, 2, 0.6, '#8a5a30', OUT, 0.6); ell(g, -1.4, 1, 1.2, 1.2, '#f0d0ff', null); },
        espada(g) { g.save(); g.rotate(0.7); rrect(g, -1.4, -8, 2.8, 11, 0.6, '#e4ebf2', OUT, 0.8); rrect(g, -4, 2.4, 8, 2, 0.6, '#e8c04a', OUT, 0.7); rrect(g, -1, 4.4, 2, 3.4, 0.6, '#7a4a24', OUT, 0.6); g.restore(); },
        peixe(g) { ell(g, -1, 0, 5.4, 3.2, '#5ab0d8', OUT, 1); tri(g, 3.6, 0, 7.4, -3, 7.4, 3, '#3a88b8', OUT, 0.8); ell(g, -3.4, -0.7, 0.8, 0.8, '#102030', null); },
        livro(g) { rrect(g, -5.6, -4, 5.4, 8, 0.8, '#c84a3a', OUT, 0.9); rrect(g, 0.2, -4, 5.4, 8, 0.8, '#c84a3a', OUT, 0.9); g.fillStyle = '#fff4d8'; g.fillRect(-4.6, -3, 3.8, 6); g.fillRect(1, -3, 3.8, 6); },
        cama(g) { rrect(g, -6.4, -1, 12.8, 4.4, 0.8, '#4a7ac8', OUT, 0.9); rrect(g, -6, -3.4, 4.6, 3.2, 1, '#ffffff', OUT, 0.7); g.fillStyle = '#6a4326'; g.fillRect(-6.6, 3, 1.8, 2.6); g.fillRect(4.8, 3, 1.8, 2.6); },
        tecido(g) { rrect(g, -5.4, -4, 10.8, 4, 1.6, '#d84a7a', OUT, 0.9); rrect(g, -5.4, 0, 10.8, 4, 1.6, '#4a9ad8', OUT, 0.9); ell(g, 4.4, -2, 1, 1.3, '#fff', null); ell(g, 4.4, 2, 1, 1.3, '#fff', null); },
        flor(g) { for (let k = 0; k < 5; k++) { const a = k * TAU / 5 - PI / 2; ell(g, cos(a) * 3.4, sin(a) * 3.4, 2.4, 2.4, '#ff6f9c', OUT, 0.5); } ell(g, 0, 0, 2.2, 2.2, '#ffd54a', OUT, 0.5); },
        queijo(g) { poly(g, [-6, 3, 5.6, -4, 5.6, 4, -6, 4.6], '#f4c84a', OUT, 1); ell(g, 1, 1.6, 1.1, 1.1, '#c8922a', null); ell(g, 4, -0.4, 0.9, 0.9, '#c8922a', null); },
        moeda(g) { ell(g, 0, 0, 5.2, 5.2, '#e8b83a', OUT, 1); ell(g, 0, 0, 3.2, 3.2, '#ffe27a', null); g.fillStyle = '#a87a1a'; g.fillRect(-0.8, -2.4, 1.6, 4.8); },
        bigorna(g) { rrect(g, -5, -3.4, 10, 3.4, 0.8, '#4a4e58', OUT, 0.9); rrect(g, -2, 0, 4, 2.4, 0.4, '#4a4e58', null); rrect(g, -4, 2.2, 8, 2.4, 0.6, '#363a44', OUT, 0.8); },
        lua(g) { ell(g, 0, 0, 5, 5, '#ffe27a', OUT, 0.9); ell(g, 2.4, -1.2, 4.2, 4.2, '#3a4f8a', null); },
        cenoura(g) { tri(g, -3, -2, 3, -2, 0, 6.4, '#ff8a2a', OUT, 0.9); [-2, 0, 2].forEach((x) => limb(g, 0, -2, x, -6, 1.4, '#4aa84a', false)); },
        tesoura(g) { limb(g, -3, 4, 3, -6, 1.6, '#dfe6ee'); limb(g, 3, 4, -3, -6, 1.6, '#dfe6ee'); ell(g, -3.4, 4.4, 1.9, 1.9, null, '#c84a3a', 1.6); ell(g, 3.4, 4.4, 1.9, 1.9, null, '#c84a3a', 1.6); }
    };
    // onde a placa se prende em cada casa: canto direito da parede, abaixo do beiral
    const HOOK = { cottage: [94, 58], townhouse: [108, 87], stone_house: [104, 60], longhouse: [142, 56], manor: [178, 92], cabin: [78, 47], barn: [138, 68], smithy: [130, 56], tavern: [150, 66], church: [134, 104], watchtower: [62, 100], wizard_tower: [66, 120], windmill: [80, 118] };
    function hangSign(g, t, o, style) {
        const h = HOOK[style], ic = ICON[o.sign]; if (!h || !ic) return; const x = h[0], y = h[1];
        limb(g, x - 1, y, x + 23, y, 2.6, '#33302f'); limb(g, x - 1, y + 9, x + 9, y, 1.8, '#33302f'); ell(g, x + 24, y, 1.8, 1.8, '#e8c04a', OUT, 0.6);
        live(g, t, [x - 6, y - 2, 38, 36], TAU / 1.7, 14, (g, t) => {
            g.save(); g.translate(x + 13, y); g.rotate(sin(t * 1.7) * 0.17); limb(g, -6, 0, -6, 6, 1.2, '#55504e', false); limb(g, 6, 0, 6, 6, 1.2, '#55504e', false);
            rrect(g, -10.5, 5, 21, 20, 3, '#7a4a24', OUT, 1.2); rrect(g, -8.5, 7, 17, 16, 2, '#f6e7bd', null); g.translate(0, 15); ic(g); g.restore();
        });
    }
    Object.keys(HOOK).forEach((k) => { const f = B[k]; if (!f || f._sign) return; B[k] = (g, t, o) => { f(g, t, o); if (o && o.sign) hangSign(g, t, o, k); }; B[k]._sign = true; });

    /* ---------- barracas de feira: cada mercadoria com toldo, produtos e enfeites próprios ---------- */
    const heap = (g, x, y, w, cols, sd, r) => { for (let row = 0; row < 2; row++) { const n = Math.max(2, Math.floor(w / (r * 1.75)) - row); for (let i = 0; i < n; i++) { const px = x + w / 2 + (i - (n - 1) / 2) * r * 1.75, py = y - row * r * 1.25; ell(g, px, py, r, r, cols[Math.floor(hash(sd + i * 3 + row * 11) * cols.length)], OUT, 0.7); ell(g, px - r * 0.3, py - r * 0.35, r * 0.3, r * 0.3, 'rgba(255,255,255,0.7)', null); } } };
    const fish = (g, x, y, c) => { ell(g, x, y, 4.6, 2.3, c, OUT, 0.7); tri(g, x + 3.6, y, x + 7, y - 2.4, x + 7, y + 2.4, c, OUT, 0.6); g.fillStyle = '#10202a'; g.fillRect(x - 3, y - 1, 1.2, 1.2); };
    const STALL = [
        { c: ['#d8402f', '#fff1d6'], box: [(g, x) => heap(g, x, 45, 20, ['#e2402f', '#f0584a'], 3, 3), (g, x) => heap(g, x, 45, 20, ['#ff9a2f', '#ffb84a'], 9, 3), (g, x) => heap(g, x, 45, 20, ['#6cbf4a', '#8fd85a'], 17, 3)], hang: (g) => { for (let i = 0; i < 4; i++) ell(g, (i % 2) * 3 - 1.5, 3 + i * 2.6, 2.2, 2.6, '#f4d43a', OUT, 0.5); } },
        { c: ['#2f78c0', '#f2f8ff'], box: [(g, x) => { fish(g, x + 6, 45, '#8fc3dc'); fish(g, x + 12, 42, '#6aa6c8'); }, (g, x) => { fish(g, x + 6, 45, '#f0906a'); fish(g, x + 12, 42, '#f7a884'); }, (g, x) => heap(g, x, 45, 20, ['#d8483a', '#e86a4a'], 5, 2.7)], hang: (g) => { g.save(); g.translate(0, 8); g.rotate(PI / 2); fish(g, 0, 0, '#9ad0e4'); g.restore(); } },
        { c: ['#e0982f', '#fff4d8'], box: [(g, x) => { [4, 10, 16].forEach((k) => ell(g, x + k, 45, 4, 2.8, '#d08a3a', OUT, 0.7)); ell(g, x + 7, 41.4, 4, 2.8, '#e0a050', OUT, 0.7); ell(g, x + 13, 41.4, 4, 2.8, '#c07a2f', OUT, 0.7); }, (g, x) => { for (let i = 0; i < 4; i++) limb(g, x + 3 + i * 4.6, 47, x + 6 + i * 4, 37, 3, '#d8984a'); }, (g, x) => { ell(g, x + 10, 45, 8.6, 3.4, '#f4c84a', OUT, 0.8); tri(g, x + 10, 45, x + 18, 43, x + 17, 47.4, '#fff0b8', OUT, 0.5); ell(g, x + 7, 41, 5.4, 2.6, '#e8a83a', OUT, 0.7); }], hang: (g) => { [0, 4, 8].forEach((y) => ell(g, 0, 4 + y, 3.4, 2, '#c8743a', OUT, 0.6)); } },
        { c: ['#8a3fb0', '#ffe9a8'], box: [(g, x) => ['#e0506a', '#f0b83a', '#4aa8d8'].forEach((c, i) => rrect(g, x + 1, 44.6 - i * 3.6, 18, 4, 1.8, c, OUT, 0.7)), (g, x) => ['#6ac07a', '#f4e8d0', '#c060d0'].forEach((c, i) => rrect(g, x + 1, 44.6 - i * 3.6, 18, 4, 1.8, c, OUT, 0.7)), (g, x) => { ell(g, x + 6, 45, 5, 3.4, '#a87a4a', OUT, 0.7); ell(g, x + 6, 43, 3.6, 2, '#e0742a', null); ell(g, x + 15, 45, 4.6, 3.4, '#a87a4a', OUT, 0.7); ell(g, x + 15, 43, 3.4, 2, '#f0c83a', null); }], hang: (g) => { poly(g, [-4, 1, 4, 1, 5, 13, 0, 11, -5, 13], '#e0506a', OUT, 0.7); g.fillStyle = '#ffd54a'; g.fillRect(-4.4, 8, 9, 1.6); } },
        { c: ['#e8608a', '#fff4f7'], box: [(g, x) => blooms(g, x, 38, 20, 7, 6, 4, 3), (g, x) => blooms(g, x, 38, 20, 7, 6, 21, 3), (g, x) => blooms(g, x, 38, 20, 7, 6, 47, 3)], hang: (g) => { ell(g, 0, 7, 4.6, 3.6, '#3f9a4a', OUT, 0.6); ell(g, -2, 5, 2, 2, '#ff6f9c', null); ell(g, 2.4, 6, 2, 2, '#ffd54a', null); ell(g, 0, 8.6, 1.8, 1.8, '#fff', null); } },
        { c: ['#1f9a8a', '#f4f0d8'], box: ['#c04ae0', '#4ab8e8', '#6ad05a'].map((c0, q) => (g, x) => [[5, '#e0483a'], [10, c0], [15, '#f0c03a']].forEach((p, i) => { ell(g, x + p[0], 44.4, 2.7, 3, i === 1 ? c0 : p[1], OUT, 0.7); rrect(g, x + p[0] - 1, 38.6, 2, 3.6, 0.4, '#e8e0f4', OUT, 0.5); })), hang: (g) => { [-2, 0, 2].forEach((x) => limb(g, 0, 1, x, 11, 1.8, '#5aa84a', false)); ell(g, 0, 11, 2.4, 2, '#8a6ad8', null); } }
    ];
    B.market = (g, t, o) => {
        const S = STALL[((o && o.v ? o.v : 1) - 1) % STALL.length], c1 = S.c[0], c2 = S.c[1];
        shadowBase(g, 4, 68, 80, 4);
        // fundo de tábuas com prateleira
        rrect(g, 9, 20, 70, 34, 1, lg(g, 0, 20, 0, 54, [[0, '#4a2f1c'], [1, '#6a4526']]), OUT, 1.2); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 0.9; for (let x = 18; x < 78; x += 9) { g.beginPath(); g.moveTo(x, 22); g.lineTo(x, 52); g.stroke(); }
        // postes
        rrect(g, 5, 18, 5, 50, 1, lg(g, 5, 0, 10, 0, [[0, '#a8743a'], [1, '#6a4524']]), OUT, 1.1); rrect(g, 78, 18, 5, 50, 1, lg(g, 78, 0, 83, 0, [[0, '#a8743a'], [1, '#6a4524']]), OUT, 1.1);
        // caixotes inclinados com a mercadoria
        [11, 34, 57].forEach((x, i) => { rrect(g, x - 0.6, 40, 21.4, 11, 1, '#8a5a2e', OUT, 1); S.box[i](g, x); g.fillStyle = '#c08a4a'; g.fillRect(x, 47.4, 20.2, 3.2); g.strokeStyle = OUT; g.lineWidth = 0.8; g.strokeRect(x, 47.4, 20.2, 3.2); });
        // balcão com saia de pano listrada
        rrect(g, 3, 50.4, 82, 5, 1.2, lg(g, 0, 50, 0, 56, [[0, '#d8a25a'], [1, '#a06c34']]), OUT, 1.1);
        for (let i = 0; i < 9; i++) { const x = 5 + i * 8.7; g.fillStyle = i % 2 ? c2 : c1; g.fillRect(x, 55.4, 8.7, 9); g.beginPath(); g.arc(x + 4.35, 64.2, 4.35, 0, PI); g.fill(); } g.strokeStyle = OUT; g.lineWidth = 1; g.beginPath(); g.moveTo(5, 55.4); g.lineTo(5, 64.4); for (let i = 0; i < 9; i++) g.arc(9.35 + i * 8.7, 64.2, 4.35, PI, 0, true); g.lineTo(83.3, 55.4); g.stroke();
        g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(5, 55.4, 78.3, 2.4);
        // toldo: listras que abrem em leque, borda recortada e sombra embaixo
        g.fillStyle = 'rgba(0,0,0,0.32)'; g.fillRect(9, 26, 70, 5);
        const N = 8, x0 = 14, x1 = 74, X0 = -1, X1 = 89, yT = 1, yB = 22;
        for (let i = 0; i < N; i++) { const a = x0 + (x1 - x0) * i / N, b = x0 + (x1 - x0) * (i + 1) / N, c = X0 + (X1 - X0) * i / N, d = X0 + (X1 - X0) * (i + 1) / N, col = i % 2 ? c2 : c1; g.beginPath(); g.moveTo(a, yT); g.lineTo(b, yT); g.lineTo(d, yB); g.arc((c + d) / 2, yB, (d - c) / 2, 0, PI); g.lineTo(a, yT); g.closePath(); paint(g, lg(g, 0, yT, 0, yB + 6, [[0, shade(col, 0.16)], [0.6, col], [1, shade(col, -0.22)]]), 'rgba(30,12,8,0.45)', 0.7); }
        g.beginPath(); g.moveTo(X0, yB); g.lineTo(x0, yT); g.lineTo(x1, yT); g.lineTo(X1, yB); for (let i = N - 1; i >= 0; i--) g.arc(X0 + (X1 - X0) * (i + 0.5) / N, yB, (X1 - X0) / N / 2, 0, PI); g.closePath(); g.strokeStyle = OUT; g.lineWidth = 1.5; g.stroke();
        rrect(g, x0 - 2, yT - 2, x1 - x0 + 4, 4, 1.6, '#8a5a30', OUT, 1);
        // mercadoria pendurada no toldo e bandeirinha
        [[22, 0], [66, 2.2]].forEach((h) => live(g, t, [h[0] - 9, 26, 18, 20], TAU / 1.8, 12, (g, t) => { g.save(); g.translate(h[0], 27); g.rotate(sin(t * 1.8 + h[1]) * 0.2); S.hang(g); g.restore(); }));
        live(g, t, [40, -16, 24, 17], TAU / 4, 8, (g, t) => { limb(g, 44, 0, 44, -13, 1.6, '#5a3a20'); g.beginPath(); g.moveTo(45, -13); for (let i = 0; i <= 5; i++) g.lineTo(45 + i * 2.8, -13 + i * 0.7 + sin(t * 4 + i * 0.9) * 0.3 * i); for (let i = 5; i >= 0; i--) g.lineTo(45 + i * 2.8, -5 - i * 0.7 + sin(t * 4 + i * 0.9) * 0.3 * i); g.closePath(); paint(g, c1, OUT, 0.8); });
    };

    /* ---------- chafariz: tanque de pedra alto, duas taças e água caindo ---------- */
    function fountain(g, t) {
        const ST = '#c3c8d2', DK = '#8d94a3', WT = '#3aa3e6', LT = '#c9f0ff';
        shadow(g, 42, 67, 41, 7);
        // tanque: parede de blocos, borda clara e água
        g.beginPath(); g.moveTo(1, 48); g.lineTo(3, 60); g.quadraticCurveTo(42, 82, 81, 60); g.lineTo(83, 48); g.closePath(); paint(g, lg(g, 0, 0, 84, 0, [[0, '#7d8494'], [0.3, ST], [0.65, '#aab0bd'], [1, '#6d7484']]), OUT, 1.5);
        g.strokeStyle = 'rgba(40,44,60,0.55)'; g.lineWidth = 1; for (let i = -4; i <= 4; i++) { const x = 42 + i * 9.4, b = 61.5 + 9 * (1 - (i / 4.6) * (i / 4.6)); g.beginPath(); g.moveTo(x, b - 9); g.lineTo(x * 0.985 + 0.6, b); g.stroke(); }
        ell(g, 42, 48, 41, 14.5, '#e4e8ef', OUT, 1.4); ell(g, 42, 48.6, 35, 11, '#6f7686', OUT, 1); ell(g, 42, 49.8, 34, 10, WT, null);
        g.save(); g.beginPath(); g.ellipse(42, 49.8, 34, 10, 0, 0, TAU); g.clip();
        g.fillStyle = '#2b83c8'; g.fillRect(6, 38, 72, 5.4);
        for (let i = 0; i < 2; i++) { const p = (t + i / 2) % 1; g.strokeStyle = p < 0.75 ? '#9adcff' : '#5cbcf0'; g.lineWidth = 1.7; g.beginPath(); g.ellipse(42, 50.5, 13 + p * 20, 4 + p * 6, 0, 0, TAU); g.stroke(); }
        g.restore();
        // coluna e taça de baixo
        rrect(g, 36, 30, 12, 21, 2, lg(g, 36, 0, 48, 0, [[0, '#eef1f6'], [1, DK]]), OUT, 1.2); rrect(g, 33, 47, 18, 5, 2, ST, OUT, 1);
        g.beginPath(); g.moveTo(20, 27); g.quadraticCurveTo(24, 38, 42, 38); g.quadraticCurveTo(60, 38, 64, 27); g.closePath(); paint(g, lg(g, 20, 0, 64, 0, [[0, '#e8ecf2'], [1, '#7d8494']]), OUT, 1.3); ell(g, 42, 27, 22, 6, '#eef1f6', OUT, 1.2); ell(g, 42, 27.4, 18.6, 4.2, '#55b8f2', null);
        // coluna e taça de cima
        rrect(g, 39, 13, 6, 14, 1.4, lg(g, 39, 0, 45, 0, [[0, '#eef1f6'], [1, DK]]), OUT, 1); g.beginPath(); g.moveTo(32, 11); g.quadraticCurveTo(35, 18, 42, 18); g.quadraticCurveTo(49, 18, 52, 11); g.closePath(); paint(g, ST, OUT, 1.1); ell(g, 42, 11, 10, 3.2, '#f4f6fa', OUT, 1); ell(g, 42, 11.2, 7.6, 2, '#7accff', null);
        // jato do topo
        const j = sin(t * TAU) * 1.2; limb(g, 42, 11, 42, -1 - j, 3.2, '#e8faff', false); ell(g, 42, -1.4 - j, 3.2, 2.6, '#ffffff', null);
        const fall = (x0, y0, x1, y1, n, ph, w) => { g.lineCap = 'round'; for (let i = 0; i < n; i++) { const a = (i + ((t + ph) % 1)) / n, b = Math.min(1, a + 0.62 / n), at = (k) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k * k]; const p = at(a), q = at(b); g.strokeStyle = i % 2 ? '#8fdcff' : LT; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } };
        const veil = (x0, y0, x1, y1, w) => { g.lineCap = 'round'; g.strokeStyle = '#6cc6f6'; g.lineWidth = w + 0.6; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y0 + 2, x1, y1); g.stroke(); };
        [[-1, 0], [1, 0.4]].forEach((s) => { veil(42 + s[0] * 9, 11, 42 + s[0] * 14, 26, 2.2); fall(42 + s[0] * 9, 11, 42 + s[0] * 14, 26, 3, s[1], 1.8); });
        [[-20, -26, 49, 0.1], [20, 26, 49, 0.6], [-11, -14, 54, 0.35], [11, 14, 54, 0.8]].forEach((s) => { const y0 = abs(s[0]) > 15 ? 29 : 32; veil(42 + s[0], y0, 42 + s[1], s[2], 2.8); fall(42 + s[0], y0, 42 + s[1], s[2], 4, s[3], 2.2); });
        [[-26, 50], [26, 50], [-14, 55], [14, 55]].forEach((s, i) => { const p = (t + i * 0.27) % 1, r = 1.8 + p * 2.6; ell(g, 42 + s[0], s[1], r + 1.4, r * 0.5 + 0.8, '#e8faff', null); ell(g, 42 + s[0] - 2 - p * 3, s[1] - 3 * sin(p * PI), 1, 1, '#ffffff', null); ell(g, 42 + s[0] + 2 + p * 3, s[1] - 3 * sin(p * PI), 1, 1, '#ffffff', null); });
    }
    D.fountain = fountain;

    /* ---------- estandarte (balança de verdade) ---------- */
    const FLAGC = [['#d03c2e', '#8a1f16'], ['#2f6fc0', '#173f7a'], ['#2f9a5a', '#165a32'], ['#8a3fb0', '#4e1f6a'], ['#e09a2a', '#9a5f10']];
    D.banner = (g, t, o) => {
        const c = FLAGC[(o && o.v ? o.v - 1 : 0) % FLAGC.length]; shadow(g, 12, 62, 8, 2); limb(g, 12, 62, 12, 3, 3, '#5a3a20'); limb(g, 1, 6, 23, 6, 2.4, '#5a3a20'); ell(g, 12, 2, 2.2, 2.2, '#e8c04a', OUT, 0.6);
        const w = (y) => sin(t * 2 - y * 0.09) * (y - 7) * 0.075; g.beginPath(); g.moveTo(3, 7); g.lineTo(21, 7); for (let y = 12; y <= 46; y += 5) g.lineTo(21 + w(y), y); g.lineTo(12 + w(41), 40); for (let y = 46; y >= 7; y -= 5) g.lineTo(3 + w(y), y); g.closePath(); paint(g, lg(g, 0, 7, 0, 46, c[0] ? [[0, c[0]], [1, c[1]]] : []), OUT, 1.1);
        const e = w(22); ell(g, 12 + e, 22, 4.6, 4.6, '#f0c84a', OUT, 0.8); ell(g, 12 + e, 22, 2.2, 2.2, c[0], null); g.fillStyle = '#f0c84a'; g.fillRect(4 + w(33), 32, 16, 1.8);
    };

    /* ---------- decoração nova ---------- */
    const NEW = {};   // chave: [nome, w, h, sólido?, pé que bloqueia, desenho, ciclo em s, quadros]
    const add = (k, name, w, h, foot, fn, per, n) => { NEW[k] = 1; C.DECOR[k] = { name, w, h, solid: !!foot }; if (foot) C.DECOR[k].foot = foot; D[k] = fn; if (per) { fn._live = true; if (root.PX && root.PX.liveDecor) root.PX.liveDecor(k, per, n); else (root._townLive = root._townLive || []).push([k, per, n]); } };
    ['fountain', 'banner'].forEach((k) => { D[k]._live = true; });

    add('bench', 'Banco de Praça', 48, 28, [0.04, 0.5, 0.96, 1], (g) => { shadow(g, 24, 26, 23, 3); [5, 40].forEach((x) => { rrect(g, x, 6, 3.4, 20, 1, '#3f4450', OUT, 0.8); }); [[4, '#c98f4f'], [9, '#b87f40']].forEach((p) => rrect(g, 2, p[0], 44, 4, 1, p[1], OUT, 0.9)); rrect(g, 1, 15, 46, 5.4, 1.2, lg(g, 0, 15, 0, 20, [[0, '#dca560'], [1, '#a06c34']]), OUT, 1); });
    add('planter', 'Vaso de Flores', 24, 30, [0.1, 0.55, 0.9, 1], (g, t, o) => { shadow(g, 12, 28, 11, 2.6); poly(g, [3, 15, 21, 15, 18.6, 28, 5.4, 28], lg(g, 3, 0, 21, 0, [[0, '#d8794a'], [1, '#96482a']]), OUT, 1.1); rrect(g, 1.6, 13, 20.8, 4, 1.2, '#e48a5a', OUT, 1); ell(g, 12, 10, 10, 6, '#3f9a4a', OUT, 0.9); blooms(g, 3, 4, 18, 7, 5, seedOf(o) % 50, 2.8); });
    add('flowerbed', 'Canteiro de Flores', 76, 28, [0.02, 0.35, 0.98, 1], (g, t, o) => { shadow(g, 38, 26, 37, 3); rrect(g, 1, 11, 74, 15, 3, '#a9adb6', OUT, 1.2); g.strokeStyle = 'rgba(40,44,60,0.45)'; g.lineWidth = 1; for (let x = 11; x < 74; x += 10) { g.beginPath(); g.moveTo(x, 18); g.lineTo(x, 26); g.stroke(); } rrect(g, 4, 9, 68, 9, 3, '#5a3a22', OUT, 0.9); ell(g, 38, 10, 33, 5.4, '#3a8f45', null); const s = seedOf(o) % 40; blooms(g, 5, 3, 66, 5, 10, s, 3); blooms(g, 7, 9, 62, 4, 9, s + 60, 3); });
    add('hedge', 'Cerca Viva', 62, 30, [0.02, 0.4, 0.98, 1], (g) => { shadow(g, 31, 28, 30, 3); rrect(g, 1, 6, 60, 22, 7, lg(g, 0, 6, 0, 28, [[0, '#5fbf5a'], [1, '#256b33']]), OUT, 1.3); for (let i = 0; i < 26; i++) { const x = 5 + hash(i) * 52, y = 9 + hash(i + 40) * 15; ell(g, x, y, 2.4, 1.8, i % 3 ? '#3f9a47' : '#7fd46c', null); } });
    add('clothesline', 'Varal de Roupas', 96, 58, [0, 0.9, 1, 1], (g, t) => {
        [4, 92].forEach((x) => { shadow(g, x, 56, 5, 1.6); limb(g, x, 56, x, 6, 3.4, '#7a5230'); limb(g, x - 4, 8, x + 4, 8, 2.2, '#7a5230'); }); g.strokeStyle = '#efe6cf'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(4, 9); g.quadraticCurveTo(48, 17, 92, 9); g.stroke();
        const cloth = (x, w, h, c, k, kind) => { const y = 9 + 8 * (1 - Math.pow((x + w / 2 - 48) / 44, 2)) * 0.5, s = (q) => sin(t * 2 + k + q * 0.9) * 2.6 * q; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w + s(0.6), y + h * 0.55); g.lineTo(x + w + s(1.1), y + h); if (kind) { g.lineTo(x + w * 0.62 + s(1), y + h); g.lineTo(x + w / 2 + s(0.5), y + h * 0.42); g.lineTo(x + w * 0.38 + s(1), y + h); } g.lineTo(x + s(1.1), y + h); g.lineTo(x + s(0.6), y + h * 0.55); g.closePath(); paint(g, c, OUT, 1); [x + 2, x + w - 2].forEach((q) => { g.fillStyle = '#c98f4f'; g.fillRect(q - 0.9, y - 2.4, 1.8, 4); }); };
        cloth(11, 17, 24, '#ffffff', 0); cloth(32, 13, 25, '#4a7ac0', 1.4, 1); cloth(49, 16, 19, '#e8607a', 2.6); cloth(69, 15, 26, '#f4d27a', 3.7);
    }, PI, 14);
    add('woodpile', 'Pilha de Lenha', 52, 34, [0.03, 0.45, 0.97, 1], (g) => { shadow(g, 26, 32, 25, 3); for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) { const x = 6 + r * 4 + i * 8, y = 27 - r * 7.4; ell(g, x, y, 4.3, 4.1, '#8a5a30', OUT, 1); ell(g, x, y, 2.9, 2.8, '#e6bd80', null); ell(g, x, y, 1.1, 1.1, '#b08048', null); } });
    add('noticeboard', 'Quadro de Avisos', 50, 54, [0.08, 0.86, 0.92, 1], (g) => { shadow(g, 25, 52, 22, 2.6); [7, 39].forEach((x) => rrect(g, x, 12, 4, 40, 1, '#6a4326', OUT, 0.9)); poly(g, [0, 14, 25, 1, 50, 14, 47, 18, 25, 7, 3, 18], '#a8452f', OUT, 1.1); rrect(g, 3, 16, 44, 25, 1.4, '#8a5a30', OUT, 1.2); rrect(g, 6, 19, 38, 19, 1, '#c99b5e', null); [[8, 20, 10, 12, '#fffbe8'], [20, 21, 9, 9, '#ffe9a8'], [31, 20, 11, 13, '#f8f4e4'], [21, 31, 8, 6, '#d8ecff']].forEach((p) => { rrect(g, p[0], p[1], p[2], p[3], 0.5, p[4], OUT, 0.6); g.fillStyle = '#7a6a5a'; for (let y = p[1] + 3; y < p[1] + p[3] - 1; y += 2.6) g.fillRect(p[0] + 1.6, y, p[2] - 3.4, 0.9); ell(g, p[0] + p[2] / 2, p[1] + 0.8, 1, 1, '#d8402f', null); }); });
    add('tavtable', 'Mesa da Taverna', 56, 38, [0.05, 0.4, 0.95, 1], (g) => { shadow(g, 28, 36, 26, 3); [6, 50].forEach((x) => { rrect(g, x - 5, 22, 10, 4, 1.6, '#b87f40', OUT, 0.9); limb(g, x - 3, 26, x - 3, 35, 2, '#6a4326', false); limb(g, x + 3, 26, x + 3, 35, 2, '#6a4326', false); }); rrect(g, 25, 18, 6, 17, 1, '#6a4326', OUT, 0.9); ell(g, 28, 15, 17, 7.4, '#8a5a30', OUT, 1.1); ell(g, 28, 13.4, 17, 7, '#d8a25a', OUT, 1); [[21, 11], [35, 13]].forEach((p) => { rrect(g, p[0] - 3, p[1] - 6, 6, 7, 1, '#e0a84a', OUT, 0.8); rrect(g, p[0] - 3.4, p[1] - 8, 6.8, 2.8, 1.2, '#fffbe8', OUT, 0.6); }); ell(g, 28, 15.4, 4, 2, '#f4f0e4', OUT, 0.6); ell(g, 28, 14.4, 2.4, 1.4, '#c8743a', null); });
    add('bunting', 'Bandeirolas', 170, 84, null, (g, t, o) => {
        [4, 166].forEach((x) => { shadow(g, x, 82, 5, 1.6); limb(g, x, 82, x, 4, 3.2, '#8a5a30'); ell(g, x, 3, 2.6, 2.6, '#f0c84a', OUT, 0.8); });
        const at = (k) => [4 + 162 * k, 8 + 72 * k * (1 - k) + sin(t * 2) * 1.6 * sin(k * PI)]; g.strokeStyle = '#f4ead0'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(4, 8); for (let i = 1; i <= 16; i++) { const p = at(i / 16); g.lineTo(p[0], p[1]); } g.stroke();
        const cs = [['#e8483a', '#ffd23a', '#3a9ae8', '#4ac06a', '#ff8a2f', '#c05ae0'], ['#ffffff', '#4a8fd8', '#9ad4f4', '#ffffff', '#4a8fd8', '#9ad4f4'], ['#ff7aa8', '#ffe27a', '#ffffff', '#8ad86a', '#ff7aa8', '#ffe27a']][(o && o.v ? o.v - 1 : 0) % 3];
        for (let i = 0; i < 12; i++) { const p = at((i + 0.7) / 12.4), s = sin(t * 4 + i * 1.1) * 2.6; poly(g, [p[0] - 5.4, p[1], p[0] + 5.4, p[1], p[0] + s, p[1] + 13], cs[i % 6], OUT, 0.9); }
    }, PI, 16);
    add('veggies', 'Horta', 66, 48, null, (g, t, o) => { rrect(g, 1, 2, 64, 45, 4, '#6a4428', 'rgba(40,22,10,0.8)', 1.2); for (let r = 0; r < 3; r++) { rrect(g, 4, 6 + r * 14, 58, 9, 3, '#84583a', null); for (let i = 0; i < 6; i++) { const x = 9 + i * 9.6, y = 10 + r * 14, k = (r + (seedOf(o) % 3)) % 3; ell(g, x, y - 1, 3.8, 3, '#3f9a47', OUT, 0.6); if (k === 0) ell(g, x, y - 1.4, 2.2, 1.8, '#a8e07a', null); else if (k === 1) { ell(g, x, y + 1.4, 2, 1.8, '#ff8a2a', null); } else ell(g, x + 1, y, 1.8, 1.8, '#e2402f', null); } } });
    add('scarecrow', 'Espantalho', 40, 60, [0.38, 0.9, 0.62, 1], (g, t) => { shadow(g, 20, 58, 9, 2); limb(g, 20, 58, 20, 18, 3, '#7a5230'); g.save(); g.translate(20, 26); g.rotate(sin(t * 1.5) * 0.06); limb(g, -16, 0, 16, 0, 2.6, '#7a5230'); poly(g, [-14, -3, 14, -3, 15, 4, 7, 4, 8, 20, -8, 20, -7, 4, -15, 4], '#4a7ac0', OUT, 1.1); rrect(g, -4, 8, 6, 6, 0.6, '#e8b83a', OUT, 0.6); [-16, 16].forEach((x) => [-2, 0, 2].forEach((y) => limb(g, x, 0, x + (x < 0 ? -4 : 4), y * 1.6, 1.2, '#f0d270', false))); ell(g, 0, -9, 6, 6, '#e8cf94', OUT, 1); g.fillStyle = '#3a2412'; g.fillRect(-3, -10.4, 1.8, 1.8); g.fillRect(1.4, -10.4, 1.8, 1.8); g.fillRect(-2, -6.6, 4, 1.1); ell(g, 0, -13.4, 9.6, 2.8, '#c98f3a', OUT, 0.9); tri(g, -5.4, -14, 1, -24, 5.4, -14, '#dca54a', OUT, 0.9); g.restore(); }, TAU / 1.5, 14);
    add('flagpole', 'Mastro com Bandeira', 46, 104, [0.02, 0.93, 0.3, 1], (g, t, o) => { const c = FLAGC[(o && o.v ? o.v - 1 : 0) % FLAGC.length]; shadow(g, 7, 102, 7, 2.2); rrect(g, 2, 94, 10, 8, 1.6, '#a9adb6', OUT, 1); limb(g, 7, 95, 7, 5, 3, '#8a5a30'); ell(g, 7, 4, 2.8, 2.8, '#f0c84a', OUT, 0.8); const y = (x) => sin(t * 4 - x * 0.2) * x * 0.09; g.beginPath(); g.moveTo(8, 9); for (let x = 0; x <= 34; x += 4) g.lineTo(8 + x, 9 + y(x)); for (let x = 32; x >= 0; x -= 4) g.lineTo(8 + x, 31 + y(x)); g.closePath(); paint(g, lg(g, 8, 0, 42, 0, [[0, c[0]], [0.5, shade(c[0], 0.16)], [1, c[1]]]), OUT, 1.1); g.beginPath(); for (let x = 0; x <= 32; x += 4) g.lineTo(8 + x, 18 + y(x)); for (let x = 32; x >= 0; x -= 4) g.lineTo(8 + x, 22 + y(x)); g.closePath(); g.fillStyle = '#ffe9a8'; g.fill(); }, TAU / 4, 10);
    add('flowerarch', 'Arco de Flores', 104, 92, null, (g, t, o) => { [[6, 0], [92, 0]].forEach((p) => { shadow(g, p[0] + 3, 90, 7, 2); rrect(g, p[0], 30, 6, 60, 1, '#f2ead6', OUT, 1); }); g.strokeStyle = OUT; g.lineWidth = 8; g.beginPath(); g.arc(52, 36, 43, PI, 0); g.stroke(); g.strokeStyle = '#f2ead6'; g.lineWidth = 5.4; g.stroke(); const s = seedOf(o) % 30; for (let i = 0; i < 26; i++) { const a = PI + PI * i / 25; ell(g, 52 + cos(a) * 43, 36 + sin(a) * 43, 5, 4.4, i % 2 ? '#3f9a47' : '#55b255', null); } for (let i = 0; i < 20; i++) { const a = PI + PI * i / 19, r = 43 + (hash(s + i) - 0.5) * 6; ell(g, 52 + cos(a) * r, 36 + sin(a) * r, 2.9, 2.9, FLOWER[(i + s) % FLOWER.length], null); ell(g, 52 + cos(a) * r, 36 + sin(a) * r, 1, 1, '#fff0a0', null); } [9, 95].forEach((x, k) => { for (let i = 0; i < 6; i++) { ell(g, x + (i % 2 ? 2 : -2), 44 + i * 8, 3.6, 3, '#4aa84f', null); if (i % 2 === k) ell(g, x, 45 + i * 8, 2.3, 2.3, FLOWER[(i + s) % 7], null); } }); });
    add('jars', 'Potes de Barro', 46, 32, [0.04, 0.45, 0.96, 1], (g) => { shadow(g, 23, 30, 22, 2.8); [[11, 20, 9, '#c8743a'], [34, 21, 8, '#b8602f'], [23, 23, 7, '#e09a5a']].forEach((j) => { ell(g, j[0], j[1], j[2], j[2], rg(g, j[0] - 3, j[1] - 3, 1, j[2], [[0, shade(j[3], 0.3)], [1, shade(j[3], -0.2)]]), OUT, 1.1); rrect(g, j[0] - j[2] * 0.5, j[1] - j[2] - 4, j[2], 5, 1, j[3], OUT, 0.9); ell(g, j[0], j[1] - j[2] - 4, j[2] * 0.62, 1.8, '#3a1f12', OUT, 0.8); g.fillStyle = '#ffe2a8'; g.fillRect(j[0] - j[2] * 0.8, j[1] - 1, j[2] * 1.6, 1.8); }); });
    add('snowman', 'Boneco de Neve', 36, 50, [0.14, 0.7, 0.86, 1], (g) => { shadow(g, 18, 48, 15, 3); [[18, 38, 11.6], [18, 23, 8.6]].forEach((b) => ell(g, b[0], b[1], b[2], b[2] * 0.94, rg(g, b[0] - 4, b[1] - 4, 1, b[2] * 1.2, [[0, '#ffffff'], [1, '#b8cfe4']]), OUT, 1.1)); limb(g, 10, 24, 1, 17, 1.8, '#6a4326'); limb(g, 26, 24, 35, 16, 1.8, '#6a4326'); ell(g, 18, 11, 6.6, 6.4, '#ffffff', OUT, 1.1); g.fillStyle = '#22252c'; g.fillRect(15, 9, 1.9, 1.9); g.fillRect(19.6, 9, 1.9, 1.9); [21, 26, 36].forEach((y) => ell(g, 18, y, 1.2, 1.2, '#22252c', null)); tri(g, 18, 11, 25, 12.6, 18, 13.6, '#ff8a2a', OUT, 0.6); rrect(g, 11.4, 15, 13.4, 3.6, 1.6, '#d8402f', OUT, 0.8); rrect(g, 21, 17, 3.6, 8, 1, '#d8402f', OUT, 0.8); rrect(g, 10, 4, 16, 2.6, 1, '#33363f', OUT, 0.8); rrect(g, 13, -4, 10, 9, 1, '#33363f', OUT, 0.8); });
    add('brazier', 'Braseiro', 30, 46, [0.16, 0.7, 0.84, 1], (g, t) => { shadow(g, 15, 44, 12, 2.6); limb(g, 8, 44, 14, 26, 2.4, '#33363f'); limb(g, 22, 44, 16, 26, 2.4, '#33363f'); glow(g, 15, 18, 30, '#ff9a3a', 0.4); g.lineCap = 'round'; [[-6, 9, 0], [0, 15, 0.4], [6, 10, 0.75], [-3, 12, 0.2], [3, 13, 0.6]].forEach((f, i) => { const p = (t + f[2]) % 1, h = f[1] * (0.75 + 0.35 * sin(p * TAU)); tri(g, 11 + f[0], 21, 15 + f[0] + sin(p * TAU) * 1.6, 21 - h, 19 + f[0], 21, i % 2 ? '#ffd23a' : '#ff7a1f', null); }); poly(g, [3, 19, 27, 19, 22, 29, 8, 29], lg(g, 3, 0, 27, 0, [[0, '#6a6e7a'], [1, '#33363f']]), OUT, 1.2); }, 1, 8); C.DECOR.brazier.light = [0.35, 120];
    add('totem', 'Totem da Aldeia', 34, 86, [0.12, 0.84, 0.88, 1], (g) => { shadow(g, 17, 84, 14, 3); [['#c8743a', 62], ['#2f9a8a', 40], ['#d8a02f', 18]].forEach((s, i) => { rrect(g, 6, s[1], 22, 22, 3, lg(g, 6, 0, 28, 0, [[0, shade(s[0], 0.18)], [1, shade(s[0], -0.28)]]), OUT, 1.2); ell(g, 12, s[1] + 8, 2.8, 2.8, '#fff4d8', OUT, 0.6); ell(g, 22, s[1] + 8, 2.8, 2.8, '#fff4d8', OUT, 0.6); ell(g, 12, s[1] + 8, 1.2, 1.2, '#1a1a1a', null); ell(g, 22, s[1] + 8, 1.2, 1.2, '#1a1a1a', null); rrect(g, 10, s[1] + 14, 14, 4, 1, i === 1 ? '#ffe2a8' : '#5a2a18', OUT, 0.7); }); poly(g, [6, 26, -4, 14, 6, 20], '#e8483a', OUT, 1); poly(g, [28, 26, 38, 14, 28, 20], '#e8483a', OUT, 1); [[9, '#3a9ae8'], [17, '#e8483a'], [25, '#4ac06a']].forEach((f, i) => { ell(g, f[0], 11 - (i === 1 ? 3 : 0), 2.8, 8, f[1], OUT, 0.8); }); });
    add('wheelbarrow', 'Carrinho de Mão', 48, 30, [0.08, 0.5, 0.92, 1], (g) => { shadow(g, 24, 28, 22, 2.8); limb(g, 30, 18, 46, 12, 2.4, '#7a5230'); limb(g, 32, 20, 32, 27, 2.4, '#7a5230'); poly(g, [5, 9, 36, 9, 31, 21, 11, 21], lg(g, 0, 9, 0, 21, [[0, '#c98f4f'], [1, '#8a5a2e']]), OUT, 1.2); [[11, 7], [18, 5], [25, 7], [31, 8], [15, 8.4], [22, 8.4]].forEach((p, i) => ell(g, p[0], p[1], 4, 3.6, i % 2 ? '#ff8a2a' : '#f0a03a', OUT, 0.7)); ell(g, 9, 23, 5, 5, '#4a3018', OUT, 1.1); ell(g, 9, 23, 1.8, 1.8, '#c9a066', null); });

    if (root.LOS && root.LOS.LOW) Object.keys(NEW).forEach((k) => root.LOS.LOW.add(k));
    root.TownArt = { ICON, HOOK, STALL, NEW: Object.keys(NEW) };
})(typeof window !== 'undefined' ? window : globalThis);
