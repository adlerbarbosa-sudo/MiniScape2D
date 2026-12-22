/* Fonte em pixel (Pixelify Sans, licença OFL em fonts/PixelifySans-OFL.txt) para todo texto desenhado no canvas quando o modo Pixel art está ligado.
   Troca só a família e ajusta o tamanho (a fonte pixel é mais miúda); itálico vira normal, que em pixel fica feio. No modo Clássico nada muda. */
(function (root) {
    'use strict';
    if (typeof CanvasRenderingContext2D === 'undefined' || typeof FontFace === 'undefined') return;
    const FAM = 'PixelifySans';
    let ready = false;
    // as fontes vêm do @font-face de ui.css (a Pixelify e, por cima, os números e letras legíveis de PixelLegivel); aqui só se garante que carregaram antes de usar no canvas
    const need = () => { try { Promise.all(['400', '700'].map((w) => document.fonts.load(w + ' 16px ' + FAM, 'a0'))).then((r) => { ready = r.every((x) => x.length > 0); }).catch(() => { }); } catch (e) { } };
    need(); window.addEventListener('load', () => { if (!ready) need(); });
    const P = CanvasRenderingContext2D.prototype, d = Object.getOwnPropertyDescriptor(P, 'font');
    if (!d || !d.set) return;
    const memo = new Map();
    function remap(v) {
        let r = memo.get(v); if (r !== undefined) return r;
        r = v; const m = /^\s*((?:(?:italic|oblique|normal|bold|bolder|lighter|small-caps|[1-9]00)\s+)*)(\d+(?:\.\d+)?)px(\s*\/\s*\S+)?\s+(.+)$/i.exec(String(v));
        if (m && m[4].indexOf(FAM) < 0) {
            const pre = m[1].replace(/\b(italic|oblique)\b/gi, '').replace(/\s+/g, ' ').trim(), px = parseFloat(m[2]);
            const sz = Math.round(px * (px <= 14 ? 1.2 : 1.12));
            r = (pre ? pre + ' ' : '') + sz + 'px ' + FAM + ', ' + m[4];
        }
        if (memo.size > 500) memo.clear(); memo.set(v, r); return r;
    }
    // câmera afastada no celular: o canvas do jogo pede letras um pouco maiores (canvas._fk, definido em resizeCanvas)
    const bigger = (v, k) => { const id = k + '|' + v; let r = memo.get(id); if (r === undefined) { r = String(v).replace(/(\d+(?:\.\d+)?)px/, (m, n) => Math.round(n * k) + 'px'); memo.set(id, r); } return r; };
    Object.defineProperty(P, 'font', {
        configurable: true, enumerable: d.enumerable, get: d.get,
        set(v) { let f = ready && root.PX && root.PX.on && root.PX.on() ? remap(v) : v; const k = this.canvas && this.canvas._fk; if (k > 1 && String(v).indexOf(FAM) < 0) f = bigger(f, k); d.set.call(this, f); }
    });
    // menus e janelas (HTML) também em pixel: classe px-ui no <html> segue o modo Pixel art (estilos em ui.css)
    function syncUi() { try { const on = !!(root.PX && root.PX.on && root.PX.on()); document.documentElement.classList.toggle('px-ui', on); } catch (e) { } }
    syncUi(); setInterval(syncUi, 1000);
    root.PXFont = { remap, ready: () => ready, syncUi };
})(typeof window !== 'undefined' ? window : globalThis);
