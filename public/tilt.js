/* ============================================================
   MiniScape 2D - CÂMERA INCLINADA (2.5D, estilo Ragnarok/LoL)
   O chão é desenhado plano num canvas à parte e projetado em perspectiva
   (faixas horizontais, como o "modo 7"); casas, árvores, personagens e
   monstros ficam EM PÉ (billboards) no ponto projetado dos pés, com a
   escala da distância. Cliques são desprojetados de volta para o chão.
   Configuração do jogador: Menu > Gráficos > Câmera (Plana / Inclinada).
   ============================================================ */
(function (root) {
    'use strict';
    const DEG = Math.PI / 180;
    let mode = 'flat'; try { const v = localStorage.getItem('ms_cam'); if (v === 'tilt' || v === 'flat') mode = v; } catch (e) { }
    const S = { th: 30 * DEG, d: 1, cx: 0, cy: 0, LW: 0, LH: 0, off: { x: 0, y: 0 }, sx: 1, sy: 1, Ytop: 0, Ybot: 0, Xh: 0, G: null, g: null };
    /* nomes e avisos: andando para cima ou para baixo, a escala de cada um muda a cada quadro, e o navegador refazia todas as letras em tamanho novo
       (andando de lado a escala não muda, e as letras guardadas servem). Aqui o tamanho anda em degraus de 2,5%, presos no ponto do texto: as letras são reaproveitadas */
    const STEP = Math.log(1.025);
    function steady(ctx) {
        if (ctx._steady) return; ctx._steady = true;
        for (const k of ['fillText', 'strokeText']) {
            const draw = ctx[k];
            ctx[k] = function (s, x, y, max) {
                const m = T.on() ? this.getTransform() : null, one = max === undefined;
                if (!m || m.b || !(m.a > 0) || !(m.d > 0)) return one ? draw.call(this, s, x, y) : draw.call(this, s, x, y, max);
                const q = Math.exp(Math.round(Math.log(m.d / S.sy) / STEP) * STEP) * S.sy / m.d;
                this.transform(q, 0, 0, q, x * (1 - q), y * (1 - q)); try { if (one) draw.call(this, s, x, y); else draw.call(this, s, x, y, max); } finally { this.setTransform(m); }
            };
        }
    }
    const T = {
        on: () => mode === 'tilt' && !(root.Fendas && root.Fendas.active && root.Fendas.active() && false),
        mode: () => mode,
        set(m) { mode = m === 'tilt' ? 'tilt' : 'flat'; try { localStorage.setItem('ms_cam', mode); } catch (e) { } },
        /* prepara o quadro: guarda câmera e devolve a área do mundo visível (para o corte por visão) */
        frame(ctx, canvas, off, LW, LH, VW) {
            steady(ctx); S.LW = LW; S.LH = LH; S.off = off; S.cx = LW / 2; S.cy = LH * 0.56; S.d = LH * 1.35; S.sx = canvas.width / LW; S.sy = canvas.height / LH;
            const c = Math.cos(S.th), s = Math.sin(S.th);
            S.Ytop = this.rowY(0); S.Ybot = this.rowY(LH);
            const ftop = S.d / (S.d - S.Ytop * s); S.Xh = (LW / 2) / ftop + 8;
            VW.x = S.cx - S.Xh - off.x; VW.w = S.Xh * 2; VW.y = S.cy + S.Ytop - off.y; VW.h = S.Ybot - S.Ytop;
            return VW;
        },
        /* a peça pode aparecer na tela? A área do mundo visível é um retângulo com a largura do fundo da cena; perto da câmera cabe bem menos, e o que sobrava dos lados
           era desenhado fora da tela. m = folga em volta dela, como na câmera plana; deep = quanto a peça vai para trás dos pés */
        sees(o, m, deep) {
            const w = o.w || 30, a = o.x - w * 0.6 - m + S.off.x - S.cx, b = o.x + w * 1.6 + m + S.off.x - S.cx, s = Math.sin(S.th); let y = o.y + (o.h || 30) + S.off.y - S.cy;
            for (let i = deep ? 2 : 1; i--; y -= deep) { const f = S.d / Math.max(S.d * 0.25, S.d - y * s); if (S.cx + b * f > 0 && S.cx + a * f < S.LW) return true; } return false;
        },
        rowY(sy) { const v = sy - S.cy, c = Math.cos(S.th), s = Math.sin(S.th); return v * S.d / (S.d * c + v * s); },
        /* trava da câmera na borda do mapa: devolve o deslocamento {x, y} para o jogador em (px, py). A perspectiva mostra mais em cima e menos embaixo que a
           câmera plana: a borda de cima para a um décimo da tela (cabe o personagem em pé com o nome), a de baixo sobra um pouco, e nos lados a câmera só
           cede o que falta para o jogador não sair da tela (perto da borda de baixo ele sumia no canto) */
        lock(px, py, W, H, CW, CH, view) {   // view: há o que mostrar além da borda (scenery.js); sem isso (castelo, masmorra) nada sobra embaixo nem nos lados
            const cx = CW / 2, cy = CH * 0.56, d = CH * 1.35, s = Math.sin(S.th), c = Math.cos(S.th), row = (sy) => { const v = sy - cy; return v * d / (d * c + v * s); }, fit = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
            const y = fit(CH / 2 - py, cy + row(CH * (view ? 0.955 : 1.01)) - H, cy + row(Math.max(78, CH * 0.1)));
            const x = W <= CW ? (CW - W) / 2 : fit(cx - px, CW - W, 0); if (!view) return { x, y };
            const f = d / (d - (py + 8 + y - cy) * s), r = (cx - 44) / f; return { x: fit(x, cx - r - px, cx + r - px), y };
        },
        /* mundo -> tela (CSS px) */
        proj(wx, wy) {
            const X = wx + S.off.x - S.cx, Y = wy + S.off.y - S.cy, s = Math.sin(S.th), c = Math.cos(S.th);
            const f = S.d / (S.d - Y * s); return { x: S.cx + X * f, y: S.cy + Y * c * f, f };
        },
        /* tela (CSS px, já sem o deslocamento da câmera) -> mundo */
        unproj(sx, sy) {
            const Y = this.rowY(sy), f = S.d / (S.d - Y * Math.sin(S.th)), X = (sx - S.cx) / f;
            return { x: X + S.cx - S.off.x, y: Y + S.cy - S.off.y };
        },
        /* chão: draw(g) desenha o chão em coordenadas do mundo; aqui vira perspectiva */
        ground(ctx, draw) {
            const w = Math.ceil(S.Xh * 2), h = Math.ceil(S.Ybot - S.Ytop) + 5;
            if (!S.G || S.G.width !== w || S.G.height !== h) { if (!S.G) { S.G = document.createElement('canvas'); S.G.width = w; S.G.height = h; S.g = S.G.getContext('2d', { alpha: false }); if (root.Atlas) Atlas.wrap(S.g); } else { S.G.width = w; S.G.height = h; } }
            const g = S.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
            /* o chão entra em pixel inteiro (nítido e leve) e a fração do passo vai para o recorte das faixas: com fração nos dois, cada pixel do chão
               era misturado duas vezes e a textura cintilava ao andar */
            const ox = S.Xh - S.cx + S.off.x, oy = -S.Ytop - S.cy + S.off.y, ix = Math.ceil(ox), iy = Math.ceil(oy), dx = ix - ox, dy = iy - oy;
            g.setTransform(1, 0, 0, 1, ix, iy);
            try { draw(g); } catch (e) { console.error('[tilt] chão', e); }
            const c = Math.cos(S.th), s = Math.sin(S.th), step = root.Quality ? [4, 3, 2][root.Quality.level] : 2;   // faixas mais altas nos gráficos Médio e Baixo: menos desenhos por quadro
            ctx.save(); ctx.setTransform(S.sx, 0, 0, S.sy, 0, 0); ctx.imageSmoothingEnabled = true;
            for (let sy = 0; sy < S.LH; sy += step) {
                const Y = this.rowY(sy + step / 2), f = S.d / (S.d - Y * s);
                const srow = Y - S.Ytop, sw = S.LW / f, sx = S.Xh - S.cx / f, sh = Math.max(1, step / (c * f));
                if (srow < 0 || srow >= h) continue;
                ctx.drawImage(S.G, sx + dx, srow + dy - sh / 2, sw, sh * (step + 0.6) / step, 0, sy, S.LW, step + 0.6);   // a sobra de 0,6 (sem fresta entre faixas) leva o chão dela junto: sem isso cada faixa saía esticada e o chão andava aos degraus na vertical
            }
            ctx.restore();
        },
        /* põe o ctx para desenhar algo EM PÉ cujos pés estão na linha y do mundo */
        at(ctx, footY) {
            const p = this.proj(S.cx - S.off.x, footY), f = p.f;
            ctx.setTransform(S.sx * f, 0, 0, S.sy * f, S.sx * (S.cx + (S.off.x - S.cx) * f), S.sy * (p.y - footY * f));
        },
        S
    };
    root.Tilt = T;

    /* opção no painel de Gráficos (Menu > Gráficos) */
    function addOption() {
        const p = document.getElementById('qual-panel'); if (!p) return setTimeout(addOption, 1500); if (document.getElementById('cam-sel')) return;
        const row = document.createElement('label'); row.className = 'aud-row';
        row.innerHTML = '<span>Câmera</span><select id="cam-sel" style="flex:1"><option value="flat">Plana (2D)</option><option value="tilt">Inclinada 30°</option></select>';
        const hint = p.querySelector('div'); p.insertBefore(row, hint || null);
        const sel = row.querySelector('select'); sel.value = mode; sel.addEventListener('change', (e) => T.set(e.target.value));
    }
    if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(addOption, 1500)); else setTimeout(addOption, 1500); }
})(typeof window !== 'undefined' ? window : globalThis);
