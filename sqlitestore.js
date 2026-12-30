'use strict';
/* Armazenamento opcional em SQLite (STORAGE=sqlite). Usa o módulo embutido node:sqlite (Node 22.5+), sem dependências.
   O servidor continua mantendo tudo em memória; aqui só gravamos as linhas que mudaram (uma por conta), em transação. */
const path = require('path');

/* código de volta da sessão (resumesrv.js): hash, validade, marca da senha e o código anterior */
const SX = ['rh', 'rx', 'pf', 'ph', 'pt', 'rs'], sessX = (s) => { const o = {}; let n = 0; for (const k of SX) if (s[k]) { o[k] = s[k]; n++; } return n ? JSON.stringify(o) : null; };
const sessSig = (s) => s.user + '|' + s.exp + '|' + (s.sid || 0) + '|' + (s.rep ? 1 : 0) + '|' + (sessX(s) || '');

function open(file) {
    const { DatabaseSync } = require('node:sqlite');   // lança erro se a versão do Node não tiver
    const conn = new DatabaseSync(file);
    conn.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
    conn.exec(`CREATE TABLE IF NOT EXISTS users (name TEXT PRIMARY KEY, password TEXT NOT NULL, role TEXT NOT NULL, player TEXT);
               CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT);
               CREATE TABLE IF NOT EXISTS sessions (h TEXT PRIMARY KEY, user TEXT NOT NULL, exp INTEGER NOT NULL);`);
    for (const col of ['sid INTEGER DEFAULT 0', 'rep INTEGER DEFAULT 0', 'x TEXT']) { try { conn.exec('ALTER TABLE sessions ADD COLUMN ' + col); } catch (e) { } }   // sessão única: número da sessão e "derrubada por outro login"
    const cache = { users: new Map(), kv: new Map(), sess: new Map() }; let sessFull = false;   // name -> {pw, role, ref}   |  k -> ref/str
    const st = {
        upU: conn.prepare('INSERT INTO users(name,password,role,player) VALUES(?,?,?,?) ON CONFLICT(name) DO UPDATE SET password=excluded.password, role=excluded.role, player=excluded.player'),
        delU: conn.prepare('DELETE FROM users WHERE name=?'),
        upK: conn.prepare('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v'),
        allU: conn.prepare('SELECT name,password,role,player FROM users'), allK: conn.prepare('SELECT k,v FROM kv'), allS: conn.prepare('SELECT h,user,exp,sid,rep,x FROM sessions'),
        delS: conn.prepare('DELETE FROM sessions'), delS1: conn.prepare('DELETE FROM sessions WHERE h=?'), insS: conn.prepare('INSERT OR REPLACE INTO sessions(h,user,exp,sid,rep,x) VALUES(?,?,?,?,?,?)')
    };
    function isEmpty() { const r = conn.prepare('SELECT (SELECT COUNT(*) FROM users) AS u, (SELECT COUNT(*) FROM kv) AS k').get(); return r.u === 0 && r.k === 0; }
    function load() {
        if (isEmpty()) return null;
        const d = { users: Object.create(null), sessions: Object.create(null) };
        for (const r of st.allU.all()) { let p = null; try { p = r.player ? JSON.parse(r.player) : null; } catch (e) { throw new Error('conta ' + r.name + ' ilegível no SQLite'); } d.users[r.name] = { password: r.password, role: r.role, playerData: p }; }
        for (const r of st.allK.all()) { try { d[r.k] = JSON.parse(r.v); } catch (e) { throw new Error('chave ' + r.k + ' ilegível no SQLite'); } }
        if (d.vivo && typeof d.vivo === 'object') { const c = {}; for (const k of Object.keys(d)) if (k.startsWith('vivo:')) { if (typeof d[k] === 'string' && d[k]) c[k.slice(5)] = d[k]; delete d[k]; } d.vivo.c = Object.assign(c, d.vivo.c); }   // mundo vivo: uma linha por cidade
        for (const r of st.allS.all()) { let x = null; try { x = r.x ? JSON.parse(r.x) : null; } catch (e) { } const s = d.sessions[r.h] = Object.assign({}, x, { user: r.user, exp: r.exp, sid: r.sid || 0, rep: r.rep ? 1 : 0 }); cache.sess.set(r.h, sessSig(s)); }
        return d;
    }
    function save(db) {
        conn.exec('BEGIN');
        try {
            const seen = new Set();
            for (const name of Object.keys(db.users)) {
                const u = db.users[name]; seen.add(name); const c = cache.users.get(name);
                if (c && c.pw === u.password && c.role === u.role && c.ref === u.playerData) continue;
                st.upU.run(name, u.password, u.role, u.playerData ? JSON.stringify(u.playerData) : null); cache.users.set(name, { pw: u.password, role: u.role, ref: u.playerData });
            }
            for (const name of [...cache.users.keys()]) if (!seen.has(name)) { st.delU.run(name); cache.users.delete(name); }
            const kv = { worldData: db.worldData, itemDB: db.itemDB, npcDB: db.npcDB, chat: db.chat, chatVer: db.chatVer, mapVersion: db.mapVersion, trades: db.trades, guilds: db.guilds, blocks: db.blocks, gbase: db.gbase, market: db.market, mobDeaths: db.mobDeaths, specialQuests: db.specialQuests, specialClaims: db.specialClaims, specialProg: db.specialProg, draco: db.draco, ilv: db.ilv, ilg: db.ilg, engage: db.engage, royal: db.royal, rent: db.rent, vivo: db.vivo, mv: db.mv, merc: db.merc, carv: db.carv, rei: db.rei, vip: db.vip, recov: db.recov, adminEnv: db.adminEnv, secV: db.secV, toggles: db.toggles };
            if (db.vivo && db.vivo.c) { const { c, ...resto } = db.vivo; kv.vivo = resto; for (const id of Object.keys(c)) kv['vivo:' + id] = c[id]; for (const k of [...cache.kv.keys()]) if (k.startsWith('vivo:') && !(k in kv)) kv[k] = ''; }   // só a cidade que mudou é regravada
            for (const k of Object.keys(kv)) {
                const big = k === 'worldData' || k === 'itemDB' || k === 'npcDB' || k === 'mv' || k === 'merc' || k === 'carv' || k === 'rei';   // mv, merc, carv e rei: quem cuida troca o objeto quando muda
                if (big && cache.kv.get(k) === kv[k]) continue;   // objetos grandes: compara por referência
                const cid = k.startsWith('vivo:'); if (cid && cache.kv.get(k) === kv[k]) continue; const s = JSON.stringify(kv[k] === undefined ? null : kv[k]); if (!big && cache.kv.get(k) === s) continue;
                st.upK.run(k, s); cache.kv.set(k, big || cid ? kv[k] : s);
            }
            if (sessFull) { st.delS.run(); sessFull = false; }   // depois de um erro o cache é zerado: regrava a tabela inteira uma vez
            const seenS = new Set();   // sessões: só grava as que mudaram e apaga as que sumiram (antes a tabela inteira era regravada a cada gravação)
            for (const h of Object.keys(db.sessions)) { const s = db.sessions[h], sig = sessSig(s); seenS.add(h); if (cache.sess.get(h) === sig) continue; st.insS.run(h, s.user, s.exp, s.sid || 0, s.rep ? 1 : 0, sessX(s)); cache.sess.set(h, sig); }
            for (const h of [...cache.sess.keys()]) if (!seenS.has(h)) { st.delS1.run(h); cache.sess.delete(h); }
            conn.exec('COMMIT');
        } catch (e) { try { conn.exec('ROLLBACK'); } catch (_) { } cache.users.clear(); cache.kv.clear(); cache.sess.clear(); sessFull = true; throw e; }
    }
    /* a conta é gravada quando o objeto playerData é TROCADO (comparação por referência). Quem alterar playerData no lugar deve chamar touch(nome). */
    function touch(name) { cache.users.delete(name); }
    function snapshot(file) { conn.exec("VACUUM INTO '" + file.replace(/'/g, "''") + "'"); }
    function close() { try { conn.close(); } catch (e) { } }
    return { load, save, snapshot, close, touch, file: path.basename(file) };
}
module.exports = { open };
