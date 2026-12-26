/* MiniScape 2D — aviso de jogador parado. Quem decide é o servidor (idlekick.js): aqui só contamos a ele se a pessoa mexeu no jogo, mostramos o aviso e saímos salvando antes. */
(function () {
    'use strict';
    let acted = true, box = null, endAt = 0, timer = 0, title = '';   // abrir o jogo já conta como ação
    const mark = (e) => { if (!e.isTrusted || e.repeat || (box && e.type !== 'keydown' && box.contains(e.target))) return; acted = true; hide(); };   // só gente de verdade; tecla presa por um peso não conta. Toque no próprio aviso: vale no click, senão ele sumiria debaixo do dedo e o chão receberia o toque
    ['keydown', 'pointerdown', 'touchstart', 'wheel'].forEach((ev) => window.addEventListener(ev, mark, { capture: true, passive: true }));

    const left = () => Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    function tick() {
        const s = left(), t = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); box.querySelector('b').textContent = t;
        document.title = s % 2 ? title : '(' + t + ') Mexa-se!';   // quem está em outra aba vê o título piscar
    }
    function show(s) {
        endAt = Date.now() + s * 1000; if (box) return;
        title = document.title; box = document.createElement('div'); box.id = 'idle-warn'; box.setAttribute('role', 'alert');
        box.style.cssText = 'position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:99990;box-sizing:border-box;width:min(360px,calc(100vw - 24px));padding:14px 18px;text-align:center;background:#2a1c0d;border:3px solid #c9a24a;border-radius:10px;color:#f0e2bd;font-family:serif;line-height:1.4;box-shadow:0 8px 40px #000';
        box.innerHTML = '<div style="font-weight:700;font-size:1.1rem;color:#f1c40f;margin-bottom:6px">Você está parado há muito tempo</div><div style="margin-bottom:12px">Mexa-se ou faça alguma ação em <b style="color:#fff" aria-live="off"></b> para não ser desconectado.</div><button type="button" style="min-height:40px;padding:8px 22px;font:700 1rem serif;color:#f0e2bd;background:linear-gradient(#5a3d1e,#3a2410);border:2px solid #c9a24a;border-radius:8px;cursor:pointer">Estou aqui</button>';
        box.onclick = () => { acted = true; hide(); };
        document.body.appendChild(box); tick(); timer = setInterval(tick, 500);
        try { Sfx.play('quest'); } catch (e) { }
    }
    function hide() { if (!box) return; clearInterval(timer); box.remove(); box = null; document.title = title; }

    /* devolve true quando a pessoa foi desconectada (o sync para por aí) */
    function onSync(d) {
        if (!d || acted) { hide(); return false; }   // mexeu enquanto a resposta vinha: o próximo sync conta isso ao servidor
        if (!d.k) { show(d.s); return false; }
        hide(); leave(); return true;
    }
    async function leave() {
        let saved = false; try { saved = await Promise.race([saveDataNow(false, { wait: true }), new Promise((r) => setTimeout(r, 8000))]); } catch (e) { }
        try { if (window.Net) Net.stop(); await api('/logout', {}); } catch (e) { }
        endSession('Você foi desconectado', 'Você ficou muito tempo parado.' + (saved === true ? ' Seu progresso foi salvo.' : '') + ' Dentro de uma casa dá para ficar o tempo que quiser.');
    }
    window.Idle = { take() { const a = acted ? 1 : 0; acted = false; return a; }, undo(a) { if (a) acted = true; }, get acted() { return acted; }, quiet() { acted = false; }, onSync };   // quiet: a página voltou sozinha (resume.js), não foi a pessoa
})();
