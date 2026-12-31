const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const PW = 'Smoke-Teste-Forte-123';
async function boot(root, o) { o = o || {}; const port = o.port || 8400 + Math.floor(Math.random() * 900), dir = o.dir || fs.mkdtempSync(path.join(os.tmpdir(), 'ms-lab-')), clock = path.join(dir, 'clock'); if (o.clock) fs.writeFileSync(clock, String(o.clock));
  const srv = spawn(process.execPath, ['server.js'], { cwd: root, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0', MS_TEST_CLOCK_FILE: clock }, o.env || {}), stdio: ['ignore', 'pipe', 'pipe'] }); let log = ''; srv.stdout.on('data', (d) => { log += d; }); srv.stderr.on('data', (d) => { log += d; });
  const H = 'http://127.0.0.1:' + port; for (let i = 0; i < 80; i++) { try { if ((await fetch(H + '/healthz')).ok) break; } catch (e) { } await sleep(200); }
  return { H, dir, clock, srv, port, log: () => log, setClock: (t) => fs.writeFileSync(clock, String(t)), kill: () => srv.kill('SIGKILL') }; }
async function enter(br, S, user, pw, reg, vp, dpr) { const ctx = await br.newContext({ viewport: vp || { width: 1280, height: 720 }, deviceScaleFactor: dpr || 1 }), p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); 
  if (reg) await fetch(S.H + '/api/register', { method: 'POST', headers: { 'content-type': 'application/json', Origin: S.H }, body: JSON.stringify({ username: user, password: pw }) });
  await p.goto(S.H); await p.fill('#auth-user', user); await p.fill('#auth-pass', pw); await p.click('.login-box button[type=submit]'); await p.waitForFunction(() => typeof player !== 'undefined' && player && currentUser && document.getElementById('login-overlay').style.display === 'none', null, { timeout: 60000 }); await sleep(2500); return p; }
module.exports = { boot, enter, sleep, PW };
