// como é hoje (main): os mesmos lugares
const { start, run, sleep } = require('./base.js');
run(async () => { const S = await start(['Lia'], {}), L = S.Lia, go = async (m, x, y, n) => { await L.evaluate(([m, x, y]) => switchMap(m, x, y), [m, x, y]); await sleep(3500); await S.shot(L, n); }; await go('aventureiros', 640, 560, 'h1-salao'); await go('lumbridge', 1200, 900, 'h2-praca'); await go('estrada_rei', 420, 440, 'h3-estrada'); await go('covil', 850, 560, 'h4-covil'); await S.end(); });
