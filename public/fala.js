/* MiniScape 2D — a conversa na tela (par de chatsrv.js): balão sobre a cabeça de quem fala e a lista do chat com data e hora.
   O balão é HTML por cima do mapa (letra sempre do mesmo tamanho, em qualquer câmera ou zoom). O desenho do jogador avisa onde está a cabeça (who/mark), a pé,
   sentado, montado, voando ou em forma de dragão, e place() arruma todos no fim do quadro. Só vira balão a linha que o servidor mandou para este navegador
   com o nome de quem falou (u): fala de grupo e de guilda chega só para quem é do grupo ou da guilda, e recado do Sistema não tem dono. */
(function () {
    'use strict';
    const STACK = 3, CROWD = 6, FRESH = 8000, $ = (id) => document.getElementById(id), P2 = (n) => String(n).padStart(2, '0');
    const live = new Map();   // nome -> { b: balões, el, w, h, pt: ponto da cabeça na tela, n: quadro do ponto, ox, oy: quanto está afastado }
    let heard = 0, shown = 0, frame = 0, cur = '';

    /* ---------- lista do chat ---------- */
    const day = (d) => P2(d.getDate()) + '/' + P2(d.getMonth() + 1), hour = (d) => P2(d.getHours()) + ':' + P2(d.getMinutes());   // no relógio de quem lê
    const top = (l) => l.reduce((m, c) => Math.max(m, c.t || 0), 0);
    /* entrou no jogo. Voltou sozinho depois de uma atualização: é a mesma conversa, nada pisca como novo */
    function start(l, back) { heard = top(l); shown = back ? heard : 0; for (const u of [...live.keys()]) drop(u); l.forEach((c) => { if (!c.t) c.old = 1; }); return l; }
    /* conversa nova do servidor. Os avisos que o próprio jogo escreveu nesta tela (VIP, por exemplo) continuam no lugar deles */
    function take(l, now) {
        now = now || top(l); for (const c of l) { if (!c.t) { c.old = 1; continue; } if (c.t <= heard) continue; if (c.u && now - c.t < FRESH) say(c.u, c.msg, c.ch, now - c.t); }
        heard = Math.max(heard, top(l)); const mine = chatMessages.filter((c) => c.loc).slice(-10); return mine.length ? l.concat(mine).sort((a, b) => (a.t || 0) - (b.t || 0)) : l;
    }
    function list(box, l) {
        if (!box) return; box.textContent = ''; const seen = shown;
        for (const c of l) {
            if (!c.t && !c.old) { c.t = Date.now(); c.loc = 1; }
            const d = document.createElement('div'), who = document.createElement('span'), fresh = c.loc ? !c.on : c.t > seen; d.className = 'chat-msg' + (fresh ? ' fresh' : ''); if (c.loc) c.on = 1; else if (c.t > shown) shown = c.t;
            who.className = 'chat-who'; who.style.color = /^#[0-9a-fA-F]{3,8}$/.test(c.color) ? c.color : '#ecdfb8'; who.textContent = c.sender; d.append(who, ' ' + c.msg);
            if (c.t) { const w = new Date(c.t), h = document.createElement('time'); h.className = 'chat-h'; h.dateTime = w.toISOString(); h.title = day(w) + '/' + w.getFullYear() + ' às ' + hour(w); h.textContent = day(w) + ' ' + hour(w); d.append(' ', h); }
            box.appendChild(d);
        }
        const a = box.firstElementChild; box.classList.toggle('cheio', !!a && a.getBoundingClientRect().top < box.getBoundingClientRect().top + 1);   // só esfuma o alto quando há linha escondida
        box.scrollTop = box.scrollHeight;
    }

    /* ---------- balões ---------- */
    const TAG = { p: ['Grupo', 'fl-p'], g: ['Guilda', 'fl-g'] };
    function say(u, text, ch, age) {
        const root = $('falas'); if (!root) return; let L = live.get(u); const now = performance.now();
        if (!L) { const el = document.createElement('div'); el.className = 'fl off'; root.appendChild(el); live.set(u, L = { b: [], el, w: 0, h: 0, pt: null, n: -9, ox: 0, oy: 0, far: false, new: true }); }
        const b = document.createElement('div'), t = TAG[ch]; b.className = 'fl-b' + (t ? ' ' + t[1] : '') + (text.length > 60 ? ' fl-l' : '');
        const who = document.createElement('b'); who.className = 'fl-w'; who.textContent = u; b.appendChild(who); if (t) { const g = document.createElement('i'); g.textContent = t[0]; b.appendChild(g); } b.appendChild(document.createTextNode(text)); L.el.appendChild(b);
        L.b.push({ el: b, end: now + Math.max(4000, Math.min(9500, 3200 + text.length * 60)) - (age || 0) }); const on = L.b.filter((x) => !x.out); if (on.length > STACK) on[0].end = 0; L.w = 0;
    }
    function drop(u) { const L = live.get(u); if (L) { L.el.remove(); live.delete(u); } }

    /* o desenho do jogador passa por aqui: who = de quem é o próximo desenho (com um ponto de reserva); mark = o ponto certo, acima do nome */
    function who(ctx, item) { cur = live.has(item.name) ? item.name : ''; if (cur) mark(ctx, cur, item.px, item.py - 58); }
    function mark(ctx, name, x, y) { if (!cur || name !== cur || ctx.canvas.id !== 'gameCanvas') return; const L = live.get(cur), m = ctx.getTransform(); L.pt = [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; L.n = frame; }

    /* balão de várias linhas: a largura encosta no texto, sem sobra do lado */
    function tight(L) {
        const l = L.b.map((b) => b.el); l.forEach((e) => { e.style.width = ''; }); const w = l.map((e) => { const g = document.createRange(); g.selectNodeContents(e); const r = [...g.getClientRects()]; return r.length && e.offsetHeight > 2.6 * parseFloat(getComputedStyle(e).fontSize) ? Math.ceil((Math.max(...r.map((q) => q.right)) - Math.min(...r.map((q) => q.left))) * e.offsetWidth / e.getBoundingClientRect().width) + 26 : 0; });   // o balão ainda está crescendo na tela: volta ao tamanho cheio
        l.forEach((e, i) => { if (w[i] && w[i] < e.offsetWidth) e.style.width = w[i] + 'px'; });
    }
    const DX = [0, -0.22, 0.22, -0.42, 0.42];
    /* painéis abertos por cima do mapa: o balão desvia deles (medidos no máximo duas vezes por segundo, e só enquanto alguém fala) */
    const HUD = '#quest-tracker,#menu-bar,#env-badge,.soc-hud,#m-hud,#m-top,#m-map,.soc-btn,.hub-btn,.eng-btn,#hf-map'; let walls = [], wallT = 0;
    function hud(now) {
        if (now - wallT < 500) return walls; wallT = now; walls = []; const g = $('falas').getBoundingClientRect(); if (!g.width) return walls;
        document.querySelectorAll(HUD).forEach((e) => { const r = e.getBoundingClientRect(); if (r.width > 4 && r.height > 4 && r.height < g.height * 0.7 && getComputedStyle(e).opacity > 0.2 && getComputedStyle(e).visibility !== 'hidden') walls.push({ l: r.left - g.left, r: r.right - g.left, t: r.top - g.top, b: r.bottom - g.top }); }); return walls;
    }
    /* lugar de cada fala: sobre a cabeça; se já houver outra ali, um pouco para o lado ou para cima. Longe da cabeça, o nome entra no balão */
    function place(cv) {
        frame++; if (!live.size) return; const now = performance.now(), k = cv._z || 1, W = (cv._lw || cv.width) * k, H = (cv._lh || cv.height) * k, sx = W / cv.width, sy = H / cv.height, hide = !!(window.Art && Art.veiled && Art.veiled()), todo = [];
        for (const [u, L] of live) {
            for (const b of L.b) if (!b.out && now >= b.end) { b.out = now + 260; b.el.classList.add('out'); }
            if (L.b.some((b) => b.out && now >= b.out)) { L.b = L.b.filter((b) => { if (b.out && now >= b.out) { b.el.remove(); return false; } return true; }); L.w = 0; if (!L.b.length) { drop(u); continue; } }
            const x = L.pt ? L.pt[0] * sx : -1, y = L.pt ? L.pt[1] * sy : -1, on = !hide && L.n === frame - 1 && x > -10 && x < W + 10 && y > -20 && y < H + 40;
            if (!on) { show(L, false); L.new = true; continue; } L.x = x; L.y = Math.min(H - 8, y); todo.push(L);
        }
        for (const L of todo) if (!L.w) { tight(L); L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; L.lw = L.el.lastElementChild.offsetWidth; }
        const me = typeof currentUser !== 'undefined' ? live.get(currentUser) : null, done = []; todo.sort((a, b) => (b === me) - (a === me) || b.y - a.y); const wall = todo.length ? hud(now) : walls, most = document.documentElement.classList.contains('touch') ? 4 : CROWD; let n = 0;
        for (const L of todo) {
            const base = L.y, ys = [base]; for (const r of done) if (r.t - 4 < base) ys.push(r.t - 4); for (const r of wall) if (r.b + 6 + L.h > base && r.t < base) ys.push(r.b + 6 + L.h); let best = null;
            for (const y of ys) for (const d of DX) {
                const x = Math.max(5, Math.min(W - 5 - L.w, L.x - L.w / 2 + d * L.w)), t = Math.max(5, y - L.h); const hit = (r) => x < r.r + 4 && x + L.w > r.l - 4 && t < r.b + 3 && t + L.h > r.t - 3; if (done.some(hit)) continue;
                const ox = x - (L.x - L.w / 2), oy = t + L.h - base, c = -oy + Math.abs(ox) * 0.25 + (wall.some(hit) ? 400 : 0) + (oy > 0 ? oy * 2 : 0) + (L.new ? 0 : 0.35 * Math.hypot(ox - L.tx, oy - L.ty)); if (!best || c < best.c) best = { c, x, t, ox, oy };
            }
            if (!best || (L !== me && (n >= most || -best.oy > H * 0.4))) { show(L, false); L.new = true; continue; } n++;   // multidão: o que não cabe fica só no chat
            done.push({ l: best.x, r: best.x + L.w, t: best.t, b: best.t + L.h }); L.tx = best.ox; L.ty = best.oy; const e = L.new ? 1 : 1 - Math.pow(0.78, window.Fps ? Fps.k : 1); L.ox += (best.ox - L.ox) * e; L.oy += (best.oy - L.oy) * e; L.new = false;
            const far = -best.oy > (L.far ? 8 : 18); if (far !== L.far) { L.far = far; L.el.classList.toggle('far', far); L.w = 0; }
            L.el.style.transform = 'translate(' + (L.x + L.ox).toFixed(1) + 'px,' + (base + L.oy).toFixed(1) + 'px) translate(-50%,-100%)';
            const lim = Math.max(0, (L.lw || 40) / 2 - 16), tail = Math.round(Math.max(-lim, Math.min(lim, -L.ox))); if (tail !== L.tail) { L.tail = tail; L.el.style.setProperty('--bico', tail + 'px'); } show(L, true);
        }
    }
    function show(L, on) { if (L.on === on) return; L.on = on; L.el.classList.toggle('off', !on); }

    window.Fala = { start, take, list, say, who, mark, place, live };
})();
