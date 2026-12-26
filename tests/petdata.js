'use strict';
/* Teste dos números dos pets e montarias (public/petdata.js) e do que o servidor faz com eles. Não precisa de navegador. Uso: node tests/petdata.js
   Confere: conta antiga passa para a escala nova sem perder nível, fase nem força, uma vez só; aba com o jogo antigo não corta nível; curvas; troca de bônus pelo admin (só admin, só valores válidos, chega aos jogadores e continua depois de reiniciar). */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), D = require('../public/petdata'), PW = 'Smoke-Teste-Forte-123', PW2 = 'Abacate!9xz'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };
/* como era antes: bônus no nível 1, 1..10 (a cura e a mana, na unidade nova: % por segundo) */
const OLD = { gato: { coins: 4, spd: 2 }, cachorro: { xp: 2, dmg: 3 }, coelho: { spd: 4, luck: 2 }, raposa: { luck: 4, crit: 2 }, coruja: { xp: 4, mregen: 8 }, slime: { regen: 8, coins: 3 }, lobinho: { dmg: 5, crit: 3 }, fada: { luck: 5, mregen: 10, regen: 4 }, golem: { dmg: 4, regen: 8 }, dragao_gelo: { xp: 6, regen: 10, crit: 2 }, dragao_fogo: { dmg: 7, crit: 4, xp: 3 }, fenix: { xp: 8, luck: 6, coins: 8, regen: 10 } };
const oldBase = (id, l, k) => D.r1(D.r1(OLD[id][k] * (1 + (l - 1) * 0.06)) * (l >= 10 ? 1 : 0.4 + 0.6 * (l - 1) / 9));
const oldNeedP = (l) => Math.round(70 * Math.pow(1.45, l - 1)), oldNeedM = (l) => Math.round(250 * Math.pow(1.2, l - 1));

(async () => {
    const lose = []; let last = 0; const real = (id, l, k) => (k === 'dmg' ? D.r1((Math.pow(1 + oldBase(id, l, k) / 100, 2) - 1) * 100) : oldBase(id, l, k));   // o dano entrava duas vezes no golpe
    for (const id of D.PET_IDS) for (let l = 1; l <= 10; l++) {
        const pd = { pets: { [id]: { lvl: l, xp: l < 10 ? oldNeedP(l) - 1 : 0, name: 'Rex' } }, pet: { id, lvl: l, xp: 0 } }; D.migrate(pd); const n = pd.pets[id].lvl, now = D.statsAt(D.PETS[id][1], n);
        for (const k of Object.keys(OLD[id])) if (k !== 'regen' && k !== 'mregen' && now[k] < real(id, l, k) - 0.11) lose.push(id + l + k + ':' + real(id, l, k) + '>' + now[k]);
        if (n < l || (l >= 10 && n !== 30) || (l < 10 && n >= 30) || pd.pets[id].xp >= D.petNeed(n) || pd.pets[id].name !== 'Rex' || pd.pet.id !== id) lose.push(id + l + '>' + n);
    }
    ok(!lose.length, 'pet de antes fica com o mesmo bônus ou mais, e o do nível máximo continua no máximo ' + lose.slice(0, 5));
    /* cura: antes era % x (1 + Vitalidade/10) x 10 a 3 por segundo; agora é % da vida máxima. Nunca cura menos */
    const heal = []; for (const id of D.PET_IDS) if (OLD[id].regen) for (let L = 1; L <= 99; L++) { const was = oldBase(id, 10, 'regen') / 100 * (1 + Math.floor(L / 10)) * 30, is = (100 + 10 * (L - 1)) * D.PETS[id][1].regen / 100; if (is < was * 0.985) heal.push(id + ' vit ' + L + ': ' + was.toFixed(1) + '>' + is.toFixed(1)); }
    ok(!heal.length, 'a cura por segundo não diminui em nenhum nível de Vitalidade ' + heal.slice(0, 4));
    const bad = []; for (let l = 1; l <= 30; l++) { const pd = { mounts: { a: { lvl: l, xp: l < 30 ? Math.floor(oldNeedM(l) / 2) : 0 } } }; D.migrate(pd); const n = pd.mounts.a; if (D.mountEq(n.lvl) < l - 1e-9 || D.mountStage(n.lvl) !== Math.floor(l / 10) || n.lvl < last || n.xp >= D.mountNeed(n.lvl) || (l === 30 && n.lvl !== 100)) bad.push(l + '>' + n.lvl); last = n.lvl; }
    ok(!bad.length, 'montaria de antes fica na mesma fase, com a mesma velocidade ou mais ' + bad);
    { const pd = { pets: { gato: { lvl: 9, xp: 0 } }, mounts: { cav_marrom: 1 } }; D.migrate(pd); const s = JSON.stringify(pd); ok(!D.migrate(pd) && JSON.stringify(pd) === s, 'a troca de escala acontece uma vez só'); }
    ok(D.petStage(9) === 0 && D.petStage(10) === 1 && D.petStage(20) === 2 && D.petStage(29) === 2 && D.petStage(30) === 3 && [9, 10, 19, 20, 29, 30].map(D.petArt).join() === '3,4,6,7,9,10', 'o pet muda de forma no 10, no 20 e no 30');
    ok([14, 15, 39, 40, 99, 100].map(D.mountStage).join() === '0,1,1,2,2,3', 'a montaria muda de fase no 15, no 40 e no 100');
    ok(D.PET_IDS.every((id) => { for (let l = 2; l <= 30; l++) { const a = D.statsAt(D.PETS[id][1], l - 1), b = D.statsAt(D.PETS[id][1], l); if (Object.keys(b).some((k) => b[k] < a[k])) return false; } return true; }), 'o bônus nunca cai ao subir de nível');
    { const was = 4251, wasM = 246000; ok(D.petCum({ lvl: 30 }) > was * 100 && D.mountCum({ lvl: 100 }) > wasM * 5, 'pet pede ' + Math.round(D.petCum({ lvl: 30 }) / was) + 'x e montaria ' + (D.mountCum({ lvl: 100 }) / wasM).toFixed(1) + 'x o XP de antes até o máximo'); }

    /* ---- servidor ---- */
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-petdata-')), port = 4100 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port; let srv = null;
    const start = async () => { srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0', STORAGE: '' }), stdio: 'ignore' }); for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) return; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); } };
    const stop = async () => { const p = new Promise((r) => srv.once('exit', r)); srv.kill(); await p; };
    const call = async (p, b, t) => (await fetch(url + '/api' + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, t ? { Authorization: 'Bearer ' + t } : {}), body: JSON.stringify(b) })).json();
    const login = async (u, w) => call('/login', { username: u, password: w });
    try {
        await start(); await call('/register', { username: 'Velho', password: PW2 }); let a = await login('Velho', PW2);
        const pd = { balV: 2, inventory: [], bank: [], equipment: {}, stats: { hp: 100, maxHp: 100, mp: 50, maxMp: 50, skills: {} }, pets: { gato: { lvl: 10, xp: 0 }, coelho: { lvl: 5, xp: 100 } }, pet: { id: 'gato', lvl: 10, xp: 0, mode: 'follow' }, mounts: { cav_marrom: { lvl: 20, xp: 0 } }, mount: 'cav_marrom' };
        const s1 = await call('/save', { playerData: pd }, a.token); const me = async () => (await (await fetch(url + '/api/me', { headers: { Authorization: 'Bearer ' + a.token } })).json()).playerData; let p = await me();
        ok(s1.success && p.petV === 2 && p.pets.gato.lvl === 30 && p.pet.lvl === 30 && p.pets.coelho.lvl === 14, 'save de uma aba com o jogo antigo é convertido ' + JSON.stringify(p && [p.petV, p.pets, s1.error]));
        await stop(); const f = path.join(dir, 'database.json'), db = JSON.parse(fs.readFileSync(f, 'utf8')); db.users.Velho.playerData = Object.assign(db.users.Velho.playerData, JSON.parse(JSON.stringify({ pets: pd.pets, pet: pd.pet, mounts: pd.mounts }))); delete db.users.Velho.playerData.petV; fs.writeFileSync(f, JSON.stringify(db)); for (const x of ['.bak', '.tmp']) try { fs.unlinkSync(f + x); } catch (e) { }
        await start(); a = await login('Velho', PW2); p = a.playerData;
        ok(p.petV === 2 && p.pets.gato.lvl === 30 && p.pets.coelho.lvl === 14 && p.mounts.cav_marrom.lvl === 40, 'conta que já existia é convertida quando o servidor sobe ' + JSON.stringify([p.petV, p.pets, p.mounts]));
        await call('/save', { playerData: Object.assign({}, p, { pets: { gato: { lvl: 10, xp: 0 }, coelho: { lvl: 10, xp: 0 } }, pet: { id: 'gato', lvl: 10, xp: 0, mode: 'follow' }, mounts: { cav_marrom: { lvl: 30, xp: 0 } } }) }, a.token); p = await me();
        ok(p.pets.gato.lvl === 30 && p.pet.lvl === 30 && p.pets.coelho.lvl === 14 && p.mounts.cav_marrom.lvl === 40, 'nível nunca desce por causa de um save antigo ' + JSON.stringify([p.pets, p.mounts]));
        /* ---- troca de bônus ---- */
        const adm = await login('Admin', PW), no = await call('/admin/pets', { id: 'gato', st: { coins: 50 } }, a.token); ok(!no.ok, 'jogador comum não troca bônus');
        ok(!(await call('/admin/pets', { id: '__proto__', st: { coins: 5 } }, adm.token)).ok && !(await call('/admin/pets', { id: 'gato', st: 'x' }, adm.token)).ok, 'pet ou bônus inválido é recusado');
        const r = await call('/admin/pets', { id: 'gato', st: { coins: 8.04, luck: 1e9, xp: -5, hack: 9, crit: 'a' } }, adm.token); ok(r.ok && JSON.stringify(r.toggles.pets) === '{"gato":{"coins":8,"luck":50}}', 'só entram atributos conhecidos, dentro do limite ' + JSON.stringify(r.toggles && r.toggles.pets));
        const y = await call('/sync', { map: 'lumbridge', x: 1, y: 1 }, a.token); ok(y.toggles && y.toggles.pets && y.toggles.pets.gato.coins === 8, 'a troca chega ao jogador pelo sync');
        await stop(); await start(); const a2 = await login('Admin', PW), y2 = await call('/sync', { map: 'lumbridge', x: 1, y: 1 }, a2.token); ok(y2.toggles.pets && y2.toggles.pets.gato.luck === 50, 'a troca continua depois de reiniciar');
        const z = await call('/admin/pets', { id: 'gato', reset: true }, a2.token); ok(z.ok && !z.toggles.pets, 'voltar ao original limpa a troca');
    } catch (e) { ok(false, 'exceção: ' + (e && e.stack || e)); } finally { try { srv.kill(); } catch (e) { } try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }
    console.log(failed ? '\n' + failed + ' falha(s)' : '\ntudo certo'); process.exit(failed ? 1 : 0);
})();
