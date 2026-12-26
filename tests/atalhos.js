'use strict';
/* Teste dos atalhos do navegador durante o jogo (public/atalhos.js). Uso: node tests/atalhos.js [pasta das fotos]   (precisa do playwright, como o smoke.js)
   Confere o que a página segura e o que deixa passar, os campos de texto, a pergunta antes de fechar (só com o Ctrl apertado) e que Sair, F5 e a volta depois das atualizações não perguntam nada.
   O Ctrl+W de verdade quem trata é a janela do navegador, que este teste não tem. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SHOTS = process.argv[2]; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-atalhos-')), port = 4000 + Math.floor(Math.random() * 900), base = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    try {
        for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 150)); }
        const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); page.setDefaultTimeout(8000); page.on('pageerror', (e) => errs.push(e.message));
        let asked = 0, stay = true; page.on('dialog', (d) => { if (d.type() === 'beforeunload') asked++; return stay ? d.dismiss() : d.accept(); });
        const ready = () => page.waitForFunction(() => { try { return !!currentUser && !!(gameMaps.vila_real && gameMaps.vila_real.c9) && !window._worldHold && !!document.getElementById('menu-bar') && document.getElementById('login-overlay').style.display === 'none'; } catch (e) { return false; } }, null, { timeout: 40000 });
        await page.goto(base + '/'); await page.waitForTimeout(500);
        /* anota, depois de todos, se o apertar ficou seguro */
        const spy = () => page.evaluate(() => { window._k = {}; window.addEventListener('keydown', (e) => { const n = (e.ctrlKey ? 'C' : '') + (e.altKey ? 'A' : '') + (e.shiftKey ? 'S' : '') + '+' + e.key; window._k[n] = false; setTimeout(() => { window._k[n] = e.defaultPrevented; }, 0); }); });
        await spy(); const held = async (combo) => { await page.evaluate(() => { window._k = {}; }); await page.keyboard.press(combo); return page.evaluate(async () => { await new Promise((q) => setTimeout(q, 5)); const k = Object.keys(window._k).filter((n) => !/\+(Control|Shift|Alt)$/.test(n)); return k.length ? window._k[k[0]] : null; }); };
        ok(await held('Control+s') === false, 'na tela de entrada nada é segurado');
        const login = async () => { await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW); await page.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click(); }); await ready(); await page.waitForTimeout(1200); };
        await login(); await page.evaluate(() => { document.activeElement && document.activeElement.blur(); switchMap('vila_real', 1200, 1000); ensurePlayerFree(); });
        const every = async (list, want) => { const bad = []; for (const c of list) { if (await held(c) !== want) bad.push(c); await page.evaluate(() => { try { closeModal(); } catch (e) { } if (SkillTree.isOpen()) SkillTree.close(); }); } return bad.length ? (console.log('       ', bad.join(' ')), false) : true; };
        ok(await every(['w', 'a', 's', 'd', 't', 'n', 'p', 'f', 'g', 'h', 'j', 'k', 'l', 'o', 'u', 'r', 'e', 'q', 'b', 'm', 'i', '1', '5', '9'].map((k) => 'Control+' + k).concat(['Control+Shift+T', 'Control+Shift+W', 'Control+Shift+N', 'Control+Shift+R', 'Control+Shift+D']), true), 'Ctrl com letra ou número: o navegador não faz nada');
        ok(await every(['Alt+d', 'Alt+f', 'Alt+ArrowLeft', 'Alt+ArrowRight', 'Tab', 'F1', 'F3', 'F6', 'F7', 'F10', 'ArrowDown', ' '], true), 'Alt, Tab, F1 a F10, espaço e setas também');
        ok(await every(['Control+c', 'Control+v', 'Control+x', 'Control+=', 'Control+-', 'Control+0', 'Control+Shift+I', 'Control+Shift+J', 'Control+Shift+C', 'F12', 'Alt+F4'], false), 'copiar, colar, zoom e ferramentas do navegador continuam');
        ok(await page.evaluate(() => { const f = (t, o) => Atalhos.holds(Object.assign(new KeyboardEvent('keydown', o), {})); return !f(0, { key: 'F5' }) && !f(0, { key: 'F11' }) && !f(0, { key: '/', ctrlKey: true, altKey: true }) && !f(0, { key: 'w', metaKey: true }); }), 'F5, F11, AltGr e a tecla Command passam');
        /* o jogo continua recebendo as teclas: atacar e andar juntos */
        const walk = await page.evaluate(async () => { ensurePlayerFree(); window._atk = 0; const o = window.tryAttack; window.tryAttack = function () { window._atk++; return o.apply(this, arguments); }; return { x: player.x, y: player.y }; });
        await page.keyboard.down('Control'); await page.keyboard.down('s'); await page.waitForTimeout(700); const mid = await page.evaluate(() => ({ k: keys.s, a: window._atk, d: Math.hypot(player.x - 0, player.y - 0) })); await page.keyboard.up('s'); await page.keyboard.up('Control');
        const end = await page.evaluate(() => ({ x: player.x, y: player.y, k: keys.s })); ok(mid.k && !end.k && Math.hypot(end.x - walk.x, end.y - walk.y) > 5, 'com Ctrl e S apertados o herói anda e para ao soltar'); ok(mid.a > 0, 'e o ataque sai');
        const tab = await page.evaluate(() => window._atk); await page.keyboard.down('w'); await page.keyboard.press('Tab'); const t2 = await page.evaluate(() => ({ a: window._atk, f: document.activeElement.tagName, w: keys.w })); await page.keyboard.up('w'); ok(t2.a === tab + 1 && t2.f === 'BODY' && t2.w, 'Tab também ataca, andando, sem mudar o foco');
        await page.evaluate(() => { openTab('cfg'); document.getElementById('inteira-btn').focus(); }); await page.keyboard.press('Tab'); ok(await page.evaluate((n) => window._atk === n && document.activeElement.id !== 'inteira-btn', t2.a), 'com o foco num botão do painel, Tab só passa para o próximo'); await page.evaluate(() => { document.activeElement.blur(); openTab('inv'); });
        ok(await page.evaluate(() => { let n = 0; for (const [b, t] of [[3, 'mousedown'], [3, 'mouseup'], [4, 'mouseup']]) { const e = new MouseEvent(t, { button: b, bubbles: true, cancelable: true }); document.getElementById('gameCanvas').dispatchEvent(e); if (e.defaultPrevented) n++; } return n === 3; }), 'botões voltar e avançar do mouse são segurados');
        await page.waitForTimeout(1700);
        /* chat: digitar continua normal */
        await page.keyboard.press('Enter'); await page.waitForTimeout(200); await page.keyboard.type("oi / d'água"); ok(await page.inputValue('#chat-input') === "oi / d'água", 'chat: todas as letras entram');
        await page.keyboard.press('Control+a'); await page.keyboard.press('Control+x'); ok(await page.inputValue('#chat-input') === '', 'chat: selecionar tudo e recortar'); await page.keyboard.press('Control+v'); await page.keyboard.press('Control+z'); ok(await page.evaluate(() => document.activeElement.id === 'chat-input'), 'chat: o foco não sai'); await page.fill('#chat-input', ''); await page.keyboard.press('Escape');
        /* a pergunta antes de fechar */
        await page.mouse.click(640, 300); await page.waitForTimeout(700); const leave = async () => { asked = 0; await page.evaluate(() => { location.href = '/healthz?x=' + Math.random(); }).catch(() => { }); await page.waitForTimeout(700); return asked; };
        await page.keyboard.down('Control'); await page.keyboard.down('w'); await page.waitForTimeout(150); const q = await leave(), here = await page.evaluate(() => ({ on: !!window.Atalhos && Atalhos.playing(), w: keys.w, box: (document.getElementById('quase') || {}).innerText || '' })); await page.keyboard.up('w'); await page.keyboard.up('Control');
        ok(q === 1 && here.on, 'página fechando com o Ctrl apertado: o navegador pergunta, e quem fica continua no jogo'); ok(here.w === false, 'e o herói não sai andando sozinho'); ok(/tela inteira/i.test(here.box), 'aparece o aviso com o botão da tela inteira');
        if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, 'aviso.png') }); }
        const r = await page.evaluate(() => { const a = document.getElementById('quase').getBoundingClientRect(); return a.left >= 0 && a.right <= innerWidth && a.top >= 0; }); ok(r, 'o aviso cabe na tela');
        await page.click('#quase .go'); await page.waitForTimeout(600); ok(await page.evaluate(() => document.fullscreenElement === document.documentElement && !document.getElementById('quase')), 'o botão entra em tela inteira e o aviso some');
        await page.evaluate(() => { openTab('cfg'); }); ok(await page.textContent('#inteira-btn') === 'Sair da tela inteira', 'Menu > Interface mostra o botão de sair'); if (SHOTS) { await page.locator('#inteira-btn').scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(SHOTS, 'menu.png') }); }
        /* atualização do jogo: recarrega sozinho, sem pergunta, mesmo com o Ctrl apertado; e a tela inteira volta no primeiro toque */
        await page.evaluate(() => { openTab('inv'); document.activeElement && document.activeElement.blur(); }); await page.waitForTimeout(600);
        asked = 0; await page.keyboard.down('Control'); await page.evaluate(() => { const o = Resume.leaving; Resume.leaving = () => true; setTimeout(() => location.reload(), 0); }); await page.waitForTimeout(1500); await page.keyboard.up('Control'); await ready(); await page.waitForTimeout(1500);
        ok(asked === 0 && await page.evaluate(() => Atalhos.playing()), 'volta depois da atualização: sem pergunta, já dentro do jogo');
        await page.keyboard.press('d'); await page.waitForTimeout(700); ok(await page.evaluate(() => !!document.fullscreenElement), 'e a tela inteira volta no primeiro toque'); await page.click('#inteira-btn', { force: true }).catch(() => { }); await page.evaluate(() => document.exitFullscreen().catch(() => { })); await page.waitForTimeout(400);
        /* fechar de propósito: sem pergunta */
        stay = false; asked = 0; await page.reload(); await ready(); ok(asked === 0, 'F5: sem pergunta'); await page.waitForTimeout(800); await page.mouse.click(640, 300); await page.waitForTimeout(600);
        asked = 0; await page.evaluate(() => { logOut(); }); await page.waitForTimeout(2500); ok(asked === 0 && await page.evaluate(() => !Atalhos.playing()), 'Sair: sem pergunta, e volta à tela de entrada');
        ok(!errs.length, 'sem erros na página ' + errs.join(' | '));
        /* celular: não há botão nem aviso de tela inteira a mais */
        const m = await (await browser.newContext({ viewport: { width: 780, height: 360 }, isMobile: true, hasTouch: true })).newPage(); await m.goto(base + '/?touch=1'); await m.waitForTimeout(800); ok(await m.evaluate(() => !document.getElementById('inteira-btn')), 'celular: nada muda');
    } catch (e) { console.error(e); failed++; } finally { await browser.close(); srv.kill(); await new Promise((r) => setTimeout(r, 400)); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})();
