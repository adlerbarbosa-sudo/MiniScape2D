'use strict';
/* Teste dos pets e montarias em pixel e do jeito de montar (public/pixelpet.js, pixelhook.js, pets.js, stats.js). Uso: node tests/pets.js   (precisa do playwright, como o smoke.js)
   Confere: cada pet dá de verdade o que o painel e a dica da mochila dizem (com o que chega no golpe, no XP, nas moedas, na velocidade e na cura); a aba Dev > Pets muda isso para todos; todos crescem com o nível e mudam de forma no 10, 20 e 30; golem do tamanho de uma árvore; cada montaria com a sua pose; só raro para cima é montável (cliente e servidor);
   andar montado > andar a pé, correr montado > andar montado e > correr a pé; correr gasta o fôlego da montaria e não a energia. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', PW2 = 'Abacate!9xz'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-pets-')), port = 4000 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const enter = async (user, pw) => {
        const page = await (await browser.newContext({ viewport: { width: 1000, height: 700 } })).newPage(); page.on('pageerror', (e) => errs.push(user + ': ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(user + ': ' + m.text().slice(0, 300)); });
        await page.goto(url + '/'); await page.fill('#auth-user', user); await page.fill('#auth-pass', pw); await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!player && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 20000 }); return page;
    };
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const p = await enter('Admin', PW); await p.waitForTimeout(2000);   // os módulos que embrulham o update já entraram
        const art = await p.evaluate(() => {
            const size = (r) => { const q = [r.back, r.front].filter(Boolean), y0 = Math.min(...q.map((v) => v.y)), y1 = Math.max(...q.map((v) => v.y + v.cv.height)); let n = 0; q.forEach((v) => { const d = v.cv.getContext('2d').getImageData(0, 0, v.cv.width, v.cv.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; }); return { h: y1 - y0, n }; };
            const small = [], area = {}; for (const id of Pets.PET_IDS) { const s = [1, 5, 9, 10].map((l) => size(PX.Pet.frame('pet', id, 'side', 'idle', 3, l, 0))); area[id] = s.map((q) => q.n); if (!(s[0].n < s[1].n && s[1].n < s[2].n && s[2].n * 1.25 < s[3].n)) small.push(id + ':' + s.map((q) => q.n)); }
            const poses = {}, same = []; for (const id of Object.keys(PX.Pet.RIDE)) { const k = JSON.stringify(PX.Pet.RIDE[id]); if (poses[k]) same.push(id + '=' + poses[k]); poses[k] = id; }
            return { small, same, golem: size(PX.Pet.frame('pet', 'golem', 'front', 'idle', 3, 10, 0)).h * 2 };
        });
        ok(!art.small.length, 'todo pet cresce e a forma final é bem maior ' + art.small); { const j = await p.evaluate(() => { const px = (r) => [r.back, r.front].filter(Boolean).reduce((n, v) => { const d = v.cv.getContext('2d').getImageData(0, 0, v.cv.width, v.cv.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }, 0), f = (id, l) => px(PX.Pet.frame('pet', id, 'side', 'idle', 3, PetData.petArt(l), 0)); return Pets.PET_IDS.map((id) => [id].concat([10, 20, 30].map((l) => +(f(id, l) / f(id, l - 1)).toFixed(2)))).filter((r) => Math.min(...r.slice(1)) < 1.08).map((r) => r.join(' ')); }); ok(!j.length, 'cada evolução (10, 20 e 30) deixa o pet visivelmente maior ' + j); } ok(!art.same.length, 'cada montaria tem a sua pose ' + art.same); ok(art.golem >= 85 && art.golem <= 135, 'golem evoluído do tamanho de uma árvore (' + art.golem + ' px)');
        const flap = await p.evaluate(() => Object.entries(Pets.cfg.FLAP).filter(([, f]) => !(f[0] < f[1] && f[1] < f[2] && f[2] <= 3)).map(([k]) => k)); ok(!flap.length, 'quem voa bate as asas em ritmo calmo (até 3 por segundo) ' + flap);
        /* só chefe solta pet ou montaria; dragão pequeno não, nem na Fenda, nem pela tabela do admin; dragãozinho só de dragão grande */
        await p.waitForFunction(() => !!npcDB.dragao_cinzas, null, { timeout: 30000 });   // o pacote Terras Sombrias entra um pouco depois
        const drg = await p.evaluate(() => {
            const o = [window.addInvItem, window.saveDataLogic, window.updateUI, window.addPickupText, window.setActionText], n0 = Pets.cfg.dropMul.v, T = {}, r = { leak: [], dry: [], baby: [], adm: [], small: 0, T }; let cur = {}; window.addInvItem = (n) => { cur[n] = 1; return true; }; window.saveDataLogic = window.updateUI = window.addPickupText = window.setActionText = () => { };
            try {
                Pets.cfg.dropMul.v = 400; const run = (k, n) => { cur = {}; for (let i = 0; i < n; i++) Pets.onKill({ dbKey: k }); return Object.keys(cur).sort(); };
                Object.assign(npcDB, { rf_t1: Object.assign({}, npcDB.whelp_base, { group: 'monstro', level: 30 }), rf_t2: Object.assign({}, npcDB.whelp_base, { group: 'chefe' }), rf_t3: Object.assign({}, npcDB.golem_base, { group: 'monstro' }) });
                Object.keys(npcDB).forEach((k) => { const d = npcDB[k], small = d.species === 'whelp', boss = d.group === 'chefe' && !small, w = run(k, boss ? 1000 : 100); if (small) r.small++; if (boss) { T[k] = w; if (!w.length) r.dry.push(k); if (d.species !== 'dragon' && w.some((x) => /Dragãozinho/.test(x))) r.baby.push(k); } else if (w.length) r.leak.push(k + ':' + w); }); ['rf_t1', 'rf_t2', 'rf_t3'].forEach((k) => delete npcDB[k]);
                for (const k of ['whelp_base', 'rat_base']) { const d = npcDB[k], ls = d.lootStr, m = gameMaps[currentMap]; d.lootStr = 'Pet Gato,1,1|Sela Dragão Jovem,1,1|Coins,1,5'; try { for (let i = 0; i < 10000; i++) { const e0 = m.entities.length; dropLootNow({ dbKey: k, x: 0, y: 0, map: currentMap }, true); m.entities.splice(e0).forEach((e) => { if (e.item !== 'Coins') r.adm.push(e.item); }); } } finally { d.lootStr = ls; } }
            } finally { Pets.cfg.dropMul.v = n0; [window.addInvItem, window.saveDataLogic, window.updateUI, window.addPickupText, window.setActionText] = o; } return r;
        }), has = (k, l) => (drg.T[k] || []).join() === l;
        ok(drg.small >= 7 && !drg.leak.length && !drg.adm.length, 'monstro comum e dragão pequeno não soltam pet nem montaria, nem na Fenda, nem pela tabela do admin ' + drg.leak.slice(0, 5) + drg.adm.slice(0, 3));
        ok(Object.keys(drg.T).length > 30 && !drg.dry.length, 'todo chefe solta pet ou montaria (' + Object.keys(drg.T).length + ') ' + drg.dry); ok(!drg.baby.length, 'dragãozinho só sai de dragão ' + drg.baby);
        ok(has('dragon_boss', 'Pet Dragãozinho de Fogo,Pet Fênix Filhote,Sela Cavalo de Fogo,Sela Dragão Jovem') && has('lich_boss', 'Sela Cavalo Esqueleto,Sela Pantera das Sombras') && has('goblin_chief', 'Pet Cachorro') && [['capitao_salteadores', 'Pet Gato'], ['capitao_salteadores', 'Sela Cavalo Marrom'], ['ent_elder', 'Pet Coelho'], ['forgotten_king', 'Sela Cavalo Branco']].every(([k, n]) => (drg.T[k] || []).includes(n) && drg.T[k].includes('Pet Coruja') && Object.keys(drg.T).every((q) => q === k || !drg.T[q].includes(n))) && ['drake', 'black_dragon', 'dragao_cinzas'].every((k) => drg.T[k].filter((x) => /Dragãozinho/.test(x)).length === 2), 'cada chefe solta o que é dele ' + JSON.stringify([drg.T.dragon_boss, drg.T.lich_boss, drg.T.goblin_chief, drg.T.drake]));
        const old = await p.evaluate(() => { const k = [player.pets, player.pet, player.mounts, player.mount]; player.pets = { lobinho: { lvl: 10, xp: 0 }, gato: { lvl: 4, xp: 0 } }; player.pet = { id: 'lobinho', lvl: 10, xp: 0, mode: 'follow' }; player.mounts = { cav_marrom: { lvl: 20, xp: 5 }, cav_branco: 1 }; delete player.petV; Pets.equip('lobinho', true); const r = [player.pets.lobinho.lvl, player.pets.gato.lvl, player.mounts.cav_marrom.lvl, player.mounts.cav_branco.lvl, player.petV, Pets.petCan()]; [player.pets, player.pet, player.mounts, player.mount] = k; return r; });
        ok(old.join() === '30,11,40,1,2,true', 'cópia antiga da conta entra na escala nova e o pet montável continua montável ' + old);
        const lv = await p.evaluate(() => { player.pets = { raposa: { lvl: 1, xp: 0 } }; Pets.equip('raposa', true); let t = 0; const at = {}; while (player.pet.lvl < 30 && t < 1e8) { t += 2000; const a = player.pet.lvl; Pets.onXP(2000); if (player.pet.lvl !== a) at[player.pet.lvl] = t; } return [at[10], at[20], at[30]]; });
        ok(lv[0] > 120000 && lv[1] > 1e6 && lv[2] > 3.3e6 && lv[2] < 4e6, 'XP do jogador até o pet evoluir (10, 20, 30): ' + lv);
        const rule = await p.evaluate(() => { player.pets = {}; player.mounts = {}; for (const i of Pets.PET_IDS) player.pets[i] = { lvl: 30, xp: 0 }; for (const i of Pets.MOUNT_IDS) player.mounts[i] = { lvl: 1, xp: 0 }; const y = [], n = []; for (const i of Pets.PET_IDS) { Pets.equip(i); (Pets.mountPet() ? y : n).push(i); if (Pets.bonus() && !Object.values(Pets.bonus()).some((v) => v > 0)) n.push('sem bônus: ' + i); Pets.dismountPet(); } Pets.unequip(); return { y, n }; });
        ok(rule.y.sort().join() === 'dragao_fogo,dragao_gelo,fada,fenix,golem,lobinho', 'só raro para cima é montável: ' + rule.y); ok(rule.n.sort().join() === 'cachorro,coelho,coruja,gato,raposa,slime', 'comuns e incomuns ficam com o dono e com o bônus: ' + rule.n);
        // o que está escrito no painel é o que o jogo dá: mede cada bônus onde ele vale
        const real = await p.evaluate(() => {
            const T = { xp: 'de XP em tudo', coins: 'de moedas', luck: 'de sorte', dmg: 'de dano', crit: 'de chance', spd: 'de velocidade', regen: 'da vida', mregen: 'da mana' }, st = player.stats, bad = []; let n = 0; const keep = [st.hp, st.maxHp, st.mp, st.maxMp];
            const measure = () => {
                const o = {}, sk = st.skills.fishing;
                const c = [{ type: 'ground_item', item: 'Coins', qty: 100000 }]; Pets.postKill({ dbKey: 'goblin_base' }, c, 0); o.coins = c[0].qty; Stats.invalidate(); o.luck = Stats.luckMul(); o.crit = Stats.critChance() * 100;
                const t = { type: 'enemy', dbKey: 'goblin_base', active: true, hp: 1e9, maxHp: 1e12, x: 0, y: 0, id: 'zz' }; Stats.force('none'); applyDamage(t, 100000, 'combat', 100000); o.dmg = 1e9 - t.hp; pendingCombatLogs.length = 0;
                o.spd = Pets.speedFactor(); st.maxHp = st.maxMp = 1e6; st.hp = st.mp = 1; for (let i = 0; i < 600; i++) Pets.tick(); o.regen = (st.hp - 1) / 1e5; o.mregen = (st.mp - 1) / 1e5;
                const a = sk.xp = 101333; sk.level = 50; addXP('fishing', 100000); o.xp = sk.xp - a; sk.xp = a; return o;   // por último: este XP sobe o pet de nível
            };
            Pets.unequip(); const z = measure();
            for (const id of Pets.PET_IDS) for (const lvl of [1, 10, 20, 30]) {
                Pets.unequip(); player.pets[id] = { lvl, xp: 0 }; Pets.equip(id, true); Pets.open('pet'); const txt = [...document.querySelectorAll('#pets-win .pw-st.rows .r b')].map((b) => b.textContent), m = measure();
                for (const k of Object.keys(T)) { const got = ['regen', 'mregen', 'crit'].includes(k) ? m[k] - z[k] : (m[k] / z[k] - 1) * 100, row = txt.find((x) => x.includes(T[k])), say = row ? parseFloat(row.replace(',', '.').match(/[\d.]+/)[0]) : 0; n++; if (Math.abs(got - say) > 0.11) bad.push(id + ' nv ' + lvl + ' ' + k + ': diz ' + say + ', dá ' + got.toFixed(2)); }
            }
            Pets.close(); Pets.unequip(); [st.hp, st.maxHp, st.mp, st.maxMp] = keep; return { bad, n };
        });
        ok(!real.bad.length, 'cada pet dá o que o painel diz (' + real.n + ' medidas) ' + real.bad.slice(0, 6).join(' | '));
        const tip = await p.evaluate(() => { const o = {}; for (const id of ['gato', 'cachorro', 'coelho']) { const it = Object.assign({}, itemDB['Pet ' + Pets.PETS[id][0]], { desc: 'texto velho' }); showTooltip(it); o[id] = document.querySelector('.tt-desc').textContent; hideTooltip(); } return o; });
        ok(/nível 1: \+1,6% de moedas dos monstros, \+0,8% de velocidade\. No nível 30: \+6,2%/.test(tip.gato) && /\+0,8% de XP em tudo, \+2,4% de dano/.test(tip.cachorro) && /\+0,8% de sorte nos itens que caem, \+1,6% de velocidade/.test(tip.coelho), 'a dica da mochila mostra o bônus de agora, mesmo em item antigo ' + JSON.stringify(tip));
        const once = await p.evaluate(() => ['golem_base', 'rat_base'].map((dbKey) => { const r = Math.random; let n = 0; Math.random = () => { n++; return 0.999; }; const t = { type: 'enemy', dbKey, active: true, hp: 1, maxHp: 1, x: 0, y: 0, id: 'zy', _lootDeferred: true }; const g = Pets.rollCount(); try { applyDamage(t, 5, 'combat', 5); } finally { Math.random = r; } pendingCombatLogs.length = 0; pendingLoot.length = 0; return Pets.rollCount() - g; })); ok(once.join() === '1,0', 'cada morte de chefe sorteia pet ou montaria uma vez só, e a de monstro comum nenhuma: ' + once);
        // velocidade pedida ao jogo (px por quadro), sem depender dos quadros por segundo da máquina
        const sp = await p.evaluate(async () => {
            const real = Stats.tick; let seen = 0; Stats.tick = function () { const r = real.apply(this, arguments); seen = player.speed; return r; }; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
            const both = async () => { const o = []; for (const run of [false, true]) { Stats.setRun(run); await wait(220); o.push(+(seen * (1 + Stats.moveBonus() / 100)).toFixed(2)); } Stats.setRun(false); await wait(60); return o; };
            const out = { pe: await both() }; for (const m of Pets.MOUNT_IDS) { player.mount = m; Pets.mount(); out[m] = await both(); Pets.dismount(); } for (const i of ['lobinho', 'dragao_fogo', 'fenix']) { Pets.equip(i); Pets.mountPet(); out[i] = await both(); Pets.dismountPet(); } Pets.unequip(); Stats.tick = real; return out;
        });
        const bad = Object.keys(sp).filter((k) => k !== 'pe' && !(sp[k][0] > sp.pe[0] * 1.15 && sp[k][1] > sp[k][0] * 1.2 && sp[k][1] > sp.pe[1])); ok(!bad.length, 'andar montado > a pé e correr montado > andar montado ' + JSON.stringify(sp));
        const st = await p.evaluate(async () => {
            const wait = (ms) => new Promise((r) => setTimeout(r, ms)); player.mount = 'cav_marrom'; Pets.mount(); player.energy = 50; Stats.setRun(true); const a = Stats.state(); const iv = setInterval(() => Stats.spd(true), 5); await wait(1200); clearInterval(iv); const b = Stats.state();
            Pets.dismount(); player.mount = 'dragao'; Pets.mount(); await wait(60); const c = Stats.state(); Stats.setRun(false); await wait(900); const d = Stats.state(); Pets.dismount(); return { a: a.breath, b: b.breath, e: b.energy, c: c.breath, d: d.breath };
        });
        ok(st.b < st.a - 2 && st.e > 50, 'correr montado gasta o fôlego da montaria e o jogador descansa ' + JSON.stringify(st)); ok(st.c < st.a - 1, 'trocar de montaria não enche o fôlego'); ok(st.d > st.c, 'parada, a montaria recupera');
        /* ---- servidor e outro jogador ---- */
        await fetch(url + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'Teste2', password: PW2 }) });
        const q = await enter('Teste2', PW2); await q.evaluate(() => { try { Chargen.close(); } catch (e) { } switchMap('floresta', 640, 760); });
        await p.evaluate(() => { switchMap('floresta', 640, 700); Pets.equip('golem'); Pets.mountPet(); }); await q.waitForFunction(() => { const o = Pets._P.others.Admin; return o && o.pet && o.pet.m === 1; }, null, { timeout: 9000 }).then(() => ok(true, 'o outro jogador vê a montaria')).catch(() => ok(false, 'o outro jogador vê a montaria'));
        /* ---- aba Dev > Pets: vale para o outro jogador sem recarregar ---- */
        await q.evaluate(() => { player.pets = { gato: { lvl: 30, xp: 0 } }; player.petV = 2; Pets.equip('gato'); Pets.open('pet'); }); await p.evaluate(() => { document.getElementById('btn-dev').click(); document.getElementById('btn-dev-pets').click(); }); await p.click('#pa-list [data-id="gato"] [data-pa="edit"]'); await p.fill('#pa-form [data-st="coins"]', '20'); await p.fill('#pa-form [data-st="luck"]', '7.5'); const pv = await p.textContent('#pa-prev'); await p.click('#pa-form [data-pa="save"]');
        ok(/Nível 30: \+20% de moedas dos monstros, \+7,5% de sorte/.test(pv), 'a prévia do Dev acompanha o que é digitado ' + pv.slice(0, 200));
        await q.waitForFunction(() => /\+20% de moedas dos monstros/.test(document.getElementById('pets-win').textContent) && Pets.bonus().coins === 20 && Stats.luckMul() > 1.07 && /\+20% de moedas/.test(itemDB['Pet Gato'].desc), null, { timeout: 9000 }).then(() => ok(true, 'bônus trocado no Dev chega ao outro jogador, no painel e na mochila')).catch(() => ok(false, 'bônus trocado no Dev chega ao outro jogador'));
        await p.click('#pa-list [data-id="gato"] [data-pa="edit"]'); await p.click('#pa-form [data-pa="reset"]'); await q.waitForFunction(() => Pets.bonus().coins === 6.2, null, { timeout: 9000 }).then(() => ok(true, 'voltar ao original')).catch(() => ok(false, 'voltar ao original')); await q.evaluate(() => Pets.close());
        await p.evaluate(() => { const o = Pets.fill; Pets.dismountPet(); Pets.equip('gato'); const f = Net.sync; Net.sync = function (d) { Pets._P.pm = false; if (d) { Object.defineProperty(d, 'pet', { value: { id: 'gato', l: 30, m: 1 }, enumerable: true, writable: false }); } return f.apply(this, arguments); }; });
        await q.waitForFunction(() => { const o = Pets._P.others.Admin; return o && o.pet && o.pet.id === 'gato'; }, null, { timeout: 9000 }).catch(() => { }); const g = await q.evaluate(() => (Pets._P.others.Admin || {}).pet); ok(g && g.id === 'gato' && !g.m, 'quem tenta montar num gato aparece a pé para os outros ' + JSON.stringify(g));
        ok(!errs.length, 'sem erros no console ' + errs.slice(0, 3).join(' | '));
    } catch (e) { ok(false, 'exceção: ' + (e && e.stack || e)); } finally { await browser.close(); srv.kill(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }
    console.log(failed ? '\n' + failed + ' falha(s)' : '\ntudo certo'); process.exit(failed ? 1 : 0);
})();
