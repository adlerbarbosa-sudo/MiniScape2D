/* ============================================================
   MiniScape 2D - CHÃO MONTADO FORA DO JOGO (Web Worker)
   Montar um bloco de 512 px do chão (manchas, bordas, pixel art) leva dezenas de milissegundos no PC e centenas no celular.
   Feito dentro do quadro, a tela congelava a cada bloco novo que aparecia andando. Aqui os mesmos arquivos de desenho
   (artworld, castleart, biomes, terrain, pixelground) rodam em segundo plano e devolvem o bloco pronto, igual ao de antes.
   Este arquivo tem as duas pontas: na página é o pedido (window.GroundWork); no worker é quem desenha.
   Sem Worker/OffscreenCanvas (navegador antigo), ou se algo falhar, artworld.js monta na hora, como antes.
   ============================================================ */
(function (root) {
    'use strict';
    /* arquivos que o worker precisa, na ordem do index.html */
    const FILES = ['catalog.js', 'art.js', 'env.js', 'artworld.js', 'castleart.js', 'biomes.js', 'terrain.js', 'pixel.js', 'pixelground.js'];

    if (typeof document === 'undefined') {   // ---------- dentro do worker ----------
        const noop = () => { };
        root.window = root;
        root.localStorage = { getItem: () => null, setItem: noop, removeItem: noop };
        root.setInterval = () => 0;   // os relógios desses arquivos são da interface: aqui não servem
        const mk = () => { const c = new OffscreenCanvas(1, 1), gc = c.getContext; c.getContext = function (k, o) { return gc.call(this, k, Object.assign({ willReadFrequently: true }, o)); }; return c; };   // desenho na CPU: não disputa a placa de vídeo com o jogo
        root.document = { createElement: (t) => (t === 'canvas' ? mk() : { style: {}, appendChild: noop, addEventListener: noop }), getElementById: () => null, querySelector: () => null, addEventListener: noop, readyState: 'complete', head: { appendChild: noop } };
        root.gameMaps = {}; const jobs = {};
        root.onmessage = (ev) => {
            const d = ev.data;
            try {
                if (d.t === 'init') { importScripts(...d.src); if (!root.Art || !Art.buildTile || !Art.terrainTile || !root.Biomes || !root.PX || !PX.Ground) throw new Error('faltou arquivo'); root.postMessage({ t: 'ready' }); }
                else if (d.t === 'map') { root.gameMaps = d.all; PX.on = () => d.px; const m = Object.assign(d.all[d.id] || {}, d.map); d.all[d.id] = m; m.entities = d.paints; jobs[d.gen] = m; (d.drop || []).forEach((g) => { delete jobs[g]; }); root.currentMap = d.id; Art.paintAdjacency(m.entities); jobs[d.gen]._all = d.all; }
                else if (d.t === 'tile') { const m = jobs[d.gen]; if (!m) { root.postMessage({ t: 'tile', gen: d.gen, tx: d.tx, ty: d.ty }); return; } root.gameMaps = m._all; const c = Art.buildTile(m, d.tx, d.ty), im = c.transferToImageBitmap(); root.postMessage({ t: 'tile', gen: d.gen, tx: d.tx, ty: d.ty, im }, [im]); }
            } catch (e) { root.postMessage({ t: 'err', gen: d.gen, tx: d.tx, ty: d.ty, msg: String((e && e.stack) || e) }); }
        };
        return;
    }

    // ---------- na página ----------
    const me = document.currentScript && document.currentScript.src; let W = [], dead = false, onTile = null, gen = 0; const live = [];
    function kill(why) { if (dead) return; dead = true; console.warn('[chão] sem segundo plano, montando na hora:', why); W.forEach((w) => w.terminate()); W = []; }
    function start() {
        if (!me || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || location.protocol === 'file:') { dead = true; return; }
        const src = FILES.map((f) => { const s = [...document.scripts].find((q) => q.src && new URL(q.src).pathname.endsWith('/' + f)); return s ? s.src : new URL(f, me).href; });
        const hc = navigator.hardwareConcurrency || 2, n = hc >= 8 ? 3 : hc >= 4 ? 2 : 1;
        try {
            for (let i = 0; i < n; i++) {
                const w = new Worker(me); w.ok = false; w.busy = 0; W.push(w);
                w.onerror = (e) => { kill(e.message || 'erro'); };
                w.onmessage = (ev) => {
                    const d = ev.data; if (d.t === 'ready') { w.ok = true; return; }
                    if (d.t === 'err') { kill(d.msg); return; }
                    w.busy--; if (onTile) onTile(d.gen, d.tx, d.ty, d.im || null);
                };
                w.postMessage({ t: 'init', src });
            }
        } catch (e) { kill(e.message); }
    }
    /* o mapa vai sem os objetos: só as pinturas, e dos vizinhos só o que a transição de biomas olha (cor, tamanho, saídas) */
    const bare = (m) => { const r = {}; for (const k in m) { const v = m[k]; if (k !== 'entities' && (v === null || typeof v !== 'object' || k === 'edges')) r[k] = v; } return r; };
    const GW = {
        get on() { return !dead && W.length > 0 && W.every((w) => w.ok); },
        /* novo desenho de mapa (entrou nele, ou a pintura mudou): devolve o número que identifica os blocos dele */
        map(m, id) {
            const all = {}; const G = typeof gameMaps !== 'undefined' ? gameMaps : {}; for (const k in G) if (G[k]) all[k] = JSON.parse(JSON.stringify(bare(G[k])));
            const paints = []; for (const o of m.entities || []) if (o && o.type === 'paint') paints.push({ id: o.id, type: 'paint', x: o.x, y: o.y, w: o.w, h: o.h, color: o.color });
            live.push(++gen); const drop = live.splice(0, Math.max(0, live.length - 12));
            const msg = { t: 'map', gen, id, map: JSON.parse(JSON.stringify(bare(m))), all, paints, px: !!(root.PX && PX.on && PX.on()), drop }; W.forEach((w) => w.postMessage(msg)); return gen;
        },
        free() { return W.some((w) => w.busy < 2); },
        idle() { return W.some((w) => !w.busy); },
        tile(g, tx, ty) { let b = W[0]; W.forEach((w) => { if (w.busy < b.busy) b = w; }); b.busy++; b.postMessage({ t: 'tile', gen: g, tx, ty }); },
        set onTile(f) { onTile = f; }, _kill: kill
    };
    root.GroundWork = GW; start();
})(typeof window !== 'undefined' ? window : self);
