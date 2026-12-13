/* ============================================================
   MiniScape 2D - PIXEL ART: criaturas
   Cada espécie: { cw, ch, fx, fy, w (largura em unidades do mundo), draw(B, P, st) }
   st: { view: 'front'|'back'|'side', frame 0..3, atk 0..1, c1, c2 }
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
    function thick(B, x0, y0, x1, y1, w, c, c2) {   // membro com 2 tons (luz à esquerda)
        B.line(x0, y0, x1, y1, c); if (w > 1) B.line(x0 + 1, y0, x1 + 1, y1, c2 || c); if (w > 2) B.line(x0 - 1, y0, x1 - 1, y1, c);
    }
    PX.blob = blob; PX.thick = thick;

    const SP = {};

    /* ---------------- humanoides via PX.Hum ---------------- */
    function humSp(base, wpx) {
        return {
            hum: true, w: wpx, draw(st) {
                const o = Object.assign({}, base(st), { view: st.view, frame: st.frame, atk: st.atk });
                return PX.Hum.frameCanvas(o);
            }
        };
    }
    SP.goblin = humSp(st => ({ sex: 'm', race: 'human', mini: true, ears: 'goblin', face: 'goblin', hairStyle: 2, hair: PX.ramp(st.c1)[0], skin: st.c1, shirt: st.c2, pants: '#4a3524', wpn: 'dagger', wpnCol: '#c8d0d8' }), 30);
    SP.orc = humSp(st => ({ sex: 'm', race: 'orc', brute: true, hairStyle: 0, hair: '#1c1410', skin: st.c1, bald: true, pants: '#4a3426', fur: '#6a5642', wpn: 'axe', wpnCol: '#8a8f98', iris: '#ffcc33' }), 40);
    SP.orc.big = 1.15;
    SP.skeleton = humSp(st => ({ sex: 'm', race: 'human', face: 'skull', ribs: true, glow: st.c2 && st.c2 !== '#f1c27d' ? st.c2 : '#ff3a3a', hairStyle: 0, skin: st.c1, hair: st.c1, shirt: st.c1, pants: st.c1, wpn: 'short', wpnCol: '#8f98a3', shield: 'round', shieldCol: '#7a5a3a', helm: 'none' }), 30);
    SP.darkmage = humSp(st => ({ sex: 'm', race: 'human', face: 'glow', glow: st.c2, hairStyle: 0, skin: '#c9a888', hair: '#1c1410', shirt: st.c1, pants: st.c1, robe: true, helm: 'hood', helmCol: st.c1, wpn: 'staff', wpnCol: st.c2 }), 32);
    SP.troll = humSp(st => ({ sex: 'm', race: 'orc', brute: true, hairStyle: 0, hair: '#2a3420', skin: st.c1, bald: true, pants: '#5a3a24', fur: '#7a6a52', wpn: 'mace', wpnCol: '#7a5a3a', iris: '#ffcc33' }), 57);
    SP.troll.big = 1.9;

    /* ---------------- SLIME ---------------- */
    SP.slime = {
        cw: 24, ch: 18, fx: 12, fy: 17, w: 32, draw(B, P, st) {
            const f = st.frame, sq = f === 1 ? 1 : f === 3 ? -1 : 0, up = st.atk > 0.2 ? -Math.round(st.atk * 3) : 0;
            const rx = 8 + sq, ry = 6 - sq * 0.8, cy = 16 - ry + up;
            const R = PX.ramp(st.c1);
            blob(B, 12, cy, rx, ry, R, 0.3);
            B.rect(12 - rx + 1, 16, rx * 2 - 1, 1, R[0]);
            const hl = PX.mix(R[3], '#ffffff', 0.6); B.set(9 - sq, cy - ry + 2, hl); B.set(8 - sq, cy - ry + 3, hl); B.set(10 - sq, cy - ry + 2, R[3]);
            if (st.view !== 'back') {
                const ex = st.view === 'side' ? 3 : 0, ey = Math.round(cy);
                B.set(9 + ex, ey - 1, P.e); B.set(9 + ex, ey, P.e); B.set(14 + ex, ey - 1, P.e); B.set(14 + ex, ey, P.e);
                B.set(10 + ex, ey - 1, '#ffffff'); B.set(15 + ex, ey - 1, '#ffffff');
                B.set(11 + ex, ey + 2, R[0]); B.set(12 + ex, ey + 2, R[0]); B.set(13 + ex, ey + 2, R[0]);
            }
            const ac = PX.ramp(st.c2); B.set(14, cy - 2, ac[2]); B.set(15, cy - 1, ac[3]); B.set(7, cy + 1, ac[2]);
        }
    };

    /* ---------------- FANTASMA ---------------- */
    SP.ghost = {
        cw: 22, ch: 28, fx: 11, fy: 27, w: 30, alpha: 0.88, draw(B, P, st) {
            const R = PX.ramp(st.c1), f = st.frame, back = st.view === 'back', side = st.view === 'side';
            const bob = (f === 1 || f === 2) ? -1 : 0;
            blob(B, 11, 9 + bob, 7, 7, R, 0.35);
            for (let y = 9; y < 21; y++) { const w = 7 - Math.max(0, (y - 14) * 0.35); B.rect(Math.round(11 - w), y + bob, Math.round(w * 2), 1, y > 17 ? R[1] : R[2]); B.set(Math.round(11 - w), y + bob, R[3]); B.set(Math.round(11 + w) - 1, y + bob, R[1]); }
            for (let i = 0; i < 7; i++) { const x = 5 + i * 2, d = ((i + f) % 3); B.set(x, 21 + bob + d, R[1]); B.set(x + 1, 21 + bob + (d ? d - 1 : 0), R[0]); }
            if (!back) {
                const ox = side ? 3 : 0; [[7, 8], [8, 8], [7, 9], [8, 9], [13, 8], [14, 8], [13, 9], [14, 9]].forEach(q => B.set(q[0] + ox, q[1] + bob, '#1a1030'));
                B.set(8 + ox, 8 + bob, PX.ramp(st.c2)[3]); B.set(14 + ox, 8 + bob, PX.ramp(st.c2)[3]);
                B.rect(10 + ox, 12 + bob + (st.atk > 0.3 ? 0 : 1), 2, 2 + (st.atk > 0.3 ? 1 : 0), '#1a1030');
            }
            // braços
            const a = st.atk > 0.3 ? -2 : 0; B.line(4, 12 + bob, 1, 15 + bob + a, R[2]); B.line(18, 12 + bob, 21, 15 + bob + a, R[1]);
        }
    };

    /* ---------------- MORCEGO ---------------- */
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
    SP.bat = {
        cw: 26, ch: 20, fx: 13, fy: 19, w: 36, fly: 14, draw(B, P, st) {
            const R = PX.ramp(st.c1), Pw = PX.pal({ c1: st.c1 }), fl = Math.floor((st.t || 0) * 10) % 3, f = [0, 1, 2, 1][fl];
            const side = st.view === 'side', back = st.view === 'back';
            const cy = 9 + (f === 2 ? 1 : 0);
            if (side) { B.map(WING[f], 6, cy - 4, Pw, true); B.map(WING[f], 3, cy - 5, PX.pal({ c1: R[1] }), true); }
            else { B.map(WING[f], 3, cy - 4, Pw); B.map(WING[f], 16, cy - 4, Pw, true); }
            blob(B, 13, cy, 3.5, 4, R);
            B.set(11, cy - 5, R[2]); B.set(11, cy - 4, R[2]); B.set(15, cy - 5, R[1]); B.set(15, cy - 4, R[1]);
            if (!back) { const e = PX.ramp(st.c2)[3], ox = side ? 2 : 0; B.set(12 + ox, cy - 1, e); B.set(14 + ox, cy - 1, e); B.set(13 + ox, cy + 1, '#ffffff'); }
            B.set(12, cy + 4, R[0]); B.set(14, cy + 4, R[0]);
        }
    };

    /* ---------------- ARANHA ---------------- */
    SP.spider = {
        cw: 32, ch: 18, fx: 16, fy: 17, w: 46, draw(B, P, st) {
            const R = PX.ramp(st.c1), E = PX.ramp(st.c2), f = st.frame, side = st.view === 'side', back = st.view === 'back';
            const bob = (f === 1 || f === 3) ? -1 : 0;
            const legC = R[1], legD = R[0];
            const leg = (hx, hy, kx, ky, fx, c) => { B.line(hx, hy, kx, ky, c); B.line(kx, ky, fx, 16, c); };
            if (side) {
                for (let i = 0; i < 4; i++) { const o = ((i + f) % 2 ? 1 : -1) * (f % 2 ? 1 : 0); leg(15 + i, 11 + bob, 17 + i * 3 - 4 + o, 6 + bob, 13 + i * 5 - 5 + o * 2, 16, legD); }
                blob(B, 9, 9 + bob, 6, 4.5, R); blob(B, 17, 11 + bob, 3.5, 2.8, R);
                for (let i = 0; i < 4; i++) { const o = ((i + f) % 2 ? -1 : 1) * (f % 2 ? 1 : 0); leg(16 + i, 11 + bob, 15 + i * 3 - 3 + o, 5 + bob, 10 + i * 5 - 3 + o * 2, 16, legC); }
                B.set(20, 10 + bob, E[3]); B.set(19, 10 + bob, E[2]); B.set(20, 12 + bob, '#e8e2d0'); B.set(9, 7 + bob, E[2]); B.set(8, 8 + bob, E[2]); B.set(10, 8 + bob, E[2]);
            } else {
                for (let i = 0; i < 4; i++) { const o = (i + f) % 2 && f % 2 ? -1 : 0; leg(13, 10 + bob, 8 - i * 2, 6 + i + o + bob, 5 - i * 1.5, 16, i % 2 ? legD : legC); leg(18, 10 + bob, 23 + i * 2, 6 + i + o + bob, 26 + i * 1.5, 16, i % 2 ? legD : legC); }
                if (back) { blob(B, 16, 9 + bob, 6, 5.5, R); B.set(16, 7 + bob, E[2]); B.set(15, 8 + bob, E[2]); B.set(17, 8 + bob, E[2]); B.set(16, 9 + bob, E[2]); }
                else { blob(B, 16, 7 + bob, 5.5, 4.5, R); blob(B, 16, 11 + bob, 4, 3, R); [[14, 10], [17, 10], [15, 11], [16, 11]].forEach(q => B.set(q[0], q[1] + bob, q[0] === 15 || q[0] === 16 ? E[2] : E[3])); B.set(15, 13 + bob, '#e8e2d0'); B.set(16, 13 + bob, '#e8e2d0'); }
            }
        }
    };

    /* ---------------- LOBO ---------------- */
    const WOLF_HEAD_S = M(`
|.a..a....|
|aC.aCa...|
|aCCCCca..|
|CCCCYecccc|
|cCCCCccccee|
|.cCccPPPPa|
|..aaPPwaa.|`);
    const WOLF_HEAD_F = M(`
|.a.......a.|
|aCa.....acA|
|aCCaaaaacca|
|.CCCCCCccA.|
|.CYeCCcYeA.|
|.CCCPPPcca.|
|..CPPeePa..|
|..aPPwPPa..|
|...aaaaa...|`);
    SP.wolf = {
        cw: 32, ch: 22, fx: 16, fy: 21, w: 44, draw(B, P0, st) {
            const P = PX.pal({ c1: st.c1, c2: st.c2, extra: { Y: '#ffcf3a' } }), R = PX.ramp(st.c1), Rl = PX.ramp(st.c2), f = st.frame, view = st.view;
            const bob = (f === 1 || f === 3) ? -1 : 0, s = f === 1 ? 2 : f === 3 ? -2 : 0, a = st.atk;
            if (view === 'side') {
                const lg = (x, dx, far) => { const c = far ? R[1] : R[2]; B.line(x, 13 + bob, x + dx, 19, c); B.line(x + 1, 13 + bob, x + 1 + dx, 19, far ? R[0] : R[1]); B.set(x + dx + 2, 19, far ? R[0] : R[1]); };
                lg(9, -s, true); lg(20, s, true);
                // cauda
                B.line(6, 9 + bob, 3, 7 + bob - (f & 1), R[1]); B.line(5, 9 + bob, 2, 6 + bob - (f & 1), R[2]); B.set(1, 5 + bob - (f & 1), Rl[3]);
                blob(B, 13, 11 + bob, 8, 4, R); blob(B, 20, 10 + bob, 4.5, 4.5, R);
                B.line(9, 14 + bob, 18, 14 + bob, Rl[2]);
                lg(11, s, false); lg(22, -s, false);
                B.map(WOLF_HEAD_S, 21 + Math.round(a * 2), 3 + bob + Math.round(a), P);
                if (a > 0.3) { B.set(29 + Math.round(a * 2), 8 + bob + 1, '#ffffff'); }
            } else if (view === 'front') {
                const lf = (x, up, c) => { B.rect(x, 14 + bob - up, 2, 5 + up - up, c); B.rect(x, 19 - up, 3, 1, R[0]); };
                lf(10, f === 3 ? 1 : 0, R[1]); lf(20, f === 1 ? 1 : 0, R[1]);
                blob(B, 16, 13 + bob, 6, 4.5, R);
                B.rect(13, 12 + bob, 6, 4, Rl[2]); B.rect(14, 16 + bob, 4, 1, Rl[1]);
                lf(13, f === 1 ? 1 : 0, R[2]); lf(17, f === 3 ? 1 : 0, R[2]);
                B.map(WOLF_HEAD_F, 10, 2 + bob, P);
                if (a > 0.3) { B.set(14, 10 + bob, '#ffffff'); B.set(17, 10 + bob, '#ffffff'); }
            } else {
                const lf = (x, up, c) => { B.rect(x, 14 + bob, 2, 5 - up, c); B.rect(x, 19 - up, 3, 1, R[0]); };
                lf(11, f === 1 ? 1 : 0, R[1]); lf(19, f === 3 ? 1 : 0, R[1]);
                blob(B, 16, 12 + bob, 7, 5, R);
                lf(13, f === 3 ? 1 : 0, R[2]); lf(17, f === 1 ? 1 : 0, R[2]);
                B.map(M(`
|.a.......a.|
|aCa.....acA|
|aCCaaaaacca|
|.CCCCCCccA.|
|.aCCCcccaA.|
|..aaaaaaa..|`), 10, 2 + bob, P);
                const w = (f & 1) ? 1 : 0; B.line(16, 11 + bob, 16 + w, 7 + bob, R[2]); B.line(17, 11 + bob, 17 + w, 7 + bob, R[1]); B.set(16 + w, 6 + bob, Rl[3]);
            }
        }
    };

    /* ---------------- VACA / GALINHA ---------------- */
    SP.cow = {
        cw: 34, ch: 26, fx: 17, fy: 25, w: 48, draw(B, P0, st) {
            const R = PX.ramp(st.c1), S = PX.ramp(st.c2), f = st.frame, view = st.view, bob = (f === 1 || f === 3) ? -1 : 0, s = f === 1 ? 1 : f === 3 ? -1 : 0;
            const pink = PX.ramp('#f0a0a8'), horn = '#efe6cf';
            if (view === 'side') {
                const lg = (x, dx, far) => { B.rect(x + dx, 16 + bob, 3, 7 - bob, far ? R[1] : R[2]); B.rect(x + dx, 23, 3, 1, '#3a2a24'); };
                lg(7, -s, true); lg(22, s, true);
                blob(B, 15, 12 + bob, 11, 6, R);
                B.disc(11, 10 + bob, 3, 2.4, S[2]); B.disc(19, 13 + bob, 2.5, 2.5, S[2]); B.set(10, 9 + bob, S[3]);
                B.line(4, 9 + bob, 2, 15 + bob, R[1]); B.set(2, 16 + bob, S[1]);
                lg(9, s, false); lg(20, -s, false);
                B.rect(16, 17 + bob, 3, 2, pink[2]);
                blob(B, 27, 9 + bob, 4, 4, R); B.rect(28, 10 + bob, 4, 3, pink[2]); B.set(31, 11 + bob, pink[0]); B.set(28, 12 + bob, pink[1]);
                B.set(27, 7 + bob, P0.e); B.set(25, 5 + bob, horn); B.set(25, 4 + bob, horn); B.set(24, 6 + bob, R[1]); B.set(23, 6 + bob, R[1]);
            } else {
                const back = view === 'back';
                B.rect(10, 18 + bob, 3, 5 - bob, R[1]); B.rect(21, 18 + bob, 3, 5 - bob, R[1]);
                blob(B, 17, 13 + bob, 9, 7, R); if (!back) { B.disc(12, 14 + bob, 2.5, 2.5, S[2]); } else { B.disc(14, 11 + bob, 3, 3, S[2]); B.disc(20, 15 + bob, 2.5, 2, S[2]); B.line(17, 8 + bob, 17, 15 + bob, R[1]); B.rect(16, 16 + bob, 2, 2, pink[2]); }
                const up = f === 1 ? 1 : 0, up2 = f === 3 ? 1 : 0; B.rect(12, 18 + bob, 3, 5 - up, R[2]); B.rect(19, 18 + bob, 3, 5 - up2, R[2]); B.rect(12, 23 - up, 3, 1, '#3a2a24'); B.rect(19, 23 - up2, 3, 1, '#3a2a24');
                if (!back) {
                    blob(B, 17, 8 + bob, 5, 5, R); B.rect(14, 10 + bob, 7, 4, pink[2]); B.rect(14, 13 + bob, 7, 1, pink[1]); B.set(15, 11 + bob, pink[0]); B.set(19, 11 + bob, pink[0]);
                    B.set(14, 6 + bob, P0.e); B.set(20, 6 + bob, P0.e); B.set(15, 6 + bob, '#ffffff');
                    B.rect(10, 5 + bob, 2, 2, R[1]); B.rect(23, 5 + bob, 2, 2, R[0]); B.set(12, 3 + bob, horn); B.set(13, 3 + bob, horn); B.set(21, 3 + bob, horn); B.set(22, 3 + bob, horn); B.set(12, 2 + bob, horn); B.set(22, 2 + bob, horn);
                }
            }
        }
    };
    SP.chicken = {
        cw: 18, ch: 18, fx: 9, fy: 17, w: 24, draw(B, P0, st) {
            const R = PX.ramp(st.c1 || '#f4f0e6'), f = st.frame, view = st.view, bob = (f === 1 || f === 3) ? -1 : 0, peck = st.atk > 0.3 ? 2 : 0;
            const leg = '#e8a030';
            if (view === 'side') {
                B.line(7, 13, 7 - (f === 1 ? 1 : 0), 16, leg); B.line(10, 13, 10 + (f === 3 ? 1 : 0), 16, leg); B.set(8, 16, leg); B.set(11, 16, leg);
                blob(B, 8, 10 + bob, 5, 3.5, R); B.line(3, 8 + bob, 2, 6 + bob, R[1]); B.set(3, 6 + bob, R[2]);
                blob(B, 12, 6 + bob + peck, 2.5, 2.5, R); B.set(12, 3 + bob + peck, '#d8342b'); B.set(13, 3 + bob + peck, '#d8342b'); B.set(15, 6 + bob + peck, '#f0b030'); B.set(15, 7 + bob + peck, '#c08020'); B.set(13, 5 + bob + peck, P0.e); B.set(13, 8 + bob + peck, '#d8342b');
                B.line(6, 10 + bob, 9, 11 + bob, R[1]);
            } else {
                B.line(7, 13, 7, 16, leg); B.line(10, 13, 10, 16, leg); B.set(6, 16, leg); B.set(11, 16, leg);
                blob(B, 8.5, 10 + bob, 4.5, 4, R);
                blob(B, 8.5, 5 + bob + peck, 2.6, 2.6, R); B.set(8, 2 + bob + peck, '#d8342b'); B.set(9, 2 + bob + peck, '#d8342b');
                if (view !== 'back') { B.set(7, 5 + bob + peck, P0.e); B.set(10, 5 + bob + peck, P0.e); B.set(8, 6 + bob + peck, '#f0b030'); B.set(9, 6 + bob + peck, '#c08020'); B.set(8, 7 + bob + peck, '#d8342b'); }
                else { B.set(8, 13 + bob, R[1]); B.set(9, 12 + bob, R[1]); }
            }
        }
    };

    /* ---------------- GOLEM ---------------- */
    function rock(B, x, y, w, h, R) {
        B.rect(x, y, w, h, R[2]); B.rect(x, y, w, 1, R[3]); B.rect(x, y, 1, h, R[3]); B.rect(x, y + h - 1, w, 1, R[0]); B.rect(x + w - 1, y, 1, h, R[1]);
        B.set(x + (w >> 1), y + (h >> 1), R[1]); B.set(x + (w >> 1) + 1, y + (h >> 1) + 1, R[1]);
    }
    SP.golem = {
        cw: 40, ch: 38, fx: 20, fy: 37, w: 60, draw(B, P0, st) {
            const R = PX.ramp(st.c1), G = PX.ramp(st.c2), f = st.frame, view = st.view, bob = (f === 1 || f === 3) ? -1 : 0, a = Math.round(st.atk * 4);
            const glow = (x, y) => { B.set(x, y, G[3]); B.set(x + 1, y, G[2]); };
            if (view === 'side') {
                rock(B, 14 - (f === 1 ? 2 : 0), 27 + bob, 7, 9 - bob, PX.ramp(R[1]));
                rock(B, 9, 12 + bob, 18, 16, R); glow(16, 18 + bob); B.set(17, 19 + bob, G[3]);
                rock(B, 20 + (f === 1 ? 2 : 0), 27 + bob, 7, 9 - bob, R);
                rock(B, 17, 4 + bob, 11, 9, R); glow(24, 8 + bob);
                rock(B, 21 + a, 14 + bob - a, 7, 12, R); rock(B, 22 + a, 25 + bob - a, 7, 5, PX.ramp(R[3]));
            } else {
                const back = view === 'back', up1 = f === 1 ? 1 : 0, up3 = f === 3 ? 1 : 0;
                rock(B, 12, 27 + bob, 7, 9 - bob - up1, R); rock(B, 22, 27 + bob, 7, 9 - bob - up3, R);
                rock(B, 3, 13 + bob + (back ? 0 : -a), 8, 12, R); rock(B, 3, 24 + bob - (back ? 0 : a), 8, 6, R);
                rock(B, 29, 13 + bob, 8, 12, PX.ramp(R[1])); rock(B, 29, 24 + bob, 8, 6, PX.ramp(R[1]));
                rock(B, 10, 11 + bob, 20, 17, R);
                rock(B, 14, 3 + bob, 12, 9, R);
                if (!back) { glow(16, 7 + bob); glow(22, 7 + bob); B.rect(18, 17 + bob, 4, 4, G[2]); B.set(18, 17 + bob, G[3]); B.set(19, 17 + bob, '#ffffff'); }
                else { B.line(14, 15 + bob, 25, 24 + bob, R[1]); B.line(20, 13 + bob, 17, 22 + bob, R[1]); }
            }
        }
    };

    /* ---------------- quadrúpede genérico (ovelha, porco, cervo, javali, rato) ---------------- */
    // K: { cw, ch, fy, body:[cx,cy,rx,ry], legX:[back,front], legTop, legW, head(B,R,S,P,view,bob,f,st), tail(B,R,S,bob,f), deco(B,R,S,view,bob) }
    function quadSide(B, st, K, R, S) {
        const f = st.frame, bob = (f === 1 || f === 3) ? -1 : 0, s = f === 1 ? K.stride : f === 3 ? -K.stride : 0, gy = K.ch - 2, lw = K.legW || 2;
        const lg = (x, dx, far) => { const c = far ? (K.legC ? PX.ramp(K.legC)[1] : R[1]) : (K.legC || R[2]); for (let i = 0; i < lw; i++) B.line(x + i, K.legTop + bob, x + i + dx, gy, c); B.rect(x + dx, gy, lw, 1, K.hoof || R[0]); };
        lg(K.legX[0] + 1, -s, true); lg(K.legX[1] + 1, s, true);
        if (K.tail) K.tail(B, R, S, bob, f);
        const b = K.body; blob(B, b[0], b[1] + bob, b[2], b[3], R);
        if (K.deco) K.deco(B, R, S, 'side', bob);
        lg(K.legX[0], s, false); lg(K.legX[1], -s, false);
        K.head(B, R, S, 'side', bob, f, st);
    }
    function quadFB(B, st, K, R, S) {
        const f = st.frame, bob = (f === 1 || f === 3) ? -1 : 0, back = st.view === 'back', gy = K.ch - 2, cx = K.cw >> 1, lw = K.legW || 2, hw = K.fbW || 4;
        const lg = (x, up, far) => { const c = far ? (K.legC ? PX.ramp(K.legC)[1] : R[1]) : (K.legC || R[2]); B.rect(x, K.legTop + bob, lw, gy - K.legTop - bob - up, c); B.rect(x, gy - up, lw, 1, K.hoof || R[0]); };
        lg(cx - hw, f === 3 ? 1 : 0, true); lg(cx + hw - lw, f === 1 ? 1 : 0, true);
        const b = K.body; blob(B, cx, b[1] + bob, Math.min(b[2], hw + 3.5), b[3] + 0.5, R);
        if (K.deco) K.deco(B, R, S, st.view, bob);
        lg(cx - hw + 1, f === 1 ? 1 : 0, false); lg(cx + hw - lw - 1, f === 3 ? 1 : 0, false);
        if (back) { if (K.tail) K.tailB ? K.tailB(B, R, S, bob, f, cx) : null; if (K.headB) K.headB(B, R, S, bob, cx); }
        else K.head(B, R, S, 'front', bob, f, st);
    }
    function quad(K) { return { cw: K.cw, ch: K.ch, fx: K.cw >> 1, fy: K.ch - 1, w: K.w, draw(B, P, st) { const R = PX.ramp(st.c1), S = PX.ramp(st.c2); if (st.view === 'side') quadSide(B, st, K, R, S); else quadFB(B, st, K, R, S); } }; }
    const EYE = '#1a1424';
    SP.sheep = quad({
        cw: 30, ch: 22, w: 40, body: [13, 11, 9, 5.5], legX: [7, 17], legTop: 14, legW: 2, stride: 1, legC: '#3a3036', hoof: '#1e1a20', fbW: 4,
        deco(B, R, S, view, bob) { const W = PX.ramp(PX.mix(R[2], '#ffffff', 0.3)); [[6, 9], [10, 7], [15, 7], [19, 9], [9, 13], [16, 13]].forEach((q, i) => { if (view !== 'side') q = [15 + (q[0] - 13) * 0.6, q[1]]; blob(B, q[0], q[1] + bob, 3, 2.6, W, 0.2); }); },
        head(B, R, S, view, bob) {
            if (view === 'side') { blob(B, 23, 9 + bob, 3, 3.2, S); B.set(21, 6 + bob, R[3]); B.set(22, 6 + bob, R[2]); B.set(23, 6 + bob, R[3]); B.rect(19, 9 + bob, 2, 1, S[1]); B.set(24, 8 + bob, '#ffffff'); B.set(25, 8 + bob, EYE); B.set(26, 11 + bob, S[0]); }
            else { blob(B, 15, 9 + bob, 3, 3.5, S); B.rect(11, 8 + bob, 2, 1, S[1]); B.rect(18, 8 + bob, 2, 1, S[0]); B.rect(13, 5 + bob, 5, 2, R[3]); B.set(14, 9 + bob, EYE); B.set(16, 9 + bob, EYE); B.set(15, 11 + bob, S[0]); }
        },
        headB(B, R, S, bob, cx) { B.rect(cx - 2, 5 + bob, 5, 2, R[3]); B.set(cx - 3, 7 + bob, S[1]); B.set(cx + 3, 7 + bob, S[1]); }
    });
    SP.pig = quad({
        cw: 28, ch: 20, w: 40, body: [12, 11, 8.5, 5], legX: [6, 16], legTop: 14, legW: 2, stride: 1, fbW: 4,
        tail(B, R, S, bob) { B.set(3, 9 + bob, R[1]); B.set(2, 8 + bob, R[1]); B.set(3, 7 + bob, R[1]); },
        head(B, R, S, view, bob) {
            if (view === 'side') { blob(B, 21, 10 + bob, 4, 3.6, R); B.rect(24, 10 + bob, 2, 3, S[2]); B.set(25, 11 + bob, S[0]); B.set(19, 6 + bob, S[1]); B.set(20, 6 + bob, S[1]); B.set(20, 7 + bob, S[1]); B.set(22, 9 + bob, EYE); }
            else { blob(B, 14, 9 + bob, 4.5, 4, R); B.rect(12, 10 + bob, 4, 3, S[2]); B.set(13, 11 + bob, S[0]); B.set(14, 11 + bob, S[0]); B.set(12, 8 + bob, EYE); B.set(15, 8 + bob, EYE); B.rect(9, 5 + bob, 2, 2, S[1]); B.rect(17, 5 + bob, 2, 2, S[0]); }
        },
        tailB(B, R, S, bob, f, cx) { B.set(cx, 8 + bob, R[1]); B.set(cx + 1, 7 + bob, R[1]); B.set(cx, 6 + bob, R[1]); }
    });
    SP.boar = quad({
        cw: 30, ch: 22, w: 42, body: [13, 12, 9, 5.5], legX: [7, 18], legTop: 15, legW: 2, stride: 2, hoof: '#1e1612', fbW: 4,
        deco(B, R, S, view, bob) { if (view === 'side') for (let i = 0; i < 8; i++) B.set(7 + i * 1.5, 6 + bob - (i & 1), R[0]); else for (let i = -2; i <= 2; i++) B.set(15 + i * 2, 6 + bob - (i & 1), R[0]); },
        tail(B, R, S, bob) { B.line(4, 10 + bob, 2, 12 + bob, R[0]); },
        head(B, R, S, view, bob, f, st) {
            const a = Math.round((st.atk || 0) * 2);
            if (view === 'side') { blob(B, 23 + a, 12 + bob, 4.5, 4, R); B.rect(26 + a, 12 + bob, 2, 3, '#c88a7a'); B.set(27 + a, 13 + bob, '#5a2a2a'); B.set(25 + a, 15 + bob, '#f4ecd8'); B.set(25 + a, 14 + bob, '#f4ecd8'); B.set(26 + a, 13 + bob, '#f4ecd8'); B.set(23 + a, 10 + bob, '#e83a2a'); B.set(21, 8 + bob, R[1]); B.set(20, 7 + bob, R[1]); }
            else { blob(B, 15, 11 + bob, 5, 4.5, R); B.rect(13, 12 + bob, 4, 3, '#c88a7a'); B.set(14, 13 + bob, '#5a2a2a'); B.set(15, 13 + bob, '#5a2a2a'); B.set(12, 15 + bob, '#f4ecd8'); B.set(11, 14 + bob, '#f4ecd8'); B.set(18, 15 + bob, '#f4ecd8'); B.set(19, 14 + bob, '#f4ecd8'); B.set(13, 10 + bob, '#e83a2a'); B.set(17, 10 + bob, '#e83a2a'); B.set(10, 7 + bob, R[1]); B.set(20, 7 + bob, R[0]); }
        }
    });
    SP.deer = quad({
        cw: 32, ch: 32, w: 46, body: [14, 17, 9, 4.5], legX: [8, 19], legTop: 20, legW: 2, stride: 2, hoof: '#2a1c14', fbW: 5,
        deco(B, R, S, view, bob) { const w = '#fbf3e0'; if (view === 'side') [[10, 15], [14, 14], [18, 15], [12, 17]].forEach(q => B.set(q[0], q[1] + bob, w)); },
        tail(B, R, S, bob) { B.set(5, 15 + bob, '#fbf3e0'); B.set(4, 15 + bob, '#fbf3e0'); },
        head(B, R, S, view, bob) {
            const ant = '#d8c49a';
            if (view === 'side') { B.line(21, 15 + bob, 24, 9 + bob, R[2]); B.line(22, 15 + bob, 25, 9 + bob, R[1]); B.line(20, 15 + bob, 23, 9 + bob, R[2]); blob(B, 25, 8 + bob, 3, 2.6, R); B.rect(27, 8 + bob, 2, 2, S[2]); B.set(28, 8 + bob, EYE); B.set(25, 7 + bob, EYE); B.set(23, 5 + bob, R[1]); B.line(24, 5 + bob, 22, 1 + bob, ant); B.line(23, 3 + bob, 20, 2 + bob, ant); B.line(23, 2 + bob, 24, 0 + bob, ant); }
            else { B.rect(15, 10 + bob, 3, 6, R[2]); blob(B, 16, 9 + bob, 3, 3, R); B.rect(15, 11 + bob, 3, 2, S[2]); B.set(15, 8 + bob, EYE); B.set(17, 8 + bob, EYE); B.set(12, 7 + bob, R[1]); B.set(20, 7 + bob, R[0]); B.line(14, 6 + bob, 12, 1 + bob, ant); B.line(18, 6 + bob, 20, 1 + bob, ant); B.set(11, 3 + bob, ant); B.set(21, 3 + bob, ant); }
        },
        headB(B, R, S, bob, cx) { B.rect(cx - 1, 10 + bob, 3, 6, R[1]); blob(B, cx, 9 + bob, 3, 3, R); B.line(cx - 2, 6 + bob, cx - 4, 1 + bob, '#d8c49a'); B.line(cx + 2, 6 + bob, cx + 4, 1 + bob, '#d8c49a'); }
    });
    SP.rat = quad({
        cw: 22, ch: 13, w: 28, body: [10, 7, 6, 3.5], legX: [6, 12], legTop: 9, legW: 1, stride: 1, legC: '#e8a0a8', hoof: '#c07080', fbW: 3,
        tail(B, R, S, bob, f) { B.line(4, 8 + bob, 1, 10, '#e0a0a8'); B.line(1, 10, 0, 8 - (f & 1), '#e0a0a8'); },
        head(B, R, S, view, bob) {
            if (view === 'side') { blob(B, 16, 7 + bob, 3, 2.6, R); B.set(19, 7 + bob, R[2]); B.set(20, 8 + bob, '#e8a0a8'); B.set(17, 6 + bob, EYE); B.rect(14, 3 + bob, 2, 2, '#e8a0a8'); B.set(14, 3 + bob, R[1]); }
            else { blob(B, 11, 6 + bob, 3.5, 3, R); B.set(10, 6 + bob, EYE); B.set(12, 6 + bob, EYE); B.set(11, 8 + bob, '#e8a0a8'); B.rect(7, 2 + bob, 2, 2, '#e8a0a8'); B.rect(13, 2 + bob, 2, 2, '#e8a0a8'); }
        },
        tailB(B, R, S, bob, f, cx) { B.line(cx, 8 + bob, cx + 1, 11, '#e0a0a8'); }
    });
    SP.rabbit = {
        cw: 16, ch: 16, fx: 8, fy: 15, w: 22, draw(B, P, st) {
            const R = PX.ramp(st.c1), S = PX.ramp(st.c2), f = st.frame, hop = (f === 1 || f === 2) ? -2 : 0, side = st.view === 'side', back = st.view === 'back';
            if (side) { blob(B, 7, 10 + hop, 4.5, 3.2, R); B.rect(9, 13 + hop, 3, 1, R[1]); B.set(2, 9 + hop, S[3]); blob(B, 11, 8 + hop, 2.6, 2.4, R); B.line(10, 6 + hop, 9, 2 + hop, R[2]); B.line(11, 6 + hop, 10, 2 + hop, R[1]); B.set(12, 7 + hop, EYE); B.set(13, 9 + hop, '#e8a0a8'); }
            else { blob(B, 8, 10 + hop, 4, 3.6, R); B.rect(5, 13 + hop, 2, 1, R[1]); B.rect(9, 13 + hop, 2, 1, R[1]); blob(B, 8, 7 + hop, 3, 2.6, R); B.line(6, 5 + hop, 6, 1 + hop, R[2]); B.line(9, 5 + hop, 9, 1 + hop, R[1]); if (!back) { B.set(6, 3 + hop, '#e8a0a8'); B.set(9, 3 + hop, '#e8a0a8'); B.set(7, 7 + hop, EYE); B.set(9, 7 + hop, EYE); B.set(8, 9 + hop, '#e8a0a8'); } else blob(B, 8, 12 + hop, 1.5, 1.5, S); }
        }
    };

    /* ---------------- COBRA ---------------- */
    SP.snake = {
        cw: 30, ch: 14, fx: 15, fy: 13, w: 42, draw(B, P, st) {
            const R = PX.ramp(st.c1), S = PX.ramp(st.c2), f = st.frame, side = st.view === 'side', a = st.atk || 0;
            if (side) {
                for (let i = 0; i < 18; i++) { const x = 3 + i, y = 10 + Math.round(sin(i * 0.6 + f * PI / 2) * 1.2); B.rect(x, y - 1, 1, 3, R[2]); B.set(x, y - 1, R[3]); B.set(x, y + 1, S[2]); if (i % 3 === 0) B.set(x, y, R[0]); }
                const hx = 22 + Math.round(a * 2), hy = 7 - Math.round(a * 2); B.line(20, 9, hx - 1, hy + 2, R[2]); B.line(21, 10, hx, hy + 2, R[1]); blob(B, hx + 2, hy + 1, 3, 2.2, R); B.set(hx + 3, hy, S[3]); B.set(hx + 3, hy, '#ffd23a'); B.set(hx + 5, hy + 2, '#d8342b'); B.set(hx + 6, hy + 2, '#d8342b'); B.set(hx + 6, hy + 3, '#d8342b');
            } else {
                for (let i = 0; i < 9; i++) { const y = 12 - i * 0.6, x = 15 + Math.round(sin(i * 0.9 + f * PI / 2) * 4); blob(B, x, y, 2.4, 1.6, R); }
                const back = st.view === 'back'; blob(B, 15, 5, 3, 2.6, R); if (!back) { B.set(14, 5, '#ffd23a'); B.set(16, 5, '#ffd23a'); B.set(15, 7, '#d8342b'); B.set(15, 8, '#d8342b'); } else { B.set(15, 4, S[2]); B.set(15, 5, S[2]); }
            }
        }
    };

    /* ---------------- DRAGÃO (filhote e adulto: mesmo desenho, k = tamanho) ---------------- */
    function drake(k, cw, ch, w) {
        return {
            cw, ch, fx: cw >> 1, fy: ch - 1, w, draw(B, P, st) {
                const R = PX.ramp(st.c1), S = PX.ramp(st.c2), f = st.frame, side = st.view === 'side', back = st.view === 'back';
                const fl = Math.floor((st.t || 0) * 5) % 4, wy = [0, -2, -3, -1][fl] * k, bob = (f === 1 || f === 3) ? -k : 0, gy = ch - 2, cx = cw >> 1, a = st.atk || 0;
                const K = v => Math.round(v * k);
                const wing = (x0, y0, dir, Rw) => { for (let i = 0; i < 4; i++) { const tx = x0 + dir * K(5 + i * 3), ty = y0 - K(9) + wy - K(i * 1.2); B.line(x0, y0, tx, ty, Rw[0]); for (let j = 1; j < K(6); j++) B.line(x0 + dir * j, y0 + 1, tx, ty + j, j % 2 ? Rw[1] : Rw[2]); } };
                if (side) {
                    const bx = cx - K(2), by = gy - K(9) + bob;
                    wing(bx + K(2), by - K(3), -1, PX.ramp(R[1]));
                    const lg = (x, dx, c) => { for (let i = 0; i < K(2.5); i++) B.line(x + i, by + K(3), x + i + dx, gy, c); B.rect(x + dx - 1, gy, K(3) + 1, 1, S[0]); };
                    const s = f === 1 ? K(2) : f === 3 ? -K(2) : 0;
                    lg(bx - K(5), -s, R[1]); lg(bx + K(4), s, R[1]);
                    for (let i = 0; i < K(12); i++) { const tx = bx - K(7) - i, ty = by + K(1) - Math.round(sin(i / k * 0.35 + f) * k) + Math.round(i * 0.25); B.rect(tx, ty, 1, Math.max(1, K(3) - Math.floor(i / (k * 4))), R[2]); B.set(tx, ty, R[3]); }
                    blob(B, bx, by, K(8), K(5), R);
                    B.line(bx - K(6), by + K(3), bx + K(6), by + K(3), S[2]); B.line(bx - K(5), by + K(4), bx + K(5), by + K(4), S[1]);
                    lg(bx - K(3), s, R[2]); lg(bx + K(6), -s, R[2]);
                    const nx = bx + K(6), ny = by - K(3), hx = nx + K(5) + K(a * 2), hy = ny - K(5) + K(a * 2);
                    for (let i = 0; i <= K(3); i++) B.line(nx, ny + i, hx - K(1), hy + K(2) + i, i < K(1) ? R[3] : R[2]);
                    blob(B, hx, hy, K(3.6), K(2.8), R); B.rect(hx + K(2), hy, K(3), K(2), R[2]); B.rect(hx + K(2), hy + K(2), K(3), Math.max(1, K(0.7)), S[2]);
                    B.set(hx + K(1), hy - K(1), '#ffd23a'); B.set(hx + K(1) + 1, hy - K(1), EYE);
                    B.line(hx - K(1), hy - K(2), hx - K(4), hy - K(5), '#efe6cf'); B.line(hx, hy - K(2), hx - K(2), hy - K(5), '#d8cfb0');
                    for (let i = 0; i < 5; i++) B.set(bx - K(5) + i * K(2.5), by - K(5) - (i & 1), S[2]);
                    wing(bx + K(1), by - K(2), -1, R);
                    if (a > 0.3) { const fr = PX.ramp('#ff7a1a'); for (let i = 1; i < K(8); i++) { B.set(hx + K(5) + i, hy + K(1) + ((i * 7) % 3) - 1, i % 3 ? fr[3] : fr[2]); B.set(hx + K(5) + i, hy + K(2), '#ffd23a'); } }
                } else {
                    const by = gy - K(9) + bob;
                    wing(cx - K(4), by - K(2), -1, R); wing(cx + K(4), by - K(2), 1, PX.ramp(R[1]));
                    for (const x of [cx - K(6), cx + K(3)]) { B.rect(x, by + K(3), K(3), gy - by - K(3), R[1]); B.rect(x - 1, gy, K(3) + 2, 1, S[0]); }
                    if (back) { for (let i = 0; i < K(8); i++) B.rect(cx - 1 + Math.round(sin(i / k * 0.5 + f) * k), by + K(4) + i, K(2.5), 1, i & 1 ? R[1] : R[2]); }
                    blob(B, cx, by, K(6.5), K(6), R);
                    if (!back) { B.rect(cx - K(3), by - K(2), K(6), K(7), S[2]); for (let j = 0; j < K(6); j += 2) B.rect(cx - K(3), by - K(2) + j, K(6), 1, S[1]); }
                    else for (let j = 0; j < 4; j++) B.set(cx, by - K(4) + j * K(2), S[2]);
                    const hy = by - K(9);
                    blob(B, cx, hy, K(4), K(3.4), R);
                    B.line(cx - K(2), hy - K(2), cx - K(4), hy - K(6), '#efe6cf'); B.line(cx + K(2), hy - K(2), cx + K(4), hy - K(6), '#d8cfb0');
                    if (!back) { B.set(cx - K(2), hy, '#ffd23a'); B.set(cx + K(2), hy, '#ffd23a'); B.rect(cx - K(1.5), hy + K(1.5), K(3), K(1.5), R[1]); B.set(cx - K(1), hy + K(2), EYE); B.set(cx + K(1), hy + K(2), EYE); if (a > 0.3) { const fr = PX.ramp('#ff7a1a'); B.disc(cx, hy + K(5), K(2), K(2), fr[3]); B.disc(cx, hy + K(5), K(1), K(1), '#ffd23a'); } }
                }
            }
        };
    }
    SP.whelp = drake(1, 46, 34, 64);
    SP.dragon = drake(2, 92, 66, 150);

    /* ---------------- quadro + cache ---------------- */
    const VIEWS = { side: 1, front: 1, back: 1 };
    function frame(sp, st) {
        const D = SP[sp]; if (!D) return null;
        const view = D.sideOnly ? 'side' : VIEWS[st.view] ? st.view : 'side';
        const q = { view, frame: st.frame | 0, f8: st.f8 == null ? -1 : st.f8, atk: Math.round((st.atk || 0) * 5) / 5, c1: st.c1, c2: st.c2, t: st.t };
        if (D.hum) { const cv = D.draw(q); return { cv, fx: PX.Hum.FX, fy: PX.Hum.FY, scale: (D.big || 1), alpha: 1, view }; }
        const fl = sp === 'bat' ? Math.floor((st.t || 0) * 10) % 3 : sp === 'dragon' ? Math.floor((st.t || 0) * 5) % 6 : sp === 'whelp' ? Math.floor((st.t || 0) * 7) % 6 : 0;
        const key = 'm|' + sp + '|' + view + '|' + q.frame + '|' + q.f8 + '|' + q.atk + '|' + q.c1 + '|' + q.c2 + '|' + fl;
        const cv = PX.cached(key, () => { const B = new PX.Buf(D.cw, D.ch); D.draw(B, PX.pal({}), q); B.outline(); return B.canvas(); });
        return { cv, fx: D.fx, fy: D.fy, scale: 1, alpha: D.alpha || 1, view };
    }
    PX.Mob = { SP, frame, has: sp => !!SP[sp] };
})(typeof window !== 'undefined' ? window : globalThis);
