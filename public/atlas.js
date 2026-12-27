/* MiniScape 2D — folha de figuras. Cada casa, árvore, flor ou boneco pronto mora num canvas pequeno só dele, e para a placa de vídeo cada canvas é uma troca de textura:
   uma cidade fazia de 150 a 300 por quadro. Aqui as figuras que se repetem são copiadas para poucas folhas grandes, e o desenho do jogo sai da folha, com o mesmo resultado.
   Só entra figura marcada com Atlas.still(canvas): pronta, que ninguém vai mudar. Se alguém pedir o contexto dela de novo (para pintar por cima), a marca cai sozinha.
   Atlas.rect(ctx, cor, x, y, l, a) = o mesmo que pintar um retângulo, com a cor tirada da folha: água, fumaça e fogo são centenas de quadradinhos por quadro.
   Se o navegador perder a folha (placa reiniciada, aba guardada), ela é refeita: a figura original continua no lugar dela. */
(function (root) {
    'use strict';
    const MAXW = 600, SIDE = () => (root.Mobile && Mobile.on() ? 1024 : 2048), PAGES = 5, PER = 48;   // PER: figuras copiadas por quadro, no máximo
    const proto = typeof CanvasRenderingContext2D === 'undefined' ? null : CanvasRenderingContext2D.prototype;
    let paused = false, gen = 1, pages = [], cur = null, want = [], cols = new Map(), since = 0, fullT = -1e9, rest = 0, on = true; const st = { packed: 0, used: 0, resets: 0 };
    const open = HTMLCanvasElement.prototype.getContext;
    function loosen() { this._still = 0; this._at = null; delete this.getContext; return open.apply(this, arguments); }
    function still(cv) { if (cv && typeof createImageBitmap === 'function' && cv.width > 0 && cv.width <= MAXW && cv.height > 0 && cv.height <= MAXW) { cv._still = 1; cv.getContext = loosen; } return cv; }
    function clear() { gen++; want = []; cols.clear(); cur = null; for (const p of pages) { p.x = p.y = p.h = p.n = p.ok = 0; p.busy = false; try { p.g.setTransform(1, 0, 0, 1, 0, 0); p.g.clearRect(0, 0, p.c.width, p.c.height); } catch (e) { } } }
    function page() {
        const i = cur ? pages.indexOf(cur) + 1 : 0; if (pages[i]) return pages[i]; if (pages.length >= PAGES) return null;
        const c = document.createElement('canvas'); c.width = c.height = SIDE(); const p = { c, g: open.call(c, '2d'), x: 0, y: 0, h: 0, n: 0, ok: 0, t: 0, bmp: null, busy: false }; p.g.imageSmoothingEnabled = false;
        for (const k of ['contextlost', 'contextrestored']) c.addEventListener(k, clear); pages.push(p); return p;
    }
    /* o jogo desenha de uma foto da folha (ImageBitmap), que não muda mais: a folha pode crescer sem a placa copiar tudo a cada figura. n = figuras na folha, ok = figuras na foto */
    function photo(now) {
        for (const p of pages) if (p.n > p.ok && !p.busy && now - p.t > 400) {
            const n = p.n, g = gen; p.busy = true; p.t = work = now; createImageBitmap(p.c).then((b) => { if (g !== gen) return b.close(); const old = p.bmp; p.bmp = b; p.ok = n; p.busy = false; work = performance.now(); if (old) old.close(); }, () => { if (g === gen) p.busy = false; });
        }
    }
    /* sem placa de vídeo a folha atrapalha (recortar pedaço de imagem grande no processador é lento): desliga pelo nome da placa e, na dúvida, medindo:
       trechos curtos com ela e sem ela, alternados, só com quadros em que nada foi copiado. Se com a folha o quadro do meio demorar bem mais, ela sai de cena até a próxima visita */
    const TURNS = 6, EACH = 24; let checked = false, t0 = 0, work = 0, trial = null, tried = false;
    const mid = (v) => v.sort((a, b) => a - b)[v.length >> 1];
    function off() { on = paused = false; clear(); for (const p of pages) { if (p.bmp) p.bmp.close(); p.c.width = p.c.height = 0; } pages = []; }
    function end() {
        if (!on || tried) return; const now = performance.now();
        if (!trial) { if (pages.some((p) => p.ok)) trial = { at: now + 3000, turn: 0, n: 0, v: [[], []] }; return; } if (now < trial.at || now - work < 120 || document.hidden) return;
        if (trial.n++ > 3) trial.v[trial.turn & 1].push(now - t0); if (trial.n < EACH) return;   // os primeiros quadros de cada trecho não contam
        trial.n = 0; paused = !!(++trial.turn & 1); if (trial.turn < TURNS) return;
        tried = true; paused = false; const [a, b] = trial.v.map(mid); st.trial = [a, b].map((v) => Math.round(v * 100) / 100); trial = null; if (a > b * 1.5 + .4) off();
    }
    /* começo do quadro, antes de qualquer desenho: copia as figuras pedidas nos quadros anteriores, juntas, para não mexer na folha toda hora */
    function tick(now) {
        t0 = now; if (!on) return; if (!checked && want.length) { checked = true; if (root.Quality && Quality.soft && Quality.soft()) return off(); } photo(now); if (!want.length || now < rest) return; if (want.length < 8 && now - since < 300) return; const L = want.splice(0, PER); since = work = now; L.sort((a, b) => b.height - a.height);
        for (const im of L) {
            const hue = im.hue; if (!hue && (!im._still || (im._at && im._at.gen === gen))) continue; const w = im.width, h = im.height; if (!cur) cur = page(); let p = cur;
            for (; ;) {
                if (p.x + w + 2 > p.c.width) { p.x = 0; p.y += p.h; p.h = 0; } if (p.y + h + 2 <= p.c.height) break;
                p = page(); if (!p) { st.resets++; if (now - fullT < 15000) rest = now + 60000; fullT = now; clear(); return; } cur = p;   // folhas cheias: recomeça; se encher rápido demais, descansa um minuto
            }
            if (hue) { p.g.fillStyle = hue; p.g.fillRect(p.x + 1, p.y + 1, w, h); cols.set(hue, { p, n: ++p.n, x: p.x + 2, y: p.y + 2 }); } else { p.g.drawImage(im, p.x + 1, p.y + 1); im._at = { gen, p, n: ++p.n, x: p.x + 1, y: p.y + 1, w, h }; } p.x += w + 2; p.h = Math.max(p.h, h + 2); st.packed++;
        }
    }
    const mains = new Set();   // telas em que a folha vale: a do jogo e a do chão da câmera inclinada (tilt.js)
    function rect(g, hue, x, y, w, h) {
        if (on && mains.has(g)) { const q = cols.get(hue); if (q && !paused && q.n <= q.p.ok) { st.used++; proto.drawImage.call(g, q.p.bmp, q.x, q.y, 2, 2, x, y, w, h); return; } if (q === undefined && cols.size < 600 && typeof createImageBitmap === 'function') { if (!want.length) since = performance.now(); cols.set(hue, null); want.push({ hue, width: 4, height: 4 }); } }
        g.fillStyle = hue; g.fillRect(x, y, w, h);
    }
    function wrap(ctx) {
        mains.add(ctx); ctx.drawImage = function (im, a, b, c, d, e, f, g, h) {
            const r = im._at, draw = proto.drawImage;
            if (r && r.gen === gen && r.n <= r.p.ok && !paused) { const s = r.p.bmp; st.used++;
                if (c === undefined) draw.call(this, s, r.x, r.y, r.w, r.h, a, b, r.w, r.h); else if (e === undefined) draw.call(this, s, r.x, r.y, r.w, r.h, a, b, c, d);
                else draw.call(this, s, r.x + a, r.y + b, c, d, e, f, g, h); return;
            }
            if (im._still && im._q !== gen && on) { if (!want.length) since = performance.now(); im._q = gen; want.push(im); }   // primeira vez nesta folha: entra na fila
            if (c === undefined) draw.call(this, im, a, b); else if (e === undefined) draw.call(this, im, a, b, c, d); else draw.call(this, im, a, b, c, d, e, f, g, h);
        };
    }
    if (proto && typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden && pages.length) clear(); });
    /* set(v, fixo): liga ou desliga; fixo = sem conferir a placa nem medir (testes) */
    root.Atlas = { still, rect, tick, end, wrap, clear, set(v, keep) { on = !!v; checked = tried = !!keep; trial = null; paused = false; delete st.trial; st.packed = 0; clear(); }, pause(v) { paused = !!v; }, state: () => Object.assign({ on, paused, ready: pages.length > 0 && !want.length && pages.every((p) => p.ok === p.n), pages: pages.length, gen, want: want.length }, st) };
})(window);
