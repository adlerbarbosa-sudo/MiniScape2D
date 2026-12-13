/* ============================================================
   MiniScape 2D - PIXEL ART das construções e da decoração.
   Usa o MESMO desenho de cada prédio/decoração do jogo (casas, ferraria, igreja,
   barracas da feira, poço, cercas, muros, bandeiras, cenário novo dos mapas…) e o
   converte em pixel art: 1 pixel da arte = 2 unidades do mundo, cores reduzidas,
   sem meio-tom transparente e com contorno escuro. Assim tudo que existe (e tudo que
   o editor criar no futuro) ganha o mesmo estilo, sem mudar tamanho, posição,
   área de clique nem o modo construção do dev.
   Fumaça de chaminé e bandeiras continuam animadas por cima (desenho ao vivo).
   ============================================================ */
(function (root) {
    'use strict';
    const Art = root.Art, PX = root.PX; if (!Art || !PX) return;
    const U = 2, TAU = Math.PI * 2, rnd = Math.round;
    const CAT = () => root.CATALOG || { BUILDINGS: {}, DECOR: {} };
    const orig = { drawBuilding: Art.drawBuilding, drawDecor: Art.drawDecor }, base = { drawBuilding: Art.drawBuilding, drawDecor: Art.drawDecor };
    let busy = 0;   // quando um embrulho de fora (edges/maps2) chama de volta o pixel, cai direto no desenho base (sem laço)
    const callOrig = (k, self, args) => { busy++; try { return orig[k].apply(self, args); } finally { busy--; } };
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

    const cache = new Map(); let built = 0, frame = -1;
    function cached(key, make) {
        let v = cache.get(key); if (v) { cache.delete(key); cache.set(key, v); return v; }
        const f = Math.floor(performance.now() / 16); if (f !== frame) { frame = f; built = 0; }
        if (built >= 4) return null; built++;   // no máximo 4 sprites novos por quadro (sem engasgo ao entrar num mapa)
        v = make(); cache.set(key, v); if (cache.size > 400) cache.delete(cache.keys().next().value); return v;
    }
    function blit(ctx, cv, x, y) { const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(cv, rnd(x), rnd(y), cv.width * U, cv.height * U); ctx.imageSmoothingEnabled = pre; }

    function drawBuilding(ctx, o, t) {
        if (busy) return base.drawBuilding.apply(this, arguments);
        if (!PX.on()) return callOrig('drawBuilding', this, arguments);
        const style = (o.style && B[o.style]) ? o.style : 'cottage', d = CAT().BUILDINGS[style] || { w: 104, h: 96 };
        const ow = o.w || d.w, oh = o.h || d.h, sx = ow / d.w, sy = oh / d.h, ML = 26, MR = 26, MT = 76, MB = 14;
        if (ow * oh > 400000) return callOrig('drawBuilding', this, arguments);
        const W = (d.w + ML + MR) * sx, H = (d.h + MT + MB) * sy;
        const cv = cached('b|' + style + '|' + rnd(ow) + 'x' + rnd(oh) + '|' + ((o.id || 1) % 3), () => pixelize(W, H, (g) => { g.translate(ML * sx, MT * sy); g.scale(sx, sy); B[style](g, 0, Object.assign({}, o, { x: 0, y: 0 })); }));
        if (!cv) return callOrig('drawBuilding', this, arguments);
        ctx.fillStyle = 'rgba(0,0,0,0.24)'; ctx.beginPath(); ctx.ellipse(o.x + ow / 2 + 6, o.y + oh - 2, ow * 0.5, Math.max(6, oh * 0.06), 0, 0, TAU); ctx.fill();
        blit(ctx, cv, o.x - ML * sx, o.y - MT * sy);
        if (cv._smoke) smoke(ctx, o.x - ML * sx + cv._smoke.x * U, o.y - MT * sy + cv._smoke.y * U, t, o.id || 1);
    }
    function smoke(ctx, x, y, t, seed) {   // fumaça em pixel: quadradinhos que sobem, crescem e somem
        for (let i = 0; i < 5; i++) {
            const p = ((t * 0.35 + i / 5 + (seed % 7) * 0.13) % 1), r = Math.round(2 + p * 4) * U / 2 * 2, a = (0.55 * (1 - p)).toFixed(2);
            ctx.fillStyle = 'rgba(214,214,220,' + a + ')'; ctx.fillRect(rnd((x + Math.sin(t * 0.9 + i * 2.1) * 5 * p - r / 2) / U) * U, rnd((y - p * 46 - r) / U) * U, r, r);
        }
    }
    function drawDecor(ctx, o, t) {
        if (busy) return base.drawDecor.apply(this, arguments);
        if (!PX.on()) return callOrig('drawDecor', this, arguments);
        const d = CAT().DECOR[o.kind]; if (!d) return callOrig('drawDecor', this, arguments);
        const ow = o.w || d.w, oh = o.h || d.h, ML = 14 * ow / d.w, MT = 26 * oh / d.h, W = ow + 28 * ow / d.w, H = oh + 34 * oh / d.h;
        if (ow * oh > 200000) return callOrig('drawDecor', this, arguments);
        // anima? (fogueira, chafariz, bandeira, lírios na água…): continua no desenho ao vivo, mas pixelizado a cada poucos quadros
        const live = LIVE[o.kind];
        const tk = live ? Math.floor(t * 6) % 6 : 0;
        const cv = cached('d|' + o.kind + '|' + rnd(ow) + 'x' + rnd(oh) + '|' + ((o.id || 1) % 3) + '|' + tk, () => pixelize(W, H, (g) => { g.translate(ML - o.x, MT - o.y); callOrig('drawDecor', null, [g, Object.assign({}, o, { _px: 1 }), live ? tk / 6 : 0]); }));
        if (!cv) return callOrig('drawDecor', this, arguments);
        blit(ctx, cv, o.x - ML, o.y - MT);
    }
    const LIVE = { campfire: 1, fountain: 1, banner: 1, lamp: 1, torch: 1, lily: 1 };

    // outros módulos (edges.js, maps2.js) embrulham o drawDecor depois que o jogo carrega: o pixel fica sempre por fora, pegando todos eles
    drawBuilding._px = drawDecor._px = true;
    function ensure() {
        if (!Art.drawDecor._px) { orig.drawDecor = Art.drawDecor; Art.drawDecor = drawDecor; }
        if (!Art.drawBuilding._px) { orig.drawBuilding = Art.drawBuilding; Art.drawBuilding = drawBuilding; }
    }
    Object.assign(Art, { drawBuilding, drawDecor });

    /* ---------- pets e montarias (petart.js): mesmo desenho e animação, convertidos em pixel a cada pose ---------- */
    const pcache = new Map();
    function pget(key, make) { let v = pcache.get(key); if (v) { pcache.delete(key); pcache.set(key, v); return v; } v = make(); pcache.set(key, v); if (pcache.size > 700) pcache.delete(pcache.keys().next().value); return v; }
    function wrapPets() {
        const PA = root.PetArt; if (!PA || PA._px) return; PA._px = true;
        const o0 = { pet: PA.pet, mount: PA.mount, petMount: PA.petMount, portrait: PA.portrait };
        const qk = (o) => [o.view || 'side', o.flip < 0 ? -1 : 1, (o.scale || 1).toFixed(2), o.mv > 0.3 ? (Math.floor((o.ph || 0) * 4 / Math.PI) & 7) : 'i', Math.floor((o.t || 0) * 5) % 10, o.sleep ? 1 : 0, o.stage | 0].join('|');
        const q = (o) => Object.assign({}, o, { t: Math.floor((o.t || 0) * 5) / 5, ph: o.mv > 0.3 ? (Math.floor((o.ph || 0) * 4 / Math.PI) + 0.5) * Math.PI / 4 : (o.ph || 0) });
        PA.pet = function (ctx, id, x, y, o) {
            if (!PX.on()) return o0.pet.apply(this, arguments);
            o = o || {}; const sc = o.scale || 1, W = 130 * sc, H = 120 * sc, fx = W / 2, fy = H - 12 * sc; let r = 0;
            const cv = pget('p|' + id + '|' + qk(o), () => pixelize(W, H, (g) => { r = o0.pet(g, id, fx, fy, q(o)); }));
            blit(ctx, cv, x - fx, y - fy); return r;
        };
        const mountLike = (fn) => function (ctx, id, x, y, o, rider) {
            if (!PX.on()) return fn.apply(this, arguments);
            o = o || {}; const sc = o.scale || 1, W = 260 * sc, H = 240 * sc, fx = W / 2, fy = H - 30 * sc; let seat = null, ret;
            const key = (fn === o0.mount ? 'm|' : 'pm|') + id + '|' + qk(o);
            let cv = pcache.get(key);
            if (!cv) { cv = pixelize(W, H, (g) => { ret = fn(g, id, fx, fy, q(o), (s) => { seat = { x: s.x - fx, y: s.y - fy }; }); }); cv._seat = seat; pget(key, () => cv); }
            blit(ctx, cv, x - fx, y - fy);
            const st = cv._seat ? { x: x + cv._seat.x, y: y + cv._seat.y } : { x, y: y - 24 };
            if (rider) rider(st);
            return ret === undefined ? st : ret;
        };
        PA.mount = mountLike(o0.mount); PA.petMount = mountLike(o0.petMount);
        PA.portrait = function (id, kind, size, stage) {
            const c0 = o0.portrait.apply(this, arguments); if (!PX.on()) return c0;
            const k = 'pt|' + id + '|' + kind + '|' + size + '|' + (stage | 0); let v = pcache.get(k); if (v) return v;
            const S = c0.width, sm = pixelize(S, S, (g) => g.drawImage(c0, 0, 0)), out = document.createElement('canvas'); out.width = out.height = S;
            const og = out.getContext('2d'); og.imageSmoothingEnabled = false; og.drawImage(sm, 0, 0, sm.width * U, sm.height * U); pcache.set(k, out); return out;
        };
    }
    wrapPets(); setTimeout(wrapPets, 500);
    setInterval(ensure, 1500);
})(typeof window !== 'undefined' ? window : globalThis);
