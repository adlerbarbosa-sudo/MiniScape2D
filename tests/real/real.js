/* Ctrl+W de verdade: navegador comum aberto numa tela, teclas enviadas pelo sistema. node real.js <nome> <executavel> <antes|depois> */
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'); const [, , name, exe, mode] = process.argv, FX = /firefox/i.test(name), WIN = process.platform === 'win32';
const sleep = (n) => new Promise((r) => setTimeout(r, n)), log = (...a) => console.log('RES', name, mode, '|', ...a);
let ps = null; const pend = []; if (WIN) { ps = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'win.ps1')], { stdio: ['pipe', 'pipe', 'inherit'] }); let b = ''; ps.stdout.on('data', (d) => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { const l = b.slice(0, i).trim(); b = b.slice(i + 1); if (l.startsWith('ok')) (pend.shift() || (() => { }))(l); else if (l) console.log('ps', l); } }); }
const cmd = (c) => new Promise((r) => { pend.push(r); ps.stdin.write(c + '\n'); });
const X = (...a) => { try { return execFileSync('xdotool', a, { encoding: 'utf8' }).trim(); } catch (e) { return ''; } };
const XK = { esc: 'Escape', tab: 'Tab', alt: 'Alt_L', ctrl: 'Control_L' }, xk = (k) => XK[k] || (/^f\d+$/.test(k) ? k.toUpperCase() : k); const down = (k) => WIN ? cmd('down ' + k) : X('keydown', xk(k)), up = (k) => WIN ? cmd('up ' + k) : X('keyup', xk(k)), tap = async (k) => { await down(k); await sleep(60); await up(k); await sleep(60); };
const keep = async (k, ms) => { await down(k); const t = Date.now(); if (!WIN) return sleep(ms); await sleep(Math.min(ms, 500)); while (Date.now() - t < ms) { await down(k); await sleep(33); } };
const click = (x, y) => WIN ? cmd(`click ${x} ${y}`) : X('mousemove', x, y, 'click', 1);
const shot = async (n) => { fs.mkdirSync('shots', { recursive: true }); const f = `shots/${name}-${mode}-${n}`; try { if (WIN) await cmd('shot ' + path.resolve(f + '.jpg')); else execFileSync('import', ['-window', 'root', '-resize', '1280x', '-quality', '82', f + '.jpg']); } catch (e) { console.log('sem foto', e.message); } };
(async () => {
    const P = await require('./proxy.js')(4300 + Math.floor(Math.random() * 400), mode); let br = null;
    const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'perfil-')); if (FX) fs.writeFileSync(path.join(prof, 'user.js'), ['browser.shell.checkDefaultBrowser|false', 'browser.aboutwelcome.enabled|false', 'datareporting.policy.dataSubmissionEnabled|false', 'browser.startup.homepage_override.mstone|"ignore"', 'intl.accept_languages|"pt-BR"', 'browser.tabs.warnOnClose|false', 'termsofuse.bypassNotification|true', 'browser.tabs.closeWindowWithLastTab|false', 'trailhead.firstrun.didSeeAboutWelcome|true'].map((l) => { const [a, b] = l.split('|'); return `user_pref("${a}", ${b});`; }).join('\n'));
    const start = async () => {
        br = spawn(exe, FX ? ['-no-remote', '-profile', prof, '-width', '1360', '-height', '800', P.url] : ['--user-data-dir=' + prof, '--no-first-run', '--lang=pt-BR', '--no-default-browser-check', '--disable-search-engine-choice-screen', '--disable-features=Translate', '--password-store=basic', '--window-size=1360,800', '--window-position=0,0', ...(WIN ? [] : ['--no-sandbox', '--disable-dev-shm-usage']), P.url], { stdio: 'ignore', env: Object.assign({}, process.env, { LANGUAGE: 'pt_BR' }) });
        for (let i = 0; i < 150 && !P.alive(); i++) await sleep(200); if (!P.alive()) throw new Error('o navegador não abriu a página');
        await sleep(1500); await P.ev(`document.getElementById('auth-user').value='Admin';document.getElementById('auth-pass').value='${P.PW}';[...document.querySelectorAll('button')].find(x=>/entrar/i.test(x.textContent)).click();1`);
        let r; for (let i = 0; i < 110; i++) { r = await P.ev(`!!currentUser && !!(gameMaps.vila_real && gameMaps.vila_real.c9) && !window._worldHold && document.getElementById('login-overlay').style.display==='none'`); if (r === true) break; await sleep(500); } if (r !== true) throw new Error('não entrou ' + r);
        await P.ev(`switchMap('vila_real',1200,1000);ensurePlayerFree();document.activeElement&&document.activeElement.blur();1`); await sleep(500);
        if (WIN) await cmd('front ' + (FX ? 'firefox' : /edge/.test(name) ? 'msedge' : 'chrome')); await click(500, 480); await sleep(900); return P.alive();
    };
    const st = () => P.ev(`({w:keys.w,x:Math.round(player.x),y:Math.round(player.y),fs:!!document.fullscreenElement,h:innerHeight,box:!!document.getElementById('quase'),k:__keys.slice(-8).join(' '),foc:document.hasFocus()})`, 1800);
    /* lutar andando para cima: Ctrl apertado, W apertado por um tempo */
    const fight = async (tag, ms) => { const id = P.id(); await down('ctrl'); await sleep(350); await keep('w', ms || 1300); await shot(tag); const s = await st(); await up('w'); await up('ctrl'); await sleep(1600); const live = P.alive(), same = live && P.id() === id; return { live: live && same, s }; };
    try {
        await start(); log('atalhos na página:', await P.ev('!!window.Atalhos')); log('entrou', JSON.stringify(await st()));
        /* 1. janela comum */
        const dica = await (async () => { if (!FX || mode === 'antes') return null; await tap('ctrl'); await sleep(500); await shot('dica'); return P.ev("(document.getElementById('quase')||{}).innerText||''"); })(); if (dica !== null) log('DICA firefox:', JSON.stringify(dica)); let r = await fight('janela'); const asked = r.s === 'SEM RESPOSTA' && !r.live; log('JANELA ctrl+w: página viva =', r.live, 'estado', JSON.stringify(r.s));
        if (mode === 'antes') { await sleep(1500); log('JANELA depois de 3 s viva =', P.alive()); await shot('janela-depois'); return; }
        await tap('esc'); await sleep(1200); let s = await st(); log('JANELA esc na pergunta: viva =', P.alive(), JSON.stringify(s)); await shot('aviso');
        if (!P.alive()) { try { br.kill(); } catch (e) { } await sleep(1500); await start(); }
        /* 2. outros atalhos na janela comum */
        const ids = P.id(); for (const k of ['s', 'd', 'p', 'f', 'j', 'l', 'h', 'r', 'o', 'u', 'a', '1', '2']) { await down('ctrl'); await tap(k); await up('ctrl'); await sleep(120); } for (const k of ['f1', 'f3', 'f6', 'f7', 'alt', 'tab']) { await tap(k); await sleep(150); } await sleep(800); s = await st(); log('OUTROS ATALHOS mesma página =', P.alive() && P.id() === ids, JSON.stringify(s)); await shot('outros'); await P.ev(`try{closeModal()}catch(e){};SkillTree.isOpen()&&SkillTree.close();1`);
        /* 3. tela inteira pelo botão (toque de verdade) */
        await P.ev(`(()=>{const b=document.createElement('button');b.id='tq';b.style.cssText='position:fixed;left:0;top:0;width:100%;height:100%;z-index:99999;opacity:.01';b.onclick=()=>{b.remove();Atalhos.enter()};document.body.appendChild(b);return 1})()`); await click(500, 480); await sleep(2500); s = await st(); log('TELA INTEIRA botão:', JSON.stringify(s)); await click(500, 480); await sleep(500);
        r = await fight('inteira', 1500); log('TELA INTEIRA ctrl+w: viva =', r.live, JSON.stringify(r.s));
        const id2 = P.id(); for (const k of ['t', 'n']) { await down('ctrl'); await tap(k); await up('ctrl'); await sleep(500); } s = await st(); log('TELA INTEIRA ctrl+t e ctrl+n: mesma página em foco =', P.alive() && P.id() === id2 && s.foc, JSON.stringify(s));
        await tap('esc'); await sleep(700); s = await st(); log('TELA INTEIRA um toque no Esc: continua inteira =', s.fs); await down('esc'); await sleep(3000); await up('esc'); await sleep(1200); s = await st(); log('TELA INTEIRA segurar Esc: saiu =', !s.fs); if (s.fs) { await P.ev('Atalhos.leave();1'); await sleep(1000); }
        /* 4. F11 */
        await click(500, 480); await sleep(300); await tap('f11'); await sleep(2500); s = await st(); log('F11:', JSON.stringify(s)); r = await fight('f11', 1200); log('F11 ctrl+w: viva =', r.live, JSON.stringify(r.s)); if (!r.live) { await tap('esc'); await sleep(900); log('F11 depois do Esc viva =', P.alive()); }
        await tap('f11'); await sleep(1500); s = await st(); log('F11 de novo sai:', JSON.stringify(s));
        /* 5. segurar o W por 2 s na janela comum: a pergunta aguenta a repetição? e Espaço, que o jogador aperta sem parar? */
        await click(500, 480); await sleep(400); await down('ctrl'); await sleep(200); await keep('w', 2500); await up('w'); await up('ctrl'); await sleep(500); await tap('esc'); await sleep(1500); log('SEGURAR W 2 s e Esc: viva =', P.alive()); if (P.alive()) { log('estado', JSON.stringify(await st())); }
        /* 5b. Espaço com a pergunta aberta */ if (P.alive()) { await click(500, 480); await sleep(600); const i5 = P.id(); await down('ctrl'); await tap('w'); await up('ctrl'); await sleep(900); await click(700, 600); await sleep(400); log('clicar no jogo com a pergunta aberta: respondeu =', P.alive()); await tap('esc'); await sleep(1300); log('e depois do Esc viva =', P.alive() && P.id() === i5); }
        /* 6. fechar com F5 de propósito: não pergunta */
        const id3 = P.id(); await click(500, 480); await sleep(900); await tap('f5'); await sleep(4000); log('F5: recarregou sem pergunta =', P.alive() && P.id() !== id3);
    } catch (e) { log('ERRO', e.message); await shot('erro'); } finally { try { br.kill(); } catch (e) { } P.end(); if (ps) ps.kill(); setTimeout(() => process.exit(0), 500); }
})();
