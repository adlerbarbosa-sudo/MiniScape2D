/* ============================================================
   MiniScape 2D - PIXEL ART: criaturas
   Cada espécie: { cw, ch, fx, fy, w (largura em unidades do mundo), draw(B, P, st) }
   st: { view: 'front'|'back'|'side', w: quadro da passada 0..11 (-1 parado), run, act: pose do ataque 0..10, c1, c2, t }
   cyc: { walk, run } = pixels que o bicho anda no chão em uma passada completa (o motor usa para a pata não patinar)
   Quadrúpedes (lobo, porco, vaca, javali, ovelha, cervo, rato) e dragões ficam em pixelbeast.js
   Perfil desenhado olhando para a DIREITA (o motor espelha).
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, M = PX.M;
    const sin = Math.sin, cos = Math.cos, PI = Math.PI, abs = Math.abs;

    /* volume com luz de cima-esquerda: luz / base / sombra / borda funda */
    function blob(B, cx, cy, rx, ry, R, lit) {
        lit = lit == null ? 0.42 : lit;
        for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
            const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, r2 = nx * nx + ny * ny; if (r2 > 1) continue;
            const s = -(nx * 0.55 + ny * 0.8);
            let c = R[2]; if (s > lit && r2 < 0.75) c = R[3]; else if (s < -0.55 && r2 > 0.45) c = R[0]; else if (s < -0.15 && r2 > 0.35) c = R[1];
            B.set(x, y, c);
        }
    }
    PX.blob = blob;

    const SP = {}, NW = 12;   // NW = quadros por passada

    /* ---------------- humanoides via PX.Hum ---------------- */
    function humSp(gait, base, wpx) {
        return {
            hum: true, w: wpx, cyc: PX.Hum.cycOf(gait), draw(st) {
                const o = Object.assign({}, base(st), { view: st.view, gait, br: st.br | 0, mob: { w: st.w, run: st.run, act: st.act } });
                return PX.Hum.frameCanvas(o);
            }
        };
    }
    SP.goblin = humSp('goblin', st => ({ sex: 'm', race: 'human', mini: true, ears: 'goblin', face: 'goblin', hairStyle: 2, hair: PX.ramp(st.c1)[0], skin: st.c1, shirt: st.c2, pants: '#4a3524', wpn: 'dagger', wpnCol: '#c8d0d8' }), 30);
    SP.orc = humSp('orc', st => ({ sex: 'm', race: 'orc', brute: true, hairStyle: 0, hair: '#1c1410', skin: st.c1, bald: true, pants: '#4a3426', fur: '#6a5642', wpn: 'axe', wpnCol: '#8a8f98', iris: '#ffcc33' }), 40);
    SP.orc.big = 1.15;
    SP.skeleton = humSp('skeleton', st => ({ sex: 'm', race: 'human', face: 'skull', ribs: true, glow: st.c2 && st.c2 !== '#f1c27d' ? st.c2 : '#ff3a3a', hairStyle: 0, skin: st.c1, hair: st.c1, shirt: st.c1, pants: st.c1, wpn: 'short', wpnCol: '#8f98a3', shield: 'round', shieldCol: '#7a5a3a', helm: 'none' }), 30);
    SP.darkmage = humSp('darkmage', st => ({ sex: 'm', race: 'human', face: 'glow', glow: st.c2, hairStyle: 0, skin: '#c9a888', hair: '#1c1410', shirt: st.c1, pants: st.c1, robe: true, helm: 'hood', helmCol: st.c1, wpn: 'staff', wpnCol: st.c2 }), 32);
    SP.troll = humSp('troll', st => ({ sex: 'm', race: 'orc', brute: true, hairStyle: 0, hair: '#2a3420', skin: st.c1, bald: true, pants: '#5a3a24', fur: '#7a6a52', wpn: 'mace', wpnCol: '#7a5a3a', iris: '#ffcc33' }), 57);
    SP.troll.big = 1.9;

    /* ---------------- movimento comum aos bichos sem "esqueleto" ---------------- */
    // margem em volta do desenho [esq, alto, dir, baixo]: dá espaço para o bote sem cortar o sprite
    function padded(D, pd) {
        const draw = D.draw, w0 = D.cw;
        return Object.assign(D, { cw: D.cw + pd[0] + pd[2], ch: D.ch + pd[1] + pd[3], fx: D.fx + pd[0], fy: D.fy + pd[1], shw: w0, dead: D.fy, draw(B, P, st) { B.set = (x, y, c) => PX.Buf.prototype.set.call(B, Math.floor(x) + pd[0], Math.floor(y) + pd[1], c); draw(B, P, st); delete B.set; } });
    }
    // golpe: interpola entre repouso (pose 0), recolhido (3), estendido (5), impacto (6-7) e volta (10). Cada argumento é uma lista de valores
    function strike(act, wind, reach, hit) {
        const K = [[0, wind.map(() => 0)], [3, wind], [5, reach], [6, hit], [7, hit], [10, wind.map(() => 0)]];
        for (let i = 1; i < K.length; i++) if (act <= K[i][0]) { const a = K[i - 1], b = K[i], u = (act - a[0]) / (b[0] - a[0]); return a[1].map((v, j) => v + (b[1][j] - v) * u); }
        return wind.map(() => 0);
    }
    const ease = u => u * u * (3 - 2 * u);
    // pata no ciclo: [posição, altura]; no chão ela acompanha o solo, no ar volta para a frente
    function gait(ph, S, lift, duty) { ph = ((ph % 1) + 1) % 1; if (ph < duty) return [S / 2 - S * ph / duty, 0]; const u = (ph - duty) / (1 - duty); return [-S / 2 + S * ease(u), lift * sin(PI * u)]; }
    // salto: parado no chão em g0 do ciclo, no ar no resto. -> { x: correção para o corpo não deslizar enquanto está no chão, up: 0..1, u: fração do voo ou -1, k: fração do ciclo }
    function hop(st, S, g0) {
        if (st.w < 0) return { x: 0, up: 0, u: -1, k: 0, on: false };
        const t = st.w / NW, u = t < g0 ? -1 : (t - g0) / (1 - g0), x = (u < 0 ? 0 : S * u) - S * t; return { x: x + S * g0 / 2, up: u < 0 ? 0 : sin(PI * u), u, k: t, on: true };
    }
    const depth = (st, fwd) => st.view === 'side' ? [fwd, 0] : [0, (st.view === 'back' ? -0.45 : 0.45) * fwd];   // avanço -> deslocamento na tela conforme a vista

    /* ---------------- SLIME: agacha, estica, salta e se esparrama ao cair ---------------- */
    SP.slime = padded({
        cw: 24, ch: 18, fx: 12, fy: 17, w: 32, cyc: { walk: 11, run: 15 }, draw(B, P, st) {
            const h = hop(st, st.run ? 15 : 11, 0.42), t = h.k;
            // sq > 0 = achatado, < 0 = esticado
            let sq = !h.on ? 0 : h.u < 0 ? (t < 0.14 ? 1.8 * (1 - t / 0.14) : 2 * sin(PI * (t - 0.14) / 0.28)) : (h.u < 0.35 ? -1.6 : h.u > 0.75 ? -0.8 : 0.2), fw = h.x, up = h.up * 5;
            if (st.act) { const s = strike(st.act, [-1.5, 0, 2.6], [6, 5, -2], [7, 0, 2.4]); fw = s[0]; up = s[1]; sq = s[2]; }
            const [ox, oy] = depth(st, fw), cx = 12 + ox, rx = 8 + sq, ry = 6 - sq * 0.8, gy = 16 + oy - up, cy = gy - ry;
            const R = PX.ramp(st.c1);
            blob(B, cx, cy, rx, ry, R, 0.3);
            const X = v => Math.round(cx + v), Y = v => Math.round(v);
            B.rect(X(-rx + 1), Y(gy) - (up > 0.5 ? 1 : 0), Math.round(rx * 2 - 1), 1, R[0]);
            const hl = PX.mix(R[3], '#ffffff', 0.6); B.set(X(-3 - sq), Y(cy - ry + 2), hl); B.set(X(-4 - sq), Y(cy - ry + 3), hl); B.set(X(-2 - sq), Y(cy - ry + 2), R[3]);
            if (st.view !== 'back') {
                const ex = st.view === 'side' ? 3 : 0, ey = Y(cy), open = st.act >= 4 && st.act <= 7;
                [-3, 2].forEach(e => { B.set(X(e + ex), ey - 1, P.e); B.set(X(e + ex), ey, P.e); B.set(X(e + 1 + ex), ey - 1, '#ffffff'); });
                B.rect(X(-1 + ex), ey + 2, 3, open ? 2 : 1, R[0]);
            }
            const ac = PX.ramp(st.c2); B.set(X(2), Y(cy - 2 + sq * 0.4), ac[2]); B.set(X(3), Y(cy - 1 + sq * 0.4), ac[3]); B.set(X(-5), Y(cy + 1), ac[2]);
        }
    }, [8, 12, 10, 5]);

    /* ---------------- FANTASMA: flutua, a barra atrasa; no ataque infla e se atira de braços abertos ---------------- */
    SP.ghost = padded({
        cw: 22, ch: 28, fx: 11, fy: 27, w: 30, alpha: 0.88, cyc: { walk: 20, run: 28 }, draw(B, P, st) {
            const R = PX.ramp(st.c1), back = st.view === 'back', side = st.view === 'side', f = Math.floor((st.t || 0) * 5) % 4;
            const s = strike(st.act, [-3, -2, 0.4], [6, 1, 1], [7.5, 2, 1]), [ox, oy] = depth(st, s[0]), mv = st.w >= 0 ? (st.run ? 1.6 : 1) : 0;
            const bob = Math.round(sin(f * PI / 2) * 1.2 + s[1] + oy), hx = 11 + ox + (side ? mv : 0), open = st.act >= 4 && st.act <= 7;
            const lag = side ? mv * 2.4 + Math.max(0, s[0]) * 0.8 : 0;   // a barra fica para trás de quem avança
            blob(B, hx, 9 + bob, 7, 7, R, 0.35);
            const cx = j => hx - lag * Math.pow((j - 9) / 12, 1.6) + sin(f * PI / 2 + j * 0.5) * (j > 15 ? 0.7 : 0);
            for (let y = 9; y < 21; y++) { const w = 7 - Math.max(0, (y - 14) * 0.35), c = cx(y); B.rect(Math.round(c - w), y + bob, Math.round(w * 2), 1, y > 17 ? R[1] : R[2]); B.set(Math.round(c - w), y + bob, R[3]); B.set(Math.round(c + w) - 1, y + bob, R[1]); }
            for (let i = 0; i < 6; i++) { const x = Math.round(cx(21) - 5 + i * 2), d = ((i + f) % 3); B.rect(x, 21 + bob, 1, d + 1, R[1]); B.rect(x + 1, 21 + bob, 1, Math.max(1, d), R[0]); }
            const e0 = Math.round(hx - 4 + (side ? 3 : 0)), ey = 8 + bob;
            if (!back) {
                [0, 6].forEach(q => { B.rect(e0 + q, ey, 2, 2, '#1a1030'); B.set(e0 + q + 1, ey, PX.ramp(st.c2)[3]); });
                B.rect(e0 + 3, ey + (open ? 3 : 5), 2, open ? 5 : 2, '#1a1030'); if (open) B.rect(e0 + 2, ey + 4, 4, 3, '#1a1030');
            }
            const lift = st.act ? (st.act < 4 ? -2 * st.act / 3 : -4) : f === 1 ? -1 : 0, ax = side ? 5 + s[2] * 3 : 0;   // braços
            if (side) { const y1 = 18 + bob + lift * 0.7, x1 = hx + ax + 1; for (let i = 0; i < 3; i++) B.line(hx - 1, 15 + bob + i, x1, y1 + i, [R[3], R[2], R[0]][i]); B.set(x1 + 1, y1, R[3]); B.set(x1 + 1, y1 + 2, R[2]); }
            else { B.line(hx - 6, 12 + bob, hx - 10, 15 + bob + lift * 1.6, R[2]); B.line(hx - 6, 13 + bob, hx - 10, 16 + bob + lift * 1.6, R[1]); B.line(hx + 6, 12 + bob, hx + 9, 15 + bob + lift * 1.6, R[1]); B.line(hx + 6, 13 + bob, hx + 9, 16 + bob + lift * 1.6, R[0]); }
        }
    }, [7, 5, 12, 6]);

    /* ---------------- MORCEGO: asa em 4 tempos, o corpo sobe quando a asa desce; ataque = mergulho ---------------- */
    const WING = [M(`
|.....aa|
|...aacc|
|.aacccc|
|acccccc|
|a.a.a.c|`), M(`
|.......|
|.aaaacc|
|acccccc|
|a.a.acc|
|.......|`), M(`
|.......|
|......c|
|....ccc|
|.accccc|
|a.a.ac.|`)];
    SP.bat = padded({
        cw: 26, ch: 20, fx: 13, fy: 19, w: 36, fly: 14, cyc: { walk: 24, run: 32 }, draw(B, P, st) {
            const R = PX.ramp(st.c1), Pw = PX.pal({ c1: st.c1 }), side = st.view === 'side', back = st.view === 'back', a = st.act | 0;
            const f = a ? (a < 4 ? 0 : a < 6 ? 1 : 2) : [0, 1, 2, 1][Math.floor((st.t || 0) * 10) % 4], s = strike(a, [-3, -4], [5, 3], [7, 6]), [ox, oy] = depth(st, s[0]);
            const cy = Math.round(9 + (f === 2 ? -1 : f === 0 ? 1 : 0) + s[1] + oy), cx = Math.round(13 + ox), wy = [-6, -4, -2][f];
            if (side) { B.map(WING[f], cx - 10, cy + wy - 1, PX.pal({ c1: R[1] }), true); }
            else { B.map(WING[f], cx - 10, cy + wy, Pw); B.map(WING[f], cx + 3, cy + wy, Pw, true); }
            blob(B, cx, cy, 3.5, 4, R);
            if (side) B.map(WING[f], cx - 7, cy + wy, Pw, true);
            B.set(cx - 2, cy - 5, R[2]); B.set(cx - 2, cy - 4, R[2]); B.set(cx + 2, cy - 5, R[1]); B.set(cx + 2, cy - 4, R[1]);
            if (!back) { const e = PX.ramp(st.c2)[3], o = side ? 2 : 0; B.set(cx - 1 + o, cy - 1, e); B.set(cx + 1 + o, cy - 1, e); if (a >= 4 && a <= 7) { B.rect(cx - 1 + o, cy + 1, 3, 2, '#5a1018'); B.set(cx - 1 + o, cy + 1, '#ffffff'); B.set(cx + 1 + o, cy + 1, '#ffffff'); } else B.set(cx + o, cy + 1, '#ffffff'); }
            const l = a >= 4 && a <= 7 ? 2 : 0; B.line(cx - 1, cy + 4, cx - 1 + (side ? l : 0), cy + 4 + (l >> 1), R[0]); B.line(cx + 1, cy + 4, cx + 1 + (side ? l : 0), cy + 4 + (l >> 1), R[0]);
        }
    }, [6, 5, 12, 8]);

    /* ---------------- ARANHA: tetrápode alternado (4 patas no chão, 4 no ar); ataque ergue a frente e crava ---------------- */
    SP.spider = padded({
        cw: 32, ch: 18, fx: 16, fy: 17, w: 46, cyc: { walk: 5 / 0.58, run: 8 / 0.52 }, draw(B, P, st) {
            const R = PX.ramp(st.c1), E = PX.ramp(st.c2), side = st.view === 'side', back = st.view === 'back', a = st.act | 0, walk = st.w >= 0, S = st.run ? 8 : 5, duty = st.run ? 0.52 : 0.58;
            const s = strike(a, [-2, -0.5, 5], [5, -1, 3], [6, 1.5, -1]), bob = (walk ? sin(st.w / NW * 4 * PI) * 0.4 : 0) + s[1], legC = R[1], legD = R[0], R0 = Math.round;
            // patas vizinhas e pares opostos em fases contrárias
            const ft = (i, far) => walk ? gait(st.w / NW + ((i + (far ? 1 : 0)) % 2) * 0.5 + i * 0.03, S, 3, duty) : [0, 0];
            if (side) {
                const fx = s[0], leg = (i, far) => {
                    const g = ft(i, far), up = i === 3 ? Math.max(0, s[2]) * 1.3 : i === 2 ? Math.max(0, s[2]) * 0.5 : 0, hx = 15 + i + fx, hy = 11 + bob, x1 = [0, 9, 22, 31][i] + (far ? 3 : 0) + g[0] + (i > 1 ? fx * (a >= 5 ? 1 : 0.4) + (i === 3 && a >= 4 ? 1 : 0) : fx * 0.3), y1 = 16 - g[1] - up;
                    const kx = (hx + x1) / 2 + (i < 2 ? -2 : 2), ky = Math.min(hy, y1) - [2, 5, 5, 3][i] - g[1] * 0.4; B.line(hx, hy, kx, ky, far ? legD : legC); B.line(kx, ky, x1, y1, far ? legD : legC);
                };
                for (let i = 0; i < 4; i++) leg(i, true);
                const lift = Math.max(0, s[2]) * 0.5; blob(B, 9 + fx * 0.6, 9 + bob + lift * 0.5, 6, 4.5, R); const hx = 17 + fx, hy = 11 + bob - lift; blob(B, hx, hy, 3.5, 2.8, R);
                for (let i = 0; i < 4; i++) leg(i, false);
                const X = R0(hx), Y = R0(hy); B.set(X + 3, Y - 1, E[3]); B.set(X + 2, Y - 1, E[2]); B.set(X + 3, Y + 1, '#e8e2d0'); if (a >= 3 && a <= 7) { B.set(X + 3, Y + 2, '#e8e2d0'); B.set(X + 4, Y + 2, '#e8e2d0'); }
                const ax = R0(9 + fx * 0.6), ay = R0(8 + bob + lift * 0.5); B.set(ax, ay - 1, E[2]); B.set(ax - 1, ay, E[2]); B.set(ax + 1, ay, E[2]);
            } else {
                const sg = back ? -1 : 1, dy = s[0] * 0.45 * sg, yb = bob + dy;
                for (let i = 0; i < 4; i++) for (const m of [-1, 1]) {   // i = 0 é a pata mais próxima da cabeça
                    const g = ft(i, m > 0), up = i === 0 ? Math.max(0, s[2]) : 0, y0 = (back ? 9 + i : 13 - i) + yb, x1 = 16 + m * (9 + [0, 3, 4, 3][i]), y1 = (back ? 9 + i * 2.4 : 16 - i * 2.2) + g[0] * 0.4 * sg - g[1] - up + dy * (i < 2 ? 1 : 0.4), kx = 16 + m * (7 + i * 0.6), ky = Math.min(y0, y1) - 3.5 - g[1] * 0.4;
                    B.line(16 + m * 2, y0, kx, ky, i % 2 ? legD : legC); B.line(kx, ky, x1, y1, i % 2 ? legD : legC);
                }
                const Y = R0(yb);
                if (back) { blob(B, 16, 6 + Y, 4, 3, R); blob(B, 16, 10 + Y, 6, 5.5, R); B.set(16, 8 + Y, E[2]); B.set(15, 9 + Y, E[2]); B.set(17, 9 + Y, E[2]); B.set(16, 10 + Y, E[2]); }
                else { const u = R0(Math.max(0, s[2]) * 0.4); blob(B, 16, 7 + Y, 5.5, 4.5, R); blob(B, 16, 11 + Y - u, 4, 3, R); [[14, 10], [17, 10], [15, 11], [16, 11]].forEach(q => B.set(q[0], q[1] + Y - u, q[0] === 15 || q[0] === 16 ? E[2] : E[3])); B.rect(15, 13 + Y - u, 1, a >= 3 && a <= 7 ? 3 : 1, '#e8e2d0'); B.rect(16, 13 + Y - u, 1, a >= 3 && a <= 7 ? 3 : 1, '#e8e2d0'); }
            }
        }
    }, [8, 6, 16, 6]);

    /* ---------------- GALINHA: a cabeça fica parada no ar e é jogada à frente a cada passo; ataque = pulo com bicada e asas abertas ---------------- */
    SP.chicken = padded({
        cw: 18, ch: 18, fx: 9, fy: 17, w: 24, cyc: { walk: 5 / 0.6, run: 8 / 0.48 }, draw(B, P0, st) {
            const R = PX.ramp(st.c1 || '#f4f0e6'), view = st.view, side = view === 'side', a = st.act | 0, walk = st.w >= 0, t = walk ? st.w / NW : 0, S = st.run ? 8 : 5, duty = st.run ? 0.48 : 0.6, leg = '#e8a030', legF = '#b87820';
            const gz = st.gz | 0, s = gz ? [[0, 1.4, 1, 4], [0, 2.6, 1.6, 7.6], [0, 2.4, 1, 6.4], [0, 0, 1, 1], [0, 0, 2, 2], [0, 1.2, 0, 3], [0, 1.2, 0, 3], [0, 0.7, 0.5, 2], [0, 2, 1.4, 6]][gz - 1] : strike(a, [-1.5, 1.5, -2, 0], [4, -4, 2, 1], [5, 0, 3, 4]), red = '#d8342b', r = Math.round;   // [avanço, corpo y, cabeça x, cabeça y]
            const bob = (walk ? -0.5 + 0.5 * cos(t * 4 * PI) : 0) + s[1], k = (t * 2) % 1, thrust = walk ? (k < 0.65 ? 1.2 - 2.4 * k / 0.65 : -1.2 + 2.4 * ease((k - 0.65) / 0.35)) : 0, flap = a >= 4 && a <= 6;
            const [ox, oy] = depth(st, s[0]), air = a === 4 || a === 5 ? 3 : 0;
            const foot = (ph) => walk ? gait(t + ph, S, 2.4, duty) : gz === 6 && !ph ? [3, 1.5] : gz === 7 && !ph ? [-3.5, 0] : [0, 0];   // gz 6-7: cisca, a pata raspa o chão para trás
            if (side) {
                const lg = (g, x, c) => { const fx = x + g[0] + ox, fy = 16 - g[1] - air, hx = x + ox - 0.5, hy = 13 + bob, kx = (hx + fx) / 2 - 1 - g[1] * 0.4, ky = (hy + fy) / 2; B.line(hx, hy, kx, ky, c); B.line(kx, ky, fx, fy, c); B.set(r(fx) + 1, r(fy), c); if (!g[1]) B.set(r(fx) - 1, r(fy), c); };   // a junta visível é o tornozelo: dobra para trás
                lg(foot(0.5), 9.5, legF);
                const bx = 8 + ox, Y = r(bob), X = r(ox); blob(B, bx, 10 + bob, 5, 3.5, R); B.line(3 + X, 8 + Y, 2 + X, 5 + Y, R[1]); B.line(4 + X, 8 + Y, 3 + X, 5 + Y, R[2]);
                lg(foot(0), 8, leg);
                const hx = r(12 + ox + thrust + s[2]), hy = r(6 + bob * 0.4 + s[3]); B.line(11 + X, 9 + Y, hx, hy + 1, R[2]); B.line(10 + X, 9 + Y, hx - 1, hy + 1, R[2]); B.line(12 + X, 10 + Y, hx + 1, hy + 2, R[1]);
                if (gz && s[3] > 3) [[-3, -1], [-3, 0], [-3, 1], [-2, -2], [-1, -3]].forEach(q => B.set(hx + q[0], hy + q[1], R[0]));   // cabeça baixa: sombra que separa a cabeça do corpo
                blob(B, hx, hy, 2.5, 2.5, R); B.set(hx, hy - 3, red); B.set(hx + 1, hy - 3, red); B.set(hx + 3, hy, '#f0b030'); B.set(hx + 3, hy + 1, '#c08020'); if (a >= 4 && a <= 7) B.set(hx + 4, hy + 1, '#f0b030'); B.set(hx + 1, hy - 1, P0.e); B.set(hx + 1, hy + 2, red);
                if (flap) { for (let i = 0; i < 4; i++) B.line(9 + X - i, 9 + Y, 5 + X - i, 4 + Y + i, i & 1 ? R[1] : R[3]); } else { B.line(5 + X, 10 + Y, 9 + X, 11 + Y, R[1]); B.line(6 + X, 11 + Y, 8 + X, 12 + Y, R[1]); }
            } else {
                const sg = view === 'back' ? -1 : 1, Y = r(bob + oy), sw = walk ? r(sin(t * 2 * PI) * 0.8) : 0;
                [[0, -1.5], [0.5, 1.5]].forEach(q => { const g = foot(q[0]), x = r(8.5 + q[1]), y = r(16 - g[1] + g[0] * 0.35 * sg - air + (a ? oy : 0)); B.line(x + sw, 13 + Y, x, y, leg); B.set(x - 1, y, leg); B.set(x + 1, y, leg); });
                const head = () => { const hy = r(5 + bob * 0.4 + oy + thrust * 0.5 * sg + (view === 'back' ? 0 : s[3] * (gz ? 0.7 : 0.8))); blob(B, 8.5 + sw, hy, 2.6, 2.6, R); B.set(8 + sw, hy - 3, red); B.set(9 + sw, hy - 3, red); if (sg > 0) { B.set(7 + sw, hy, P0.e); B.set(10 + sw, hy, P0.e); B.set(8 + sw, hy + 1, '#f0b030'); B.set(9 + sw, hy + 1, '#c08020'); B.set(8 + sw, hy + 2, red); } };
                if (sg < 0) head(); blob(B, 8.5 + sw, 10 + Y, 4.5, 4, R);
                if (flap) for (const m of [-1, 1]) for (let i = 0; i < 3; i++) B.line(8.5 + m * 3, 9 + Y + i, 8.5 + m * 8, 6 + Y + i * 2, i & 1 ? R[1] : R[3]);
                if (sg > 0) head(); else { B.set(8 + sw, 12 + Y, R[1]); B.set(9 + sw, 11 + Y, R[1]); B.set(9 + sw, 12 + Y, R[3]); }
            }
        }
    }, [5, 6, 10, 5]);

    /* ---------------- GOLEM: peso de pedra. Passa o corpo de um pé para o outro; ataque = ergue os braços e esmaga o chão ---------------- */
    function rock(B, x, y, w, h, R) {
        x = Math.round(x); y = Math.round(y); h = Math.round(h);
        B.rect(x, y, w, h, R[2]); B.rect(x, y, w, 1, R[3]); B.rect(x, y, 1, h, R[3]); B.rect(x, y + h - 1, w, 1, R[0]); B.rect(x + w - 1, y, 1, h, R[1]);
        B.set(x + (w >> 1), y + (h >> 1), R[1]); B.set(x + (w >> 1) + 1, y + (h >> 1) + 1, R[1]);
    }
    SP.golem = padded({
        cw: 40, ch: 38, fx: 20, fy: 37, w: 60, cyc: { walk: 9 / 0.66, run: 12 / 0.58 }, draw(B, P0, st) {
            const R = PX.ramp(st.c1), F = PX.ramp(R[1]), G = PX.ramp(st.c2), view = st.view, a = st.act | 0, walk = st.w >= 0, t = walk ? st.w / NW : 0, S = st.run ? 12 : 9, duty = st.run ? 0.58 : 0.66;
            const g1 = walk ? gait(t, S, 3, duty) : [view === 'side' ? 3 : 0, 0], g2 = walk ? gait(t + 0.5, S, 3, duty) : [view === 'side' ? -4 : 0, 0], c = walk ? cos(2 * PI * t) : 0;
            const s = strike(a, [-2, -1.5, -2, 15], [2.5, 1, 3, 4], [3.5, 3.5, 4.5, -5]);   // [avanço, corpo y, inclinação, altura das mãos]
            const bob = (walk ? cos(4 * PI * (t - 0.08)) * 0.9 : 0) + s[1], glow = (x, y) => { x = Math.round(x); y = Math.round(y); B.set(x, y, G[3]); B.set(x + 1, y, G[2]); };
            if (view === 'side') {
                const fw = s[0], ln = s[2] + (walk ? 1 : 0), foot = (g, x, C) => { const y = 27 + bob - g[1]; rock(B, x + g[0], y, 7, 36 - g[1] - y, C); };
                const arm = (dx, C, D) => { const h = s[3], bx = 17 + fw + ln + dx + (h > 0 ? h * 0.25 : a >= 5 ? 6 : 0), by = 14 + bob - Math.max(0, h) * 0.8 - (h < 0 ? h * 0.3 : 0); if (h > 7) { rock(B, bx, by - 4, 7, 12, C); rock(B, bx - 1, by - 8, 7, 6, D); } else { rock(B, bx, by, 7, 12, C); rock(B, bx + 1, by + 11 - (h < 0 ? h * 0.4 : 0), 7, 6, D); } };
                arm(4 + c * 3, F, R); foot(g2, 15, F);
                rock(B, 9 + fw, 14 + bob, 17, 14, R); rock(B, 10 + fw + ln, 12 + bob, 18, 12, R); glow(17 + fw + ln * 0.5, 18 + bob); B.set(Math.round(18 + fw + ln * 0.5), Math.round(19 + bob), G[3]);
                foot(g1, 16, R);
                rock(B, 17 + fw + ln * 1.5, 4 + bob + Math.max(0, ln - 2) * 0.6, 11, 9, R); glow(24 + fw + ln * 1.5, 8 + bob + Math.max(0, ln - 2) * 0.6);
                arm(-c * 3, R, PX.ramp(R[3]));
            } else {
                const back = view === 'back', sg = back ? -1 : 1, dy = s[0] * 0.45 * sg, sw = walk ? sin(2 * PI * (t - 0.05)) * 1.6 : 0, y0 = bob + dy, h = s[3];
                const foot = (g, x) => { const d = g[0] * 0.35 * sg, y = 27 + y0 - g[1] * 0.6 + d; rock(B, x, y, 7, 36 + d - g[1] - y, R); };
                const arms = () => [[3, 1, R], [29, -1, F]].forEach(q => { const d = c * q[1] * 1.6 * sg - Math.max(0, h) * 0.9 + (h < 0 ? 3 * sg : 0), x = q[0] + sw + (h > 3 || h < 0 ? q[1] * 2.5 : 0); if (h > 7) { rock(B, x, 13 + y0 + d + 3, 8, 11, q[2]); rock(B, x, 13 + y0 + d - 2, 8, 6, q[2]); } else { rock(B, x, 13 + y0 + d, 8, 12, q[2]); rock(B, x, 24 + y0 + d, 8, 6, q[2]); } });
                if (back) arms();
                foot(g1, 12); foot(g2, 22);
                rock(B, 10 + sw, 11 + y0, 20, 17, R); if (!back) arms();
                const hy = 3 + y0 + (back ? 0 : Math.max(0, s[2]) * 0.6); rock(B, 14 + sw * 1.3, hy, 12, 9, R);
                if (!back) { glow(16 + sw * 1.3, hy + 4); glow(22 + sw * 1.3, hy + 4); const x = Math.round(18 + sw), y = Math.round(17 + y0); B.rect(x, y, 4, 4, G[2]); B.set(x, y, G[3]); B.set(x + 1, y, '#ffffff'); }
                else { const X = Math.round(sw), Y = Math.round(y0); B.line(14 + X, 15 + Y, 25 + X, 24 + Y, R[1]); B.line(20 + X, 13 + Y, 17 + X, 22 + Y, R[1]); }
            }
        }
    }, [6, 10, 12, 8]);

    /* ---------------- COELHO: meio-galope. As patas de trás empurram juntas, o corpo estica no ar, as da frente tocam primeiro ---------------- */
    const EYE = '#1a1424';
    SP.rabbit = padded({
        cw: 16, ch: 16, fx: 8, fy: 15, w: 22, cyc: { walk: 13, run: 20 }, draw(B, P, st) {
            const R = PX.ramp(st.c1), S = PX.ramp(st.c2), side = st.view === 'side', back = st.view === 'back', run = st.run, h = hop(st, run ? 20 : 13, run ? 0.3 : 0.45), a = st.act | 0, r = Math.round;
            let fw = h.x, up = h.up * (run ? 4.5 : 3.5), str = !h.on ? 0 : h.u < 0 ? -0.8 : h.u < 0.55 ? 1 : h.u < 0.85 ? 0.4 : -0.4, tilt = !h.on || h.u < 0 ? 0 : cos(PI * h.u) * 1.6;   // str: esticado / encolhido; tilt: frente para cima / para baixo
            if (a) { const s = strike(a, [-1.5, 0, -1, -0.5], [5, 3.5, 1, 1.5], [6, 1, 0.6, -1.5]); fw = s[0]; up = s[1]; str = s[2]; tilt = s[3]; }
            const gz = st.gz | 0; if (gz) tilt = [-1.2, -2.4, -1.6, 1.5, 1, 0, 0, -0.6, -1.8][gz - 1] || 0;   // cabeça na graminha (1-3) ou esticada para o arbusto (4-5)
            const [ox, oy] = depth(st, fw), pk = '#e8a0a8', sit = gz && tilt < -1 ? 1 : 0;   // sit: agacha, o corpo encosta no chão
            if (side) {
                const y = 10 - up + sit, X = 7 + ox, hx = r(11 + ox + str * 1.4), hy = r(8 - up - tilt + sit), kick = str > 0.5, ear = str > 0 ? 2 : 0;
                // pata de trás: pé comprido, esticado para trás no impulso
                if (kick) { B.line(X - 3, y + 2, X - 7, y + 4 + tilt, R[1]); B.line(X - 3, y + 1, X - 6, y + 3 + tilt, R[2]); } else B.rect(r(X - 3 + (h.u > 0.55 ? 2 : 0)), r(y + 4 - sit), 5, 1, R[1]);
                const fx = X + 4 + str * 2; B.line(X + 3, y + 1, fx, y + 4 - sit - (kick ? 1.5 : 0), R[1]); B.set(r(fx) + 1, r(y + 4 - sit - (kick ? 1.5 : 0)), R[2]);
                blob(B, X - 1 - str * 0.5, y + 0.3 + tilt * 0.4, 3.8, 3.3 - str * 0.3, R); blob(B, X + 2 + str * 0.5, y - tilt * 0.5, 3, 2.6, R); B.set(r(X - 5 - str), r(y - 1 + tilt * 0.4), S[3]); B.set(r(X - 5 - str), r(y + tilt * 0.4), S[3]);
                blob(B, hx, hy, 2.6, 2.4, R); B.line(hx - 1, hy - 2, hx - 2 - ear, hy - 6 + ear, R[2]); B.line(hx, hy - 2, hx - 1 - ear, hy - 6 + ear, R[1]); B.set(hx + 1, hy - 1, EYE); B.set(hx + 2, hy + 1, pk); if (a >= 4 && a <= 7) B.set(hx + 2, hy + 2, '#ffffff');
            } else {
                const y = r(10 - up + oy), hy = r(7 - up + oy - (back ? 0 : tilt * 0.5)), legs = up > 1 ? 1 : 0, e = str > 0 ? 1 : 0;
                B.rect(5, y + 3, 2, 1 + legs, R[1]); B.rect(9, y + 3, 2, 1 + legs, R[1]);
                const head = () => { blob(B, 8, hy, 3, 2.6, R); B.line(6, hy - 2, 6 - e, hy - 6 + e, R[2]); B.line(9, hy - 2, 9 + e, hy - 6 + e, R[1]); if (!back) { B.set(6, hy - 4, pk); B.set(9, hy - 4, pk); B.set(7, hy, EYE); B.set(9, hy, EYE); B.set(8, hy + 2, pk); } };
                if (back) head(); blob(B, 8, y, 4, 3.6 - str * 0.3, R); if (back) blob(B, 8, y + 2, 1.5, 1.5, S); else head();
            }
        }
    }, [9, 10, 12, 5]);

    /* ---------------- COBRA: ondulação lateral (a onda fica parada no chão e o corpo passa por ela); ataque = arma o S e dispara ---------------- */
    SP.snake = padded({
        cw: 30, ch: 14, fx: 15, fy: 13, w: 42, cyc: { walk: 10, run: 10 }, draw(B, P, st) {
            const R = PX.ramp(st.c1), S = PX.ramp(st.c2), side = st.view === 'side', a = st.act | 0, r = Math.round, ph = st.w >= 0 ? st.w / NW * 2 * PI : 0, red = '#d8342b', s = strike(a, [-6, -5], [8, -1], [9, 1]), open = a >= 4 && a <= 6;
            if (side) {
                for (let i = 0; i < 18; i++) { const x = 3 + i + (a && i > 9 ? Math.max(0, s[0]) * (i - 9) / 9 : 0), y = 10 + r(sin((i * 2 * PI / 10) + ph) * 1.5), w = i < 4 ? 1 : 3; B.rect(r(x), y - (w >> 1), 2, w, R[2]); B.rect(r(x), y - (w >> 1), 2, 1, R[3]); if (w > 1) B.rect(r(x), y + 1, 2, 1, S[2]); if (i % 3 === 0) B.set(r(x), y, R[0]); }
                // pescoço em S: recolhe por cima do corpo e estica de uma vez
                const hx = r(22 + s[0]), hy = r(7 + s[1]), x0 = 20 + Math.max(0, s[0]) * 0.8, y0 = 10 + r(sin(17 * 2 * PI / 10 + ph) * 1.5), mx = a && a <= 3 ? x0 + 3 : (x0 + hx) / 2, my = (y0 + hy + 2) / 2;
                for (let j = 0; j < 3; j++) { const C = [R[3], R[2], R[1]][j]; B.line(x0 - 1 + j, y0, mx - 1 + j, my, C); B.line(mx - 1 + j, my, hx - 1 + j, hy + 2, C); }
                blob(B, hx + 2, hy + 1, 3, 2.2, R); B.set(hx + 3, hy, '#ffd23a');
                if (open) { B.rect(hx + 3, hy + 1, 3, 3, '#5a1018'); B.rect(hx + 2, hy + 4, 4, 1, R[1]); B.rect(hx + 3, hy - 1, 3, 1, R[2]); B.set(hx + 5, hy + 1, '#ffffff'); B.set(hx + 5, hy, R[2]); B.set(hx + 5, hy + 2, '#ffffff'); }
                else { B.set(hx + 5, hy + 2, red); B.set(hx + 6, hy + 2, red); B.set(hx + 6, hy + 3, red); }
            } else {
                const back = st.view === 'back', sg = back ? -1 : 1, hy = r((back ? 4 : 6) + (a ? s[0] * 0.45 * sg + Math.min(0, s[1]) * 0.6 : 0)), hx = 15 + r(sin(ph) * 0.8);
                const seg = i => { const y = back ? 12 - i * 0.8 : 11 - i * 0.7, x = 15 + sin(i * 0.9 + ph * -sg) * 4 * (back ? (i > 6 ? 0.4 : 1) : (i < 2 ? 0.5 : 1)); blob(B, x, y, back && i < 2 ? 1.4 : !back && i > 7 ? 1.4 : 2.4, 1.6, R); };
                if (back) for (let i = 0; i < 9; i++) seg(i); else for (let i = 9; i >= 0; i--) seg(i);
                for (let j = 0; j <= 4; j++) blob(B, 15 + (hx - 15) * j / 4, (back ? 6 : 10) + (hy + 1 - (back ? 6 : 10)) * j / 4, 1.8, 1.6, R);
                blob(B, hx, hy, 3, 2.6, R); if (!back) { B.set(hx - 1, hy, '#ffd23a'); B.set(hx + 1, hy, '#ffd23a'); if (open) { B.rect(hx - 1, hy + 1, 3, 2, '#5a1018'); B.set(hx - 1, hy + 1, '#ffffff'); B.set(hx + 1, hy + 1, '#ffffff'); } else { B.set(hx, hy + 2, red); B.set(hx, hy + 3, red); } } else { B.set(hx, hy - 1, S[2]); B.set(hx, hy, S[2]); }
            }
        }
    }, [4, 6, 14, 6]);

    /* ---------------- quadro + cache ---------------- */
    // st: { view, w: quadro da passada 0..11 (-1 parado), run: trotando/correndo, act: pose do ataque 0..10 (0 = nenhuma), c1, c2, t }
    const VIEWS = { side: 1, front: 1, back: 1 };
    function frame(sp, st) {
        const D = SP[sp]; if (!D) return null;
        const view = D.sideOnly ? 'side' : VIEWS[st.view] ? st.view : 'side';
        const act = st.act | 0, w = act || st.w == null || st.w < 0 ? -1 : st.w % NW;
        const u = D.flap ? Math.floor((st.t || 0) * D.flap * 12) % 12 : 0;   // bichos que batem asa ou tremulam o tempo todo: 12 quadros por batida, D.flap batidas por segundo
        const q = { view, w: D.nowalk && w >= 0 ? 0 : w, run: w >= 0 && !!st.run, act, c1: st.c1, c2: st.c2, v: st.v || '', u, t: st.t, gz: w < 0 && !act ? st.gz | 0 : 0, br: w < 0 && !act ? st.br | 0 : 0 };   // br: respiração de quem está parado (só gente)
        if (D.hum) return { cv: D.draw(q), fx: PX.Hum.MFX, fy: PX.Hum.MFY, scale: D.big || 1, alpha: D.alpha || 1, view, shw: 44, dead: 47 };
        const fl = sp === 'bat' ? Math.floor((st.t || 0) * 10) % 4 : sp === 'dragon' ? Math.floor((st.t || 0) * 5) % 6 : sp === 'whelp' ? Math.floor((st.t || 0) * 7) % 6 : sp === 'ghost' ? Math.floor((st.t || 0) * 5) % 4 : D.flick && w < 0 && !act ? Math.floor((st.t || 0) * D.flick[0]) % D.flick[1] : 0; q.fl = fl;   // flick: [quadros por segundo, quantos] do bicho parado
        const key = 'm|' + sp + '|' + q.v + '|' + u + '|' + view + '|' + q.w + '|' + (q.run ? 1 : 0) + '|' + act + '|' + q.c1 + '|' + q.c2 + '|' + fl + (q.gz ? '|g' + q.gz : '');
        const cv = PX.cached(key, () => { const B = new PX.Buf(D.cw, D.ch); D.draw(B, PX.pal({}), q); B.outline(); return B.canvas(); });
        return { cv, fx: D.fx, fy: D.fy, scale: 1, alpha: D.alpha || 1, view, shw: D.shw, dead: D.dead };
    }
    PX.Mob = { SP, NW, padded, strike, gait, hop, depth, humSp, frame, has: sp => !!SP[sp] };
})(typeof window !== 'undefined' ? window : globalThis);
