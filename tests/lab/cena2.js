// contrata dois veteranos, vai ao covil, derruba o Dragão Ancestral; o contrato acaba
const { start, run, sleep } = require('./base.js');
run(async () => {
    const S = await start(['Lia'], { video: ['Lia'] }), L = S.Lia, cuts = [], cut = async (f) => { const a = S.at(L); await f(); cuts.push([a, S.at(L)]); };
    await L.evaluate(() => switchMap('aventureiros', 640, 560)); await sleep(3500);
    await cut(async () => { await S.shot(L, 'a1-salao'); await sleep(1500); await L.evaluate(() => { player.destX = 720; player.destY = 470; }); await sleep(1800); await L.evaluate(() => Merc.open()); await sleep(1400); await L.click('[data-al="dragon_boss"]'); await sleep(1300); for (const n of ['bruna', 'teodoro']) { await L.click('[data-g="' + n + '"]'); await sleep(900); } await S.shot(L, 'a2-painel'); await sleep(900); await L.click('.mr-bt [data-go]'); await sleep(3500); await S.shot(L, 'a3-contratados'); await L.evaluate(() => { player.destX = 600; player.destY = 780; }); await sleep(3500); await S.shot(L, 'a4-seguindo'); });
    await L.evaluate(() => switchMap('covil', 870, 760)); await sleep(3000);
    await cut(async () => { await L.evaluate(() => { player.destX = 850; player.destY = 560; }); await sleep(2600); await S.shot(L, 'a5-covil'); await S.fight(L, 'dragon_boss'); for (let i = 0; i < 40; i++) { await sleep(1000); if (i === 5) await S.shot(L, 'a6-luta'); if (i === 11) await S.shot(L, 'a7-luta'); const q = await L.evaluate(() => { const o = gameMaps.covil.entities.find((x) => x.dbKey === 'dragon_boss'); return [o.active !== false, Math.round(o.hp), Math.round(player.stats.hp), Merc.eu() && Merc.eu().fim, JSON.stringify(Merc._.hold())]; }); if (i % 4 === 0) console.log(JSON.stringify(q)); if (!q[0]) break; } await S.stopFight(L); await sleep(1500); await S.shot(L, 'a8-fim'); await sleep(3000); await S.shot(L, 'a9-indo'); await sleep(3500); });
    console.log('restam na tela', await L.evaluate(() => Merc.n() + ' ' + JSON.stringify(Merc.eu()).slice(0, 300))); console.log(JSON.stringify((await S.adm('merc', undefined)).log));
    await S.stopVideo(L, 'mercenarios', cuts, 'crop=928:752:4:4,scale=928:-2'); await S.end();
});
