/* MiniScape 2D — contador pequeno no canto da tela: quadros por segundo e ping (ida e volta até o servidor, medida nos envios que o jogo já faz: net.js).
   Liga e desliga em Menu > Gráficos. Atualiza uma vez por segundo. */
(function () {
    'use strict';
    const KEY = 'ms_netfps', $ = (id) => document.getElementById(id); let on = true, el = null, f, p, n = 0, t0 = 0;
    try { on = localStorage.getItem(KEY) !== '0'; } catch (e) { }
    function build() {
        const gc = $('game-container'); if (!gc) return false; el = document.createElement('div'); el.id = 'netfps'; el.setAttribute('aria-hidden', 'true');
        f = document.createElement('span'); p = document.createElement('span'); el.append(f, p); gc.appendChild(el); return true;
    }
    const color = (bad, mid) => (bad ? '#ff7a66' : mid ? '#ffd24a' : '#9fe08a');
    function show(fps) {
        const ms = window.Net && Net.ping ? Net.ping() : null; f.textContent = fps + ' fps'; f.style.color = color(fps < 25, fps < 45);
        p.textContent = (ms === null ? '--' : ms) + ' ms'; p.style.color = ms === null ? '#b8ab90' : color(ms > 250, ms > 120);
    }
    function loop(t) {
        if (!on) { t0 = 0; return; } requestAnimationFrame(loop); let ok = false; try { ok = !!currentUser; } catch (e) { }
        if (document.hidden || !ok) { t0 = 0; if (el) el.style.display = 'none'; return; }
        if (!el && !build()) return; if (!t0) { t0 = t; n = 0; return; } n++;
        if (t - t0 >= 1000) { el.style.display = ''; show(Math.round(n * 1000 / (t - t0))); t0 = t; n = 0; }
    }
    function set(v) { const was = on; on = !!v; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { } if (!on && el) el.style.display = 'none'; if (on && !was) requestAnimationFrame(loop); }
    window.NetFps = { on: () => on, set }; if (on) requestAnimationFrame(loop);
})();
