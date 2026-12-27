/* MiniScape 2D — plaquinha com o nick do dono, pendurada em cima da porta das casas de jogadores.
   Aparece sozinha quando o Dev define o dono de uma porta (house_door.owner) e some quando a porta fica sem dono.
   É só desenho: não é uma entidade, então não recebe clique nem atrapalha entrar na casa.
   Leve: cada nick é desenhado uma vez e guardado; por quadro é uma única imagem girando de leve em volta do prego. */
(function (root) {
    'use strict';
    const Q = 2, ROPE = 11, BH = 20, PAD = 4, MAXW = 116;   // Q = pixels da imagem por unidade do mundo
    // [meio da porta, topo da porta] em cada construção, nas medidas de catalog.js
    const DOOR = { cottage: [52, 57], townhouse: [56, 88], tavern: [80, 77], stone_house: [56, 65], longhouse: [75, 55], cabin: [31, 49], barn: [74, 69], smithy: [105, 67], church: [75, 127], manor: [92, 107], watchtower: [38, 113], wizard_tower: [43, 153], windmill: [55, 123], castle: [130, 125], guildhall: [120, 154], advhall: [64, 98], tent: [42, 28], market: [44, 24] };
    const signs = new Map();
    function make(nick, px) {
        const c = document.createElement('canvas'), g = c.getContext('2d'); let fs = 13, tw;
        do { g.font = 'bold ' + fs + 'px sans-serif'; tw = Math.ceil(g.measureText(nick).width); } while (tw > MAXW && --fs > 8);
        const w = Math.max(40, Math.min(tw, MAXW) + 18), W = w + PAD * 2, x0 = -w / 2; c.width = W * Q; c.height = (ROPE + BH + PAD * 2) * Q;
        g.scale(Q, Q); g.translate(W / 2, PAD);
        // correntes: do prego até os dois cantos da tábua
        const ex = w / 2 - 7; for (const [col, lw] of [['#1c120a', 3.4], ['#8d8a86', 1.4]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(-ex, ROPE + 3); g.lineTo(0, 0); g.lineTo(ex, ROPE + 3); g.stroke(); }
        // tábua de madeira com moldura e pregos
        const box = (x, y, bw, bh, col) => { g.fillStyle = col; g.fillRect(x + 1, y, bw - 2, bh); g.fillRect(x, y + 1, bw, bh - 2); };
        box(x0, ROPE, w, BH, '#1c120a'); box(x0 + 1.5, ROPE + 1.5, w - 3, BH - 3, '#8a5a2c'); g.fillStyle = '#b98146'; g.fillRect(x0 + 2.5, ROPE + 1.5, w - 5, 1.5); g.fillStyle = '#5f3b1a'; g.fillRect(x0 + 2.5, ROPE + BH - 3, w - 5, 1.5);
        g.fillStyle = '#f3dfae'; g.fillRect(x0 + 4, ROPE + 4, w - 8, BH - 8); g.fillStyle = '#e2c88c'; g.fillRect(x0 + 4, ROPE + BH - 6, w - 8, 2);
        g.fillStyle = '#e8c04a'; for (const x of [-ex, ex]) g.fillRect(x - 1, ROPE + 1.5, 2, 2);
        g.fillStyle = '#1c120a'; g.beginPath(); g.arc(0, 0, 2.8, 0, 6.3); g.fill(); g.fillStyle = '#e8c04a'; g.beginPath(); g.arc(0, 0, 1.6, 0, 6.3); g.fill();
        g.font = 'bold ' + fs + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#3a200c'; g.fillText(nick, 0, ROPE + BH / 2 + (px ? 0 : 0.5), MAXW);
        return { c, W, H: c.height / Q, amp: Math.min(0.1, 7 / w) };   // tábua comprida balança menos: a ponta anda sempre o mesmo tanto
    }
    function sprite(nick) {
        const px = !!(root.PX && PX.on && PX.on() && root.PXFont && PXFont.ready()), k = (px ? 'p|' : 'c|') + nick; let s = signs.get(k);
        if (!s) { s = make(nick, px); signs.set(k, s); if (signs.size > 80) signs.delete(signs.keys().next().value); } return s;
    }
    /* a construção em que a porta está: a mesma regra da câmera inclinada (tiltwalls.js) */
    const homes = new WeakMap();
    function home(o, list) {
        const now = performance.now(), c = homes.get(o); if (c && c.x === o.x && c.y === o.y && now - c.t < 1000) return c.h;
        const m = gameMaps[currentMap], E = list || (m && m.entities) || [], cx = o.x + (o.w || 44) / 2, by = o.y + (o.h || 44);
        const h = E.find((q) => q && q.type === 'house' && q.active !== false && q.w && cx > q.x && cx < q.x + q.w && by > q.y + q.h * 0.5 && by < q.y + q.h + 24) || null;
        homes.set(o, { x: o.x, y: o.y, t: now, h }); return h;
    }
    /* onde fica o prego */
    function nail(o) {
        const h = home(o), cx = o.x + (o.w || 44) / 2; if (!h) return { x: cx, y: o.y - 24 };
        const st = DOOR[h.style] ? h.style : 'cottage', d = CATALOG.BUILDINGS[st], kx = h.w / d.w, ky = h.h / d.h, x = h.x + DOOR[st][0] * kx + (root.RoundTowers ? RoundTowers.doorShift(h) : 0);   // porta que dá a volta na torre redonda
        return { x: Math.abs(x - cx) < 60 ? x : cx, y: h.y + DOOR[st][1] * ky - ROPE - BH + 3 };
    }
    /* logo à frente da própria casa: quem passa na rua cobre a plaquinha, a casa não */
    function sortY(o, list) { const h = home(o, list); return h ? Math.max(h.y + h.h, o.y + (o.h || 44)) + 0.4 : 1e7; }
    function draw(ctx, o, t) {
        const nick = o.adv ? 'Aventureiros' : o.gb ? (o.gk ? (root.GuildBase && GuildBase.gname(o.gk)) || o.guild || '' : o.vago || '') : String(o.owner || '').trim(); if (!nick) return;
        const s = sprite(nick), n = nail(o), ph = (o.x * 0.013 + o.y * 0.007) % 6.283, a = (Math.sin(t * 1.6 + ph) * 0.75 + Math.sin(t * 0.63 + ph * 2) * 0.25) * s.amp;
        ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(a); ctx.imageSmoothingEnabled = true; ctx.drawImage(s.c, -s.W / 2, -PAD, s.W, s.H); ctx.restore();
    }
    root.HouseSign = { draw, sortY, nail, home, DOOR, _signs: signs };
})(window);
