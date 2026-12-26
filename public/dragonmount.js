/* ============================================================
   MiniScape 2D - DRAGÃO MONTARIA E DRAGÕEZINHOS no estilo novo (motor em dragonkin.js)
     Dragão Jovem: 4 fases (filhote, jovem, crescido, adulto) · Dragãozinho de Fogo e de Gelo: níveis 1 a 10, com corpo novo em 1, 4, 7 e 10
   Todos andam no chão; correndo dão uma corridinha, pulam e só então voam; no ar seguem voando até ficar um tempo parados, e aí pousam:
     montaria MOUNT_CALM segundos, pet PET_CALM segundos (ele pousa antes de dormir).
   Só o desenho muda. Nome, nível, fase, bônus, velocidade e colisão são os de pets.js e petdata.js.
   Troca o desenho de PX.Drake (pixeldrake.js) e dos dois dragõezinhos de PX.Pet (pixelpet.js); PX.owner (pets.js) diz de quem é o bicho da vez.
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, K = PX && PX.DK, D = PX && PX.DKin; if (!D || !PX.Drake || !PX.Dragons) return;
    const { mix, clamp, lerp, ez, TAU, PI } = K, { mats, FIRE, ICE, SK, POSE, KIN, REST, stand } = D, sin = Math.sin, cos = Math.cos, rnd = Math.round, flo = Math.floor, abs = Math.abs, max = Math.max, min = Math.min, U = 2, N = 12, pilot = PX.Dragons.pilot;
    const MOUNT_CALM = 30, PET_CALM = 7;

    /* ---------- esqueletos da montaria: passo mais longo, porque leva gente depressa ---------- */
    SK.mlean = Object.assign({}, SK.lean, { S: 25, G: 34, lift: 6 }); SK.madult = Object.assign({}, SK.adult, { S: 25, G: 34, lift: 6 });

    /* ---------- sela: manta com franja dourada, cilha, assento de couro com pomo e encosto ---------- */
    function saddle(B, view, v, S) {
        const c = S.ch, f = c[0] - 1, r = c[2], h = c[1], top = h + r * 0.96, k = r / 13.2, P = (a, b, z) => { const q = v(f + a * k, 0, b, 0); return [q[0], q[1], z]; };
        if (view === 'side') {
            const bl = [P(-9, top - 1), P(-2, top + 0.4), P(8, top + 3), P(9, h + 4 * k), P(6, h - 2 * k), P(0, h - 5 * k), P(-7, h - 2 * k), P(-9, h + 4 * k)], y1 = max(...bl.map((q) => q[1]));
            B.poly([P(-2, h), P(2, h), P(2, h - r * 0.98), P(-2, h - r * 0.98)], 15, 'leather', 2.2); B.poly(bl, 17, 'cloth', (x, y) => 5 - (y - bl[0][1]) * 0.1 - (((x * 0.7) | 0) % 4 === 0 ? 0.5 : 0)); B.chain(bl.slice(2).concat([bl[0]]).map((q) => [q[0], q[1], 18, 0.8]), { m: 'gold', fn: (e) => (e.x & 1 ? 5.4 : 3.6) });
            B.chain([[...P(-7, top + 3.4, 18), 1.5], [...P(-5.4, top + 0.6, 18), 1.9], [...P(1, top + 0.4, 18), 2], [...P(6, top + 3, 18), 1.7], [...P(8, top + 6, 18), 1.2]], { m: 'leather' }); B.chain([[...P(8, top + 6.6, 19), 1.1], [...P(8.2, top + 7, 19), 1.1]], { m: 'gold' });
            return;
        }
        const w = r * 1.02, L = (a, dz, rr, m, fn) => { const Q = []; for (let i = -4; i <= 4; i++) { const u = i / 4, q = v(f + a * k, u * w, h + r * 0.98 * Math.sqrt(max(0, 1 - u * u * 0.72)), rr); q[2] += dz; Q.push(q); } B.chain(Q, { m, fn }); }; const fr = view === 'front';
        L(fr ? 2 : -2, 6, 3.4 * k, 'cloth'); L(fr ? 6 : -7, 8, 1 * k, 'gold', (e) => (e.x & 1 ? 5.4 : 3.6)); B.chain([-1, 0, 1].map((i) => { const q = v(f, i * 4.4 * k, top + (i ? 0.6 : 1.6), 2.2 * k); q[2] += 9; return q; }), { m: 'leather' });
    }
    const SADM = { cloth: '#a02c34', leather: '#8a5228', gold: ['#3c2408', '#6e460e', '#a06c16', '#cc9422', '#e8b838', '#fbd860', '#fff0a2', '#fffbe0'] };

    /* ---------- Dragão Jovem: verde e ouro; cada fase ganha corpo, chifres e asa ---------- */
    const WEB = (n) => (H, far) => { const o = far ? 4 : 0, d = far ? 1.5 : 0; [[[-3, 1], [-14, -7], [-10, 1]], [[-3, 3], [-15.4, 3], [-8, 6]], [[-2, 5], [-10, 13], [-3, 9]]].slice(0, n).forEach((p, i) => H.poly(p.map((q) => [q[0] + o, q[1] - (far ? 2 : 0)]), 'mem', 5 - i, (far ? -9 : 2) + i * 0.1, { dark: d })); };
    const EYE = ['#ffd84a', '#fffbd8', '#2a1408', '#e89a1a'];
    const HN = [
        [{ p: [[1, -8, 2.2, 3.4], [-5, -11, 1.8, 6], [-11, -12, 0.6, 8]], z: 5 }],
        [{ p: [[1, -8, 2.5, 3.4], [-7, -12, 2.1, 7], [-17, -13, 1.3, 10], [-23, -10, 0.5, 12]], z: 5 }, { p: [[-3, 1, 1.6, 6], [-9, 1, 1.2, 10], [-14, 3, 0.5, 13]], z: 4, ring: 0 }],
        [{ p: [[1, -8, 2.9, 3.4], [-8, -14, 2.5, 8], [-20, -17, 1.7, 12], [-30, -14, 0.5, 14]], z: 5 }, { p: [[-3, -2, 2.2, 5.6], [-11, -4, 1.8, 11], [-21, -3, 0.6, 16]], z: 4.4 }, { p: [[-2, 4, 1.7, 6.4], [-8, 7, 1.2, 10], [-13, 11, 0.5, 12]], z: 4, ring: 0 }],
        [{ p: [[1, -8, 3.3, 3.4], [-9, -16, 2.9, 8.4], [-22, -21, 2.1, 13], [-35, -20, 0.6, 16]], z: 5 }, { p: [[-3, -3, 2.6, 5.6], [-12, -7, 2.1, 12], [-23, -8, 1.4, 17], [-31, -5, 0.5, 20]], z: 4.6 }, { p: [[-3, 2, 2, 6.4], [-11, 4, 1.6, 12], [-20, 8, 0.6, 16]], z: 4.2, ring: 0 }, { p: [[-1, 6, 1.6, 6.4], [-6, 11, 1.1, 10], [-9, 16, 0.5, 11]], z: 4, ring: 0 }]
    ];
    const col = (c, bel, web, horn, sp) => () => mats({ main: c, belly: bel, horn, claw: '#f0e6c8', mem: web, bone: mix(c, '#0c2a20', 0.18), spine: sp, ...SADM });
    const J = [
        { sk: 'mlean', k: 0.46, wr: 54, wa: 2.1, wc: 3, nr: 1, tk: 0.95, sp: (u) => 1.8 + 2 * sin(u * PI), head: { k: 1.12, sn: 0.86, dp: 0.95, fw: 1, frill: WEB(1), horns: HN[0], miss: 3 }, mat: col('#5cb86a', '#f4e8b0', '#d8c85a', '#f3e8c4', '#e8c86a'), fa: 42, bps: 1.25 },
        { sk: 'mlean', k: 0.53, wr: 62, wa: 2.3, wc: 4, nr: 1.04, tk: 1.05, sp: (u) => 2.4 + 3 * sin(u * PI), head: { k: 1.06, sn: 0.98, dp: 0.95, fw: 0.98, frill: WEB(2), horns: HN[1] }, mat: col('#3f9f58', '#f0dc98', '#d8a83e', '#eadcaa', '#e0b050'), fa: 42, bps: 1.15 },
        { sk: 'madult', k: 0.56, wr: 68, wa: 2.7, wc: 5, nr: 0.98, tk: 1, ember: 0.12, sp: (u, n) => 3.4 + 5 * sin(u * PI) + (n & 1 ? -1.4 : 0.8), head: { k: 1.02, sn: 1, dp: 1, fw: 1, brow: 1, frill: WEB(3), horns: HN[2], crest: [[4, -9.6, 3, 4]] }, mat: col('#2a8650', '#ecd080', '#dc8f2e', '#ecd48c', '#f0b840'), fa: 40, bps: 1.05 },
        { sk: 'madult', k: 0.62, wr: 74, wa: 3, wc: 6, nr: 1.04, tk: 1.15, wtip: 3, ember: 0.35, sp: (u, n) => 4 + 7.4 * sin(u * PI) + (n & 1 ? -2 : 1), head: { k: 1.04, sn: 1.04, dp: 1.02, fw: 1.04, brow: 2, nose: 4, tusk: 1.2, frill: WEB(3), horns: HN[3], crest: [[-1, -8, 3.4, 5], [4, -9.8, 3.4, 6]], beard: [[3, 5, 1.6, 7], [8, 5.4, 1.4, 5.6]] }, mat: col('#1f7a54', '#ecc868', '#e07a2a', '#f8e4a4', '#ffc840'), fa: 40, bps: 0.98 }
    ].map((c, i) => Object.assign({ W: 230, H: 200, ox: 112, oy: 150, fm: 18, tip: i > 1 ? 'spade' : 'leaf', sm: i > 1 ? 'spine' : 'mem', sl: 0.9, sw: 0.36, saddle, z: 10, calm: MOUNT_CALM, step: [54 + i * 4, 122 + i * 8], rate: [2.3, 3.2] }, c, { sh: c.sk === 'mlean' ? [1, 44] : [0, 43], head: Object.assign({ t: 'adult', an: 0.16, eye: EYE }, c.head) }));

    /* ---------- dragõezinhos: bebê (1), criança com chifrinhos (4), jovem esguio (7) e a forma bruta (10) ---------- */
    const SZ = [0, 0.42, 0.45, 0.48, 0.56, 0.59, 0.62, 0.64, 0.67, 0.7, 0.58], shard = D.shard, BE = { fogo: ['#ffc83a', '#fff6c0', '#f0901a'], gelo: ['#4ab0ff', '#e8fbff', '#2a78d8'] };
    const ice = (list) => (H, far) => list.forEach((q, i) => shard(H, q[0] + (far ? 3 : 0), q[1] - (far ? 1 : 0), q[2], q[3] * (far ? 0.9 : 1), q[4], far ? -9 : 2 + i * 0.1, far ? 1.6 : 0));
    const PF = {
        fogo: [
            { sk: 'baby', wr: 30, wa: 1.8, tip: 'flame', tk: 0.8, sp: () => 2, sg: () => 4, head: { t: 'baby', k: 1.16, sn: 0.72, horns: [{ p: [[-1, -7, 1.8, 3.4], [-4, -10, 1.4, 5], [-7, -11, 0.6, 6]], ring: 0, z: 4, fx: 3 }] }, c: ['#ee6a34', '#ffe2a0', '#ffa84a', '#f6e6bc', '#ffb03a'] },
            { sk: 'baby', wr: 33, wa: 1.9, tip: 'flame', sp: (u, n) => (n & 1 ? 2.2 : 3.4), sg: () => 4, head: { t: 'baby', k: 1.12, sn: 0.88, crest: [[-3, -7, 3, 3.4], [1, -8.6, 3, 3.8]], horns: [{ p: [[-1, -7, 2, 3.6], [-6, -11, 1.7, 6], [-12, -12, 0.6, 8]], ring: 0, z: 4, fx: 3 }] }, c: ['#e2502a', '#ffd488', '#ff962e', '#f0d8a8', '#ffa82e'] },
            { sk: 'kid', wr: 38, wa: 2, wc: 2.6, tip: 'flame', sp: (u, n) => (n & 1 ? 2.6 : 4.6), sg: () => 4, sl: 1, head: { t: 'baby', k: 1.04, sn: 1.12, crest: [[-3, -7, 3, 4], [1, -8.6, 3, 4.6]], horns: [{ p: [[-2, -6, 2.1, 4], [-8, -11, 1.7, 7], [-16, -12, 0.6, 9.4]], z: 4, fx: 3 }, { p: [[-3, 0, 1.6, 6], [-9, 1, 1.2, 9.4], [-13, 4, 0.5, 11]], z: 3.6, fx: 3, ring: 0 }] }, c: ['#cc3a22', '#ffc468', '#ff8420', '#7a4a38', '#ff9a2a'] },
            { sk: 'mlean', wr: 66, wa: 2.4, wc: 4.6, tip: 'flame', nr: 1.06, lava: 11, lm: -0.25, ember: 0.5, torn: 0.3, sp: (u, n) => 3 + 5 * sin(u * PI) + (n & 1 ? -1.4 : 1), head: { t: 'adult', k: 1.04, sn: 1, dp: 1.02, an: 0.16, brow: 1.6, nose: 3.4, fw: 1, eye: ['#ffe04a', '#ffffff', '#fff3a0', '#ff8a1e'], frill: WEB(3), horns: HN[2] }, c: ['#b02a1c', '#ffb044', '#f26a18', '#3a2226', '#5a2c26'] }
        ],
        gelo: [
            { sk: 'baby', wr: 30, wa: 1.8, tip: 'shard', tk: 0.5, sm: 'ice', sp: () => 2.2, sg: () => 4, head: { t: 'baby', k: 1.16, sn: 0.72, horns: [], frill: ice([[-1, -7, 3.9, 7, 1.6]]), hf: 1 }, c: ['#7cc6f0', '#f4fbff', '#bce8fc', '#e6f6ff', '#d8f4ff'] },
            { sk: 'baby', wr: 33, wa: 1.9, tip: 'shard', tk: 0.6, sm: 'ice', sp: (u, n) => (n & 1 ? 2.2 : 3.8), sg: () => 4, head: { t: 'baby', k: 1.12, sn: 0.88, horns: [], frill: ice([[-1, -7, 3.9, 10, 2], [-3, -3, 3.4, 8, 1.7]]), hf: 2 }, c: ['#5fb0e6', '#eef9ff', '#a4dcf8', '#e6f6ff', '#d8f4ff'] },
            { sk: 'kid', wr: 38, wa: 2, wc: 2.6, tip: 'shard', tk: 0.75, sm: 'ice', sp: (u, n) => (n & 1 ? 2.8 : 5.4), sg: () => 4, sl: 0.8, head: { t: 'baby', k: 1.04, sn: 1.12, horns: [], frill: ice([[0, -7, 3.8, 14, 2.2], [-3, -3, 3.4, 12, 2], [-3, 1, 3, 8, 1.6]]), hf: 3 }, c: ['#4696d8', '#e6f6ff', '#8ed4f8', '#e6f6ff', '#d8f4ff'] },
            { sk: 'mlean', wr: 66, wa: 2.4, wc: 4.6, tip: 'shard', tk: 1.1, nr: 1.06, sm: 'ice', torn: 0.2, sp: (u, n) => (n & 1 ? 3 : 6) + 4 * sin(u * PI), sg: () => 5.4, sw: 0.36, sl: 0.7, head: { t: 'adult', k: 1.06, sn: 1.02, dp: 0.95, an: 0.18, brow: 1.4, fw: 0.98, eye: ['#e0fbff', '#ffffff', '#12305a', '#52a8ea'], horns: [], hf: 1, frill: ice([[1, -7, 3.7, 22, 3], [-2, -3, 3.4, 22, 2.8], [-3, 2, 3.05, 16, 2.4], [-1, 6, 2.6, 10, 1.8]]) }, c: ['#3a86cc', '#e4f7ff', '#7ad4f6', '#f0fbff', '#c8f4ff'] }
        ]
    };
    const form = (l) => (l >= 10 ? 3 : l >= 7 ? 2 : l >= 4 ? 1 : 0), PS = { fogo: [], gelo: [] };
    ['fogo', 'gelo'].forEach((id) => { for (let l = 1; l <= 10; l++) { const q = PF[id][form(l)], c = q.c, big = l >= 10; PS[id][l] = Object.assign({ W: big ? 210 : 130, H: big ? 180 : 116, ox: big ? 104 : 60, oy: big ? 136 : 86, wc: 2, fa: 44, fm: 20, bps: big ? 1.35 : 2.3 - form(l) * 0.2, z: big ? 10 : 8, calm: PET_CALM, saddle, step: big ? [54, 122] : [26, 60], rate: [3.2, 4] }, q, { k: SZ[l], sh: big ? [1, 44] : null, head: Object.assign({ eye: BE[id] }, q.head), mat: () => mats({ main: c[0], belly: c[1], mem: c[2], horn: c[3], spine: c[4], claw: '#f4ead0', bone: mix(c[0], '#200a20', 0.12), ice: ICE, lava: FIRE, ...SADM }) }); } });

    /* dormindo: deitado, cabeça no chão e asa recolhida */
    POSE.sleep = (C, S, f) => { const p = TAU * f, br = sin(p) * 0.5, s = S.G / 28, L = stand(S); L.nh.x += 5 * s; L.fh.x += 5 * s; L.nf.x += 7 * s; L.ff.x += 9 * s; return { y: -(S.mid[1] - S.mid[2]) * 0.86 + br * 0.5, pit: -0.05, leg: L, hd: [9 * s, -(S.hd[1] - S.mid[2] * 1.35) + (S.mid[1] - S.mid[2]) * 0.86], ha: 0.02, jaw: 0, tl: 0, tw: [p * 0.4, 0.5], br: br, wing: REST, wf: 0, blink: true }; };

    /* ---------- quadros ---------- */
    const cache = new Map(), MAX = 560; const cut = (im) => ({ cv: K.toCanvas(im), x: -im.fx, y: -im.fy });
    function shot(C, key, view, mode, i, h, sad) {
        const one = mode === 'take' || mode === 'land'; i = one ? clamp(i, 0, N - 1) : ((i % N) + N) % N; const id = key + '|' + view + '|' + mode + (h || 0) + '|' + i + (sad ? '|s' : ''); let v = cache.get(id); if (v) { cache.delete(id); cache.set(id, v); return v; }
        C.M = C.M || C.mat(); const S = SK[C.sk], P = () => Object.assign(POSE[mode](C, S, one ? i / (N - 1) : i / N, (h || 0) / 3), { sad: sad ? 1 : 0 }), low = (q) => { if (sad && view !== 'side') { const fr = view === 'front'; q.hd = [q.hd[0] * 0.5 + (fr ? 8 : 2) * S.G / 34, q.hd[1] * 0.5 - (fr ? 34 : 43) * S.hd[1] / 77]; q.pit *= 0.4; q.low = 1; } return q; }, a = D.rig(C, low(P()), view, 'back'), b = D.rig(C, low(P()), view, 'front')   /* de frente, com cavaleiro, ele abaixa a cabeça para não tapar quem monta */;
        v = { back: cut(a), front: cut(b), seat: { x: rnd(a.seat[0]) * U, y: rnd(a.seat[1]) * U }, bad: a.cut || b.cut }; cache.set(id, v); if (cache.size > MAX) cache.delete(cache.keys().next().value); return v;
    }

    /* ---------- estado de cada um: fica guardado no próprio dono (PX.owner) ---------- */
    function step(C, key, x, y, o, mount) {
        const w = PX.owner; PX.owner = null; const now = performance.now() / 1000; if (!w) return null; let S = w.dk; if (!S || S.key !== key) S = w.dk = { key, d: 0, x, y };
        const dt = S.at == null ? 0 : now - S.at, mv = o.mv > 0.3, run = mv && !!o.run, d = Math.hypot(x - S.x, y - S.y); S.x = x; S.y = y;
        if (d < 60 && dt < 1) S.d += min(d / C.step[run ? 1 : 0], dt * C.rate[run ? 1 : 0]);   // a passada acompanha o chão, até um limite para as patas não tremerem
        if (dt > 0 || S.at == null) { const st = S.st; pilot(C, S, now, { mv, run, keep: mount, up: o.lift > 0, calm: C.calm }); if (S.st === 'air' && st !== 'air') S.q = 0; } return S;
    }
    function pick(S, o) {
        const mv = o.mv > 0.3, t = o.t || 0; if (S && S.st === 'pulo') return ['take', flo(S.f * N), 0]; if (S && S.st === 'pouso') return ['land', flo(S.f * N), 0]; if (S && S.st === 'air') return ['air', flo(S.u * N), rnd(S.h * 3)];
        if (mv) return [o.run ? 'run' : 'walk', flo((S ? S.d : (o.ph || 0) / TAU) * N), 0]; return [o.sleep ? 'sleep' : 'idle', flo(t * (o.sleep ? 3 : 5)), 0];
    }
    const SPK = { dragao: ['#ffd24a', '#ff9a2a'], fogo: ['#ffb52e', '#f0701c'], gelo: ['#e8fbff', '#8ad8ff'] };
    function draw(ctx, C, key, x, y, o, rider, sad, spk, n) {
        const v = o.view === 'front' || o.view === 'back' ? (o.sleep && !(o.mv > 0.3) ? 'side' : o.view) : 'side', S = step(C, key, x, y, o, !!sad), q = pick(S, o), r = shot(C, key, v, q[0], q[1], q[2], sad), sc = o.scale || 1, fl = o.flip < 0 ? -1 : 1, X = rnd(x), Y = rnd(y), z = S ? S.z || 0 : 0, up = (o.lift || 0) + rnd(z * C.z) * U, s = SK[C.sk], w = (s.ch[0] - s.hip[0] + s.ch[2] * 1.6) * C.k * (v === 'side' ? 1 : 0.62) * sc * (1 - 0.16 * z);
        if (!o.noShadow) { ctx.fillStyle = 'rgba(0,0,0,' + (0.3 - 0.08 * z).toFixed(2) + ')'; ctx.beginPath(); ctx.ellipse(X, Y + 1, w, max(2.4, w * 0.27), 0, 0, TAU); ctx.fill(); }
        const blit = (p) => { const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.save(); ctx.translate(X, Y - up); if (fl < 0) ctx.scale(-1, 1); ctx.drawImage(p.cv, p.x * U * sc, p.y * U * sc, p.cv.width * U * sc, p.cv.height * U * sc); ctx.restore(); ctx.imageSmoothingEnabled = pre; };
        blit(r.back); const seat = { x: X + r.seat.x * fl * sc, y: Y - up + r.seat.y * sc }; if (rider) rider(seat); blit(r.front);
        for (let i = 0; i < n; i++) { const p = ((o.t || 0) * 0.45 + i / n) % 1, a = i * 2.4; if (p > 0.82) continue; ctx.fillStyle = spk[i & 1]; ctx.fillRect(rnd((X + sin(a + p * 3) * w * (0.8 + p * 0.5)) / U) * U, rnd((Y - up - 14 * C.k * 2 - p * 110 * C.k) / U) * U, U, U); }   // fagulhas (opacas)
        return seat;
    }
    const stg = (s) => clamp(s | 0, 0, 3), lvl = (l) => clamp(l | 0, 1, 10);
    function portrait(C, key, S, view, h) {   // o bicho inteiro, no maior tamanho que couber
        const r = shot(C, key, view, h == null ? 'idle' : 'air', h == null ? 3 : 1, h || 0, 0), ps = [r.back, r.front], x0 = min(...ps.map((v) => v.x)), y0 = min(...ps.map((v) => v.y)), w = max(...ps.map((v) => v.x + v.cv.width)) - x0, hh = max(...ps.map((v) => v.y + v.cv.height)) - y0, q = document.createElement('canvas'); q.width = w; q.height = hh; ps.forEach((v) => q.getContext('2d').drawImage(v.cv, v.x - x0, v.y - y0));
        const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / max(w, hh), z = k >= 1 ? flo(k * 2) / 2 : k; g.imageSmoothingEnabled = z < 1; g.drawImage(q, rnd((S - w * z) / 2), rnd((S - hh * z) / 2), w * z, hh * z); return c;
    }

    /* ---------- no lugar do desenho antigo ---------- */
    PX.Drake.mount = (ctx, x, y, o, rider) => { const s = stg(o.stage); return draw(ctx, J[s], 'j' + s, x, y, o, rider, 1, SPK.dragao, s >= 3 ? 8 : s >= 2 ? 4 : 0); };
    PX.Drake.portrait = (S, stage) => PX.cached('dkp|' + S + '|' + stg(stage), () => portrait(J[stg(stage)], 'j' + stg(stage), S, 'side'));
    const DRK = { dragao_fogo: 'fogo', dragao_gelo: 'gelo' }, V = { idle: ['air', 3], walk: ['air', 1], run: ['air', 0] };
    PX.Drake.frame = (view, f, mode, st, vr, sad) => { const C = vr ? PS[vr][lvl(st)] : J[stg(st)], m = V[mode] || V.idle; return shot(C, (vr || 'j') + (vr ? lvl(st) : stg(st)), view, m[0], f, m[1], vr ? sad : 1); };   // voando, como o antigo
    const Q = PX.Pet; if (Q) {
        const p0 = Q.pet, m0 = Q.mount, i0 = Q.portrait;
        Q.pet = function (ctx, id, x, y, o) { const v = DRK[id]; if (!v) { PX.owner = null; return p0.apply(this, arguments); } const l = lvl((o && o.lvl) || 1); draw(ctx, PS[v][l], v + l, x, y, o || {}, null, 0, SPK[v], o && o.still ? 0 : l >= 10 ? 5 : l >= 7 ? 2 : 0); return 0; };
        Q.mount = function (ctx, kind, id, x, y, o, rider) { const v = kind === 'pet' && DRK[id]; if (!v) { PX.owner = null; return m0.apply(this, arguments); } return draw(ctx, PS[v][10], v + 10, x, y, o || {}, rider, 1, SPK[v], 7); };
        Q.portrait = function (id, kind, S, lv) { const v = DRK[id]; if (!v) return i0.apply(this, arguments); const l = lvl(lv || 6); return PX.cached('dkp|' + v + l + '|' + S, () => portrait(PS[v][l], v + l, S, 'front')); };
    }
    PX.DrakeNew = { J, PS, shot, draw, cache, MOUNT_CALM, PET_CALM };
})(typeof window !== 'undefined' ? window : globalThis);
