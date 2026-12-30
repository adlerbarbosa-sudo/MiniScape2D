/* ============================================================
   MiniScape 2D - liga o PIXEL ART no motor.
   Troca Art.drawCreature / Art.drawPlayer pelos sprites em pixel quando
   PX.on() é verdadeiro; espécie sem sprite em pixel continua no desenho antigo.
   ============================================================ */
(function (root) {
    'use strict';
    const Art = root.Art, PX = root.PX; if (!Art || !PX || !PX.Hum || !PX.Mob) return;
    const U = 2, PI = Math.PI, TAU = PI * 2, sin = Math.sin, abs = Math.abs;
    const orig = { drawCreature: Art.drawCreature, drawPlayer: Art.drawPlayer, drawLook: Art.drawLook };
    // o pixel art é permanente: nada no jogo nem no servidor desliga
    let force = null;   // só para testes locais (PX.set)
    PX.on = () => force !== null ? force : true;
    PX.set = (v) => { force = v == null ? null : !!v; };
    let enabled = true;
    const shadowsOn = () => !(root.Quality && root.Quality.level === 0);
    const walkFrame = (mv, ph) => mv > 0.35 ? (Math.floor(ph * 2 / PI) & 3) : 0;
    const walkStep = (mv, ph) => mv > 0.35 ? (Math.floor(ph * 4 / PI) & 7) : -1;   // frente e costas: o dobro de quadros da passada de lado (pixelhum.js)
    /* o próprio jogador encaixa no pixel da TELA, não no do mundo: a câmera anda junto dele em posição quebrada e, arredondando pelo mundo, ele tremia 1 px */
    let mine = false; const RX = (x) => (mine && Art.camPos ? Math.round(x + Art.camPos.x) - Art.camPos.x : Math.round(x)), RY = (y) => (mine && Art.camPos ? Math.round(y + Art.camPos.y) - Art.camPos.y : Math.round(y));

    let DIE = null;   // morte: { p: 0..1 } enquanto o Fx desenha o "fantasma" do monstro abatido
    function blit(ctx, r, x, y, scale, flip, hurt) {
        if (DIE) return blitDie(ctx, r, x, y, scale, flip);
        const s = U * scale, w = r.cv.width * s, h = r.cv.height * s;
        const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
        ctx.save(); ctx.translate(RX(x), RY(y)); if (flip) ctx.scale(-1, 1);
        if (r.alpha < 1) ctx.globalAlpha *= r.alpha;
        ctx.drawImage(r.cv, -r.fx * s, -r.fy * s, w, h);
        if (hurt > 0.25) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.7, hurt * 0.7); ctx.drawImage(r.cv, -r.fx * s, -r.fy * s, w, h); }
        ctx.restore(); ctx.imageSmoothingEnabled = pre;
    }

    /* morte: clarão, tomba de lado (90°, continua nítido), pisca e vira poeira de pixels */
    function blitDie(ctx, r, x, y, scale, flip) {
        const big = DIE.big, real = DIE.p, p = big ? (real < 0.62 ? real * 0.7 : 0.434 + (real - 0.62) * 1.49) : real, s = U * scale, w = r.cv.width * s, h = r.cv.height * s, bw = r.shw || r.cv.width, bh = r.dead || r.fy;   // bw/bh = tamanho do corpo, sem a margem do golpe
        const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
        ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (flip) ctx.scale(-1, 1);
        if (p > 0.12) { if (big && bw > bh + 1) { const k = Math.min(1, (real - 0.17) / 0.22), q = k * k * (3 - 2 * k), b = sin(Math.max(0, Math.min(1, (real - 0.39) / 0.1)) * PI) * 0.04; ctx.rotate(0.07 * q); ctx.scale(1 + 0.05 * q, 1 - 0.4 * q + b); } else if (bw > bh + 1) { ctx.translate(0, -bh * s * 0.62); ctx.scale(1, -1); } else { const k = big ? Math.min(1, (real - 0.17) / 0.24) : 1, q = k * k * (k < 1 ? 1 : 1 + 0.05 * sin(Math.min(1, (real - 0.41) / 0.1) * PI)); ctx.rotate(-PI / 2 * (big && k >= 1 ? 2 - q : q)); ctx.translate(-bh * s * 0.15 * q, 0); } }   // bicho de 4 patas: patas para cima; os grandes de 4 patas e os dragões: as pernas cedem e o corpo desaba; bípede: tomba para trás; o grande vai tombando, bate no chão e fica um instante
        const blink = p > 0.45 && (Math.floor(p * 40) & 1);
        ctx.globalAlpha *= p < 0.45 ? 1 : Math.max(0, 1 - (p - 0.45) / 0.55);
        if (!blink) ctx.drawImage(r.cv, -r.fx * s, -r.fy * s, w, h);
        if (p < 0.18) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8; ctx.drawImage(r.cv, -r.fx * s, -r.fy * s, w, h); }
        ctx.restore();
        if (p > 0.4) {   // poeira
            const n = 10, rise = (p - 0.4) * 30; ctx.save(); ctx.globalAlpha = Math.max(0, 1 - (p - 0.4) / 0.6);
            for (let i = 0; i < n; i++) { const a = i * 2.39, rr = (bw * s * 0.25) * ((i % 3) + 1) / 3; ctx.fillStyle = i & 1 ? '#e8e0d0' : '#a89c8c'; ctx.fillRect(Math.round(x + Math.cos(a) * rr), Math.round(y - bh * s * 0.15 - rise * (0.5 + (i % 4) * 0.25) + Math.sin(a) * 3), U * scale, U * scale); }
            ctx.restore();
        }
        ctx.imageSmoothingEnabled = pre;
    }
    if (root.Fx && root.Fx.drawGhosts) {
        const og = root.Fx.drawGhosts;
        root.Fx.drawGhosts = function (ctx, drawFn) {
            if (!PX.on()) return og.apply(this, arguments);
            // mesmo ciclo de vida do original (26 quadros; 72 em bicho grande), mas com a animação de morte em pixel
            return og.call(this, ctx, (c, o) => {
                const now = performance.now(); if (!o._pxDie) o._pxDie = now; const p = Math.min(1, (now - o._pxDie) / ((o._dn || 26) * 1000 / 60));
                const cx = o.x + (o.w || 30) / 2, fy = o.y + (o.h || 30), ga = c.globalAlpha, gc = c.globalCompositeOperation;
                c.save(); c.translate(cx, fy); c.scale(1 / (1 + p * 0.25), 1 / Math.max(0.3, 1 - p * 0.55)); c.translate(-cx, -fy); if (root.Tilt && root.Tilt.on()) root.Tilt.at(c, fy);   // desfaz o achatamento do efeito antigo
                c.globalAlpha = gc === 'lighter' ? 0 : 1; DIE = { p, big: (o._dn || 26) > 40 };
                try { drawFn(c, o); } finally { DIE = null; c.restore(); c.globalAlpha = ga; }
            });
        };
    }

    /* ---------------- criaturas e NPCs ---------------- */
    PX.npcLook = (sp, def, o) => npcLook(sp, def, Art.NPCLOOK[sp], o);   // para quem desenha o morador fora do mapa (vitrine da loja, forgeart.js)
    const NPCMAP = { cap: 'cap', hood: 'hood', helmet: 'open', fisher: 'fisher', mitre: 'mitre', wizard: 'wizard', straw: 'straw', chef: 'chef', crown: 'crown' };
    /* o = morador no mapa: o nome dele diz se é homem ou mulher (npclook.js). Guardado por ficha + nome, para não montar de novo a cada quadro */
    const _npc = new Map();
    function npcLook(sp, def, look, o) {
        const name = (o && o.name) || (def && def.name) || '', k = sp + '|' + name + '|' + ((def && def.c1) || '') + ((def && def.c2) || '') + '|' + ((o && o.dbKey) || ''); let L = _npc.get(k);
        if (!L) { L = npcBase(sp, def, look); if (root.NpcLook) L = NpcLook.apply(L, sp, name, o && o.dbKey); if (_npc.size > 600) _npc.clear(); _npc.set(k, L); }
        return L;
    }
    function npcBase(sp, def, look) {
        return {
            sex: look.sex || 'm', race: 'human', hairStyle: look.hs | 0, hair: look.hair || '#5a3a1e', skin: (def && def.c2) || '#f1c27d', shirt: (def && def.c1) || '#3b7dd8', pants: PX.mix((def && def.c1) || '#3b7dd8', '#33261f', 0.68),
            beard: look.beard || null, helm: look.hat ? NPCMAP[look.hat] || null : null, helmCol: look.hatColor || null, robe: !!look.robe, armor: look.armor ? '#b9c2cc' : null,
            mask: !!look.mask, apron: look.apron || null, cape: look.cape || null, pack: !!look.pack, prop: look.prop || null
        };
    }
    /* parado, o boneco respira e pisca; cada um no seu tempo (seed) */
    const BREATH = [0, 0, 1, 2, 2, 1];
    function alive(o, still, t, seed) { if (still) o.br = BREATH[Math.floor((t * 0.42 + seed) * 6) % 6]; o.bl = (t + seed * 9.7) % 4.3 < 0.13; return o; }
    const seedOf = (s) => { let h = 0; s = String(s || ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return (h % 997) / 997; };
    /* quadro da passada pela DISTÂNCIA andada: a pata que está no chão fica parada em relação ao chão. px = unidades do mundo por pixel do sprite.
       Quando a passada andando ficaria rápida demais para o tamanho do bicho, ele passa a trotar / correr (passada mais longa). */
    const NW = PX.Mob.NW;
    function mobGait(a, D, px) {
        const dist = a.dist || 0, n = a.n || 0, d = dist - (a.gd == null ? dist : a.gd), k = n - (a.gn == null ? n : a.gn); a.gd = dist; a.gn = n;   // andado e passos do jogo desde o último desenho
        if (a.gt == null) { a.gt = a.seed % 1; a.gv = 0; }
        for (let i = 0; i < Math.min(k, 6); i++) a.gv += (d / k - a.gv) * 0.12;
        const c = D.cyc, q = a.gv / (c.walk * px);   // passadas por quadro de tela, se estivesse andando
        if (a.run) { if (q < 0.026) a.run = false; } else if (q > 0.034) a.run = true;
        a.gt = (a.gt + d / ((a.run ? c.run : c.walk) * px)) % 1;
        return a.mv > 0.35 ? Math.floor(a.gt * NW) % NW : -1;
    }
    /* pose do ataque (0 = nenhuma; 1-3 recolhe, 4-5 dispara, 6-7 acerta, 8-10 volta).
       O dano sai quando attackCooldown volta a 70; nos últimos quadros da espera, com o alvo ao alcance, o bicho já se recolhe. */
    const HITMS = [[4, 45], [5, 90], [6, 160], [7, 235], [8, 315], [9, 390]];
    function mobAct(o, a, now, tx, ty) {
        const cd = o.attackCooldown || 0, last = a.lcd || 0; a.lcd = cd; if (!a.lento) a.lento = Math.min(1.6, Math.max(1.1, (o.w || 30) / 70));   // corpo grande, golpe mais demorado
        if (DIE) return 0;
        if (cd > last + 5 && cd >= 66) a.hitT = now - (a.pre ? 0 : -0.07);   // sem preparo (primeiro golpe): mostra o recolhimento bem rápido
        const pre = a.pre | 0, dn = (a.n || 0) - (a.an || 0); a.an = a.n || 0; a.pre = 0;
        if (a.hitT) {
            const ms = (now - a.hitT) * 1000 / a.lento; if (ms < 0) return ms < -35 ? 2 : 3;
            for (const h of HITMS) if (ms < h[1]) { if (h[0] >= 8 && a.mv > 0.6) break; return h[0]; }   // o alvo fugiu: volta a correr em vez de deslizar parado
            a.hitT = 0;
        }
        if ((cd > 0 || (pre && pre < 24)) && cd <= 18 && (o.aggroTarget || now * 1000 - (o._dm || -1e9) < 300) && tx !== undefined && a.mv < 0.5) {
            const ow = o.w || 30, oh = o.h || 30, dx = tx - (o.x + ow / 2), dy = (ty === undefined ? o.y + oh / 2 : ty) - (o.y + oh / 2), R = Math.max(22, ow * 0.45 + 10) + 14;
            if (dx * dx + dy * dy < R * R) { a.pre = pre ? pre + dn : 1; return cd > 13 ? 1 : cd > 8 ? 2 : 3; }
        }
        return 0;
    }
    Art.drawCreature = function (ctx, o, def, tx, ty) {
        if (!PX.on()) return orig.drawCreature.apply(this, arguments);
        const kind = PX.Kinds ? PX.Kinds.of(o.dbKey, def) : null, sp = kind ? kind.sp : Art.speciesOf(o.dbKey || '', def), look = kind ? null : Art.NPCLOOK[sp];   // mobkinds.js: o desenho certo para cada nome
        if (!look && !PX.Mob.has(sp)) return orig.drawCreature.apply(this, arguments);
        const a = Art.stepState(o, tx, ty), now = performance.now() / 1000;
        const ow = o.w || 30, oh = o.h || 30, fx = o.x + ow / 2, fy = o.y + oh;
        if (look) {
            let view = a.view || 'front'; if (o.sit || (view === 'back' && a.mv < 0.35)) view = 'front';
            const hid = o.hide && typeof player !== 'undefined' && player ? Math.min(1, Math.max(0.16, 1.35 - Math.hypot(player.x - fx, player.y - fy) / 170)) : 1;   // escondido nas sombras: aparece aos poucos para quem chega perto
            const s = ow / 30, wk = o.vvw ? o.vvw(now) : o.work && root.SmithShop ? SmithShop.work(o, now, fx, fy) : null; if (wk) view = wk.view;   // morador trabalhando (smithshop.js)
            if (shadowsOn()) { ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(fx, fy - 1, 11 * s, 3.2 * s, 0, 0, TAU); ctx.fill(); }
            const L = Object.assign({}, npcLook(sp, def, look, o), { view, hu: root.MV ? MV.face(o) : 0, frame: o.sit ? 0 : walkFrame(a.mv, a.ph), step: o.sit ? -1 : walkStep(a.mv, a.ph), atk: 0, sit: !!o.sit }, wk ? { frame: 0, step: 0, atk: wk.atk, prop: null, wpn: wk.wpn || 'hammer', wpnCol: '#aab2be' } : o.wpn ? { prop: null, wpn: o.wpn, wpnCol: '#aab2be' } : null); if (!wk && !o.sit) alive(L, a.mv <= 0.35, now, Math.abs(a.seed || 0) % 1);
            if (o.vvf) { ctx.save(); ctx.translate(fx, fy - 6); ctx.rotate(-Math.PI / 2); L.view = 'side'; blit(ctx, { cv: PX.Hum.frameCanvas(L), fx: PX.Hum.FX, fy: PX.Hum.FY, alpha: hid }, 0, 18, s, false, 0); ctx.restore(); return; }   // caído no chão (vivo.js)
            blit(ctx, { cv: PX.Hum.frameCanvas(L), fx: PX.Hum.FX, fy: PX.Hum.FY, alpha: hid }, fx, fy, s, view === 'side' && (wk ? wk.face : a.face) < 0, o._ow && performance.now() - o._ow < 220 ? 1 : a.hurt); if (wk) SmithShop.drawSparks(ctx);
            if (hid < 0.7 || (o.shy && typeof player !== 'undefined' && player && Math.hypot(player.x - fx, player.y - fy + 20) > o.shy)) return;   // balão de conversa só de perto
            const bounce = sin(now * 3 + a.seed) * 1.5 - Math.max(0, PX.Hum.grow(L)) * U * s; ctx.fillStyle = '#f1c40f'; ctx.font = 'bold 12px Arial'; ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 3;
            const bx = fx + 15 * s, by = fy - oh + 4 + bounce; ctx.strokeText('💬', bx, by); ctx.fillText('💬', bx, by); ctx.textAlign = 'start';   // ao lado da cabeça: em cima, tapava o cabelo
            return;
        }
        const D = PX.Mob.SP[sp];
        const w = root.Wildlife && !DIE ? Wildlife.pose(o, a, sp) : null;   // pastando, ciscando, bebendo (wildlife.js)
        const view = D.own && DIE && DIE.big ? 'side' : a.view || 'side';   // dragão cai de lado
        const s = ow / D.w, g = mobGait(a, D, s * U * (D.big || 1)), act = mobAct(o, a, now, tx, ty);
        const r = D.own ? D.fly(o, a, { view, g, act, now, dead: !!DIE, c1: (def && def.c1) || '#8e44ad', c2: (def && def.c2) || '#f1c27d' })   // dragões (dragonkin.js): andam, correm, pulam, voam e pousam
            : PX.Mob.frame(sp, { view, w: g, run: a.run, act, c1: (def && def.c1) || '#8e44ad', c2: (def && def.c2) || '#f1c27d', v: kind ? kind.v : '', t: now + a.seed, gz: w ? w.gz : 0, br: D.hum && !DIE ? BREATH[Math.floor((now * 0.42 + Math.abs(a.seed || 0) % 1) * 6) % 6] : 0 });
        const fly = D.own ? r.z * s * (DIE ? Math.max(0, 1 - DIE.p * 3) : 1) : (D.fly || 0) * s * (1 + sin(now * 2 + a.seed) * 0.12);
        if (shadowsOn()) { const sw = Math.max(8, (D.shw || r.cv.width) * U * s * (r.scale || 1) * 0.3); ctx.fillStyle = 'rgba(0,0,0,0.26)'; ctx.beginPath(); ctx.ellipse(fx, fy - 1, D.hum ? 10 * s * (r.scale || 1) : sw, (D.hum ? 3 : 3.4) * s, 0, 0, TAU); ctx.fill(); }
        const side = r.view === 'side';   // o avanço do golpe já está desenhado no sprite (corpo inteiro), por isso não se desloca a figura aqui
        blit(ctx, r, fx, fy - fly, s * (r.scale || 1), side ? (DIE ? (o._df = o._df || (a.face < 0 ? -1 : 1)) : a.face) < 0 : false, a.hurt);
        if (w) Wildlife.fx(ctx, o, w, sp, fx, fy);
    };

    /* desenhos que uma criatura vai precisar, do mais urgente ao menos: parada como está agora, depois a passada nas três vistas (warm.js prepara aos poucos).
       Sem isso, o bicho que surge na tela é pintado quadro a quadro no meio do passo, e entrar num mapa cheio travava no primeiro quadro */
    const FLAPS = { bat: [10, 4], dragon: [5, 6], whelp: [7, 6], ghost: [5, 4] };
    Art.creatureSprites = function (o, def) {
        if (!PX.on()) return null; const kind = PX.Kinds ? PX.Kinds.of(o.dbKey, def) : null, sp = kind ? kind.sp : Art.speciesOf(o.dbKey || '', def), look = kind ? null : Art.NPCLOOK[sp], out = [];
        if (look) {
            const L = npcLook(sp, def, look, o), add = (view, mv, ph) => out.push(() => PX.Hum.frameCanvas(Object.assign({}, L, { view, frame: walkFrame(mv, ph), step: walkStep(mv, ph), atk: 0, sit: !!o.sit })));
            add('front', 0, 0); add('side', 0, 0); return { key: 'n|' + sp + '|' + (o.name || '') + '|' + ((def && def.c1) || '') + ((def && def.c2) || '') + (o.sit ? 's' : ''), now: 1, list: out };
        }
        if (!PX.Mob.has(sp)) return null; const D = PX.Mob.SP[sp], c1 = (def && def.c1) || '#8e44ad', c2 = (def && def.c2) || '#f1c27d', v = kind ? kind.v : '', view = (o._a && o._a.view) || 'side', views = D.sideOnly ? ['side'] : [view].concat(['side', 'front', 'back'].filter((q) => q !== view));
        if (D.own) return Object.assign(D.sprites(view, c1, c2), { key: 'm|' + sp + '|' + c1 + c2 });
        const beat = D.flap ? [D.flap * 12, 12] : FLAPS[sp] || null, add = (q, w, t) => out.push(() => PX.Mob.frame(sp, { view: q, w, run: false, act: 0, c1, c2, v, t }));
        const still = (q) => { const b = beat || D.flick || [1, 1]; for (let i = 0; i < b[1]; i++) add(q, -1, (i + 0.5) / b[0]); };
        still(views[0]); if (!beat && !(o._a && o._a.view)) views.slice(1).forEach(still); const now = out.length;   // ainda não apareceu: não se sabe para que lado vai olhar
        if (!beat) for (const q of views) for (let w = 0; w < (D.nowalk ? 1 : PX.Mob.NW); w++) add(q, w, 0);   // quem bate asa o tempo todo combinaria asa com passada: são quadros demais para guardar
        for (const q of views.slice(1)) still(q);
        return { key: 'm|' + sp + '|' + v + c1 + c2, now, list: out };
    };

    /* ---------------- jogador ---------------- */
    const _pst = {};
    const HEX6 = /^#[0-9a-fA-F]{6}$/;
    function tier(it) {
        const n = String((it && it.name) || '').toLowerCase();
        if (/dragon/.test(n)) return 7; if (/lich|bone/.test(n)) return 6; if (/mithril/.test(n)) return 5; if (/gold/.test(n)) return 4;
        if (/steel/.test(n)) return 3; if (/iron/.test(n)) return 2; if (/bronze/.test(n)) return 1; if (/leather|wood|cloth|linen/.test(n)) return 0;
        const v = Math.max((it && it.bonusDmg) | 0, (it && (it.bonusDef || it.def)) | 0); return v >= 15 ? 6 : v >= 10 ? 5 : v >= 7 ? 3 : v >= 4 ? 2 : 1;
    }
    function gcol(it, fb) {
        if (!it || !it.name) return fb; if (typeof it.col === 'string' && HEX6.test(it.col)) return it.col; const n = it.name.toLowerCase();
        if (n.includes('gold')) return '#e6c24a'; if (n.includes('mithril')) return '#5aa8ff'; if (n.includes('steel')) return '#c3cbd6'; if (n.includes('bone') || n.includes('lich')) return '#e6e0c8';
        if (n.includes('dragon')) return '#a83a2a'; if (n.includes('iron')) return '#9aa3ad'; if (n.includes('bronze')) return '#b8783a'; if (n.includes('wood')) return '#a8743a'; if (n.includes('leather')) return '#8a5a34';
        return fb;
    }
    function helmKind(it) {
        const n = String((it && it.name) || '').toLowerCase(); if (n === 'elmo da horda') return 'horda'; if (it && (it.hat === 'wizard' || it.hat === 'hood')) return it.hat;
        if (/crown|tiara|circlet|^coroa/.test(n)) return 'crown'; const t = tier(it); return t >= 7 ? 'horned' : t === 6 ? 'skull' : t === 5 ? 'winged' : t >= 3 ? 'visor' : 'open';
    }
    function personOpts(view, frame, anim, equip, L) {
        const wp = equip ? equip.weapon : null, sh = equip ? equip.shield : null, body = equip ? equip.body : null, hd = equip ? equip.head : null;
        const atk = anim > 0 ? sin((anim / 15) * PI) : 0, at = anim > 0 ? Math.max(0.02, Math.min(0.98, 1 - anim / 15)) : 0;   // at: o golpe do começo ao fim
        const robe = !!(body && body.robe);
        const o = {
            view, frame, atk, at, sex: L.sex, race: L.race, hairStyle: L.hairStyle | 0, hair: L.hair, skin: L.skin, shirt: robe ? gcol(body, L.shirt) : L.shirt, pants: L.pants,
            beard: (L.sex !== 'f' && (L.beard === 1 || (L.beard === undefined && L.race === 'dwarf'))) ? Art.shade(L.hair || '#5a3a1e', -0.08) : null,
            iris: L.dr ? '#ffc83a' : (Art.dimsOf(L.sex, L.race) || {}).iris, draco: L.dr || null,
            armor: body && !robe ? gcol(body, '#aab3bd') : null, robe,
            helm: hd ? helmKind(hd) : null, helmCol: hd ? gcol(hd, '#b9c2cc') : null,
            wpn: wp ? PX.wkind(wp) : null, wpnCol: wp ? (wp.tool === 'magic' ? (wp.col && HEX6.test(wp.col) ? wp.col : '#6ec8ff') : (wp.tool === 'ranged' && wp.mfm && !wp.msk ? null : gcol(wp, wp.tool === 'ranged' ? '#7a4e2a' : '#b9c2cc'))) : null, wpnForm: wp && typeof wp.mfm === 'string' ? wp.mfm : '',
            shield: sh ? (sh.book || (root.ROYAL && ROYAL.ITEMS[sh.name] || {}).book ? 'book' : root.ROYAL && ROYAL.ITEMS[sh.name] || tier(sh) >= 2 ? 'heater' : 'round') : null, shieldCol: sh ? gcol(sh, '#9aa3ad') : null
        };
        if (body && body.name === 'Capa da Horda' && !L.of && PX.Outfit) PX.Outfit.apply(o, 'horda');   // capa da invasão, por cima da cota
        return L.of && PX.Outfit ? PX.Outfit.apply(o, L.of) : o;
    }
    /* traje por cima da armadura: as formas dos Mímicos das peças cobertas não aparecem */
    function wornEquip(equip, L) { const h = equip && L && L.of && PX.Outfit ? PX.Outfit.hidesGear(L.of) : 0; return h ? Object.assign({}, equip, { head: null }, h > 1 ? { body: null } : null) : equip; }
    Art.drawPlayer = function (ctx, px, py, facing, anim, equip, name, isMain, extra) {
        const gcape = root.GuildBase && !(extra && extra.look && extra.look.of) ? GuildBase.capeOf(name, isMain) : null;   // capa da guilda (o traje VIP, que já tem capa, fica por cima)
        if (!PX.on()) return orig.drawPlayer.call(this, ctx, px, py, facing, anim, equip, name, isMain, gcape ? Object.assign({}, extra, { look: Object.assign({}, (extra && extra.look) || Art.defaultLook(), { gcape: GuildFlag.PAL[gcape.b.c] }) }) : extra);
        extra = extra || {}; const key = name || '_'; const now = performance.now() / 1000;
        const st = Art.pstate(key);   // estado do desenho antigo (para outros módulos que leem pstate)
        const p = _pst[key] || (_pst[key] = { x: px, y: py, mv: 0, ph: 0, view: null, vc: 0, face: 1, fc: 0 });
        const n = Art.steps(p); Art.walkStep(p, px, py, n, isMain, 0.085, 0.095, isMain && root.Stats && root.Stats.running);
        const wv = facing.y < 0 ? 'back' : facing.y > 0 ? 'front' : 'side', wf = facing.x < 0 ? -1 : facing.x > 0 ? 1 : p.face;
        if (!p.view) p.view = wv; else if (!n) { /* mesmo passo do jogo: nada muda */ } else if (wv !== p.view) { if (++p.vc >= 4) { p.view = wv; p.vc = 0; } } else p.vc = 0;
        if (!n) { /* idem */ } else if (wf !== p.face && p.view === 'side') { if (++p.fc >= 3) { p.face = wf; p.fc = 0; } } else if (p.view !== 'side') p.face = wf, p.fc = 0; else p.fc = 0;
        const ride = extra.ride || null; if (ride) { p.view = ride.view; p.face = ride.face; p.mv = 0; }   // montado: olha para onde a montaria olha
        const seat = extra.seat || null; if (seat) { p.view = seat.view; p.face = seat.face; p.mv = 0; py -= seat.up; } const view = p.view, flip = p.face, top = seat ? (seat.lift - seat.sink) * 2 : 0;   // seat: sentado num banco ou cadeira (seat.js)
        const L = extra.look || Art.defaultLook(), D = Art.dimsOf(L.sex, L.race);
        if (extra.sit) { ctx.save(); ctx.beginPath(); ctx.rect(px - 70, py + 8 - 320, 140, 320 - 12); ctx.clip(); }
        else if (!(seat && seat.sit && seat.sit !== 3) && !ride) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(px, py + 8, 10 * D.sx, 3.4, 0, 0, TAU); ctx.fill(); }
        root.__rodOut = !!(isMain && root.Fishing && root.Fishing.rodOut && root.Fishing.rodOut());
        equip = wornEquip(equip, L); const o = personOpts(view, walkFrame(p.mv, p.ph), anim, equip, L); if (gcape && PX.Outfit) PX.Outfit.apply(o, PX.Outfit.flag(gcape.k, gcape.b)); o.step = walkStep(p.mv, p.ph); if (extra.box) o.box = extra.box; if (seat) { o.frame = 0; o.step = -1; o.sit = seat.sit === 3 ? 3 : seat.sit ? 2 : 0; o.lift = seat.lift; o.sink = seat.sink; }
        if (!ride && !seat) alive(o, p.mv <= 0.35 && !anim, now, seedOf(key));
        // batida das asas: contador contínuo por jogador (mudar de parado para correndo não dá pulo na asa)
        const wt = Math.min(0.1, p.wt ? now - p.wt : 0), run = p.mv > 0.35 && !extra.sit && (isMain ? !!(root.Stats && root.Stats.running) : !!(root.Pets && root.Pets.runningOf && root.Pets.runningOf(key))); p.wt = now;
        const wm = p.mv > 0.35 && !extra.sit ? (run ? 'fly' : 'walk') : 'idle'; p.wp = (p.wp || 0) + wt * WBEAT[wm]; o.wg = { u: p.wp, mode: wm };
        if (ride || extra.half) o.mnt = 1; if (ride) { o.frame = 0; o.step = -1; o.ride = !!ride.arms; o.sit = 0; }
        const up = PX.Hum.grow(o) * U;   // o corpo novo é um pouco mais alto: nome, asas e itens Mímicos sobem junto (montado e sentado, nada muda)
        const lx = ride && view === 'side' ? Math.round((ride.lean || 0) * 0.6) * U * flip : 0;   // o tronco inclina: asas e itens Mímicos vão junto
        mine = !!isMain && !extra.sit && !ride; try {   // montado, quem encaixa na tela é a montaria inteira (pets.js)
        mimicFx('under', ctx, px + lx, py + 8 - top, 1, view, flip, equip, o, now);
        blit(ctx, { cv: ride ? rideCanvas(o, ride) : PX.Hum.frameCanvas(o), fx: PX.Hum.FX, fy: PX.Hum.FY, alpha: 1 }, px, py + 8, 1, view === 'side' && flip < 0, 0);
        mimicFx('overlay', ctx, px + lx, py + 8 - top, 1, view, flip, equip, o, now);
        } finally { mine = false; }
        root.__rodOut = false;
        ctx.font = 'bold 11px Arial'; ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 3; const ny = py + 8 - top - (ride ? ride.tag || 0 : 0) - Math.max(0, up) - (L.of === 'rei' || L.of === 'lord' ? 60 : (equip && equip.head) ? (equip.head.hat === 'wizard' ? 66 : 56) : 54); if (L.bd === 'r') { ctx.save(); ctx.shadowColor = '#c77dff'; ctx.shadowBlur = 8 + 5 * sin(now * 2.6); ctx.strokeStyle = 'rgba(90,30,150,0.9)'; ctx.strokeText(name, px, ny); ctx.restore(); } ctx.strokeText(name, px, ny); ctx.fillStyle = isMain ? '#f1c40f' : L.bd === 'r' ? '#ecd2ff' : '#ffffff'; ctx.fillText(name, px, ny); if (L.bd && PX.Outfit) PX.Outfit.badge(ctx, px - ctx.measureText(name).width / 2 - 16, ny - 10.5, L.bd); ctx.textAlign = 'start';
        let ty = ny - 4;
        if (extra.title) { ctx.font = 'italic 10px Georgia, serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ty = ny - 13 * (ctx.canvas._fk || 1); const tt = '‹' + extra.title + '›'; ctx.strokeText(tt, px, ty); ctx.fillStyle = '#e8c469'; ctx.fillText(tt, px, ty); ctx.textAlign = 'start'; ty -= 6; }
        if (extra.emote && root.Emotes) root.Emotes.draw(ctx, px, ty - 4, extra.emote);
        if (root.Fala) root.Fala.mark(ctx, name, px, ty - (extra.emote && extra.emote.until > Date.now() ? 44 : 8));   // ponto do balão de fala: acima do nome, do título e do emote
        if (extra.sit) ctx.restore();
        return { view: view, flip: flip, mv: p.mv, ph: p.ph, D: D };
    };

    /* asas nas costas (item de asa de dragão ou de anjo, raça draconiana) e do elmo alado: base comum de wings.js.
       layer 'under' = atrás do corpo; 'over' = por cima (de costas, e o elmo). x, y = pés. */
    const WBEAT = { idle: 0.42, walk: 1.05, fly: 1.7 };   // batidas por segundo
    function drawWings(layer, ctx, x, y, sc, view, flip, equip, o, now) {
        const W = PX.Wings; if (!W) return; const w = root.Mimic && root.Mimic.wingsOf ? root.Mimic.wingsOf(equip, now) : null; if (!w && !o.draco) return;
        const g = o.wg || { u: now * WBEAT.idle, mode: 'idle' }, back = view === 'back', side = view === 'side', q = PX.Hum.handOf(o), G = PX.Hum.grow(o) * U, bob = G - q.by * U, bx = q.bx * U;   // as asas vão com o tronco: na passada, no golpe e ao respirar
        ctx.save(); ctx.translate(RX(x), RY(y)); ctx.scale((side && flip < 0 ? -1 : 1) * sc, sc);
        if ((layer === 'over') === back) {
            let k = null; if (w && w.body) { const dg = w.body === 'dragon'; k = { kind: w.body, R: dg ? 24 : 23, c1: w.bodyC[dg ? 0 : 1], c2: w.bodyC[dg ? 1 : 0] }; } else if (o.draco) { const Q = PX.dracoPal(o.draco); k = { kind: 'dragon', R: 17, c1: Q.c, c2: Q.h }; }
            if (k) W.pair(ctx, (side ? -4 : 0) + bx, -30 - bob, Object.assign(k, { view, u: g.u, mode: g.mode }));
        }
        if (layer === 'over' && w && w.head) W.pair(ctx, (side ? -4 : 0) + q.dx * U, -46 - G + q.dy * U, { kind: 'feather', R: 9, gap: 5, view, u: g.u, mode: 'idle', c1: w.headC[1], c2: w.headC[0], only: side ? 1 : 0 });
        ctx.restore();
    }

    /* itens Mímicos (mimic.js): aura, olhos, runas e formas desenhados por cima do boneco em pixel.
       "info" traduz as posições do sprite (mãos, cabeça, tronco) para o mesmo sistema do desenho antigo (pés em 0,0; unidades do mundo). */
    function mimicInfo(view, o) {
        const h = PX.Hum.handOf(o), nr = o.sex === 'f' ? U : 0, bob = -h.dy * U + PX.Hum.grow(o) * U, hand = { x: h.x * U, y: h.y * U }, back = view === 'back';   // a mão é a do desenho: anda junto no golpe e na passada
        return { sx: 1, sy: 1.1, bob, hy: -40 - bob, dx: h.dx, bx: h.bx, hand, handL: view === 'side' ? { x: -2, y: -19 - bob } : { x: back ? -11 + nr : 12 - nr, y: -19 - bob } };
    }
    function mimicFx(kind, ctx, x, y, sc, view, flip, equip, o, now) {
        try { drawWings(kind === 'under' ? 'under' : 'over', ctx, x, y, sc, view, flip, equip, o, now); } catch (e) { console.error('[asas]', e); }
        const Mi = root.Mimic; if (!Mi || !equip) return;
        const has = (it) => it && it.mimic; if (!(has(equip.head) || has(equip.body) || has(equip.weapon) || has(equip.shield))) return;
        if (kind === 'under' && !(has(equip.body) && view !== 'back')) return;
        const info = mimicInfo(view, o); info.pxWings = !!PX.Wings; const fl = view === 'side' && flip < 0 ? -1 : 1;
        // formas do Mímico em pixel: desenhadas numa tela de meia resolução (1 px = 1 pixel de arte), limpas e ampliadas sem suavizar
        if (Mi.forms && (has(equip.head) || has(equip.body))) {
            const g = _mfx.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, _MFX.w / 2, _MFX.h / 2);
            const layer = kind === 'under' ? 'under' : 'over', part = (e, dx) => { g.setTransform(fl * 0.5, 0, 0, 0.5, _MFX.ox / 2 + fl * dx, _MFX.oy / 2); Mi.forms(g, view, e, info, now, layer); };   // cada forma acompanha a sua parte: peito com o tronco, elmo com a cabeça
            let drew = false; try { if (has(equip.body)) part({ body: equip.body }, info.bx); if (has(equip.head)) part({ head: equip.head }, info.dx); drew = true; } catch (e) { }
            if (drew) { _mfxClean(g); ctx.save(); ctx.translate(mine ? RX(x) : x, mine ? RY(y) : y); ctx.scale(sc, sc); ctx.imageSmoothingEnabled = false; ctx.drawImage(_mfx.cv, -_MFX.ox, -_MFX.oy, _MFX.w, _MFX.h); ctx.restore(); }
            info.noForms = !!drew;
        }
        if (kind === 'under') { if (!Mi.forms) { ctx.save(); ctx.translate(x, y); ctx.scale(fl * sc, sc); try { Mi.under(ctx, view, equip, info, now); } catch (e) { } ctx.restore(); } return; }
        // brilho, halo, runas e partículas: também em meia resolução, com a transparência em degraus (aura em "camadas" de pixel), somados por cima como luz
        const g = _mfx.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, _MFX.w / 2, _MFX.h / 2);
        g.setTransform(fl * 0.5, 0, 0, 0.5, _MFX.ox / 2 + fl * info.dx, _MFX.oy / 2); info.hand = { x: info.hand.x - info.dx * U, y: info.hand.y };   // olhos e runas vão com a cabeça; a mão já está no lugar
        try { Mi.overlay(g, view, equip, info, now); } catch (e) { }
        _mfxLight(g);
        ctx.save(); ctx.translate(mine ? RX(x) : x, mine ? RY(y) : y); ctx.scale(sc, sc); ctx.imageSmoothingEnabled = false; ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(_mfx.cv, -_MFX.ox, -_MFX.oy, _MFX.w, _MFX.h);
        ctx.restore();
    }
    // limpeza: o que é sólido (alfa alto) vira pixel cheio com cor em degraus e contorno escuro; brilhos suaves (alfa baixo) ficam como estão
    function _mfxClean(g) {
        const W = _MFX.w / 2, H = _MFX.h / 2, im = g.getImageData(0, 0, W, H), d = im.data, solid = new Uint8Array(W * H);
        for (let i = 0, j = 0; i < d.length; i += 4, j++) {
            const a = d[i + 3]; if (a < 110) continue; solid[j] = 1;
            for (let c = 0; c < 3; c++) d[i + c] = Math.min(255, Math.round(d[i + c] / 17) * 17); d[i + 3] = 255;
        }
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const j = y * W + x; if (solid[j]) continue;
            if ((x > 0 && solid[j - 1]) || (x < W - 1 && solid[j + 1]) || (y > 0 && solid[j - W]) || (y < H - 1 && solid[j + W])) { const i = j * 4; d[i] = 27; d[i + 1] = 17; d[i + 2] = 9; d[i + 3] = Math.max(d[i + 3], 200); }
        }
        g.putImageData(im, 0, 0);
    }
    function _mfxLight(g) {
        const W = _MFX.w / 2, H = _MFX.h / 2, im = g.getImageData(0, 0, W, H), d = im.data;
        for (let i = 3; i < d.length; i += 4) { const a = d[i]; d[i] = a < 20 ? 0 : a < 70 ? 56 : a < 130 ? 110 : a < 190 ? 170 : 235; }
        g.putImageData(im, 0, 0);
    }
    const _MFX = { w: 176, h: 136, ox: 88, oy: 112 };   // unidades do mundo; pés em (ox, oy)
    const _mfx = (() => { const cv = document.createElement('canvas'); cv.width = _MFX.w / 2; cv.height = _MFX.h / 2; return { cv, g: cv.getContext('2d', { willReadFrequently: true }) }; })();   // lido de volta a cada quadro: na memória comum, para não esperar a placa de vídeo
    /* ---------------- cavaleiro: cada montaria tem o seu jeito de montar (PX.Pet.RIDE, em pixelpet.js) ---------------- */
    /* o boneco do jogo com o corpo inclinado, uma linha de pixels de cada vez: do quadril para cima vai para a frente (lean);
       pendurado ou de pé, as pernas ficam para trás (trail). De frente e de costas, inclinar encurta o tronco. */
    function rideCanvas(o, ride) {
        const src = PX.Hum.frameCanvas(o), side = o.view === 'side', lean = Math.round(ride.lean || 0), trail = Math.round(ride.trail || 0); if (!lean && !trail) return src;
        const duck = side ? 0 : Math.max(0, Math.round(lean / 3)); if (!side && !duck && !trail) return src; let v = src._ride || (src._ride = new Map()); const key = lean + '|' + trail; if (v.has(key)) return v.get(key);
        const w = src.width, h = src.height, FY = PX.Hum.FY, hip = FY - 9, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
        for (let y = 0; y < h; y++) {
            if (!side) { if (y > hip - 1 - duck && y <= hip - 1) continue; g.drawImage(src, 0, y, w, 1, 0, y + (y < hip ? duck : 0), w, 1); continue; }   // tira linhas do tronco, logo acima do cinto
            const dx = y < hip ? Math.round(lean * Math.min(1.25, (hip - y) / 14)) : -Math.round(trail * (y - hip) / 9); g.drawImage(src, 0, y, w, 1, dx, y, w, 1);
        }
        v.set(key, c); return c;
    }
    /* pernas em pixel, por jeito de montar. p/P = calça, b/B = bota, s = estribo. at = [coluna do quadril, linha do quadril] de lado */
    const LEG = {
        astride: { at: [2, 1], side: ['.oooooo.', 'oppppppo', 'oPPPPppo', '.ooooPpo', '....oPpo', '....oPpo', '....oPpo', '....obbo', '....obbbo', '.....oooo'],
            front: ['.ooo......ooo.', 'oppo......oppo', 'oPpo......opPo', 'oPpo......opPo', 'oPpo......opPo', 'obbo......obbo', 'obbbo....obbbo', '.ooo......ooo.'],
            back: ['.ooo......ooo.', 'oPpo......opPo', 'oPpo......opPo', 'oPpo......opPo', 'oPpo......opPo', 'oBbo......obBo', 'obbo......obbo', '.oo........oo.'] },
        long: { at: [2, 1], side: ['.ooooo..', 'opppppo.', 'oPPPppo.', '.ooPPppo', '...oPppo', '...oPppo', '...oPppo', '...oBbbo', '...oBbbo', '...obbbbo', '...ssssss'],
            front: ['.ooo........ooo.', 'opppo......opppo', 'oPppo......oppPo', '.oPpo......opPo.', '.oPpo......opPo.', '.oBbo......obBo.', '.oBbo......obBo.', 'obbbo......obbbo', 'sssso......ossss'],
            back: ['.ooo........ooo.', 'oPppo......oppPo', 'oPppo......oppPo', '.oPpo......opPo.', '.oPpo......opPo.', '.oBbo......obBo.', '.oBbo......obBo.', '.obbo......obbo.', 'sssso......ossss'] },
        jockey: { at: [2, 2], side: ['...ooooo..', '.oopppppo.', 'oppppppppo', 'oPPPPPpppo', '.oooooPppo', '...ooPppo.', '..oPPpoo..', '..oBbo....', '..obbbo...', '..ssssso..'],
            front: ['.oooo......oooo.', 'oppppo....oppppo', 'oPpppo....opppPo', '.oPPpo....opPPo.', '..oPpo....opPo..', '..oBbo....obBo..', '..obbbo..obbbo..', '..sssso..ossss..'],
            back: ['.oooo......oooo.', 'oPPppo....oppPPo', 'oPPppo....oppPPo', '.oPPpo....opPPo.', '..oPpo....opPo..', '..oBbo....obBo..', '..obbo....obbo..'] },
        tuck: { at: [4, 1], side: ['...ooooooo.', '..opppppppo', '..oPPPPpppo', '...ooooPppo', '..oooPPPpo.', 'oobbPPPpo..', 'obbbooooo..', '.ooo.......'],
            front: ['.oooo....oooo.', 'oppppo..oppppo', 'oPpppo..opppPo', 'oPPppo..oppPPo', '.oPpo....opPo.', '..oo......oo..'],
            back: ['.oooo....oooo.', 'oPPppo..oppPPo', 'oPPppo..oppPPo', 'oPPpo....opPPo', '.obbo....obbo.', '.obBo....oBbo.', '..oo......oo..'] },
        neck: { at: [2, 1], side: ['.oooooooo..', 'oppppppppo.', 'oPPPPPPpppo', '.oooooPPppo', '......oPppo', '......oPppo', '......oPppo', '......oBbbo', '......obbbbo', '.......oooo.'],
            front: ['.oooo......oooo.', 'oppppo....oppppo', 'oPpppo....opppPo', 'oPpppo....opppPo', '.oPpo......opPo.', '.oPpo......opPo.', '.oPpo......opPo.', '.obbo......obbo.', 'obbbo......obbbo', '.ooo........ooo.'],
            back: ['.oooo......oooo.', 'oPPppo....oppPPo', 'oPPpo......opPPo', '.ooo........ooo.'] },
        kneel: { at: [4, 1], side: ['...ooooooo..', '..opppppppo.', '..oPPPPppppo', '.ooPPPPPPppo', 'obbPPPPPPPo.', 'obBoooooooo.', '.oo.........'],
            front: ['..ooo....ooo..', '.oppPo..oPppo.', 'opppPo..oPpppo', 'oppPPo..oPPppo', '.oooo....oooo.'],
            back: ['..ooo....ooo..', '.oPPpo..opPPo.', 'oPPPpo..opPPPo', 'obbbo....obbbo', '.ooo......ooo.'] },
        aside: { at: [3, 1], side: null,   // sentado de lado: as duas pernas juntas, para o lado de quem olha
            front: ['..oooooooo..', '.oppppppppo.', 'opPppppPpppo', 'oPPoppoPPppo', '.oPpooPpo...', '.oPpooPpo...', '.oPpooPpo...', '.obbooBbo...', '.obbboobbbo.', '..oooooooo..'],
            back: ['.oooooooo...', 'oPPPPPPPpo..', 'oPPPPPPPPpo.', '.oooooooPPpo', '.......oPPpo', '.......oPPpo', '.......obbbo', '.......obbbbo', '........ooooo'] }
    };
    function riderLegs(ctx, sx, hipY, view, flip, pants, style) {
        let L = LEG[style] || LEG.astride; if (!L[view]) L = view === 'side' ? LEG.astride : L; const v = L[view] ? view : 'front', pc = pants && HEX6.test(pants) ? pants : '#4a3a2a', rows = L[v];
        const cv = PX.cached('rleg|' + (LEG[style] === L ? style : 'astride') + '|' + v + '|' + pc, () => {
            const w = Math.max.apply(null, rows.map((r) => r.length)), B = new PX.Buf(w, rows.length), r = PX.ramp(pc), bt = PX.ramp('#5a3a22');
            const P = { o: '#1b1109', p: r[2], P: r[1], b: bt[1], B: bt[0], s: '#9aa3b0' };
            rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (P[row[x]]) B.set(x, y, P[row[x]]); });
            return B.canvas();
        });
        const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.save();
        if (v === 'side') { ctx.translate(Math.round(sx), Math.round(hipY - L.at[1] * U)); if (flip < 0) ctx.scale(-1, 1); ctx.drawImage(cv, -L.at[0] * U, 0, cv.width * U, cv.height * U); }
        else { ctx.translate(Math.round(sx), Math.round(hipY - U)); if (flip < 0 && style === 'aside') ctx.scale(-1, 1); ctx.drawImage(cv, -Math.round(cv.width / 2) * U, 0, cv.width * U, cv.height * U); }
        ctx.restore(); ctx.imageSmoothingEnabled = pre;
    }
    /* chamado por pets.js entre a camada de trás e a da frente da montaria. seat = quadril (sentado) ou pés (de pé, pendurado), em unidades do mundo */
    PX.drawRider = function (ctx, seat, id, st, facing, anim, equip, name, isMain, extra) {
        const R = (PX.Pet && PX.Pet.RIDE[id]) || {}, mv = st.mv > 0.3, run = mv && st.run, free = R.hang || R.stand, view = st.view || 'front', look = extra.look || Art.defaultLook();
        const turn = R.turn && view === 'side' && !(anim > 0), up = R.up && mv ? R.up[run ? 1 : 0] * U : 0;
        const ride = { view: turn ? 'front' : view, face: st.face, arms: R.arms, lean: !mv || !R.lean ? 0 : R.lean[run ? 1 : 0], trail: R.hang && mv ? (run ? 6 : 3) : 0, tag: R.hang ? 28 : 0 };
        const of = look && look.of, OF = of && PX.Outfit; if (OF && !free && !turn) OF.cloth(ctx, seat.x, seat.y, view, st.face, of);   // manta do traje (outfits.js)
        const x = seat.x, y = seat.y - up, info = Art.drawPlayer(ctx, x, free ? y - 8 : y + 4, facing, anim, equip, name, isMain, Object.assign({}, extra, { sit: !free, ride }));
        if (!free) riderLegs(ctx, x, y, info.view, info.flip, (OF && OF.apply({}, of).pants) || (look && look.pants) || '#4a3a2a', turn || (R.turn && view !== 'side') ? 'aside' : R.legs);
        return info;
    };
    /* prévia sem nome (painel do Mímico, criação de personagem): mesmo boneco em pixel do jogo */
    const _WPN = { sword: { name: 'Bronze Sword' }, axe: { tool: 'axe', name: 'Bronze Axe' }, pickaxe: { tool: 'pickaxe', name: 'Bronze Pickaxe' }, bow: { tool: 'ranged', name: 'Shortbow' }, staff: { tool: 'magic', name: 'Staff' }, net: { tool: 'net', name: 'Net' } };
    const _EQ = { shield: { name: 'Bronze Shield' }, body: { name: 'Bronze Platebody' }, head: { name: 'Bronze Helm' } };
    Art.drawLook = function (ctx, x, y, look, view, opts) {
        if (!PX.on()) return orig.drawLook.apply(this, arguments);
        opts = opts || {}; const L = look || Art.defaultLook(), sc = opts.scale || 1, now = opts.t !== undefined ? opts.t : performance.now() / 1000; view = view || 'front';
        const eq = wornEquip(opts.equip, L) || { weapon: _WPN[opts.weapon] || null, shield: opts.shield ? _EQ.shield : null, body: opts.body ? _EQ.body : null, head: opts.head ? _EQ.head : null };
        const D = Art.dimsOf(L.sex, L.race) || { sx: 1 };
        ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y, 10 * D.sx * sc, 3.6 * sc, 0, 0, TAU); ctx.fill(); ctx.restore();
        const o = personOpts(view, walkFrame(opts.mv || 0, opts.ph || 0), opts.anim || 0, eq, L), flip = view === 'side' && opts.flip ? -1 : 1; o.step = walkStep(opts.mv || 0, opts.ph || 0); alive(o, !(opts.mv > 0.35) && !(opts.anim > 0), now, 0);
        mimicFx('under', ctx, x, y, sc, view, flip, eq, o, now);
        blit(ctx, { cv: PX.Hum.frameCanvas(o), fx: PX.Hum.FX, fy: PX.Hum.FY, alpha: 1 }, x, y, sc, flip < 0, 0);
        mimicFx('overlay', ctx, x, y, sc, view, flip, eq, o, now);
    };
    try { const st = document.createElement('style'); st.textContent = '#mm-big canvas,#mimic-win .mm-pv canvas,#cg-canvas{image-rendering:pixelated}'; document.head.appendChild(st); } catch (e) { }
    PX.personOpts = personOpts;
})(typeof window !== 'undefined' ? window : globalThis);
