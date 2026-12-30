/* MiniScape 2D — magias e golpes da Árvore Draconiana (ids em skillnodes.js, bloco "dragon"). Só o draconiano tem esses nós.
   Cada poder tem duas partes: a regra (def, no mesmo formato de skilltree.js) e o desenho (SpellFx.define 'd_...', que os outros jogadores também veem).
   O fogo usa a cor das escamas. Dano de fogo soma "dano de fogo dracônico" (árvore + itens) e deixa queimando (Draco.burn).
   Golpes que abalam o chão chamam SpellTerrain.blast quando existir e não funcionam em cidade, casa ou castelo. */
(function () {
    'use strict';
    const ST = window.SkillTree, SF = window.SpellFx, D = window.Draco; if (!ST || !SF || !D) return;
    const A = ST.api, { S, def, at, FR, ex, ey, er, hit, aoe, alive, pickTarget, sdmg, face, stun, slow, shoot, zone, startDash, callout, fnum } = A, SN = window.SkillNodes, TAU = Math.PI * 2, rnd = Math.random, sin = Math.sin, cos = Math.cos;
    const px = () => player.x, py = () => player.y, play = (n, o) => SF.play(n, Object.assign({ x: px(), y: py(), c: D.col(), net: true }, o));

    /* ============================ DESENHOS ============================ */
    const heat = Object.create(null);
    const flame = (c) => heat[c] || (heat[c] = ['#fffbe0', SF.mix('#ffe680', c, 0.22), SF.mix('#ffb52e', c, 0.5), SF.mix(c, '#ffffff', 0.06), SF.mix(c, '#1a0810', 0.42), SF.mix(c, '#1a0810', 0.74)]);
    const at0 = (o) => () => { if (!o.remote) return { x: (typeof renderPX === 'number' && renderPX) || player.x, y: (typeof renderPY === 'number' && renderPY) || player.y }; const p = typeof otherPlayers !== 'undefined' && otherPlayers[o.by]; return p ? { x: p.displayX !== undefined ? p.displayX : p.x, y: p.displayY !== undefined ? p.displayY : p.y } : o; };   // segue quem lançou
    const hear = (o) => { try { if (o.remote && window.Sfx && Math.hypot(o.x - player.x, o.y - player.y) < 500) Sfx.play('magic', 0.4); } catch (e) { } };   // som para quem está perto
    /* na forma de dragão: jato de fogo da boca de quem lançou até q.tx, q.ty (o chão no alvo). q: { ms, w, c, rate, s, long: sopro comprido, que puxa o ar antes }. Devolve false fora da forma */
    D.jet = (F, o, q) => {
        const nm = o.remote ? o.by : null; if ((o.remote && !nm) || !D.inForm(nm)) return false; const p = at0(o)(); if (q.long) D.breathe(nm, q.tx - p.x); else D.spit(nm, q.tx - p.x, q.ms + 180); const at = () => { const m = D.mouthAt(nm); if (m) m.y += 22; return m; };
        F.after(q.long ? 175 : D.OPEN_MS, () => { const s = at(); if (!s) return; const dx = q.tx - s.x, dy = q.ty - s.y; F.cone(s.x, s.y, Math.atan2(dy, dx), Math.max(q.min || 60, Math.hypot(dx, dy) + (q.more || 0)), { ms: q.ms, w: q.w || 0.3, c: q.c, z: 22, from: at, rate: q.rate || 150, s: q.s || 1 }); }); return true;
    };
    D.near = (nm, tx, ty) => D.jet(SF.F, { remote: !!nm, by: nm, x: tx, y: ty }, { tx, ty, more: 30, ms: 130, w: 0.2, c: flame(D.hue(nm)), rate: 160, s: 0.7 });
    /* três riscos de garra que se abrem num arco */
    function claws(F, x, y, a, c, s) {
        const rm = flame(c), nx = -sin(a), ny = cos(a), sg = rnd() < 0.5 ? -1 : 1;
        F.top(190, (ctx, u) => { for (let k = -1; k <= 1; k++) { const o = k * 8 * s, e = Math.min(1, u * 2.4), b = Math.max(0, u * 1.8 - 0.7); let p0 = null; for (let i = 0; i <= 7; i++) { const t = b + (e - b) * i / 7, w = (t - 0.5) * 46 * s, bow = (1 - (2 * t - 1) * (2 * t - 1)) * 12 * s, p = [x + cos(a) * (o + bow) + nx * w * sg, y + sin(a) * (o + bow) * 0.8 + ny * w * sg]; if (p0) { F.pline(ctx, p0, p, rm[3], 3); F.pline(ctx, p0, p, u < 0.5 ? '#ffffff' : rm[1], 1); } p0 = p; } } });
        F.spark(x, y, { n: 5, a, w: 0.9, c: rm, sp: 150 });
    }
    SF.define('d_garra', (o, F) => { D.jet(F, o, { tx: o.tx, ty: o.ty, more: 30, ms: 110, w: 0.2, c: flame(o.c), rate: 170, s: 0.7 }); claws(F, o.tx, o.ty, Math.atan2(o.ty - o.y, o.tx - o.x), o.c, (o.r || 40) / 40); });
    SF.define('d_bafo', (o, F) => D.jet(F, o, { tx: o.tx, ty: o.ty, more: 30, ms: 160, w: 0.2, c: flame(o.c), rate: 170, s: 0.75 }));   // golpe comum na forma de dragão
    SF.define('d_punho', (o, F) => { const c = flame(o.c); F.flash(o.x, o.y, 15, c); F.fire(o.x, o.y, { n: 9, r: 10, c, s: 3.2, sp: 60 }); F.spark(o.x, o.y, { n: 7, c }); F.light(o.x, o.y, 90, c, 260, 0.8); });
    SF.define('d_faisca', (o, F) => { const c = flame(o.c); F.spark(o.x, o.y, { n: 8, c }); F.fire(o.x, o.y, { n: 4, c, s: 2.4 }); });
    /* voo rasante: rastro de fogo no chão entre dois pontos */
    SF.define('d_rasante', (o, F) => {
        const c = flame(o.c), L = Math.hypot(o.tx - o.x, o.ty - o.y) || 1, n = Math.ceil(L / 26); F.dust(o.x, o.y + 4, { sp: 120 }); if (!o.remote) D.sound('asa'); D.jet(F, o, { tx: o.tx + (o.tx < o.x ? -150 : 150), ty: o.ty + 8, ms: 340, w: 0.26, c, rate: 170 });   // na forma de dragão ele passa cuspindo fogo no caminho
        for (let i = 0; i <= n; i++) { const x = o.x + (o.tx - o.x) * i / n, y = o.y + (o.ty - o.y) * i / n + 4; F.after(i * 24, () => { F.mark('burn', x, y, 17, { ms: 3600, c: c[3] }); F.fire(x, y, { n: 7, r: 9, c, s: 3.6 }); F.light(x, y, 100, c, 700, 0.6); }); }
        F.over(2300, () => { if (rnd() < 0.5) { const k = rnd(); F.fire(o.x + (o.tx - o.x) * k, o.y + (o.ty - o.y) * k + 4, { n: 1, r: 7, c, s: 2.6 }); } }, null, 1);
    });
    /* cauda: arco grosso que dá a volta inteira */
    SF.define('d_cauda', (o, F) => {
        const c = flame(o.c), pos = at0(o), R = o.r || 90, a0 = rnd() * TAU, h = SF.mix(o.c, '#ffd9a0', 0.4), dk = SF.mix(o.c, '#1a0810', 0.5); if (!o.remote) D.sound('asa');
        F.top(380, (ctx, u) => { const p = pos(), hd = a0 + u * TAU * 1.12; for (let i = 26; i >= 0; i--) { const k = i / 26, a = hd - k * 2.1, r = R * (0.92 - k * 0.5), x = p.x + cos(a) * r, y = p.y - 6 + sin(a) * r * 0.62, w = 2 + k * 5; ctx.globalAlpha = u > 0.8 ? 0.6 : 1; const b = F.blob(Math.max(1, Math.round(w)), dk, i % 3 ? o.c : h, 0); ctx.drawImage(b, F.snap(x - b.width), F.snap(y - b.height), b.width * 2, b.height * 2); } });
        F.over(360, (u) => { const p = pos(), a = a0 + u * TAU * 1.12, x = p.x + cos(a) * R * 0.92, y = p.y - 2 + sin(a) * R * 0.57; F.fire(x, y, { n: 2, r: 5, c, s: 2.8 }); if (rnd() < 0.6) F.part('b', x, y, { r: 2, r1: 4, vx: cos(a) * 60, vy: sin(a) * 34, dr: 3, life: 0.45, rm: F.ramp('dust'), a: 0.7, fade: 1 }); }, null, 1);
        F.after(120, () => { const p = pos(); F.wave(p.x, p.y + 4, R * 1.05, 'dust', { th: 3 }); F.shakeAt(p.x, p.y, 2.5, 200); });
    });
    /* queda: salta (Draco.wrap levanta o boneco) e o chão racha */
    SF.define('d_queda', (o, F) => {
        const c = flame(o.c), R = o.r || 110; F.dust(o.x, o.y + 4, { n: 12, sp: 110 }); F.wave(o.x, o.y + 4, 40, 'dust'); D.leap(o.remote ? o.by : null, 460); if (!o.remote) D.sound('asa');
        F.floor(460, (ctx, u) => { ctx.globalAlpha = 0.35 + u * 0.4; F.pring(ctx, o.tx, o.ty, R * (1.15 - u * 0.25), c[2], 0.35 + u * 0.4, 0.5); });
        F.after(460, () => { F.mark('crack', o.tx, o.ty, R * 1.05, { ms: 9000 }); F.boom(o.tx, o.ty, R * 0.8, { c, mark: 'crater', shake: 8 }); F.rock(o.tx, o.ty, { n: 14, sp: R * 1.8, s: 4 }); F.dust(o.tx, o.ty, { n: 16, sp: R * 2.2, s: 4 }); if (!o.remote) D.sound('queda'); });
    });
    SF.define('d_sopro', (o, F) => {
        const c = flame(o.c), a = Math.atan2(o.ty - o.y, o.tx - o.x), R = o.r || 170, pos = at0(o), mouth = () => { const p = pos(); return { x: p.x + cos(a) * 12, y: p.y + sin(a) * 6 }; }, m = mouth(); if (!o.remote) D.sound('sopro');
        const dg = D.jet(F, o, { tx: o.tx, ty: o.ty, long: 1, ms: 780, w: 0.42, c, rate: 190, s: 1.35, min: 110, more: 30 });   // na forma de dragão o fogo sai da boca e desce até o alvo
        if (!dg) F.cone(m.x, m.y, a, R, { ms: 950, w: 0.5, c, z: 22, from: mouth, rate: 170, s: 1.1 }); F.shakeAt(o.x, o.y, 2.2, 900);
        for (let i = 0; i < 7; i++) F.after(180 + i * 100, () => { const q = (rnd() - 0.5) * 0.8, d = R * (dg ? 0.7 + rnd() * 0.45 : 0.35 + rnd() * 0.6); F.mark('burn', o.x + cos(a + q) * d, o.y + sin(a + q) * d + 4, 13 + rnd() * 12, { ms: 5200, c: c[3] }); });
    });
    /* escamas que giram em volta do corpo enquanto a couraça dura (r = segundos) */
    SF.define('d_adamante', (o, F) => {
        const pos = at0(o), h = SF.mix(o.c, '#ffe8b0', 0.55), dk = SF.mix(o.c, '#1a0810', 0.5), p0 = pos(), c = flame(o.c), live = () => o.remote || (S.barrier && S.barrier.hp > 0 && S.barrier.dc); F.wave(p0.x, p0.y + 4, 62, c); F.light(p0.x, p0.y, 130, c, 420);
        const plate = (front) => (ctx, u) => { if (!live()) return; const p = pos(), t = performance.now() / 700, op = Math.min(1, u * 14); for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const a = t * (r % 2 ? -1 : 1) + i / 7 * TAU + r * 0.4; if ((sin(a) > 0) !== front) continue; const R = (24 - Math.abs(r - 1) * 5) * (2.4 - 1.4 * op), x = F.snap(p.x + cos(a) * R), y = F.snap(p.y - 34 + r * 15 + sin(a) * 6); ctx.fillStyle = dk; ctx.fillRect(x - 4, y - 4, 10, 8); ctx.fillRect(x - 2, y + 4, 6, 2); ctx.fillStyle = o.c; ctx.fillRect(x - 2, y - 2, 6, 6); ctx.fillStyle = h; ctx.fillRect(x - 2, y - 2, 4, 2); } };
        const ms = Math.min(20, o.r || 10) * 1000; F.top(ms, plate(true)); const s = F.stand(0, ms, (ctx, u) => { s.y = pos().y - 1; plate(false)(ctx, u); }); s.y = p0.y - 1;
    });
    /* rugido: ondas, tremor e a sombra de um dragão atrás de quem ruge */
    SF.define('d_rugido', (o, F) => {
        const c = flame(o.c), pos = at0(o), p = pos(), R = o.r || 170; for (let i = 0; i < 4; i++) F.after(i * 130, () => F.wave(p.x, p.y + 4, R, i % 2 ? c : 'dust', { th: 4, ms: 520 })); F.shakeAt(p.x, p.y, 7, 750); F.light(p.x, p.y - 10, R * 1.6, c, 800, 1); F.ember(p.x, p.y, { n: 26, c, sp: R * 1.1 }); F.dust(p.x, p.y + 4, { n: 18, sp: R * 1.7 });
        const nm = o.remote ? o.by : null; if ((nm || !o.remote) && D.inForm(nm)) {   // na forma, quem ruge é ele mesmo: as ondas de som saem da boca
            D.spit(nm, 0, 860); F.top(820, (ctx, u) => { const m = D.mouthAt(nm); if (m) for (let i = 0; i < 4; i++) { const k = u * 1.9 - i * 0.24; if (k > 0 && k < 1) F.pring(ctx, m.x, m.y, 8 + k * 74, c[1 + (i % 3)], (1 - k) * 0.9, 1); } }); F.after(D.OPEN_MS, () => { const m = D.mouthAt(nm); if (m) F.fire(m.x, m.y, { n: 10, r: 7, c, s: 3.4, sp: 60 }); });
        } else if (window.PX && PX.Mob) { const s = F.stand(p.y - 2, 900, (ctx, u) => { const q = pos(); s.y = q.y - 2; const f = PX.DragonForm ? PX.DragonForm.frame('anciao', { mode: 'atk', f: u < 0.8 ? 0.65 : 0.9, c1: o.c }) : PX.Mob.frame('dragon', { view: 'side', w: -1, act: u < 0.8 ? 6 : 3, c1: o.c, c2: '#ffe2a0', t: 0 }); if (!f) return; ctx.globalAlpha = (u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85) * 0.5; const z = 2; ctx.translate(F.snap(q.x), F.snap(q.y + 8)); ctx.drawImage(f.cv, -f.fx * z, -f.fy * z, f.cv.width * z, f.cv.height * z); }); }
    });
    SF.define('d_forma', (o, F) => {
        const c = flame(o.c), p = at0(o)(); if (o.remote && o.by) D.setForm(o.by, (o.r || 12) * 1000, o.c); F.boom(p.x, p.y, 78, { c, mark: 'burn', shake: 7 }); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; F.part('b', p.x + cos(a) * 58, p.y + sin(a) * 34, { vx: -cos(a) * 120, vy: -sin(a) * 70, vz: 80, r: 4, r1: 1, life: 0.55, rm: c }); } if (!o.remote) D.sound('rugido');
    });
    SF.define('d_volta', (o, F) => { const p = at0(o)(), c = flame(o.c); F.smoke(p.x, p.y, { n: 12, r: 24, s: 5 }); F.fire(p.x, p.y, { n: 10, r: 18, c }); });
    /* esfera de fogo: miolo claro, chamas atrás e um anel de runas */
    function orb(ctx, F, x, y, c, r, t) { const b = F.blob(r + 2, c[4], c[3], 0), i = F.blob(r, c[2], c[0], 1); for (const q of [b, i]) ctx.drawImage(q, F.snap(x - q.width), F.snap(y - q.height), q.width * 2, q.height * 2); for (let k = 0; k < 4; k++) { const a = t * 7 + k * TAU / 4; ctx.fillStyle = c[1]; ctx.fillRect(F.snap(x + cos(a) * (r * 2 + 8)), F.snap(y + sin(a) * (r * 2 + 8) * 0.6), 4, 4); } }
    SF.define('d_orbe', (o, F) => {
        const c = flame(o.c), L = Math.hypot(o.tx - o.x, o.ty - o.y), ms = o.p ? 1700 : L / 0.42, y0 = o.y - 14, far = !o.p && o.r === 1 && o.by ? { x: o.x, y: y0, dg: D.launch(o.by, o.tx, o.ty) } : null; if (far) hear(o);   // r = 1: saiu da boca de um dragão
        const P = (u) => { if (o.p) return o.p.done ? null : ST.api.seen(o.p); const x = o.x + (o.tx - o.x) * u, y = y0 + (o.ty - y0) * u; if (!far || !far.dg) return { x, y }; far.x = x; far.y = y; return D.fly(far, o.tx, o.ty); }; let last = null;
        F.top(ms, (ctx, u) => { const p = P(u); if (p) orb(ctx, F, p.x, p.y, c, 5, performance.now() / 1000); }); F.over(ms, (u, dt) => { const p = P(u); if (!p) return; last = { x: p.x, y: p.y }; F.fire(p.x, p.y + 6, { n: 2, r: 5, c, z: 6, s: 3, up: 0.3 }); if (rnd() < dt * 14) F.light(p.x, p.y, 105, c, 160, 0.6); }, () => { if (!o.p && last) SF.play('d_estouro', { x: o.tx, y: o.ty, r: 44, c: o.c }); }, 1);
    });
    SF.define('d_estouro', (o, F) => F.boom(o.x, o.y, o.r || 44, { c: flame(o.c), rock: false, shake: 2 }));
    /* dragão espectral: cabeça com chifres e corpo que serpenteia */
    SF.define('d_serpente', (o, F) => {
        const c = flame(o.c), a = Math.atan2(o.ty - o.y, o.tx - o.x), L = o.r || 360, ms = L / 0.36, hist = [], nx = -sin(a), ny = cos(a), nm = o.remote ? o.by : null, dg = (nm || !o.remote) && D.inForm(nm), bl = dg ? D.reach(o.x, o.y - 14, a, L) : 1; let off = dg ? null : [0, 0]; if (!o.remote) D.sound('sopro'); if (dg) { D.spit(nm, o.tx - o.x, 620); hear(o); }
        F.over(ms + 420, (u, dt) => { const d = Math.min(L + 90, u * (ms + 420) * 0.36); if (!off) { const m = u * (ms + 420) >= D.OPEN_MS && D.mouthAt(nm); if (!m) return; off = [m.x - o.x - cos(a) * d, m.y - o.y + 16 - sin(a) * d]; } const k = dg ? Math.max(0, 1 - d / bl) : 0, w = sin(d / 26) * 15 * (1 - k); hist.unshift([o.x + cos(a) * d + nx * w + off[0] * k, o.y - 16 + sin(a) * d + ny * w * 0.7 + off[1] * k]); if (hist.length > 60) hist.pop(); if (d < L) { const p = hist[0]; F.fire(p[0], p[1] + 10, { n: 1, r: 8, c, s: 2.6, up: 0.5 }); if (rnd() < dt * 9) F.light(p[0], p[1], 130, c, 260, 0.6); } }, null, 1);
        F.top(ms + 420, (ctx, u) => {
            if (!hist.length) return; ctx.globalAlpha = u > 0.8 ? Math.max(0, (1 - u) * 5) * 0.9 : 0.9; const pts = []; let i = 0, acc = 0; pts.push(hist[0]); while (pts.length < 17 && i < hist.length - 1) { const s = Math.hypot(hist[i + 1][0] - hist[i][0], hist[i + 1][1] - hist[i][1]); acc += s; if (acc >= 8) { pts.push(hist[i + 1]); acc = 0; } i++; }
            for (let k = pts.length - 1; k > 0; k--) { const r = Math.max(1, Math.round(5.5 * (1 - k / 19))), b = F.blob(r, c[4], k % 2 ? c[3] : c[2], 0), p = pts[k]; ctx.drawImage(b, F.snap(p[0] - b.width), F.snap(p[1] - b.height), b.width * 2, b.height * 2); if (k % 3 === 0) { ctx.fillStyle = c[1]; ctx.fillRect(F.snap(p[0] - 2), F.snap(p[1] - r * 2 - 4), 4, 4); } }
            const h = pts[0], q = pts[1] || h, f = Math.atan2(h[1] - q[1], h[0] - q[0]) || a, X = h[0], Y = h[1], b = F.blob(6, c[4], c[2], 0), m = F.blob(4, c[4], c[3], 1); for (const s of [-1, 1]) F.pline(ctx, [X - cos(f) * 6, Y - 8 + s * 3], [X - cos(f) * 22, Y - 20 + s * 5], '#fff0c8', 2);
            ctx.drawImage(b, F.snap(X - b.width), F.snap(Y - b.height), b.width * 2, b.height * 2); ctx.drawImage(m, F.snap(X + cos(f) * 11 - m.width), F.snap(Y + sin(f) * 9 + 1 - m.height), m.width * 2, m.height * 2); ctx.fillStyle = '#ffffff'; ctx.fillRect(F.snap(X + cos(f) * 3 - 1), F.snap(Y - 4), 4, 4); ctx.fillStyle = '#2a0810'; ctx.fillRect(F.snap(X + cos(f) * 4), F.snap(Y - 4), 2, 4);
        });
    });
    /* olho: abre acima da cabeça, depois brilha em volta (r = segundos) */
    SF.define('d_olho', (o, F) => {
        const pos = at0(o), c = flame(o.c), p0 = pos(); F.light(p0.x, p0.y - 50, 170, c, 1200, 1); F.wave(p0.x, p0.y + 4, 56, c);
        F.top(1250, (ctx, u) => { const p = pos(), open = u < 0.2 ? u / 0.2 : u > 0.85 ? (1 - u) / 0.15 : 1, X = p.x, Y = p.y - 78, W = 17, H = Math.max(1, Math.round(9 * open)); for (let x = -W; x <= W; x++) { const h = Math.round(H * (1 - (x / W) * (x / W))); for (let y = -h; y <= h; y++) { const d = Math.hypot(x, y); ctx.fillStyle = Math.abs(y) === h || Math.abs(x) === W ? '#2a0c10' : Math.abs(x) < 2 - Math.abs(y) / 9 ? '#160608' : d < 5 ? c[1] : d < 8.5 ? c[2] : '#fff2d2'; ctx.fillRect(F.snap(X + x * 2), F.snap(Y + y * 2), 2, 2); } } });
        F.over(Math.min(20, o.r || 8) * 1000, (u, dt) => { if (rnd() < dt * 16) { const p = pos(), a = rnd() * TAU; F.part('p', p.x + cos(a) * 26, p.y + sin(a) * 13, { vx: -cos(a) * 18, vy: -sin(a) * 9, vz: 34, r: 2, life: 0.9, rm: c }); } });
    });
    /* Chuva de Meteoros na forma de dragão: ele cospe a primeira bola de fogo para o céu, e os meteoros caem de lá */
    SF.define('d_ceu', (o, F) => {
        const nm = o.remote ? o.by : null, c = flame(o.c); if ((o.remote && !nm) || !D.inForm(nm)) return; D.spit(nm, o.tx - o.x, 560); const s = o.tx < o.x ? -1 : 1; let m = null; const P = (u) => (m ? { x: m.x + s * 90 * u, y: m.y - 460 * u * (0.5 + 0.5 * u) } : null);
        F.after(D.OPEN_MS, () => { m = D.mouthAt(nm); if (!m) return; F.fire(m.x, m.y, { n: 9, r: 7, c, s: 3.6, sp: 50 }); F.light(m.x, m.y, 120, c, 300, 0.8); F.top(460, (ctx, u) => { const p = P(u); orb(ctx, F, p.x, p.y, c, 6, performance.now() / 1000); }); F.over(460, (u) => { const p = P(u); F.fire(p.x, p.y + 6, { n: 3, r: 6, c, s: 3.4, up: 0.2 }); }, null, 1); });
    });
    SF.define('d_meteoro', (o, F) => {
        const c = flame(o.c), R = o.r || 55, sx = o.tx + 110, sy = o.ty - 300, T = 480; F.floor(T, (ctx, u) => { F.pring(ctx, o.tx, o.ty, R * (1.2 - u * 0.4), c[2], 0.3 + u * 0.5, 0.5); F.pring(ctx, o.tx, o.ty, R * 0.35 * u, '#1a0c10', 0.5, 1); });
        const P = (u) => [sx + (o.tx - sx) * u * u, sy + (o.ty - sy) * u * u]; F.over(T, (u) => { const p = P(u); F.fire(p[0] + 8, p[1] - 10, { n: 4, r: 9, c, s: 4, up: 0.2 }); F.smoke(p[0] + 14, p[1] - 18, { n: 1, r: 6, s: 3 }); }, null, 1);
        F.top(T, (ctx, u) => { const p = P(u), b = F.blob(8, '#3a2420', '#7a5040', (u * 12 | 0) % 4), g = F.blob(10, c[3], c[2], 1); for (const q of [g, b]) ctx.drawImage(q, F.snap(p[0] - q.width), F.snap(p[1] - q.height), q.width * 2, q.height * 2); ctx.fillStyle = c[1]; ctx.fillRect(F.snap(p[0] - 8), F.snap(p[1] + 4), 6, 4); ctx.fillRect(F.snap(p[0] + 2), F.snap(p[1] - 6), 4, 4); });
        F.after(T, () => { F.boom(o.tx, o.ty, R, { c, mark: 'crater', shake: 4.5 }); if (!o.remote) D.sound('queda'); });
    });
    /* a ascensão: círculo de runas, brasas puxadas para dentro, coluna de fogo e a explosão */
    SF.define('d_ascend', (o, F) => {
        const c = flame(o.c), x = o.x, y = o.y + 4, T = 2300; F.light(x, y - 20, 300, c, T + 500, 1); F.shakeAt(x, y, 3, T);
        F.floor(T + 200, (ctx, u) => { const g = Math.min(1, u * 3), t = u * 5; F.pring(ctx, x, y, 92 * g, c[2], 0.9, 1); F.pring(ctx, x, y, 86 * g, c[3], 0.8, 0.6); F.pring(ctx, x, y, 48 * g, c[1], 0.7, 1); ctx.globalAlpha = 0.9; for (let i = 0; i < 6; i++) { const a = t + i * TAU / 6, b = t + (i + 2) * TAU / 6; F.pline(ctx, [x + cos(a) * 86 * g, y + sin(a) * 52 * g], [x + cos(b) * 86 * g, y + sin(b) * 52 * g], c[3], 1); const q = -t * 1.4 + i * TAU / 6, X = x + cos(q) * 67 * g, Y = y + sin(q) * 40 * g; ctx.fillStyle = c[0]; ctx.fillRect(F.snap(X), F.snap(Y - 4), 2, 10); ctx.fillRect(F.snap(X - 4), F.snap(Y), 8, 2); } });
        F.over(T, (u, dt) => {
            let n = dt * (60 + u * 160); while (n > 0) { if (rnd() < n) { const a = rnd() * TAU, d = 110 + rnd() * 50, k = 0.55 + rnd() * 0.35; F.part('p', x + cos(a) * d, y + sin(a) * d * 0.6, { vx: -cos(a) * d / k, vy: -sin(a) * d * 0.6 / k, vz: 30 + u * 60, r: rnd() < 0.4 ? 2 : 1, life: k, rm: c.slice().reverse().slice(2) }); } n--; }
            const w = 8 + u * 18; for (let i = 0; i < 1 + u * 5; i++) { const a = u * 34 + i * 1.3; F.part('b', x + cos(a) * w, y + sin(a) * w * 0.55, { vx: -sin(a) * 40, vy: cos(a) * 24, vz: 90 + u * 260, r: 2.5 + u * 3, r1: 0.5, life: 0.65, rm: c }); }
        }, null, 1);
        F.after(T, () => { F.boom(x, y, 120, { c, rock: false, mark: 'burn', shake: 9 }); F.mark('crack', x, y, 110, { ms: 12000 }); });
    });

    /* ============================ REGRAS DOS PODERES ============================ */
    const zm = (o) => zone(Object.assign(o, { ms: 1, every: o.every * 1000 / FR, first: (o.first || 0) * 1000 / FR }));   // golpes em pulsos seguem o relógio (como o desenho), não os quadros: em aparelho lento o dano cai na hora certa
    const skNow = () => { const w = A.wpn(); return !w ? 'combat' : w.tool === 'ranged' ? 'ranged' : w.tool === 'magic' ? 'magic' : 'combat'; };   // os poderes "de qualquer arma" usam a perícia da arma na mão
    const any = (id) => Object.defineProperty(ST.ACT[id], 'sk', { get: skNow, enumerable: true });
    const fdmg = (sk, m) => sdmg(sk, m * D.fireMul()), NO = () => (S.blocked ? 'Sem linha de visão: contorne a parede.' : 'Nenhum alvo ao alcance.');
    const calm = () => { try { if (window.SpellTerrain) return SpellTerrain.whyNot() || ''; const m = gameMaps[currentMap], k = window.Env && Env.mapKind ? Env.mapKind(m) : ''; return k === 'home' || k === 'castle' || /^casa|^castelo_/.test(currentMap) ? 'Aqui dentro não: esse poder abala o chão.' : ''; } catch (e) { return ''; } };
    const quake = (x, y, r, power) => { try { if (window.SpellTerrain && SpellTerrain.blast) SpellTerrain.blast(x, y, r, { power, el: 'fire', own: true, budget: { n: 2 } }); } catch (e) { console.error('terreno', e); } };
    const moveDir = () => { const k = typeof keys !== 'undefined' ? keys : {}, dx = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0), dy = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0), d = Math.hypot(dx, dy); return d ? [dx / d, dy / d] : null; };
    const inCone = (x, y, a, r, w, max) => aoe(x, y, r, 14, true).filter((o) => { const q = Math.atan2(ey(o) - y, ex(o) - x) - a; return Math.hypot(ex(o) - x, ey(o) - y) < er(o) + 20 || Math.abs(Math.atan2(sin(q), cos(q))) < w; }).slice(0, max);
    const P = (id) => ST.ACT[id];

    /* ----- Punho do Dragão ----- */
    def('d_rajada', { sk: 'combat', need: 'claw', col: '#ffb45a', mp: [8, 9, 10], cd: [6, 5.5, 5], mult: [0.8, 0.9, 1], n: [4, 5, 6], range: 130,
        info: (r) => [at(P('d_rajada').n, r) + ' golpes seguidos no inimigo mais perto (salta até ele)', 'O último golpe acerta em cheio (crítico garantido)'],
        run(r) {
            const t = pickTarget(130, true); if (!t) return NO(); face(ex(t), ey(t)); const v = A.dirToward(t), gap = Math.hypot(ex(t) - px(), ey(t) - py()) - er(t) - 24; if (gap > 8) startDash(v[0], v[1], gap, 14, '#ffb45a'); const n = at(P('d_rajada').n, r), m = at(P('d_rajada').mult, r); let k = 0;
            zm({ every: 6, left: n, first: 0, fn: () => { if (!alive(t)) return; k++; player.actionAnim = 12; play('d_garra', { tx: ex(t) + (rnd() - 0.5) * 12, ty: ey(t) + (rnd() - 0.5) * 12, r: k >= n ? 62 : 40 }); D.sound('garra'); hit(t, sdmg('combat', m), 'combat', k >= n ? 'crit' : '', 1); if (k >= n) { stun(t, 30); SF.F.shake(2.5, 140); } } }); callout('Rajada de Garras!', '#ffb45a'); return true;
        } });
    def('d_rasante', { sk: 'combat', need: 'claw', col: '#ff8a3a', mp: [12, 13, 14], cd: [11, 10, 9], mult: [1.3, 1.6, 1.9], len: [180, 215, 250], inv: 0.5,
        info: (r) => ['Avança ' + Math.round(at(P('d_rasante').len, r)) + ' px pelo ar, intocável', 'Atinge até 5 inimigos e deixa o caminho em chamas por 2 s'],
        run(r) {
            let v = moveDir(); if (!v) { const t = pickTarget(280, false); v = t ? A.dirToward(t) : A.facingVec(); } const len = at(P('d_rasante').len, r), m = at(P('d_rasante').mult, r), x0 = px(), y0 = py(), done = []; face(x0 + v[0] * 50, y0 + v[1] * 50); S.invuln = Math.max(S.invuln, S.frame + 30); D.leap(null, 300, 16);
            const end = () => { const x1 = px(), y1 = py(), L = Math.hypot(x1 - x0, y1 - y0); zm({ every: 30, left: 4, first: 10, fn: () => { const seen = []; for (let d = 0; d <= L; d += 40) for (const o of aoe(x0 + (x1 - x0) * d / (L || 1), y0 + (y1 - y0) * d / (L || 1), 26, 3, false).slice()) if (seen.indexOf(o) < 0 && seen.length < 4) { seen.push(o); hit(o, fdmg('combat', 0.25), 'combat', 'none', 0); } } }); };
            play('d_rasante', { tx: x0 + v[0] * len, ty: y0 + v[1] * len }); startDash(v[0], v[1], len, 16, '#ff9a4a', () => { const l = A.enemies(); for (let i = 0; i < l.length && done.length < 5; i++) { const t = l[i]; if (!alive(t) || done.indexOf(t) >= 0 || Math.hypot(ex(t) - px(), ey(t) - py() + 6) > er(t) + 26) continue; done.push(t); const d = fdmg('combat', m); hit(t, d, 'combat', '', 0); D.burn(t, d * 0.4, 'combat'); stun(t, 24); play('d_punho', { x: ex(t), y: ey(t) }); } });
            SF.F.after(320, end); callout('Voo Rasante!', '#ffb45a'); return true;
        } });
    def('d_cauda', { sk: 'combat', need: 'claw', col: '#e8623a', mp: [18, 20, 22], cd: [13, 12, 11], mult: [1.7, 2.1, 2.5], rad: [95, 105, 115],
        info: (r) => ['Raio de ' + Math.round(at(P('d_cauda').rad, r)) + ' px, até 8 inimigos', 'Empurra, atordoa por 0,7 s e deixa lento por 2 s'],
        run(r) {
            const R = at(P('d_cauda').rad, r), l = aoe(px(), py(), R, 8, true).slice(); if (!l.length) return 'Nenhum inimigo perto o bastante para a cauda.'; const m = at(P('d_cauda').mult, r); play('d_cauda', { r: R });
            l.forEach((o, i) => { hit(o, sdmg('combat', m), 'combat', '', 6 + i * 2); stun(o, 42); slow(o, 160, 0.4); const d = A.dirToward(o), cur = gameMaps[currentMap].entities; for (let k = o._fica > performance.now() ? 6 : 0; k < 6; k++) { const x = o.x + d[0] * 6, y = o.y + d[1] * 6; if (A.blockedAt(x + (o.w || 30) / 2, y + (o.h || 30) - 6, cur)) break; o.x = x; o.y = y; } }); player.actionAnim = 15; callout('Varredura de Cauda!', '#ff9a5a'); return true;
        } });
    def('d_queda', { sk: 'combat', need: 'claw', col: '#ff6a2a', mp: [36, 40, 44], cd: [32, 29, 26], mult: [2.6, 3.2, 3.8], rad: [110, 125, 140], range: 260,
        info: (r) => ['Alcance do salto: 260 px. Cratera de ' + Math.round(at(P('d_queda').rad, r)) + ' px, até 8 inimigos', 'Atordoa por 1,2 s e deixa queimando', 'Só fora da cidade, das casas e do castelo'],
        run(r) {
            const no = calm(); if (no) return no; const t = pickTarget(260, true); if (!t) return NO(); face(ex(t), ey(t)); const x0 = px(), y0 = py(), dx = ex(t) - x0, dy = t.y + (t.h || 30) - y0, L = Math.max(1, Math.hypot(dx, dy) - er(t) - 8), R = at(P('d_queda').rad, r), m = at(P('d_queda').mult, r), d = Math.hypot(dx, dy) || 1, tx = x0 + dx / d * L, ty = y0 + dy / d * L, pr = S.prcur;
            S.invuln = Math.max(S.invuln, S.frame + 40); play('d_queda', { tx, ty, r: R }); if (L > 12) startDash(dx, dy, L, Math.max(5, L / 26), '#ff9a4a');
            zm({ every: 1, left: 1, first: 28, fn: () => { const l = aoe(px(), py(), R, 8, false).slice(); l.forEach((o, i) => { const q = fdmg('combat', m); hit(o, q, 'combat', '', i); stun(o, 72); D.burn(o, q * 0.4, 'combat'); }); quake(px(), py(), R, 3); } }); callout('QUEDA DO DRAGÃO!', '#ff8a3a'); return true;
        } });

    /* ----- Sangue Ancestral ----- */
    def('d_sopro', { sk: 'combat', need: 'any', col: '#ff7a2a', mp: [14, 16, 18], cd: [10, 9, 8], mult: [0.75, 0.9, 1.05], n: 5, len: [170, 190, 210],
        info: (r) => ['Cone de ' + Math.round(at(P('d_sopro').len, r)) + ' px: 5 pulsos de fogo em até 6 inimigos (dano por pulso)', 'Deixa queimando por 3 s', 'Usa a perícia da arma na mão'],
        run(r) {
            const t = pickTarget(230, true), v = t ? A.dirToward(t) : A.facingVec(), a = Math.atan2(v[1], v[0]), R = at(P('d_sopro').len, r), m = at(P('d_sopro').mult, r), sk = skNow(); if (t) face(ex(t), ey(t));
            play('d_sopro', { tx: px() + v[0] * R, ty: py() + v[1] * R, r: R }); zm({ every: 10, left: 5, first: 12, fn: (z) => { player.actionAnim = 10; const l = inCone(px(), py(), a, R, 0.62, 6); l.forEach((o, i) => { const q = fdmg(sk, m); hit(o, q, sk, i ? 'none' : '', i); if (z.left === 1) D.burn(o, q * 1.2, sk); }); if (z.left === 3) quake(px() + v[0] * R * 0.6, py() + v[1] * R * 0.6, R * 0.35, 1); } }); callout('SOPRO DE FOGO!', '#ff9a4a'); return true;
        } });
    def('d_adamante', { sk: 'combat', need: 'any', col: '#e0a060', mp: [22, 24, 26], cd: [30, 27, 24], pct: [30, 42, 55], drp: [8, 11, 14], dur: [10, 11, 12],
        info: (r) => ['Barreira de ' + Math.round(at(P('d_adamante').pct, r)) + '% da vida máxima (+80)', '+' + at(P('d_adamante').drp, r) + '% de redução de dano por ' + Math.round(at(P('d_adamante').dur, r)) + ' s'],
        run(r) { const s = at(P('d_adamante').dur, r); A.setBarrier(player.stats.maxHp * at(P('d_adamante').pct, r) / 100 + 80, s, D.col()); S.barrier.dc = 1; A.addBuff('d_escama', s, { st: { dr: at(P('d_adamante').drp, r) }, name: 'Escamas de Adamante', col: D.col(), ic: 'scale' }); play('d_adamante', { r: s }); callout('Escamas de Adamante!', '#ffd08a'); A.sfx('accept'); return true; } });
    def('d_rugido', { sk: 'combat', need: 'any', col: '#ffb02e', mp: [24, 26, 28], cd: [28, 26, 24], dur: [10, 12, 14], dmgp: [18, 24, 30], st: [70, 85, 100], rad: [160, 175, 190],
        info: (r) => ['Paralisa até 10 inimigos por ' + fnum(at(P('d_rugido').st, r) / FR) + ' s (raio de ' + Math.round(at(P('d_rugido').rad, r)) + ' px)', '+' + at(P('d_rugido').dmgp, r) + '% de dano por ' + Math.round(at(P('d_rugido').dur, r)) + ' s'],
        run(r) { const R = at(P('d_rugido').rad, r), l = aoe(px(), py(), R, 10, false); l.forEach((o) => stun(o, at(P('d_rugido').st, r))); A.addBuff('d_furia', at(P('d_rugido').dur, r), { dmg: at(P('d_rugido').dmgp, r), name: 'Fúria Ancestral', col: '#ffb02e', ic: 'shout' }); play('d_rugido', { r: R }); D.sound('rugido'); callout('RUGIDO ANCESTRAL!', '#ffb45a'); return true; } });
    def('d_forma', { sk: 'combat', need: 'any', col: '#ff5a2a', no: () => (D.riding() ? 'Desça da montaria para virar dragão.' : ''), mp: [50, 55, 60], cd: [90, 82, 75], dur: [12, 15, 18], dmgp: [30, 38, 46], mult: [1, 1.15, 1.3],
        info: (r) => ['Vira um dragão por ' + Math.round(at(P('d_forma').dur, r)) + ' s: +' + at(P('d_forma').dmgp, r) + '% de dano, +20% de redução de dano, +20% de velocidade', 'Cospe fogo sozinho a cada 1,5 s no inimigo mais perto (alcance 190 px)', 'Cura 20% da vida ao se transformar', 'Todo ataque sai da boca. Não dá para usar montado'],
        run(r) {
            const s = at(P('d_forma').dur, r), m = at(P('d_forma').mult, r); A.addBuff('d_forma', s, { dmg: at(P('d_forma').dmgp, r), st: { dr: 20, moveSpd: 20 }, name: 'Forma de Dragão', col: D.col(), ic: 'dragon' }); A.heal(player.stats.maxHp * 0.2, '#ffb45a'); play('d_forma', { r: s }); SF.F.after(s * 1000, () => { if (D.on()) play('d_volta', {}); });
            zm({ every: 90, left: Math.max(1, Math.floor(s / 1.5) - 1), first: 60, fn: () => { const t = pickTarget(190, true); if (!t) return; const v = A.dirToward(t), a = Math.atan2(v[1], v[0]), sk = skNow(); face(ex(t), ey(t)); player.actionAnim = 15; play('d_sopro', { tx: px() + v[0] * 170, ty: py() + v[1] * 170, r: 170 }); inCone(px(), py(), a, 190, 0.6, 6).forEach((o, i) => { const q = fdmg(sk, m); hit(o, q, sk, '', 14 + i * 3); D.burn(o, q * 0.4, sk); }); } }); callout('FORMA DE DRAGÃO!', '#ff8a3a'); return true;
        } });

    /* ----- Sábio Dracônico ----- */
    def('d_orbe', { sk: 'magic', need: 'staff', col: '#ff9a3a', mp: [8, 9, 10], cd: [4.5, 4, 3.5], mult: [2.3, 2.8, 3.3], n: [1, 2, 3], range: 300,
        info: (r) => ['Alcance: 300 px. Explode no alvo (50% do dano em volta)', 'Depois salta para mais ' + at(P('d_orbe').n, r) + ' inimigo(s) com 60% do dano', 'Deixa queimando'],
        run(r) {
            const t = pickTarget(300, true); if (!t) return NO(); face(ex(t), ey(t)); const hits = []; D.sound('sopro');
            const go = (x, y, tgt, dm, left, first) => { const p = shoot({ kind: 'fx', x, y, own: first, col: D.col(), r: 7, sp: 7.5, tgt, dmg: dm, sk: 'magic', maxDist: 700, life: 100 }); SF.play('d_orbe', { x, y: y + 14, tx: ex(tgt), ty: ey(tgt), c: D.col(), p, r: p.dg ? 1 : 0, net: true }); p.onEnd = () => { p.done = 1; };
                p.onHit = (q, o) => { hits.push(o); hit(o, dm, 'magic', '', 0); D.burn(o, dm * 0.3, 'magic'); SF.play('d_estouro', { x: ex(o), y: ey(o), r: 46, c: D.col() }); for (const e of aoe(ex(o), ey(o), 58, 5, false).slice()) if (e !== o) hit(e, dm * 0.5, 'magic', 'none', 3); if (left > 0) { const nx = aoe(ex(o), ey(o), 170, 8, true).find((e) => hits.indexOf(e) < 0); if (nx) { const X = ex(o), Y = ey(o); SF.F.after(110, () => { if (alive(nx)) go(X, Y, nx, dm * 0.6, left - 1); }); } } }; };
            go(px(), py() - 14, t, fdmg('magic', at(P('d_orbe').mult, r)), at(P('d_orbe').n, r), 1); callout('Orbe Dracônico!', '#ffb45a'); return true;
        } });
    def('d_serpente', { sk: 'magic', need: 'staff', col: '#ffb45a', mp: [16, 18, 20], cd: [12, 11, 10], mult: [2.2, 2.7, 3.2], len: [320, 360, 400],
        info: (r) => ['Voa ' + Math.round(at(P('d_serpente').len, r)) + ' px e atravessa até 8 inimigos', 'Cada inimigo atingido devolve 2% da sua mana'],
        run(r) {
            const t = pickTarget(at(P('d_serpente').len, r) - 30, true), v = t ? A.dirToward(t) : A.facingVec(), L = at(P('d_serpente').len, r), m = at(P('d_serpente').mult, r); if (t) face(ex(t), ey(t)); let k = 0; play('d_serpente', { tx: px() + v[0] * L, ty: py() + v[1] * L, r: L });
            const p = shoot({ kind: 'fx', vx: v[0] * 6, vy: v[1] * 6, r: 17, col: D.col(), pierce: 8, maxDist: L, life: 90, sk: 'magic', walls: false, hits: [] }); p.onHit = (q, o) => { const d = fdmg('magic', m * Math.pow(0.93, k++)); hit(o, d, 'magic', '', 0); D.burn(o, d * 0.3, 'magic'); play('d_faisca', { x: ex(o), y: ey(o) }); A.mana(player.stats.maxMp * 0.02); }; callout('Dragão Espectral!', '#ffb45a'); return true;
        } });
    def('d_olho', { sk: 'magic', need: 'staff', col: '#ffd24a', mp: [10, 10, 10], cd: [40, 36, 32], dur: [8, 10, 12], pct: [12, 16, 20],
        info: (r) => ['Por ' + Math.round(at(P('d_olho').dur, r)) + ' s: habilidades custam metade da mana e você recupera 5% da mana por segundo', '+' + at(P('d_olho').pct, r) + '% de chance de crítico'],
        run(r) { const s = at(P('d_olho').dur, r); D.setWise(S.frame + Math.round(s * FR)); A.addBuff('d_olho', s, { st: { crit: at(P('d_olho').pct, r) }, name: 'Olho do Sábio', col: '#ffd24a', ic: 'dragoneye' }); play('d_olho', { r: s }); callout('Olho do Sábio', '#ffe27a'); A.sfx('enchant'); return true; } });
    def('d_meteoro', { sk: 'magic', need: 'staff', col: '#ff6a2a', mp: [42, 46, 50], cd: [36, 32, 28], mult: [1.6, 1.9, 2.2], rad: [120, 135, 150], n: [6, 8, 10], range: 320,
        info: (r) => [at(P('d_meteoro').n, r) + ' meteoros numa área de ' + Math.round(at(P('d_meteoro').rad, r)) + ' px (alcance 320 px)', 'Cada um explode em até 4 inimigos e deixa queimando', 'Só fora da cidade, das casas e do castelo'],
        run(r) {
            const no = calm(); if (no) return no; const t = pickTarget(320, true); if (!t) return NO(); face(ex(t), ey(t)); const cx = ex(t), cy = t.y + (t.h || 30) * 0.8, R = at(P('d_meteoro').rad, r), m = at(P('d_meteoro').mult, r), n = at(P('d_meteoro').n, r); let k = 0; A.sfx('thunder'); if (D.inForm()) play('d_ceu', { tx: cx, ty: cy });
            zm({ every: 15, left: n, first: 4, fn: () => { const l = aoe(cx, cy, R, 8, false), o = l.length && k % 3 !== 2 ? l[k % l.length] : null, a = rnd() * TAU, d = Math.sqrt(rnd()) * R, x = o ? ex(o) : cx + cos(a) * d, y = o ? o.y + (o.h || 30) * 0.85 : cy + sin(a) * d * 0.6; k++; play('d_meteoro', { tx: x, ty: y, r: 52 });
                zm({ every: 1, left: 1, first: 29, fn: () => { aoe(x, y, 60, 4, false).slice().forEach((e, i) => { const q = fdmg('magic', m); hit(e, q, 'magic', '', i); D.burn(e, q * 0.25, 'magic'); }); quake(x, y, 52, 2); } }); } }); callout('CHUVA DE METEOROS!', '#ff9a4a'); return true;
        } });
    ['d_sopro', 'd_adamante', 'd_rugido', 'd_forma'].forEach(any);
    if (SN.ORDER.dragon.some((id) => SN.NODES[id].kind === 'a' && !ST.ACT[id])) console.error('dracoskills: faltou definir uma habilidade');
})();
