/* MiniScape 2D — as MAGIAS em cena: cada nome abaixo é um efeito completo (SpellFx.play(nome, { x, y, tx, ty, r, c, net })).
   Só visual e terreno: dano, alvo, mana e recarga ficam em skilltree.js. Os desenhos vêm de spellart.js e as partículas de spellfx.js.
   Quem lança manda o nome aos outros jogadores (net: true) e eles veem a mesma cena; o.remote = magia de outro jogador (o terreno quebra só no visual).
   x, y = quem lança (ou o ponto do efeito) · tx, ty = alvo · r = raio de verdade da magia (cresce com o rank e a proficiência) · c = cor, que vira elemento (SpellArt.elOf).
   Nomes: cast hit fireball icehit nova heal shieldup quake thunder stormcloud / fissure tornado meteor glacial collapse / p_ring p_flash p_slash p_bolt p_beam p_arrow p_cone p_burst */
(function () {
    'use strict';
    const A = window.SpellArt, X = window.SpellFx; if (!A || !X) return;
    const TAU = Math.PI * 2, R = Math.random, now = () => performance.now() / 1000, lvl = () => (window.Quality ? Quality.level : 2), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const D = (n, fn) => X.define(n, fn), T = () => window.SpellTerrain;
    const ramp = (el) => (A.PAL[el] || A.PAL.arcane).slice(0, 6), el = (o, d) => o.el || (o.c ? A.elOf(o.c) : d || 'arcane');
    const say = (n, x, y, v) => { try { if (window.Sfx && Math.hypot(x - player.x, y - player.y) < 620) Sfx.play(n, v); } catch (e) { } };
    const SPELL_EL = { wind_strike: 'wind', water_strike: 'water', earth_strike: 'earth', fire_strike: 'fire' };
    const elOfSpell = (s) => (s && (SPELL_EL[s.id] || A.elOf(s.color))) || 'arcane';

    /* ---------- peças reutilizadas ---------- */
    const wave = (F, e, x, y, r, ms) => F.floor(ms || 460, (c, u) => A.wave(c, e, x, y, r, u));
    const blast = (F, e, x, y, r, ms, s) => { const sd = s == null ? (R() * 3) | 0 : s; F.stand(y + r * 0.35, ms || 620, (c, u) => A.blast(c, e, x, y, r, u, sd)); };
    const glyph = (F, e, x, y, r, ms) => F.floor(ms, (c, u) => A.glyph(c, e, x, y, r * (u < 0.12 ? 0.6 + u / 0.3 : 1), now(), u < 0.12 ? u / 0.12 : u > 0.85 ? (1 - u) / 0.15 : 0.9));
    const glow = (F, e, x, y, r, ms, a) => { F.light(x, y, r * 1.5, ramp(e), ms, 0.55); F.top(ms * 0.8, (c, u) => A.glow(c, e, x, y, r, (a || 0.8) * 0.62 * (1 - u) * (1 - u))); };
    const spike = (F, e, x, y, h, ms, sd) => F.stand(y, ms, (c, u) => A.spike(c, e, x, y, h, u < 0.12 ? u / 0.12 * 1.08 : u > 0.82 ? 1 - (u - 0.82) / 0.18 : 1, sd));
    const bits = (F, e, x, y, n, sp) => { const c = ramp(e); if (e === 'fire' || e === 'blood') F.ember(x, y, { n, c, sp }); else if (e === 'ice' || e === 'metal' || e === 'light') { F.ember(x, y, { n, c, sp, g: 150 }); F.spark(x, y, { n: n * 0.5, c, sp: sp * 1.7 }); } else if (e === 'earth') F.rock(x, y, { n: n * 0.7, sp, c: ['#c9a068', '#94703e', '#4a3424'] }); else if (e === 'water') F.ember(x, y, { n: n * 1.3, c, sp, g: 260, up: 1.2 }); else F.ember(x, y, { n, c, sp, g: 20, up: 0.6 }); };
    const ruin = (o, x, y, r, q) => { const t = T(); if (!t || !t.canHere()) return null; if (!o._b) o._b = { n: 2 }; return t.blast(x, y, r, Object.assign({ own: !o.remote, budget: o._b }, q)); };
    const scar = (kind, x, y, r, q) => { const t = T(); if (t) t.mark(x, y, r, Object.assign({ kind }, q)); };
    const inTiles = (n) => Math.max(1, Math.round(n * [0.45, 0.75, 1][lvl()]));

    /* ============================ MAGIAS COMUNS ============================ */
    D('cast', (o, F) => {   // o cajado acende na ponta
        const nm = o.remote ? o.by : null; if (window.Draco && (nm || !o.remote) && Draco.inForm(nm)) { const e = el(o); F.after(Draco.OPEN_MS, () => { const m = Draco.mouthAt(nm); if (!m) return; F.light(m.x, m.y, 70, ramp(e), 180, 0.8); F.top(170, (c, u) => { const q = Draco.mouthAt(nm) || m; A.blast(c, e, q.x, q.y, 18, u, 1); }); F.spark(m.x, m.y, { n: 4, a: Math.atan2(o.ty - m.y, o.tx - m.x), w: 0.7, c: ramp(e), sp: 110 }); }); return; }   // dragão: sai da boca
        const e = el(o), a = Math.atan2(o.ty - o.y, o.tx - o.x), x = o.x + Math.cos(a) * 14, y = o.y - 14 + Math.sin(a) * 10; F.light(x, y, 60, ramp(e), 180, 0.8); F.top(170, (c, u) => A.blast(c, e, x, y, 16, u, 1)); F.spark(x, y, { n: 4, a, w: 0.7, c: ramp(e), sp: 110 });
    });
    D('hit', (o, F) => {   // acerto pequeno; a forma muda com o elemento
        const e = el(o), r = o.r || 30, x = o.x, y = o.y; blast(F, e, x, y, r, 430); F.light(x, y, r * 3, ramp(e), 260, 0.9); bits(F, e, x, y, 7, 80);
        if (e === 'fire') F.smoke(x, y - 4, { n: 2, r: 8, s: 3 }); else if (e === 'wind') wave(F, e, x, y + 10, r * 1.3, 300); else if (e === 'water') wave(F, e, x, y + 12, r * 1.2, 380); else if (e === 'earth') F.dust(x, y + 10, { n: 6, sp: 50 });
    });
    D('fireball', (o, F) => {
        const r = o.r || 58, x = o.x, y = o.y, e = el(o, 'fire'); blast(F, e, x, y - 6, r * 1.05, 700); glow(F, e, x, y - 6, r * 1.7, 340, 0.9); wave(F, e, x, y + 8, r * 1.35, 420); F.ember(x, y, { n: 20, sp: r * 2.2, c: ramp(e) }); F.after(150, () => F.smoke(x, y - 12, { n: 6, r: r * 0.45, s: 4 })); scar('scorch', x, y + 8, r * 0.95, { el: e, life: 4200 }); F.shakeAt(x, y, 2.5, 200);
        for (let i = 0; i < inTiles(3); i++) { const a = R() * TAU, d = r * (0.5 + R() * 0.4); F.after(90 + i * 70, () => blast(F, e, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, r * 0.4, 460)); }
        F.over(1300, () => { if (R() < 0.25) F.fire(x + (R() - 0.5) * r, y + 6 + (R() - 0.5) * r * 0.5, { n: 1, s: 2, r: 4 }); }, null, 1);
    });
    D('icehit', (o, F) => {
        const r = o.r || 46, x = o.x, y = o.y + 12; blast(F, 'ice', x, y - 14, r * 0.95, 480); glow(F, 'ice', x, y - 10, r * 1.6, 300); scar('frost', x, y, r * 1.1, { life: 2600, fade: 1200 }); F.ice(x, y - 10, { n: 14, sp: 110 });
        for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + R() * 0.4, d = r * (0.45 + R() * 0.3); F.after(40 + i * 18, () => spike(F, 'ice', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.55, 22 + R() * 18, 1150 + R() * 300, i)); }
    });
    D('nova', (o, F) => {   // anel de explosões que corre do centro para a borda
        const e = el(o), r = o.r || 130, x = o.x, y = o.y; glyph(F, e, x, y + 4, r * 0.62, 900); glow(F, e, x, y - 12, r * 0.95, 420); F.shakeAt(x, y, 3.5, 260); wave(F, e, x, y + 4, r, 520); F.after(110, () => wave(F, e, x, y + 4, r * 0.8, 460));
        blast(F, e, x, y - 14, r * 0.42, 560); const n = inTiles(12); for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const a = (i + k * 0.5) / n * TAU, d = r * (0.48 + k * 0.38); F.after(70 + k * 110, () => { const px = x + Math.cos(a) * d, py = y + 2 + Math.sin(a) * d * 0.62; if (e === 'ice') spike(F, 'ice', px, py, 26 + k * 12, 900, i); blast(F, e, px, py - 6, r * (0.15 + k * 0.03), 420); }); }
        F.after(90, () => bits(F, e, x, y - 8, 22, r * 1.7)); scar(e === 'ice' ? 'frost' : 'runes', x, y + 4, r * 0.8, { life: 1400, fade: 1100, el: e });
    });
    D('heal', (o, F) => {
        const e = el(o, 'nature'), x = o.x, y = o.y, P = ramp(e); glyph(F, e, x, y + 6, 46, 1100); F.light(x, y - 10, 130, P, 900, 0.9); F.stand(y + 9, 950, (c, u) => A.pillar(c, e, x, y + 10, 46, 130, now(), u < 0.15 ? u / 0.15 : (1 - u) * 1.1));
        const L = []; for (let i = 0; i < inTiles(11); i++) L.push([(R() - 0.5) * 48, R() * 0.45, 34 + R() * 46, R() < 0.35 ? 3 : 2]); F.top(1150, (c, u) => { for (const q of L) { const k = (u - q[1]) / 0.55; if (k < 0 || k > 1) continue; const s = q[3] * 2, px = Math.round((x + q[0] + Math.sin(k * 5 + q[2]) * 4) / 2) * 2, py = Math.round((y + 6 - k * q[2]) / 2) * 2; c.globalAlpha = k > 0.7 ? 0.5 : 1; c.fillStyle = P[4]; c.fillRect(px - s - 2, py - 4, s * 2 + 6, 8); c.fillRect(px - 3, py - s - 3, 8, s * 2 + 8); c.fillStyle = P[1]; c.fillRect(px - s, py - 2, s * 2 + 2, 4); c.fillRect(px - 1, py - s - 1, 4, s * 2 + 4); } });
    });
    D('shieldup', (o, F) => { const e = el(o, 'ice'), x = o.x, y = o.y; glyph(F, e, x, y + 6, 42, 700); wave(F, e, x, y + 6, 70, 420); glow(F, e, x, y - 16, 70, 320, 0.7); F.stand(y + 9, 420, (c, u) => A.dome(c, e, x, y - 18, 60 + 26 * (1 - u) * (1 - u), 78 + 26 * (1 - u) * (1 - u), now(), 0.4 + 0.6 * u)); bits(F, e, x, y - 14, 12, 90); });
    D('thunder', (o, F) => {   // um raio caindo do céu
        const x = o.tx, y = o.ty, e = el(o, 'storm'), b = A.bolt(x + (R() - 0.5) * 70, y - 250, x, y, (R() * 9999) | 0), s = o.r || 40; F.stand(y + 40, 330, (c, u) => A.drawBolt(c, e, b, u, 2)); blast(F, e, x, y - 4, s * 0.8, 420); glow(F, e, x, y - 20, s * 2.4, 260, 1); wave(F, e, x, y + 6, s * 1.3, 320); F.spark(x, y, { n: 12, sp: 230 }); F.ember(x, y, { n: 8, c: ramp(e), sp: 90 }); scar('scorch', x, y + 5, s * 0.62, { life: 3200, el: e }); F.shakeAt(x, y, 2.4, 160);
    });
    D('stormcloud', (o, F) => {   // a nuvem da Tempestade: cobre a área enquanto os raios caem (r = raio; a duração vem no y do alvo)
        const x = o.x, y = o.y, r = o.r || 130, ms = clamp((o.tx - o.x) * 20, 1500, 9000) || 4000; glyph(F, 'storm', x, y, r, ms); F.top(ms, (c, u) => { const a = u < 0.08 ? u / 0.08 : u > 0.9 ? (1 - u) / 0.1 : 1; A.cloud(c, x - r * 0.25 + Math.sin(u * 9) * 8, y - 215, r * 1.5, now(), a * 0.95); A.cloud(c, x + r * 0.35 - Math.sin(u * 7) * 8, y - 196, r * 1.3, now() + 1.7, a * 0.9); });
        let acc = 0; F.over(ms, (u, dt) => { acc += dt * 70 * [0.3, 0.7, 1][lvl()]; while (acc > 1) { acc--; const a = R() * TAU, d = Math.sqrt(R()) * r; F.part('s', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.55, { z: 190, vz: -620, vx: -30, len: 0.03, life: 0.31, rm: ['#e8f0ff', '#9db4e8', '#6a80c0'] }); } });
    });
    D('quake', (o, F) => {   // Terremoto do guerreiro
        const r = o.r || 130, x = o.x, y = o.y; F.shakeAt(x, y, 7, 620); for (let i = 0; i < 3; i++) F.after(i * 120, () => wave(F, 'earth', x, y + 4, r * (0.6 + i * 0.22), 520)); scar('cracks', x, y + 6, r, { life: 6500, fade: 2600 }); F.dust(x, y, { n: 26, sp: r * 1.8, s: 4 }); F.rock(x, y, { n: 16, sp: r * 1.5, s: 4, c: ['#d8b480', '#94703e', '#4a3424'] }); F.light(x, y, r, ramp('earth'), 300, 0.7);
        const n = inTiles(14); for (let i = 0; i < n; i++) { const a = i / n * TAU + R() * 0.3, d = r * (0.42 + (i % 3) * 0.22); F.after(60 + d * 1.6, () => { const px = x + Math.cos(a) * d, py = y + 4 + Math.sin(a) * d * 0.6; spike(F, 'earth', px, py, 24 + R() * 24, 850 + R() * 400, i); F.dust(px, py, { n: 3, sp: 36 }); }); }
        ruin(o, x, y, r * 0.85, { power: 1, el: 'earth', mark: false });
    });

    /* ============================ MAGIAS SUPREMAS (quebram o terreno) ============================ */
    const METEOR_MS = 950;
    D('meteor', (o, F) => {
        const x = o.tx, y = o.ty, r = o.r || 130, side = x >= o.x ? -1 : 1, sx = x + side * 250, sy = y - 560, ang = Math.atan2(y - sy, x - sx), big = clamp(r / 26, 3.4, 7);
        glyph(F, 'fire', x, y, r, METEOR_MS + 60); F.floor(METEOR_MS, (c, u) => { c.globalAlpha = 0.16 + u * 0.34; c.fillStyle = '#140a0c'; c.beginPath(); c.ellipse(x, y, r * (0.15 + u * 0.55), r * (0.08 + u * 0.28), 0, 0, TAU); c.fill(); }); say('fire', x, y, 0.8);
        const Lg = F.light(sx, sy, r * 1.6, 'fire', METEOR_MS + 120, 1);
        const at = (u) => { const k = u * u * 0.55 + u * 0.45; return [sx + (x - sx) * k, sy + (y - 14 - sy) * k]; };
        F.top(METEOR_MS, (c, u) => { const p = at(u); A.glow(c, 'fire', p[0], p[1], r * 0.95, 0.8); A.proj(c, 'fire', p[0] - Math.cos(ang) * 14, p[1] - Math.sin(ang) * 14, ang, now(), big); const s = big * 0.5; A.proj(c, 'earth', p[0] + Math.cos(ang) * s * 9, p[1] + Math.sin(ang) * s * 9, ang, now(), s); });
        let acc = 0; F.over(METEOR_MS, (u, dt) => { const p = at(u); if (Lg) { Lg.x = p[0]; Lg.y = p[1]; } acc += dt * 90; while (acc > 1) { acc -= 1; F.fire(p[0], p[1], { n: 3, r: big * 4, s: 4.5, up: 0.4 }); if (R() < 0.5) F.smoke(p[0] - Math.cos(ang) * 30, p[1] - Math.sin(ang) * 30, { n: 1, s: 5 }); } });
        F.after(METEOR_MS, () => {
            say('thunder', x, y, 1); F.shakeAt(x, y, 9, 700); glow(F, 'fire', x, y - 20, r * 2.1, 620, 1); blast(F, 'fire', x, y - r * 0.18, r * 0.95, 950, 0); wave(F, 'fire', x, y, r * 1.45, 640); F.after(110, () => wave(F, 'earth', x, y, r * 1.7, 700));
            ruin(o, x, y, r * 1.08, { power: 3, el: 'fire' }); if (T() && !T().canHere()) scar('scorch', x, y, r, { el: 'fire' });
            F.rock(x, y, { n: 26, sp: r * 2, s: 4 }); F.ember(x, y, { n: 40, sp: r * 2.2, life: 1.4 }); F.dust(x, y, { n: 24, sp: r * 2, s: 5 }); F.after(130, () => F.smoke(x, y - 12, { n: 16, r: r * 0.55, s: 7, sp: 20, life: 1.5 }));
            const n = inTiles(9); for (let i = 0; i < n; i++) { const a = i / n * TAU + R() * 0.5, d = r * (0.5 + R() * 0.42); F.after(70 + R() * 330, () => blast(F, 'fire', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6 - 6, r * (0.22 + R() * 0.16), 560)); }
            F.light(x, y, r * 1.2, 'fire', 4200, 0.8); const S = []; for (let i = 0; i < inTiles(9); i++) { const a = R() * TAU, d = Math.sqrt(R()) * r * 0.75; S.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.55]); } F.over(4200, (u) => { for (const q of S) if (R() < 0.34 * (1 - u)) F.fire(q[0], q[1], { n: 1, s: 3 * (1.1 - u), r: 5 }); }, null, 1);
        });
    });
    const FIS_STEP = 55, FIS_N = 9;
    D('fissure', (o, F) => {   // fileira de espinhos que corre até o alvo; r = comprimento
        const a = Math.atan2(o.ty - o.y, o.tx - o.x), L = o.r || 260, n = FIS_N, w = L * 0.13; say('thunder', o.x, o.y, 0.8); F.dust(o.x, o.y + 4, { n: 10, sp: 80 });
        for (let i = 0; i < n; i++) F.after(i * FIS_STEP, () => {
            const d = 34 + (L - 34) * i / (n - 1), x = o.x + Math.cos(a) * d, y = o.y + 6 + Math.sin(a) * d, k = 0.75 + i / n * 0.7; F.shakeAt(x, y, 3 + i * 0.35, 190); scar('cracks', x, y, w * 1.5, { life: 7800, fade: 3000 });
            for (let j = 0; j < 3; j++) { const q = (j - 1) * w * 0.62, px = x - Math.sin(a) * q + (R() - 0.5) * 10, py = y + Math.cos(a) * q * 0.7 + (R() - 0.5) * 8; spike(F, 'earth', px, py, (j === 1 ? 58 : 36) * k + R() * 14, 1500 + R() * 500 - i * 40, i * 3 + j); }
            F.rock(x, y, { n: 5, sp: 90, s: 4, c: ['#d8b480', '#94703e', '#4a3424'] }); F.dust(x, y, { n: 6, sp: 60, s: 4 }); if (i % 2 === 0 || i === n - 1) ruin(o, x, y, w * 1.9, { power: 2, el: 'earth', mark: i === n - 1 ? 'crater' : false });
            if (i === n - 1) { blast(F, 'earth', x, y - 10, w * 1.7, 640); wave(F, 'earth', x, y, w * 3, 520); F.shakeAt(x, y, 7, 380); }
        });
    });
    const TOR_MS = 3600;
    D('tornado', (o, F) => {   // anda do lançador até o alvo e passa dele
        const r = o.r || 70, H = r * 2.9, S = { x: o.x, y: o.y }, dx = o.tx - o.x, dy = o.ty - o.y, sd = R() * 9; let acc = 0, last = -1; say('miss', o.x, o.y, 1);
        const pos = (u) => { const k = 0.12 + u * 0.98; S.x = o.x + dx * k - dy * 0.12 * Math.sin(u * 8 + sd); S.y = o.y + dy * k + dx * 0.12 * Math.sin(u * 8 + sd); return S; }, st = F.stand(o.y, TOR_MS, (c, u) => { const a = u < 0.08 ? u / 0.08 : u > 0.88 ? (1 - u) / 0.12 : 1; A.tornado(c, S.x, S.y + 4, H * (0.55 + 0.45 * Math.min(1, u * 9)), now(), a * 0.94); });
        F.over(TOR_MS, (u, dt) => {
            pos(u); st.y = S.y + 6; acc += dt * 95 * [0.3, 0.7, 1][lvl()]; while (acc > 1) { acc--; const a = R() * TAU, z = R() * H * 0.9, q = r * (0.16 + 0.75 * z / H); F.part(R() < 0.55 ? 'p' : 'b', S.x + Math.cos(a) * q, S.y + Math.sin(a) * q * 0.4, { z, vx: -Math.sin(a) * 190, vy: Math.cos(a) * 70, vz: 60 + R() * 60, dr: 1.2, r: 1 + R() * 1.6, r1: 1, life: 0.45, rm: R() < 0.5 ? ['#a8d86a', '#5fa04a', '#3a6a3a'] : ['#e8dcc0', '#b89a6a', '#7a6040'] }); }
            const k = (u * 9) | 0; if (k !== last) { last = k; F.dust(S.x, S.y + 4, { n: 7, sp: r * 1.3 }); wave(F, 'wind', S.x, S.y + 4, r * 1.1, 420); F.shakeAt(S.x, S.y, 2.2, 300); scar('cracks', S.x, S.y + 4, r * 0.7, { life: 4200, fade: 2400 }); ruin(o, S.x, S.y, r * 1.05, { power: 1, el: 'wind', mark: false }); }
        }, () => { F.dust(S.x, S.y, { n: 16, sp: r * 2, s: 4 }); wave(F, 'wind', S.x, S.y, r * 2, 520); });
    });
    const ICE_MS = 2900;
    D('glacial', (o, F) => {   // nevasca de lanças de gelo; no fim, cristais gigantes brotam e estilhaçam
        const x = o.tx, y = o.ty, r = o.r || 145; glyph(F, 'ice', x, y, r, ICE_MS + 200); scar('frost', x, y, r * 1.1, { life: 6400, fade: 2800 }); F.light(x, y - 20, r * 1.5, 'ice', ICE_MS + 900, 0.8); say('enchant', x, y, 1); let acc = 0, flk = 0;
        F.over(ICE_MS, (u, dt) => {
            acc += dt * inTiles(13); while (acc > 1) { acc--; const a = R() * TAU, d = Math.sqrt(R()) * r * 0.92, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.62, sx = px + 90, sy = py - 270, an = Math.atan2(py - sy, px - sx), sz = 1.3 + R() * 0.7; F.top(260, (c, v) => A.proj(c, 'ice', sx + (px - sx) * v, sy + (py - sy) * v, an, now(), sz)); F.after(260, () => { blast(F, 'ice', px, py - 6, 26, 380); F.ice(px, py, { n: 4, sp: 80 }); if (R() < 0.5) spike(F, 'ice', px, py, 18 + R() * 16, 1200, (R() * 5) | 0); }); }
            flk += dt * 46 * [0.25, 0.7, 1][lvl()]; while (flk > 1) { flk--; const a = R() * TAU, d = Math.sqrt(R()) * r; F.part('p', x + Math.cos(a) * d + 60, y + Math.sin(a) * d * 0.6, { z: 120, vz: -110, vx: -100, r: R() < 0.3 ? 2 : 1, life: 1, rm: ['#ffffff', '#dff8ff', '#a2e6ff'] }); }
        });
        F.after(ICE_MS, () => { ruin(o, x, y, r, { power: 2, el: 'ice', mark: false }); F.shakeAt(x, y, 7, 480); wave(F, 'ice', x, y, r * 1.25, 560); glow(F, 'ice', x, y - 20, r * 1.5, 420); say('thunder', x, y, 0.9); const n = inTiles(17); for (let i = 0; i < n; i++) { const g = i < n * 0.35 ? 0 : 1, a = i * 2.4, d = r * (g ? 0.62 + R() * 0.25 : 0.12 + R() * 0.25); F.after(R() * 130, () => { const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.6, h = (g ? 46 : 82) + R() * 26, ms = 1050 + R() * 300; spike(F, 'ice', px, py, h * Math.min(1.35, r / 145), ms, i); F.after(ms * 0.86, () => { F.ice(px, py - h * 0.4, { n: 6, sp: 130 }); blast(F, 'ice', px, py - h * 0.35, h * 0.42, 360); }); }); } });
    });
    const HOLE_MS = 1900;
    D('collapse', (o, F) => {   // buraco negro que suga tudo e implode
        const x = o.tx, y = o.ty, r = o.r || 140, hy = y - 34; glyph(F, 'arcane', x, y, r, HOLE_MS); say('portal', x, y, 1); F.light(x, y - 10, r * 1.4, ramp('arcane'), HOLE_MS + 300, 1);
        F.top(HOLE_MS, (c, u) => { const k = u < 0.2 ? u / 0.2 : u > 0.9 ? Math.max(0.12, 1 - (u - 0.9) / 0.1) : 1 + 0.05 * Math.sin(u * 40); A.glow(c, 'arcane', x, hy, r * 1.05 * k, 0.55); A.hole(c, 'arcane', x, hy, r * 0.6 * k, now()); }); let acc = 0, last = -1;
        F.over(HOLE_MS, (u, dt) => { acc += dt * 90 * [0.3, 0.7, 1][lvl()]; while (acc > 1) { acc--; const a = R() * TAU, d = r * (0.8 + R() * 0.45), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.6, l = 0.42 + R() * 0.2; F.part(R() < 0.7 ? 'p' : 's', px, py, { z: 4, vx: (x - px) / l - Math.sin(a) * 90, vy: (y - py) / l + Math.cos(a) * 50, vz: 34 / l, r: R() < 0.4 ? 2 : 1, len: 0.05, life: l, rm: R() < 0.3 ? ['#e8dcc0', '#a8906a', '#6a4c2c'] : ramp('arcane') }); } const k = (u * 6) | 0; if (k !== last) { last = k; F.floor(420, (c, v) => A.wave(c, 'arcane', x, y, r * 1.1, 0.75 - v * 0.7)); F.shakeAt(x, y, 1.5 + u * 3, 330); } });
        F.after(HOLE_MS, () => { ruin(o, x, y, r * 1.1, { power: 3, el: 'arcane' }); F.shakeAt(x, y, 9, 700); say('thunder', x, y, 1); glow(F, 'arcane', x, hy, r * 2.4, 560, 1); blast(F, 'arcane', x, y - r * 0.2, r, 900, 0); for (let i = 0; i < 3; i++) F.after(i * 110, () => wave(F, i === 1 ? 'light' : 'arcane', x, y, r * (1.6 - i * 0.25), 620)); F.ember(x, y - 10, { n: 40, c: ramp('arcane'), sp: r * 2.3, g: 30 }); F.rock(x, y, { n: 16, sp: r * 1.8, s: 4 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + R(), b = A.bolt(x, hy, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6, (R() * 9999) | 0); F.top(420, (c, u) => A.drawBolt(c, 'arcane', b, u, 1)); } });
    });

    /* ============================ FORMAS SOLTAS (guerreiro, arqueiro, conjuntos e o que vier de outro jogador) ============================ */
    D('p_ring', (o, F) => wave(F, el(o), o.x, o.y, o.r || 50, clamp((o.ms || 420), 260, 800)));
    D('p_flash', (o, F) => { const e = el(o), r = o.r || 40; F.light(o.x, o.y, r * 2, ramp(e), 260, 0.8); F.top(o.ms || 260, (c, u) => { A.glow(c, e, o.x, o.y, r * 1.25, 0.8 * (1 - u)); if (r < 50) A.blast(c, e, o.x, o.y, r * 0.62, u, 1); }); if (r >= 50) bits(F, e, o.x, o.y, 10, r * 1.6); });
    D('p_slash', (o, F) => { const e = el(o, 'metal'), a = Math.atan2(o.ty - o.y, o.tx - o.x), r = o.r || 38; F.top(o.ms || 270, (c, u) => A.slash(c, e, o.x, o.y, r * 1.15, a, u)); F.spark(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, { n: 5, a, w: 0.9, c: ramp(e), sp: 150 }); });
    D('p_bolt', (o, F) => { const e = el(o, 'storm'), b = A.bolt(o.x, o.y, o.tx, o.ty, (R() * 9999) | 0); F.light(o.tx, o.ty, 90, ramp(e), 220, 0.9); F.top(o.ms || 280, (c, u) => A.drawBolt(c, e, b, u, 1)); F.spark(o.tx, o.ty, { n: 6, c: ramp(e) }); });
    D('p_beam', (o, F) => { const P = ramp(el(o)); F.light(o.tx, o.ty, 90, P, 220, 0.9); F.top(o.ms || 260, (c, u) => { const w = Math.max(1, Math.round((1 - u) * 5)); c.globalAlpha = 0.5; F.pline(c, [o.x, o.y], [o.tx, o.ty], P[3], w + 2); c.globalAlpha = 1; F.pline(c, [o.x, o.y], [o.tx, o.ty], P[1], w); }); });
    D('p_cone', (o, F) => (window.Draco && Draco.jet && Draco.jet(F, o, { tx: o.tx, ty: o.ty, long: 1, ms: 620, w: Math.min(0.42, o.w || 0.42), c: ramp(el(o, 'fire')), rate: 170, s: 1.25, min: 110 })) || F.cone(o.x, o.y, Math.atan2(o.ty - o.y, o.tx - o.x), o.r || 120, { c: ramp(el(o, 'fire')), ms: 520, w: o.w || 0.6 }));
    D('p_burst', (o, F) => bits(F, el(o), o.x, o.y, clamp(o.r || 8, 3, 16), 80));
    D('p_arrow', (o, F) => { const x = o.x, y1 = o.ty; F.stand(y1, 300, (c, u) => { const y = o.y + (y1 - o.y) * Math.min(1, u * 1.7); c.globalAlpha = u < 0.6 ? 1 : (1 - u) * 2.5; const e = o.c && A.elOf(o.c) === 'wind', px = Math.round(x / 2) * 2, py = Math.round(y / 2) * 2; c.fillStyle = e ? '#bdf2e0' : '#8a6238'; c.fillRect(px, py - 20, 2, 18); c.fillStyle = e ? '#ffffff' : '#e8eef4'; c.fillRect(px - 2, py - 6, 6, 2); c.fillRect(px, py - 4, 2, 4); c.fillStyle = e ? '#86d6c4' : '#d84a3a'; c.fillRect(px - 2, py - 22, 2, 6); c.fillRect(px + 2, py - 22, 2, 6); }); F.after(175, () => F.dust(x, y1, { n: 2, sp: 24, s: 2 })); });

    /* rastro dos projéteis: chamado enquanto voam */
    function trail(e, x, y, r) {
        const F = X.F, P = ramp(e), q = r || 6, k = lvl(); if (k === 0) return;
        if (e === 'fire') { F.fire(x, y, { n: 1, r: q * 0.6, s: 2.4, up: 0.35, sp: 6 }); if (R() < 0.12) F.smoke(x, y, { n: 1, s: 2.4 }); } else if (e === 'earth') { if (R() < 0.5) F.dust(x, y, { n: 1, sp: 10, s: 2 }); } else if (R() < 0.6) F.part('p', x + (R() - 0.5) * q, y + (R() - 0.5) * q, { vx: (R() - 0.5) * 24, vy: (R() - 0.5) * 24, g: e === 'water' || e === 'ice' ? 60 : 0, r: R() < 0.3 ? 2 : 1, life: 0.35 + R() * 0.25, rm: P, flick: 1 });
    }
    function arrow(c, x, y, a, col, trailOn) {   // flecha em pixel: haste, ponta e penas; trailOn = risco de luz atrás
        const F = X.F, u = Math.cos(a), v = Math.sin(a), P = (d, s) => [x + u * d - v * (s || 0), y + v * d + u * (s || 0)]; if (trailOn) { c.globalAlpha = 0.28; F.pline(c, P(-40), P(-14), col, 2); c.globalAlpha = 0.6; F.pline(c, P(-26), P(-12), col, 1); } c.globalAlpha = 1;
        F.pline(c, P(-12), P(5), '#3a2616', 2); F.pline(c, P(-12), P(5), '#a87a48', 1); F.pline(c, P(4), P(10), '#f4f8fc', 2); F.pline(c, P(4, -3), P(4, 3), '#aab8c4', 1); F.pline(c, P(-15, -3), P(-10), col, 1); F.pline(c, P(-15, 3), P(-10), col, 1);
    }
    window.SpellCast = { elOfSpell, arrow, trail, ramp, METEOR_MS, FIS_STEP, FIS_N, TOR_MS, ICE_MS, HOLE_MS };
})();
