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
    /* peça da conversão nítida: feita em fatias, sem passar do tempo do quadro; null = ainda não ficou pronta. all: precisa sair agora (fora da tela do jogo) */
    const jobs = new Map();
    function sliced(key, W, H, draw, tile, end, all) {
        if (cache.has(key) || !PX.crisp) return cached(key, () => end(pixelize(W, H, draw)));
        if (!root.Warm) { const f = Math.floor(performance.now() / 16); if (f !== bud.frame) { bud.frame = f; bud.used = 0; } }
        let j = jobs.get(key); if (!j) { j = { it: PX.crisp.job(W, H, draw, tile), end }; jobs.set(key, j); if (jobs.size > 60) jobs.delete(jobs.keys().next().value); }
        while (all || bud.used < bud.ms) {
            const t0 = performance.now(), r = j.it.next(); if (r.done) { const v = j.end(r.value); jobs.delete(key); bud.used += performance.now() - t0; cache.set(key, v); if (cache.size > 1200) cache.delete(cache.keys().next().value); return v; }
            bud.used += performance.now() - t0;
        }
        bud.miss++; return null;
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
        let rec = [], y0 = 0; const cv = sliced(base + '|' + ((o.id || 1) % 3), W, H, (g, dy) => { y0 = dy || 0; g.translate(ML * sx, MT * sy); g.scale(sx, sy); rec = Art.recBuild(() => B[style](g, 0, Object.assign({}, o, { x: 0, y: 0 }))); }, false, (c) => {
            if (PX.crisp) rec.forEach((r) => { const m = r.m, k = 1 / PX.crisp.SS; r.m = { a: m.a * k, b: m.b * k, c: m.c * k, d: m.d * k, e: m.e * k, f: (m.f + y0) * k }; }); c._rec = rec; return c;
        }, !later(ctx));
        if (!cv) { if (!later(ctx)) callOrig('drawBuilding', this, arguments); return; }
        ctx.fillStyle = 'rgba(0,0,0,0.24)'; ctx.beginPath(); ctx.ellipse(o.x + ow / 2 + 6, o.y + oh - 2, ow * 0.5, Math.max(6, oh * 0.06), 0, 0, TAU); ctx.fill();
        const X = rnd(o.x - ML * sx), Y = rnd(o.y - MT * sy); front(ctx, cv, X, Y);
        const seed = (typeof o.id === 'number' ? o.id : 1) % 97, dk = root.Vivo ? Vivo.dark(o) : 0;   // dk: o morador apagou a luz para dormir
        cv._rec.forEach((r, i) => {   // o que se mexe na casa, por cima do desenho parado
            if (r.k === 'win') windowLight(ctx, X, Y, r, t, seed, dk);
            else if (r.k === 'smoke') smoke(ctx, X + (r.m.a * r.a[0] + r.m.e) * U, Y + (r.m.d * r.a[1] + r.m.f) * U, t, seed + i);
            else if (r.k === 'glass') glassPart(ctx, X, Y, r, base + '|' + i + (r.key ? '|' + r.key(o) : ''), t, o);
            else if (r.k === 'live') movingPart(ctx, X, Y, r, base + '|' + i, t + seed * 0.37);
        });
        if (root.GuildArt) GuildArt.hang(ctx, Object.assign({}, o, { w: ow, h: oh, style }), t);   // estandarte: o neutro do castelo da guilda ou o da guilda dona da base (guildart.js)
        if (style === 'smithy') forgeFire(ctx, o.x + 35 * sx, o.y + 105 * sy, t, sx);
    }
    /* luz da janela: a chama lá dentro clareia e esmaece devagar, com um halo quente em volta */
    let _halo = null; const dot = window.Atlas ? Atlas.rect : (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };   // retângulo com a cor tirada da folha (atlas.js)
    function halo() { if (_halo) return _halo; const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 1, 16, 16, 16); r.addColorStop(0, 'rgba(255,196,96,1)'); r.addColorStop(1, 'rgba(255,170,70,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return (_halo = root.Atlas ? Atlas.still(c) : c); }
    function windowLight(ctx, X, Y, r, t, seed, dk) {
        const m = r.m, a = r.a, x = X + rnd(m.a * a[0] + m.e) * U, y = Y + rnd(m.d * a[1] + m.f) * U, w = Math.max(1, rnd(m.a * a[2])) * U, h = Math.max(1, rnd(m.d * a[3])) * U, k = Art.winLevel(a[0], a[1], t, seed) * (1 - (dk || 0));
        dot(ctx, 'rgba(48,20,16,' + (0.46 * (1 - k) + 0.38 * (dk || 0)).toFixed(2) + ')', x, y, w, h);
        const R = Math.max(w, h) * 1.25, pa = ctx.globalAlpha; ctx.globalAlpha = pa * 0.34 * k; ctx.drawImage(halo(), x + w / 2 - R, y + h / 2 - R, R * 2, R * 2); ctx.globalAlpha = pa;
    }
    /* parte móvel (bandeira, placa pendurada, sino, pás do moinho): poucos quadros em pixel art, guardados no cache */
    const lastPart = new Map();
    function movingPart(ctx, X, Y, r, key, t) {
        const m = r.m, b = r.box, n = r.fr, f = ((Math.floor(t / r.per * n) % n) + n) % n, px = Math.floor(m.a * b[0] + m.e), py = Math.floor(m.d * b[1] + m.f);
        let cv = sliced(key + '|' + f, (m.a * b[2] + 2) * U, (m.d * b[3] + 2) * U, (g) => { g.scale(U, U); g.translate(m.e - px, m.f - py); g.scale(m.a, m.d); const a = r.a.slice(); a[r.ti] = f / n * r.per; r.f(g, ...a); }, false, (c) => c, !later(ctx));
        if (cv) { lastPart.set(key, cv); if (lastPart.size > 400) lastPart.delete(lastPart.keys().next().value); } else cv = lastPart.get(key);
        if (cv) blit(ctx, cv, X + px * U, Y + py * U);
    }
    /* vidraça de loja: fn pinta em pixels da arte e devolve false enquanto uma peça ainda não ficou pronta (fica o quadro anterior) */
    function glassPart(ctx, X, Y, r, key, t, o) {
        const m = r.m, b = r.box, n = r.fr, f = ((Math.floor(t / r.per * n) % n) + n) % n, px = rnd(m.a * b[0] + m.e), py = rnd(m.d * b[1] + m.f), w = rnd(m.a * b[2]), h = rnd(m.d * b[3]);
        let cv = cached(key + '|' + f, () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return r.f(g, w, h, f / n * r.per, o) === false ? null : root.Atlas ? Atlas.still(c) : c; });
        if (cv) lastPart.set(key, cv); else cv = lastPart.get(key); if (cv) front(ctx, cv, X + px * U, Y + py * U);
    }
    /* uma peça da decoração já em pixel, na medida w x h (unidades do mundo), com 8 px de folga em volta */
    PX.piece = (kind, w, h, t, v) => cached('p|' + kind + '|' + w + 'x' + h + '|' + (v || 0) + '|' + t, () => (PX.crisp || pixelize)(w + 32, h + 32, (g) => { g.translate(16, 16); callOrig('drawDecor', null, [g, { type: 'decor', kind, id: 1, v, x: 0, y: 0, w, h }, t]); }));
    function forgeFire(ctx, cx, by, t, k) {   // fogo da forja da ferraria, ao vivo e em pixel (é a fornalha do kit)
        const W = root.PX && PX.World; if (!W || !W.flames) return;
        const g = ctx.createRadialGradient(cx, by - 8 * k, 0, cx, by - 8 * k, 34 * k); g.addColorStop(0, 'rgba(255,130,50,' + (0.42 + Math.sin(t * 9) * 0.06).toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,130,50,0)');
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(cx - 34 * k, by - 42 * k, 68 * k, 68 * k); ctx.restore();
        W.flames(ctx, Math.round(cx / U) * U, Math.round(by / U) * U, t, U, Math.max(2, Math.round(3 * k)), Math.round(6 * k));
        for (let i = 0; i < 3; i++) { const p = (t * 0.9 + i / 3) % 1; ctx.fillStyle = 'rgba(255,210,90,' + (1 - p).toFixed(2) + ')'; ctx.fillRect(Math.round((cx + Math.sin(t * 3 + i * 4) * 6 * k) / U) * U, Math.round((by - 10 * k - p * 26 * k) / U) * U, U, U); }
    }
    /* rolinho de fumaça pronto, por tamanho e transparência (em 60 degraus) */
    const puffs = new Map();
    function puffCv(r, a) {
        const key = r * 100 + a; let c = puffs.get(key); if (c) return c; c = document.createElement('canvas'); c.width = c.height = r * 2; const g = c.getContext('2d'); g.globalAlpha = a / 60;
        g.fillStyle = '#c3c8d2'; g.fillRect(0, 2, r * 2, r * 2 - 4); g.fillRect(2, 0, r * 2 - 4, r * 2); g.fillStyle = '#f2f4f8'; g.fillRect(2, 2, r, r); puffs.set(key, root.Atlas ? Atlas.still(c) : c); return c;
    }
    function smoke(ctx, x, y, t, seed) {   // fumaça em pixel: rolinhos que saem da chaminé, sobem com o vento, crescem e somem
        const n = 6, ga = ctx.globalAlpha;
        for (let k = 0; k < n; k++) {
            const p = ((t * 0.17 + k / n + (seed % 97) * 0.137) % 1 + 1) % 1, a = Math.min(1, p * 6) * (1 - p) * 0.72; if (a <= 0.03) continue;
            const r = rnd(2 + p * 4) * 2, cx = rnd((x + Math.sin(p * 5 + seed + k) * (2 + p * 6) + p * 16) / 2) * 2, cy = rnd((y - 3 - p * 50) / 2) * 2;
            const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(puffCv(r, rnd(a * 60)), cx - r, cy - r); ctx.imageSmoothingEnabled = pre;
        }
        ctx.globalAlpha = ga;
    }
    function drawDecor(ctx, o, t) {
        if (busy) return callOrig('drawDecor', this, arguments);
        if (!PX.on()) return callOrig('drawDecor', this, arguments);
        const d = CAT().DECOR[o.kind], src = o; if (!d) return callOrig('drawDecor', this, arguments); if (d.own) return d.own(ctx, o, t);   // peça que se desenha sozinha, já em pixel (ninfaart.js)
        if (d.frame) { const fr = d.frame(o); if (fr) o = Object.assign({}, o, { tone: fr }); }   // peça com estado (porta aberta/fechada): cada estado é um desenho guardado
        if (o.kind === 'statue' && PX.Decor) { const v = PX.Decor.look(o); if (v !== o.v) o = Object.assign({}, o, { v }); }   // qual herói (pixeldecor.js)
        const eaten = o.kind === 'bush' && root.Wildlife ? Wildlife.eaten(o) : 0; if (eaten) o = Object.assign({}, o, { eaten });   // arbusto com menos frutinhas (wildlife.js)
        const ow = o.w || d.w, oh = o.h || d.h, ML = 14 * ow / d.w, MT = 26 * oh / d.h, W = ow + 28 * ow / d.w, H = oh + 34 * oh / d.h;
        if (ow * oh > 200000) return callOrig('drawDecor', this, arguments);
        // anima? (fogueira, chafariz, bandeira, lírios na água…): continua no desenho ao vivo, mas pixelizado a cada poucos quadros
        const live = LIVE[o.kind];
        const tk = live ? Math.floor((t + (live.ph ? (o.x || 0) * 0.013 : 0)) / live.per * live.n) % live.n : 0;
        const n = Number(o.id), vr = (isFinite(n) ? Math.abs(Math.floor(n)) : 0) % (o.kind === 'flowers' ? 12 : 3) + 1;   // o desenho sai do mesmo número da chave: a cor da flor não depende mais de qual foi desenhada primeiro
        const fo = Object.assign({}, o, { _px: 1, id: vr }); let dk = 'd|' + o.kind + '|' + rnd(ow) + 'x' + rnd(oh) + '|' + (o.v || 0) + '|' + vr + '|' + (o.tone || '') + (eaten ? '|e' + eaten : '');
        const so = root.Rooted ? Rooted.tone(src) : null; if (so) { fo.soil = so; dk += '|' + so.k; }   // planta puxa para a cor do chão e ganha neve (rooted.js)
        const N = PX.Decor, key = dk + '|' + tk;
        const cv = N && N.has(o.kind) ? cached(key, () => N.make(o.kind, ow, oh, d, fo, tk, W, H, ML, MT))   // móveis e enfeites pintados direto na grade (pixeldecor.js)
            : sliced(key, W, H, (g) => { g.translate(ML - o.x, MT - o.y); callOrig('drawDecor', null, [g, fo, live ? tk / live.n * live.per : 0]); }, o.kind === 'castle_wall' || o.kind === 'castle_top', (c) => (N ? N.ground(c, o.kind, d, ow, oh, ML, MT) : c), !later(ctx));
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

    /* ---------- pets e montarias: desenho em pixel próprio (pixelpet.js; o Dragão Jovem em pixeldrake.js). petart.js fica só para quando o pixel está desligado ---------- */
    function wrapPets() {
        const PA = root.PetArt; if (!PA || PA._px || !PX.Pet) return; PA._px = true;
        const o0 = { pet: PA.pet, mount: PA.mount, petMount: PA.petMount, portrait: PA.portrait };
        PA.pet = function (ctx, id, x, y, o) { return PX.on() ? PX.Pet.pet(ctx, id, x, y, o || {}) : o0.pet.apply(this, arguments); };
        PA.mount = function (ctx, id, x, y, o, rider) { if (PX.DragonMount && PX.DragonMount.has(id)) return PX.DragonMount.mount(ctx, id, x, y, o || {}, rider); return !PX.on() ? o0.mount.apply(this, arguments) : id === 'dragao' ? PX.Drake.mount(ctx, x, y, o || {}, rider) : PX.Pet.mount(ctx, 'mount', id, x, y, o || {}, rider); };
        PA.petMount = function (ctx, id, x, y, o, rider) { return PX.on() ? PX.Pet.mount(ctx, 'pet', id, x, y, o || {}, rider) : o0.petMount.apply(this, arguments); };
        PA.portrait = function (id, kind, size, lv) { if (PX.DragonMount && PX.DragonMount.has(id)) return PX.DragonMount.portrait(id, size || 48, lv); return !PX.on() ? o0.portrait.apply(this, arguments) : id === 'dragao' ? PX.Drake.portrait(size || 48, lv) : PX.Pet.portrait(id, kind, size || 48, lv); };   // lv: fase da montaria (0..3) ou nível do pet (1..10)
    }
    wrapPets(); setTimeout(wrapPets, 500);
    setInterval(ensure, 1500);
})(typeof window !== 'undefined' ? window : globalThis);
