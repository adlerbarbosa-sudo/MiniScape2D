// primeira olhada: contratar dois, luta e fim; caravana chegando
const { world, players, sleep, until } = require('../resume.js'), fs = require('fs');
(async () => {
    const W = await world(''), errs = [], P = await players(W, ['Lia'], errs), L = P.Lia, A = P.admin, shot = (p, n) => p.screenshot({ path: 'saida/' + n + '.png' }); for (const p of [L, A]) p.on('console', (m) => { if (m.type() === 'error') console.log(p.user, 'ERRO', m.text().slice(0, 300)); });
    const T = (await W.api('/login', { username: 'Admin', password: 'Smoke-Teste-Forte-123' })), tk = T.token; const give = async () => A.evaluate(() => api('/admin/gift', { user: 'Lia', item: 'Coins', qty: 9000 })); console.log('presente', JSON.stringify(await give()).slice(0, 200));
    await L.evaluate(() => { for (const k in player.stats.skills) { player.stats.skills[k].level = 45; } player.stats.maxHp = 600; player.stats.hp = 600; addInvItem('Coins', 5000); addInvItem('Steel Sword', 1); addInvItem('Steel Body', 1); addInvItem('Steel Shield', 1); for (const n of ['Steel Sword', 'Steel Body', 'Steel Shield']) { const it = player.inventory.find((i) => i.name === n); if (it && window.equipItem) equipItem(player.inventory.indexOf(it)); } updateUI(); switchMap('aventureiros', 600, 700); }); await sleep(3500); await shot(L, '1-salao');
    console.log('carv', JSON.stringify(await L.evaluate(() => ({ on: Merc.on(), con: Carv.on(), coins: getInvCount('Coins'), sala: Merc._.sala().length }))));
    await L.evaluate(() => Merc.open()); await sleep(1500); await shot(L, '2-alvo'); await L.evaluate(() => { document.querySelector('[data-al="ork_batedor"],[data-al="wolf_base"],.mr-al').click(); }); await sleep(900); await shot(L, '3-quem');
    console.log(await L.evaluate(() => Merc.H() && JSON.stringify(Merc.H().alvos.slice(0, 80).map((a) => [a.sp, a.lv, a.ch])).slice(0, 1800)));
    await P.browser.close(); await W.end(); console.log('ERROS', JSON.stringify(errs.slice(0, 6))); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
