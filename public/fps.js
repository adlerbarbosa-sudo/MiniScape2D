/* MiniScape 2D — ritmo do desenho. O jogo faz as contas 60 vezes por segundo (index.html) e desenha tantas vezes quanto o monitor deixar.
   Fps.k  = quantos sessenta avos de segundo passaram desde o quadro anterior (1 em 60 Hz, 0,42 em 144, 0,25 em 240). Tudo o que muda DENTRO do desenho
            (chuva, números de dano, sumiços) multiplica por ele, para durar o mesmo tempo em qualquer tela.
   Fps.game()    = quadros por segundo que o jogo desenha agora.
   Fps.browser() = quantas vezes por segundo o navegador chama a página. É o teto: o jogo não passa disso.
   Fps.cap(n)    = limite escolhido em Menu > Gráficos (0 = sem limite). */
(function () {
    'use strict';
    const KEY = 'ms_fps_cap', CAPS = [0, 240, 144, 120, 60, 30], BASE = 1000 / 60;
    let cap = 0, next = 0, drawn = 0, g0 = 0, game = 0, last = 0, w0 = 0, wn = 0, top = 0, topOld = 0, topT = 0, clean = 0, cleanT = -1e9, test = null;
    try { const v = +localStorage.getItem(KEY); if (CAPS.indexOf(v) > 0) cap = v; } catch (e) { }
    const WIN = 30;   // quadros por medida: curta o bastante para pegar um trecho livre
    /* a taxa do navegador é a melhor medida dos últimos 2 minutos: um lugar pesado abaixa a do jogo, não a dele */
    function loop(t) {
        requestAnimationFrame(loop); if (document.hidden || t - last > 250) { w0 = 0; last = t; if (test) test.t0 = test.n = 0; return; } last = t;
        if (test) { if (!test.t0) test.t0 = t; else test.n++; test.on(test.n); if (t - test.t0 >= 400 && test.n >= 12) { clean = test.n * 1000 / (t - test.t0); cleanT = t; const d = test.done; test = null; w0 = 0; d(clean); } return; }
        if (!w0) { w0 = t; wn = 0; return; } if (++wn < WIN) return;
        const v = wn * 1000 / (t - w0); w0 = t; wn = 0; if (t - topT > 60000) { topOld = top; top = 0; topT = t; } if (v > top) top = v;
    }
    const COMMON = [30, 50, 60, 72, 75, 85, 90, 100, 120, 144, 165, 170, 175, 180, 200, 240, 260, 280, 300, 360, 390, 400, 480, 500, 540];
    const tidy = (v) => { for (const c of COMMON) if (Math.abs(v - c) <= c * 0.012) return c; return Math.round(v); };   // 143,86 -> 144
    const Fps = {
        k: 1, CAPS,
        /* chamado pelo gameLoop: true = este quadro fica de fora (limite ligado) */
        skip(t) {
            if (!cap || test) return false; const d = 1000 / cap; if (t < next - 1.5) return true;
            next = next + d < t ? t + d : next + d; return false;
        },
        /* um quadro será desenhado; dt = ms desde o anterior */
        frame(t, dt) { Fps.k = Math.max(0.02, Math.min(4, dt / BASE)); if (test) { g0 = 0; return; } drawn++; if (!g0 || t - g0 > 2500) { g0 = t; drawn = 0; } else if (t - g0 >= 1000) { game = drawn * 1000 / (t - g0); g0 = t; drawn = 0; } },
        game: () => Math.round(game),
        browser: () => tidy(performance.now() - cleanT < 120000 ? Math.max(clean, top) : Math.max(top, topOld)),
        cap(n) { if (n === undefined) return cap; cap = CAPS.indexOf(+n) > 0 ? +n : 0; next = 0; try { localStorage.setItem(KEY, String(cap)); } catch (e) { } return cap; },
        /* para o desenho do jogo por menos de meio segundo (as contas continuam) e mede só o navegador. on(n) roda a cada quadro e precisa mexer em algo
           na tela: parada, o Chrome pode entregar menos quadros */
        measure(on) { return new Promise((r) => { if (test || document.hidden) return r(0); top = topOld = 0; test = { t0: 0, n: 0, on: on || (() => { }), done: r }; }); },
        measuring: () => !!test
    };
    window.Fps = Fps; requestAnimationFrame(loop);
})();
