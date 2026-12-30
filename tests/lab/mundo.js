// grava o mundo de hoje (montado pelo primeiro login do Admin) para o laboratório local
const { world, players, sleep } = require('../resume.js'), fs = require('fs'), zlib = require('zlib');
(async () => { const W = await world(''), errs = [], P = await players(W, [], errs); await sleep(6000);
  const d = await P.admin.evaluate(() => JSON.stringify({ worldData: gameMaps, itemDB, npcDB })); fs.writeFileSync('saida/mundo.json.gz', zlib.gzipSync(d)); console.log(d.length, errs.slice(0, 3));
  await P.admin.screenshot({ path: 'saida/tela.png' }); await P.browser.close(); await W.end(); process.exit(0); })().catch((e) => { console.error(e); process.exit(1); });
