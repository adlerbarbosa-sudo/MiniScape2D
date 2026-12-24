/* ============================================================
   MiniScape 2D - PIXEL ART das construções e da decoração.
   Usa o MESMO desenho de cada prédio/decoração do jogo (casas, ferraria, igreja,
   barracas da feira, poço, cercas, muros, bandeiras, cenário novo dos mapas…) e o
   converte em pixel art: 1 pixel da arte = 2 unidades do mundo, cores reduzidas,
   sem meio-tom transparente e com contorno escuro. Assim tudo que existe (e tudo que
   o editor criar no futuro) ganha o mesmo estilo, sem mudar tamanho, posição,
   área de clique nem o modo construção do dev.
   Fumaça, luz das janelas, bandeiras, placas penduradas, sino e pás do moinho continuam
   animados por cima (desenho ao vivo).
   ============================================================ */
(function (root) {
    'use strict';
    const Art = root.Art, PX = root.PX; if (!Art || !PX) return;
    const U = 2, TAU = Math.PI * 2, rnd = Math.round;
    const CAT = () => root.CATALOG || { BUILDINGS: {}, DECOR: {} };
    const orig = { drawBuilding: Art.drawBuilding, drawDecor: Art.drawDecor }, base = { drawBuilding: Art.drawBuilding, drawDecor: Art.drawDecor };
    /* embrulhos de fora (edges, maps2…) se instalam por cima do pixel em momentos diferentes; cada um entra numa pilha.
       O pixel chama o embrulho do topo; quando esse embrulho chama de volta o pixel, o pixel passa para o próximo da pilha,
       até o desenho base. Assim nenhum embrulho se perde (antes, o maps2 instalado depois tirava o edges da cadeia
       e as entradas de masmorra viravam um retângulo cinza). */
    const chain = { drawBuilding: [orig.drawBuilding], drawDecor: [orig.drawDecor] };
    let busy = 0;
    const callOrig = (k, self, args) => { const c = chain[k], i = c.length - 1 - busy; if (i < 0) return; busy++; try { return c[i].apply(self, args); } finally { busy--; } };
    const B = Art.B || {};

    /* desenho vetorial -> pixel art. draw(g) desenha em unidades do mundo com origem no canto (0,0) da área W x H */
    function pixelize(W, H, draw) {
        const w = Math.max(1, Math.ceil(W / U)), h = Math.max(1, Math.ceil(H / U));
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
        g.imageSmoothingEnabled = true; g.save(); g.scale(1 / U, 1 / U); try { draw(g); } catch (e) { } g.restore();
        const id = g.getImageData(0, 0, w, h), d = id.data, n = w * h, op = new Uint8Array(n);
        const sm = [];   // fumaça (cinza meio transparente): vira um ponto de onde sai a fumaça ao vivo
        for (let i = 0; i < n; i++) {
            const a = d[i * 4 + 3];
            if (a > 25 && a < 150) { const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); if (mx - mn < 30 * a / 255 + 6 && mx > 90 * a / 255) sm.push(i); }
            if (a < 150) { d[i * 4 + 3] = 0; continue; }
            op[i] = 1; const k = 255 / a;   // tira o meio-tom da borda (desfaz a mistura com o transparente)
            for (let j = 0; j < 3; j++) { let v = Math.min(255, d[i * 4 + j] * (a < 250 ? k : 1)); v = Math.round(v / 17) * 17; d[i * 4 + j] = v; }
            d[i * 4 + 3] = 255;
        }
        // contorno: pixel vazio colado em um pintado vira a cor do vizinho bem escura
        const out = new Uint8ClampedArray(d);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = y * w + x; if (op[i]) continue; let nb = -1;
            if (y + 1 < h && op[i + w]) nb = i + w; else if (y > 0 && op[i - w]) nb = i - w; else if (x > 0 && op[i - 1]) nb = i - 1; else if (x + 1 < w && op[i + 1]) nb = i + 1;
            if (nb < 0) continue;
            for (let j = 0; j < 3; j++) out[i * 4 + j] = Math.round(d[nb * 4 + j] * 0.22 + [20, 10, 22][j] * 0.78);
            out[i * 4 + 3] = 255;
        }
        g.putImageData(new ImageData(out, w, h), 0, 0);
        if (sm.length > 8) { let ymax = 0; sm.forEach(i => { ymax = Math.max(ymax, Math.floor(i / w)); }); const low = sm.filter(i => Math.floor(i / w) >= ymax - 3); let sx = 0; low.forEach(i => { sx += i % w; }); c._smoke = { x: sx / low.length, y: ymax }; }
        return c;
    }
    PX.pixelize = pixelize;

    const cache = new Map(), bud = PX.budget = { ms: 5, used: 0, frame: -1, miss: 0 };   // tempo por quadro para desenhos novos (sem engasgo ao entrar num mapa); warm.js adianta o que está por aparecer
    function cached(key, make) {
        let v = cache.get(key); if (v) { cache.delete(key); cache.set(key, v); return v; }
        const t0 = performance.now(); if (!root.Warm) { const f = Math.floor(t0 / 16); if (f !== bud.frame) { bud.frame = f; bud.used = 0; } }   // com warm.js, quem zera é o começo do quadro
        if (bud.used >= bud.ms) { bud.miss++; return null; }
        v = make(); bud.used += performance.now() - t0; cache.set(key, v); if (cache.size > 1200) cache.delete(cache.keys().next().value); return v;
    }
    const later = (ctx) => !!(root.Warm && ctx.canvas && ctx.canvas._lw);   // na tela do jogo, a peça que não coube no tempo deste quadro aparece alguns quadros depois (o desenho vetorial no lugar dela custava mais que tudo e travava a chegada nas cidades)
    function blit(ctx, cv, x, y) { const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(cv, rnd(x), rnd(y), cv.width * U, cv.height * U); ctx.imageSmoothingEnabled = pre; }

    /* fachada na câmera inclinada: a escala é quebrada, e sem suavizar uns pixels saem mais largos que outros. Cópia com o dobro do tamanho, desenhada suavizada: pixels iguais e borda limpa */
    const big = new Map(), BIG = 48;
    function front(ctx, cv, x, y) {
        if (!(root.Tilt && Tilt.on() && root.TiltWalls && TiltWalls.smooth()) || !ctx.canvas._lw) return blit(ctx, cv, x, y);
        let c = big.get(cv); if (c) big.delete(cv); else { c = document.createElement('canvas'); c.width = cv.width * 2; c.height = cv.height * 2; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(cv, 0, 0, c.width, c.height); if (big.size >= BIG) big.delete(big.keys().next().value); }
        big.set(cv, c); const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true; ctx.drawImage(c, x, y, cv.width * U, cv.height * U); ctx.imageSmoothingEnabled = pre;
    }

    function drawBuilding(ctx, o, t) {
        if (busy) return callOrig('drawBuilding', this, arguments);
        if (!PX.on()) return callOrig('drawBuilding', this, arguments);
        const style = (o.style && B[o.style]) ? o.style : 'cottage', d = CAT().BUILDINGS[style] || { w: 104, h: 96 };
        const ow = o.w || d.w, oh = o.h || d.h, sx = ow / d.w, sy = oh / d.h, ML = 26, MR = 26, MT = 76, MB = 14;
        if (ow * oh > 400000) return callOrig('drawBuilding', this, arguments);
        const W = (d.w + ML + MR) * sx, H = (d.h + MT + MB) * sy;
        const base = 'b|' + style + '|' + rnd(ow) + 'x' + rnd(oh) + '|' + (o.v || 0) + '|' + (o.sign || '');
        const cv = cached(base + '|' + ((o.id || 1) % 3), () => { let rec = []; const c = (PX.crisp || pixelize)(W, H, (g) => { g.translate(ML * sx, MT * sy); g.scale(sx, sy); rec = Art.recBuild(() => B[style](g, 0, Object.assign({}, o, { x: 0, y: 0 }))); }); if (PX.crisp) rec.forEach((r) => { const m = r.m, k = 1 / PX.crisp.SS; r.m = { a: m.a * k, b: m.b * k, c: m.c * k, d: m.d * k, e: m.e * k, f: m.f * k }; }); c._rec = rec; return c; });
        if (!cv) { if (!later(ctx)) callOrig('drawBuilding', this, arguments); return; }
        ctx.fillStyle = 'rgba(0,0,0,0.24)'; ctx.beginPath(); ctx.ellipse(o.x + ow / 2 + 6, o.y + oh - 2, ow * 0.5, Math.max(6, oh * 0.06), 0, 0, TAU); ctx.fill();
        const X = rnd(o.x - ML * sx), Y = rnd(o.y - MT * sy); front(ctx, cv, X, Y);
        const seed = (typeof o.id === 'number' ? o.id : 1) % 97;
        cv._rec.forEach((r, i) => {   // o que se mexe na casa, por cima do desenho parado
            if (r.k === 'win') windowLight(ctx, X, Y, r, t, seed);
            else if (r.k === 'smoke') smoke(ctx, X + (r.m.a * r.a[0] + r.m.e) * U, Y + (r.m.d * r.a[1] + r.m.f) * U, t, seed + i);
            else if (r.k === 'live') movingPart(ctx, X, Y, r, base + '|' + i, t + seed * 0.37);
        });
        if (style === 'smithy') forgeFire(ctx, o.x + 35 * sx, o.y + 105 * sy, t, sx);
    }
    /* luz da janela: a chama lá dentro clareia e esmaece devagar, com um halo quente em volta */
    let _halo = null;
    function halo() { if (_halo) return _halo; const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 1, 16, 16, 16); r.addColorStop(0, 'rgba(255,196,96,1)'); r.addColorStop(1, 'rgba(255,170,70,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return (_halo = c); }
    function windowLight(ctx, X, Y, r, t, seed) {
        const m = r.m, a = r.a, x = X + rnd(m.a * a[0] + m.e) * U, y = Y + rnd(m.d * a[1] + m.f) * U, w = Math.max(1, rnd(m.a * a[2])) * U, h = Math.max(1, rnd(m.d * a[3])) * U, k = Art.winLevel(a[0], a[1], t, seed);
        ctx.fillStyle = 'rgba(48,20,16,' + (0.46 * (1 - k)).toFixed(2) + ')'; ctx.fillRect(x, y, w, h);
        const R = Math.max(w, h) * 1.25, pa = ctx.globalAlpha; ctx.globalAlpha = pa * 0.34 * k; ctx.drawImage(halo(), x + w / 2 - R, y + h / 2 - R, R * 2, R * 2); ctx.globalAlpha = pa;
    }
    /* parte móvel (bandeira, placa pendurada, sino, pás do moinho): poucos quadros em pixel art, guardados no cache */
    const lastPart = new Map();
    function movingPart(ctx, X, Y, r, key, t) {
        const m = r.m, b = r.box, n = r.fr, f = ((Math.floor(t / r.per * n) % n) + n) % n, px = Math.floor(m.a * b[0] + m.e), py = Math.floor(m.d * b[1] + m.f);
        let cv = cached(key + '|' + f, () => (PX.crisp || pixelize)((m.a * b[2] + 2) * U, (m.d * b[3] + 2) * U, (g) => { g.scale(U, U); g.translate(m.e - px, m.f - py); g.scale(m.a, m.d); const a = r.a.slice(); a[r.ti] = f / n * r.per; r.f(g, ...a); }));
        if (cv) { lastPart.set(key, cv); if (lastPart.size > 400) lastPart.delete(lastPart.keys().next().value); } else cv = lastPart.get(key);
        if (cv) blit(ctx, cv, X + px * U, Y + py * U);
    }
    function forgeFire(ctx, cx, by, t, k) {   // fogo da forja da ferraria, ao vivo e em pixel (é a fornalha do kit)
        const W = root.PX && PX.World; if (!W || !W.flames) return;
        const g = ctx.createRadialGradient(cx, by - 8 * k, 0, cx, by - 8 * k, 34 * k); g.addColorStop(0, 'rgba(255,130,50,' + (0.42 + Math.sin(t * 9) * 0.06).toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,130,50,0)');
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(cx - 34 * k, by - 42 * k, 68 * k, 68 * k); ctx.restore();
        W.flames(ctx, Math.round(cx / U) * U, Math.round(by / U) * U, t, U, Math.max(2, Math.round(3 * k)), Math.round(6 * k));
        for (let i = 0; i < 3; i++) { const p = (t * 0.9 + i / 3) % 1; ctx.fillStyle = 'rgba(255,210,90,' + (1 - p).toFixed(2) + ')'; ctx.fillRect(Math.round((cx + Math.sin(t * 3 + i * 4) * 6 * k) / U) * U, Math.round((by - 10 * k - p * 26 * k) / U) * U, U, U); }
    }
    function smoke(ctx, x, y, t, seed) {   // fumaça em pixel: rolinhos que saem da chaminé, sobem com o vento, crescem e somem
        const n = 6, ga = ctx.globalAlpha;
        for (let k = 0; k < n; k++) {
            const p = ((t * 0.17 + k / n + (seed % 97) * 0.137) % 1 + 1) % 1, a = Math.min(1, p * 6) * (1 - p) * 0.72; if (a <= 0.03) continue;
            const r = rnd(2 + p * 4) * 2, cx = rnd((x + Math.sin(p * 5 + seed + k) * (2 + p * 6) + p * 16) / 2) * 2, cy = rnd((y - 3 - p * 50) / 2) * 2;
            ctx.globalAlpha = a * ga; ctx.fillStyle = '#c3c8d2'; ctx.fillRect(cx - r, cy - r + 2, r * 2, r * 2 - 4); ctx.fillRect(cx - r + 2, cy - r, r * 2 - 4, r * 2);
            ctx.fillStyle = '#f2f4f8'; ctx.fillRect(cx - r + 2, cy - r + 2, r, r);
        }
        ctx.globalAlpha = ga;
    }
    function drawDecor(ctx, o, t) {
        if (busy) return callOrig('drawDecor', this, arguments);
        if (!PX.on()) return callOrig('drawDecor', this, arguments);
        const d = CAT().DECOR[o.kind]; if (!d) return callOrig('drawDecor', this, arguments);
        if (d.frame) { const fr = d.frame(o); if (fr) o = Object.assign({}, o, { tone: fr }); }   // peça com estado (porta aberta/fechada): cada estado é um desenho guardado
        if (o.kind === 'statue' && PX.Decor) { const v = PX.Decor.look(o); if (v !== o.v) o = Object.assign({}, o, { v }); }   // qual herói (pixeldecor.js)
        const ow = o.w || d.w, oh = o.h || d.h, ML = 14 * ow / d.w, MT = 26 * oh / d.h, W = ow + 28 * ow / d.w, H = oh + 34 * oh / d.h;
        if (ow * oh > 200000) return callOrig('drawDecor', this, arguments);
        // anima? (fogueira, chafariz, bandeira, lírios na água…): continua no desenho ao vivo, mas pixelizado a cada poucos quadros
        const live = LIVE[o.kind];
        const tk = live ? Math.floor((t + (live.ph ? (o.x || 0) * 0.013 : 0)) / live.per * live.n) % live.n : 0;
        const n = Number(o.id), vr = (isFinite(n) ? Math.abs(Math.floor(n)) : 0) % (o.kind === 'flowers' ? 12 : 3) + 1;   // o desenho sai do mesmo número da chave: a cor da flor não depende mais de qual foi desenhada primeiro
        const fo = Object.assign({}, o, { _px: 1, id: vr }), dk = 'd|' + o.kind + '|' + rnd(ow) + 'x' + rnd(oh) + '|' + (o.v || 0) + '|' + vr + '|' + (o.tone || '');
        const cv = cached(dk + '|' + tk, () => {
            const N = PX.Decor; if (N && N.has(o.kind)) return N.make(o.kind, ow, oh, d, fo, tk, W, H, ML, MT);   // móveis e enfeites pintados direto na grade (pixeldecor.js)
            const c = (PX.crisp || pixelize)(W, H, (g) => { g.translate(ML - o.x, MT - o.y); callOrig('drawDecor', null, [g, fo, live ? tk / live.n * live.per : 0]); }, o.kind === 'castle_wall' || o.kind === 'castle_top'); return N ? N.ground(c, o.kind, d, ow, oh, ML, MT) : c;
        });
        if (!cv) { const old = live && lastPart.get(dk); if (old) blit(ctx, old, o.x - ML, o.y - MT); else if (!later(ctx)) callOrig('drawDecor', this, arguments); return; }
        if (live) lastPart.set(dk, cv);
        blit(ctx, cv, o.x - ML, o.y - MT);
    }
    // per = ciclo em segundos, n = quadros por ciclo, ph = cada um começa num ponto diferente do ciclo
    const LIVE = { campfire: { per: 1, n: 6 }, fountain: { per: 1, n: 8 }, banner: { per: Math.PI, n: 14, ph: 1 }, lamp: { per: 1, n: 6 }, torch: { per: 1, n: 6 }, lily: { per: 1, n: 6 } };
    PX.liveDecor = (kind, per, n) => { LIVE[kind] = { per, n, ph: 1 }; };   // decoração animada de outros módulos (townart.js)
    (root._townLive || []).forEach((a) => PX.liveDecor(a[0], a[1], a[2]));
    if (PX.Decor) Object.keys(PX.Decor.LIVE).forEach((k) => PX.liveDecor(k, ...PX.Decor.LIVE[k]));   // fogo e brilho das entradas e da lava (pixelscene.js)

    // outros módulos (edges.js, maps2.js) embrulham o drawDecor depois que o jogo carrega: o pixel fica sempre por fora, pegando todos eles
    drawBuilding._px = drawDecor._px = true;
    function ensure() {
        if (!Art.drawDecor._px) { chain.drawDecor.push(Art.drawDecor); Art.drawDecor = drawDecor; }
        if (!Art.drawBuilding._px) { chain.drawBuilding.push(Art.drawBuilding); Art.drawBuilding = drawBuilding; }
    }
    Object.assign(Art, { drawBuilding, drawDecor });

    /* ---------- pets e montarias (petart.js): mesmo desenho e animação, convertidos em pixel a cada pose ---------- */
    const pcache = new Map();
    function pget(key, make) { let v = pcache.get(key); if (v) { pcache.delete(key); pcache.set(key, v); return v; } v = make(); pcache.set(key, v); if (pcache.size > 700) pcache.delete(pcache.keys().next().value); return v; }
    function frontOf(back, full) {   // pixels que mudaram depois do cavaleiro
        const w = full.width, h = full.height, a = back.getContext('2d').getImageData(0, 0, w, h).data, fg = full.getContext('2d'), im = fg.getImageData(0, 0, w, h), b = im.data; let any = false;
        for (let i = 0; i < b.length; i += 4) { if (b[i + 3] && (b[i] !== a[i] || b[i + 1] !== a[i + 1] || b[i + 2] !== a[i + 2] || b[i + 3] !== a[i + 3])) any = true; else b[i + 3] = 0; }
        if (!any) return null; const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(im, 0, 0); return c;
    }
    function wrapPets() {
        const PA = root.PetArt; if (!PA || PA._px) return; PA._px = true;
        const o0 = { pet: PA.pet, mount: PA.mount, petMount: PA.petMount, portrait: PA.portrait };
        /* quadros em laço: andando/correndo, a pose sai da passada (NG quadros por ciclo, pela distância); parado, de uma respiração de TAU segundos (NI quadros).
           Quem voa segue a batida da asa (o.wp, contínuo): 12 quadros por batida em movimento, FL batidas por laço parado. */
        const TAU = Math.PI * 2, NG = 12, NI = 48, FL = { coruja: 3, fenix: 3, fada: 5, dragao_fogo: 3, dragao_gelo: 3 }, mod = (a, n) => ((a % n) + n) % n;
        const pose = (id, o) => {
            const mv = o.mv > 0.3, run = mv && !!o.run, fl = FL[id] && !o.sleep, n = fl ? (mv ? 12 : 12 * FL[id]) : mv ? NG : NI;
            const f = fl ? mod(Math.floor((o.wp == null ? (o.t || 0) * 1.6 : o.wp) * 12), n) : mv ? mod(Math.floor((o.ph || 0) / TAU * NG), NG) : mod(Math.floor((o.t || 0) / TAU * NI), NI), a = (f + 0.5) / n * TAU;
            return { k: [o.view || 'side', o.flip < 0 ? -1 : 1, (o.scale || 1).toFixed(2), mv ? (run ? 'r' : 'w') : o.sleep ? 's' : 'i', f, o.stage | 0].join('|'), o: Object.assign({}, o, { t: a, ph: mv ? a : 0, mv: mv ? 1 : 0, run, u: fl ? (f % 12) / 12 : 0.3, loop: true }) };
        };
        PA.pet = function (ctx, id, x, y, o) {
            if (!PX.on()) return o0.pet.apply(this, arguments);
            o = o || {}; const sc = o.scale || 1, W = 130 * sc, H = 120 * sc, fx = W / 2, fy = H - 12 * sc; let r = 0; const q = pose(id, o);
            const cv = pget('p|' + id + '|' + q.k, () => pixelize(W, H, (g) => { r = o0.pet(g, id, fx, fy, q.o); }));
            blit(ctx, cv, x - fx, y - fy); return r;
        };
        const mountLike = (fn) => function (ctx, id, x, y, o, rider) {
            if (!PX.on()) return fn.apply(this, arguments);
            o = o || {}; const sc = o.scale || 1, W = 260 * sc, H = 240 * sc, fx = W / 2, fy = H - 30 * sc; let seat = null, ret;
            const q = pose(id, o), key = (fn === o0.mount ? 'm|' : 'pm|') + id + '|' + q.k;
            // duas camadas: o que a montaria desenha ANTES do cavaleiro (atrás dele) e o que desenha DEPOIS (na frente: cabeça e pescoço quando ela vem para a tela)
            let cv = pcache.get(key);
            if (!cv) {
                let snap = null;   // foto da tela no instante em que a montaria chama o cavaleiro
                const full = pixelize(W, H, (g) => { ret = fn(g, id, fx, fy, q.o, (s) => { seat = { x: s.x - fx, y: s.y - fy }; if (!snap) { snap = document.createElement('canvas'); snap.width = g.canvas.width; snap.height = g.canvas.height; snap.getContext('2d').drawImage(g.canvas, 0, 0); } }); });
                const back = snap ? pixelize(W, H, (g) => { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(snap, 0, 0); }) : full;
                cv = back; cv._front = seat ? frontOf(back, full) : null; cv._seat = seat; if (!seat) { cv = full; cv._seat = null; }
                pget(key, () => cv);
            }
            blit(ctx, cv, x - fx, y - fy);
            const st = cv._seat ? { x: x + cv._seat.x, y: y + cv._seat.y } : { x, y: y - 24 };
            if (rider) rider(st);
            if (cv._front) blit(ctx, cv._front, x - fx, y - fy);
            return st;
        };
        const ground = mountLike(o0.mount); PA.mount = function (ctx, id, x, y, o, rider) { return PX.on() && id === 'dragao' && PX.Drake ? PX.Drake.mount(ctx, x, y, o || {}, rider) : ground.apply(this, arguments); }; PA.petMount = mountLike(o0.petMount);
        PA.portrait = function (id, kind, size, stage) {
            const c0 = o0.portrait.apply(this, arguments); if (!PX.on()) return c0; if (id === 'dragao' && PX.Drake) return PX.Drake.portrait(c0.width, stage);
            const k = 'pt|' + id + '|' + kind + '|' + size + '|' + (stage | 0); let v = pcache.get(k); if (v) return v;
            const S = c0.width, sm = pixelize(S, S, (g) => g.drawImage(c0, 0, 0)), out = document.createElement('canvas'); out.width = out.height = S;
            const og = out.getContext('2d'); og.imageSmoothingEnabled = false; og.drawImage(sm, 0, 0, sm.width * U, sm.height * U); pcache.set(k, out); return out;
        };
    }
    wrapPets(); setTimeout(wrapPets, 500);
    setInterval(ensure, 1500);
})(typeof window !== 'undefined' ? window : globalThis);
