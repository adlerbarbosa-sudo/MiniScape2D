/* MiniScape 2D — contador pequeno no canto da tela: quadros por segundo que o jogo desenha (fps.js) e ping (ida e volta até o servidor, medida nos envios que o jogo já faz: net.js).
   Liga e desliga em Menu > Gráficos. Atualiza uma vez por segundo. */
(function () {
    'use strict';
    const KEY = 'ms_netfps', $ = (id) => document.getElementById(id); let on = true, el = null, f, p;
    try { on = localStorage.getItem(KEY) !== '0'; } catch (e) { }
    function build() {
        const gc = $('game-container'); if (!gc) return false; el = document.createElement('div'); el.id = 'netfps'; el.setAttribute('aria-hidden', 'true');
        f = document.createElement('span'); p = document.createElement('span'); el.append(f, p); gc.appendChild(el); return true;
    }
    const color = (bad, mid) => (bad ? '#ff7a66' : mid ? '#ffd24a' : '#9fe08a');
    function show(fps) {
        const ms = window.Net && Net.ping ? Net.ping() : null; const c = window.Fps && Fps.cap() || 60; f.textContent = fps + ' fps'; f.style.color = color(fps < Math.min(25, c * 0.8), fps < Math.min(45, c * 0.9));
        p.textContent = (ms === null ? '--' : ms) + ' ms'; p.style.color = ms === null ? '#b8ab90' : color(ms > 250, ms > 120);
    }
    function tick() {
        let ok = false; try { ok = !!currentUser; } catch (e) { } if (document.hidden || !ok || !on) { if (el) el.style.display = 'none'; return; }
        const n = window.Fps ? Fps.game() : 0; if (!n || (!el && !build())) return; el.style.display = ''; show(n);
    }
    function set(v) { const was = on; on = !!v; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { } if (on !== was) tick(); }
    window.NetFps = { on: () => on, set }; setInterval(tick, 1000);
})();
