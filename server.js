'use strict';
/* ============================================================
   MiniScape 2D - Servidor (V81)
   - Contas com senha criptografada (scrypt) + token de sessão
   - Banco em memória, gravado em disco com atraso (sem ler o arquivo a cada requisição)
   - Só admin altera mundo/itens/NPCs, lista contas, faz backup/restauração
   - Chat sanitizado e limitado; remetente vem do servidor (não dá pra falsificar)
   - Servidor escolhe um "host" por mapa para simular os monstros e repassa as posições
   Variáveis de ambiente:
     PORT            porta (padrão 3000)
     ADMIN_USER      nome da conta admin (padrão "Admin")
     ADMIN_PASSWORD  senha do admin (RECOMENDADO definir no Render). Se faltar, é gerada
                     uma senha aleatória e mostrada UMA vez nos logs.
     DATA_DIR        pasta onde salvar database.json (use o disco persistente do Render)
   ============================================================ */
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const util = require('util');
const createSocial = require('./social');
const createPeople = require('./onlinesrv');       // quem está online, mensagens e bloqueio (onlinesrv.js + public/online.js)
const createGuildBase = require('./guildbase');
const createChat = require('./chatsrv');        // conversa: hora de cada linha, quem lê o quê e entrada com o chat limpo (chatsrv.js + public/fala.js)
const createExtras = require('./extras');
const wsServer = require('./wsserver');
const { createCrowd, encode } = require('./crowdsrv');
const { createRitmo } = require('./ritmo');
const createSecurity = require('./security');
const BAL = require('./public/balance.js');        // balanceamento v2 (XP, vida, dano, monstros): mesma fonte do cliente
const QUEDAS = require('./public/quedas.js');       // chance do equipamento na lista de cada monstro
const RECEITAS = require('./public/receitas.js');   // receitas das peças de chefe e os troféus delas
const SKILLNODES = require('./public/skillnodes.js');
const ORA = require('./public/oracaodata.js');     // orações: níveis, Fé e recarga do Milagre, a mesma tabela do cliente
const createSQ = require('./specialquests');
const PETD = require('./public/petdata');   // pets e montarias: níveis, bônus e troca feita pelo admin
const createItemLevel = require('./itemlevelsrv');   // nível do item: marcas, Ferreiro e queda (itemlevelsrv.js + public/itemlevel.js)
const createDraco = require('./dracosrv');   // raça draconiana: quem ascendeu e o reset do personagem (dracosrv.js + public/draconic.js)
const createEngageSrv = require('./engagesrv');   // engajamento: recompensa diária, missões, Códice, maestria, eventos (engagesrv.js + public/engage.js)
const { cleanSQ } = createSQ;
const createVip = require('./vippromo');           // VIP com prazo e promoção de lançamento (vippromo.js + public/vippromo.js)
const createRent = require('./houserent');         // aluguel das casas de jogadores (houserent.js + public/houserent.js)
const createRoyal = require('./royalfavor');      // favores do Rei: provas, relíquias e acesso ao porão (royalfavor.js + public/royalfavor.js)

const createMV = require('./mvsrv');   // missões vivas: humor, motivo e pedido de cada NPC (mvsrv.js, mvmotor.js, mvfatos.js + public/mv.js)
const createRei = require('./reisrv');             // missões do Rei: fama por cidade, carta, luta sob medida e favor por desempenho (reisrv.js, reimissao.js, reisim.js, reitexto.js, reidata.js + public/rei.js)
const createVivo = require('./vivosrv');           // vila viva: NPCs que trabalham, compram e vendem (vivosrv.js, vivosim.js, vivodata.js + public/vivo.js)
const createEstrada = require('./estrada');     // mercenários e caravanas (estrada.js, mercsrv.js, carvsrv.js + public/merc.js e public/carv.js)
const createAccounts = require('./accounts');     // trocar e recuperar senha, senha do Admin (accounts.js + public/account.js)
const createResume = require('./resumesrv');      // fechar salvando todos, código de volta e o que só existia na memória (resumesrv.js + public/resume.js)

const idle = require('./idlekick')(process.env);     // quem fica parado no mundo é avisado e desconectado (idlekick.js + public/idle.js)
const scrypt = util.promisify(crypto.scrypt);
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

const itch = require('./itchpack');   // jogo dentro do itch.io: quem pode abrir em moldura e chamar a API
const app = express();
app.disable('x-powered-by');
/* proxy confiável: só lemos X-Forwarded-For de quem é o nosso proxy. Padrão: Caddy/nginx na mesma máquina (loopback); no Render (RENDER definido), 1 salto.
   TRUST_PROXY sobrescreve: número de saltos, true/false ou lista de IPs/sub-redes (ex.: "loopback, 10.0.0.0/8"). Sem proxy na frente, ninguém consegue forjar o IP e furar os limites por IP. */
const TRUST_PROXY = (() => { const v = String(process.env.TRUST_PROXY || '').trim(); if (!v) return process.env.RENDER ? 1 : 'loopback'; if (/^\d+$/.test(v)) return +v; if (v === 'true') return true; if (v === 'false') return false; return v; })();
app.set('trust proxy', TRUST_PROXY);
app.use((req, res, next) => { if (/%00|\0|%5c|\\|%2e%2e%2f|%2e%2e\//i.test(req.url)) return res.status(400).end('Não foi possível concluir. Tente de novo.'); next(); });   // bytes nulos e tentativas de sair da pasta
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (!itch.on) res.setHeader('X-Frame-Options', 'DENY');   // com o itch.io ligado, quem manda é o frame-ancestors logo abaixo (este cabeçalho não aceita lista de sites)
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
    if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
    /* O jogo usa scripts e handlers inline (onclick), então 'unsafe-inline' é necessário; o resto é fechado: sem plugins, sem <base>, sem iframes, sem formulários externos */
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors " + (itch.on ? itch.ANCESTORS : "'none'"));
    if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
    next();
});
/* CORS restrito: só a própria origem (a API não envia Access-Control-Allow-*). Pedido de outra origem é recusado; "file://" (Origin: null) só vale vindo do próprio computador (modo de desenvolvimento). */
app.use('/api', (req, res, next) => {
    const o = req.headers.origin; if (!o) return next();
    let ok = false; try { ok = new URL(o).host === req.headers.host; } catch (e) { ok = false; }
    if (!ok && o === 'null' && /^(::1|::ffff:127\.0\.0\.1|127\.0\.0\.1)$/.test(req.socket.remoteAddress || '')) { res.setHeader('Access-Control-Allow-Origin', 'null'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'); if (req.method === 'OPTIONS') return res.status(204).end(); ok = true; }
    /* página do jogo hospedada no itch.io (itchpack.js): só os endereços de lá. A sessão vai no cabeçalho Authorization, nunca em cookie, então outro site não age em nome do jogador */
    if (!ok && itch.origin(o)) { res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin'); if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST'); res.setHeader('Access-Control-Max-Age', '7200'); return res.status(204).end(); } ok = true; }
    if (!ok) return res.status(403).json({ error: 'Acesso não permitido.' });
    next();
});
/* fechando para atualizar: ninguém novo entra; depois do último save, nada mais é aceito (o navegador espera e volta sozinho) */
const CLOSING_MSG = 'O jogo está sendo atualizado. Tente de novo em instantes.';
app.use('/api', (req, res, next) => { if (!resume.closing || (!resume.shut && !/^\/(login|register|resume|recover)$/.test(req.path))) return next(); res.set('Connection', 'close').status(503).json({ error: CLOSING_MSG, code: 'CLOSING' }); });
/* limites de corpo por rota: leves aceitam pouco; save exige login antes de ler corpo grande; restauração só admin */
app.use(['/api/login', '/api/register', '/api/resume', '/api/password', '/api/recovery', '/api/recover', '/api/admin/recovery'], express.json({ limit: '4kb' }));
app.use(['/api/chat', '/api/rank', '/api/logout'], express.json({ limit: '4kb' }));
app.use(['/api/house', '/api/market', '/api/social', '/api/guild'], express.json({ limit: '16kb' }));
app.use('/api/sync', express.json({ limit: '64kb' }));
app.use('/api/save', (req, res, next) => auth(req, res, next), (req, res, next) => userLimit('save', 150, 60000)(req, res, next), express.json({ limit: '8mb' }));   // login e limite por usuário ANTES de ler o corpo grande
app.use('/api/restore', (req, res, next) => auth(req, res, () => adminOnly(req, res, () => typedPassword(req, res, next))), express.json({ limit: '30mb' }));
app.use('/api/admin/itemmeta', (req, res, next) => auth(req, res, () => adminOnly(req, res, next)), express.json({ limit: '512kb' }));   // catálogo inteiro (empilha / não empilha) enviado pelo admin
app.use(express.json({ limit: '64kb' }));
app.get('/balance.js', (req, res, next) => {   // XP_RATE (env) chega ao cliente: o mesmo valor vale no navegador e no servidor
    if (!(+process.env.XP_RATE > 0)) return next();
    try { const src = fs.readFileSync(path.join(__dirname, 'public', 'balance.js'), 'utf8'); res.type('application/javascript').set('Cache-Control', 'no-cache').send('self.MS_XP_RATE=' + (+process.env.XP_RATE) + ';\n' + src); } catch (e) { next(); }
});
const _idx = { m: 0, s: '' };   // index.html leva a versão do servidor embutida (window.__BUILD): quem está com a aba antiga aberta descobre que precisa recarregar
app.get(['/', '/index.html'], (req, res, next) => { try { const f = path.join(__dirname, 'public', 'index.html'), st = fs.statSync(f); if (st.mtimeMs !== _idx.m) { _idx.m = st.mtimeMs; _idx.s = fs.readFileSync(f, 'utf8'); } res.set('Cache-Control', 'no-cache'); const k = CLIENT_VER + '|' + _idx.m; if (_idx.k !== k) { _idx.k = k; _idx.out = versioned(_idx.s).replace('<head>', '<head><script>window.__BUILD=' + JSON.stringify(CLIENT_VER) + ';</script>'); } res.type('html').send(_idx.out); } catch (e) { next(); } });
/* scripts e CSS do index.html ganham ?v=<hash do conteúdo>: com a versão no endereço, o navegador guarda por 1 ano e não revalida os ~70 arquivos a cada abertura.
   Mudou o arquivo, muda o hash e o endereço. Pedido com hash que não é o do arquivo (página aberta no meio de uma atualização) não é guardado, para nada novo ficar sob endereço antigo. balance.js fica de fora (o servidor monta com XP_RATE). */
const _fv = new Map();   // arquivo -> { m, h }
function fileVer(rel) {
    const f = path.join(__dirname, 'public', rel); if (!f.startsWith(path.join(__dirname, 'public') + path.sep)) return null;
    try { const st = fs.statSync(f); const c = _fv.get(rel); if (c && c.m === st.mtimeMs) return c.h; const h = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('base64url').slice(0, 10); _fv.set(rel, { m: st.mtimeMs, h }); return h; } catch (e) { return null; }
}
function versioned(html) {
    return html.replace(/(<script\b[^>]*\ssrc=")([\w\-./]+\.js)(")/g, (all, a, rel, b) => { if (rel === 'balance.js' || rel.includes('..')) return all; const h = fileVer(rel); return h ? a + rel + '?v=' + h + b : all; })
        .replace(/(<link\b[^>]*\shref=")([\w\-./]+\.css)(")/g, (all, a, rel, b) => { if (rel.includes('..')) return all; const h = fileVer(rel); return h ? a + rel + '?v=' + h + b : all; });
}
app.use(express.static(path.join(__dirname, 'public'), { dotfiles: 'ignore', index: 'index.html', setHeaders: (res, p) => { if (/\.(js|css)$/.test(p) && res.req && res.req.query && typeof res.req.query.v === 'string' && /^[\w-]{6,16}$/.test(res.req.query.v)) res.setHeader('Cache-Control', fileVer(path.relative(path.join(__dirname, 'public'), p).split(path.sep).join('/')) === res.req.query.v ? 'public, max-age=31536000, immutable' : 'no-store'); else if (/\.(js|html|css|json)$/.test(p)) res.setHeader('Cache-Control', 'no-cache'); } }));   // sempre revalida: ninguém fica com versão velha do jogo
/* versão do cliente = data do arquivo mais novo em public/: o jogo avisa quem está com uma versão velha para recarregar (senão os dois lados não se veem direito) */
let CLIENT_PK = '';   // impressão digital dos arquivos do jogo: o pacote do itch.io só roda os dele se forem iguais a estes
let CLIENT_VER = '0'; function calcVer() { try { let m = 0; const walk = (d, n) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) { if (n < 2) walk(p, n + 1); } else { const t = fs.statSync(p).mtimeMs; if (t > m) m = t; } } }; walk(path.join(__dirname, 'public'), 0); const v = String(Math.round(m)); if (v !== CLIENT_VER) CLIENT_PK = itch.hash(path.join(__dirname, 'public')); CLIENT_VER = v; } catch (e) { } }
calcVer(); setInterval(calcVer, 60000).unref();

/* ---------------- BANCO DE DADOS (em memória + disco) ---------------- */
const DATA_DIR = process.env.DATA_DIR || __dirname;
const DB_FILE = path.join(DATA_DIR, 'database.json');
const ROLES = ['player', 'vip_light', 'vip_full', 'vip_rei', 'admin'];   // vip_light = VIP Nobre, vip_full = VIP Lord, vip_rei = VIP Rei (Balance.VIP); os códigos antigos ficam para ninguém perder o VIP
const NAME_RE = /^[\p{L}\p{N}_.\- ]{2,20}$/u;
const MAP_RE = /^[\w\-]{1,40}$/, INST_RE = /^(?:casa|guilda)_/;   // INST_RE: salas que só existem para um dono (casa_<jogador>, guilda_<chave>)
/* lugar da Fenda Instável escolhido pelo admin: fica com o evento, não no mapa (mudar de lugar não regrava o mundo) */
function cleanSpot(a) { return a && typeof a === 'object' && typeof a.m === 'string' && MAP_RE.test(a.m) && !['casa', 'fenda', 'base_guilda', 'aventureiros', '__proto__', 'constructor', 'prototype'].includes(a.m) && Number.isFinite(a.x) && Number.isFinite(a.y) && a.x >= 0 && a.y >= 0 && a.x <= 20000 && a.y <= 20000 ? { m: a.m, x: Math.round(a.x), y: Math.round(a.y) } : null; }

function emptyDB() {
    return {
        users: Object.create(null), worldData: null, itemDB: null, npcDB: null,
        chat: [], chatVer: 1,
        mapVersion: Date.now(), sessions: Object.create(null),
        mobDeaths: Object.create(null), specialQuests: Object.create(null), specialClaims: Object.create(null), specialProg: Object.create(null), draco: Object.create(null), engage: createEngageSrv.cleanDB(null), royal: createRoyal.cleanDB(null), rent: Object.create(null), vip: Object.create(null), toggles: { fenda: false, especiais: true, colosso: false }
    };
}
function normalizeDB(d) {
    const out = emptyDB();
    if (!d || typeof d !== 'object') return out;
    if (d.users && typeof d.users === 'object') {
        for (const name of Object.keys(d.users)) {
            const u = d.users[name];
            if (!u || typeof u !== 'object' || typeof u.password !== 'string') continue;
            out.users[name] = {
                password: u.password,
                role: ROLES.includes(u.role) ? u.role : 'player',
                playerData: (u.playerData && typeof u.playerData === 'object') ? u.playerData : null
            };
        }
    }
    if (d.worldData && typeof d.worldData === 'object') out.worldData = d.worldData;
    if (d.itemDB && typeof d.itemDB === 'object') { out.itemDB = d.itemDB; delete out.itemDB['Caixa Mímica']; }   // Caixa Mímica foi removida (Mímicos só por presente do admin)
    if (d.npcDB && typeof d.npcDB === 'object') out.npcDB = d.npcDB;
    out.chat = createChat.clean(d.chat);
    out.trades = Object.create(null);
    if (d.trades && typeof d.trades === 'object') for (const id of Object.keys(d.trades)) { const t = d.trades[id]; if (t && typeof t === 'object' && typeof t.a === 'string' && typeof t.b === 'string' && t.offer && t.ok && t.applied) out.trades[id] = t; }
    out.market = createExtras.cleanMarket(d.market);   // mercado/correio validados e sem protótipo (extras.js)
    out.mobDeaths = Object.create(null);   // map -> id -> instante da morte (respawn autoritativo do servidor, sobrevive a reinício)
    if (d.mobDeaths && typeof d.mobDeaths === 'object') for (const mk of Object.keys(d.mobDeaths)) {
        const m = d.mobDeaths[mk]; if (!MAP_RE.test(mk) || INST_RE.test(mk) || !m || typeof m !== 'object') continue; const o = Object.create(null);
        for (const id of Object.keys(m)) if (/^[A-Za-z0-9_\-]{1,30}$/.test(id) && Number.isFinite(m[id]) && m[id] > 0) o[id] = Math.min(m[id], Date.now());
        if (Object.keys(o).length) out.mobDeaths[mk] = o;
    }
    out.specialQuests = Object.create(null); out.specialClaims = Object.create(null); out.specialProg = Object.create(null);   // missões especiais do admin (veja a seção abaixo)
    if (d.specialQuests && typeof d.specialQuests === 'object') for (const id of Object.keys(d.specialQuests)) { const q = cleanSQ(d.specialQuests[id], id); if (q) out.specialQuests[id] = q; }
    if (d.specialClaims && typeof d.specialClaims === 'object') for (const id of Object.keys(d.specialClaims)) { const c = d.specialClaims[id]; if (out.specialQuests[id] && c && typeof c === 'object' && !Array.isArray(c)) { const o = Object.create(null); for (const u of Object.keys(c)) if (Number.isFinite(c[u])) o[u] = c[u]; out.specialClaims[id] = o; } }
    if (d.specialProg && typeof d.specialProg === 'object') for (const id of Object.keys(d.specialProg)) { const c = d.specialProg[id]; if (out.specialQuests[id] && c && typeof c === 'object' && !Array.isArray(c)) { const o = Object.create(null); for (const u of Object.keys(c)) if (Number.isFinite(c[u]) && c[u] >= 0) o[u] = Math.min(1e6, Math.floor(c[u])); out.specialProg[id] = o; } }
    out.toggles = { fenda: !!(d.toggles && d.toggles.fenda === true), especiais: !(d.toggles && d.toggles.especiais === false) };   // eventos ligados/desligados pelo admin (painel Dev > Eventos)
    { const c = PETD.cleanCfg(d.toggles && d.toggles.pets); if (Object.keys(c).length) out.toggles.pets = c; }   // bônus dos pets trocados na aba Dev > Pets
    if (d.toggles && Number.isSafeInteger(d.toggles.fundador) && d.toggles.fundador > 0) out.toggles.fundador = d.toggles.fundador;   // até quando o Pacote Fundador é vendido
    { const at = cleanSpot(d.toggles && d.toggles.fendaEm); if (at) out.toggles.fendaEm = at; }   // onde o admin deixou a Fenda Instável
    { const at = cleanSpot(d.toggles && d.toggles.colossoEm); out.toggles.colosso = !!at && d.toggles.colosso === true; if (at) { out.toggles.colossoEm = at; out.toggles.colossoT = Number.isFinite(d.toggles.colossoT) ? Math.min(d.toggles.colossoT, Date.now()) : 0; } }   // Colosso de Pedra: ligado, onde e desde quando
    out.guilds = Object.create(null);   // guildas (social.js): nome, líder, membros e XP; o que é da base (estandarte, baú, missões) é conferido em guildbase.js
    out.gbase = createGuildBase.cleanDB(d.gbase);
    if (d.guilds && typeof d.guilds === 'object') for (const id of Object.keys(d.guilds).slice(0, 2000)) { const g = d.guilds[id]; if (!g || typeof g !== 'object' || typeof g.name !== 'string' || !Array.isArray(g.members)) continue; const ms = g.members.filter((m) => typeof m === 'string' && hasOwn(out.users, m)).slice(0, 20); if (!ms.length) continue; out.guilds[String(id).slice(0, 40)] = createGuildBase.cleanGuild(g, { name: g.name.slice(0, 16), leader: ms.includes(g.leader) ? g.leader : ms[0], members: ms, xp: Math.max(0, Math.min(2e9, Math.floor(Number(g.xp) || 0))), t: Number(g.t) || 0 }); }
    out.blocks = createPeople.cleanBlocks(d.blocks, out.users);   // quem cada jogador bloqueou (onlinesrv.js)
    out.draco = createDraco.cleanDB(d.draco, out.users);   // contas draconianas
    out.ilg = createItemLevel.cleanGems(d.ilg, out.users);   // gemas de raridade
    out.ilv = createItemLevel.cleanDB(d.ilv, out.users);   // nível e raridade de cada peça
    out.engage = createEngageSrv.cleanDB(d.engage);   // estado de engajamento por conta (diária, missões, Códice, placar)
    out.royal = createRoyal.cleanDB(d.royal);   // favores do Rei: desafios, andamento e o que cada jogador já ganhou
    out.vip = createVip.cleanDB(d.vip, out.users);   // VIP com prazo: quando a conta nasceu e até quando vale
    out.recov = createAccounts.cleanDB(d.recov, out.users);   // códigos de recuperação de senha (só o hash)
    if (d.adminEnv && typeof d.adminEnv.u === 'string' && typeof d.adminEnv.h === 'string') out.adminEnv = { u: d.adminEnv.u, h: d.adminEnv.h }; if (d.secV) out.secV = 1;
    out.vivo = createVivo.cleanDB(d.vivo);   // vila viva
    out.mv = createMV.cleanDB(d.mv);   // missões vivas
    createEstrada.cleanDB(d, out);   // mercenários e caravanas
    out.rei = createRei.cleanDB(d.rei);   // missões do Rei
    out.rent = createRent.cleanDB(d.rent, out.users);   // aluguel das casas: até quando cada uma está paga
    if (out.worldData) healWorld(out.worldData);
    if (Number.isFinite(d.mapVersion)) out.mapVersion = d.mapVersion;
    if (d.sessions && typeof d.sessions === 'object') {
        for (const h of Object.keys(d.sessions)) { const s = d.sessions[h]; if (s && typeof s.user === 'string' && Number.isFinite(s.exp) && s.exp > Date.now() && /^[0-9a-f]{64}$/.test(h)) out.sessions[h] = { user: s.user, exp: s.exp, sid: Number.isFinite(s.sid) ? s.sid : 0, rep: s.rep ? 1 : 0 }; if (!out.sessions[h]) continue; if (s.rs) out.sessions[h].rs = 1; if (Number.isFinite(s.cs)) out.sessions[h].cs = s.cs;
            if (/^[0-9a-f]{64}$/.test(s.rh) && Number.isFinite(s.rx) && /^[0-9a-f]{16}$/.test(s.pf)) { const o = out.sessions[h]; o.rh = s.rh; o.rx = s.rx; o.pf = s.pf; if (/^[0-9a-f]{64}$/.test(s.ph) && Number.isFinite(s.pt)) { o.ph = s.ph; o.pt = s.pt; } } }   // código de volta (resumesrv.js)
    }
    return out;
}
let recoveredFromBackup = false;   // true se o banco foi lido de uma cópia (o 1º flush não pode copiar o arquivo principal ruim por cima do .bak)
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
function backupCandidates() {   // do mais novo para o mais antigo: .tmp (se estiver completo), .bak, snapshots de hora em hora
    const c = [DB_FILE + '.tmp', DB_FILE + '.bak'];
    try { const dir = path.join(DATA_DIR, 'backups'); for (const f of fs.readdirSync(dir).filter(f => /^database-.*\.json$/.test(f)).sort().reverse()) c.push(path.join(dir, f)); } catch (e) { }
    return c;
}
function recoverFromCopies(why) {
    for (const f of backupCandidates()) {
        try { if (!fs.existsSync(f)) continue; const d = normalizeDB(readJson(f)); recoveredFromBackup = true; console.error('[DB] ' + why + ' -> restaurado de ' + f + ' (' + Object.keys(d.users).length + ' conta(s))'); return d; }
        catch (e) { console.error('[DB] ' + f + ' ilegível:', e.message); }
    }
    return null;
}
function loadJsonDB() {
    if (!fs.existsSync(DB_FILE)) {
        const r = recoverFromCopies('database.json ausente'); if (r) return r;
        if (!sql && fs.existsSync(path.join(DATA_DIR, 'database.sqlite'))) { console.error('[DB] existe database.sqlite em ' + DATA_DIR + ' mas STORAGE=sqlite não está definido: NÃO vou iniciar vazio. Defina STORAGE=sqlite (ou mova o arquivo se quiser mesmo recomeçar).'); process.exit(1); }
        return emptyDB();   // sem nenhuma cópia: instalação nova
    }
    try { return normalizeDB(readJson(DB_FILE)); }
    catch (e) {
        console.error('[DB] database.json ilegível:', e.message);
        try { const n = fs.readdirSync(DATA_DIR).filter(f => f.startsWith('database.json.corrompido-')).length; if (n < 3) fs.copyFileSync(DB_FILE, DB_FILE + '.corrompido-' + Date.now()); } catch (_) { }   // guarda até 3 cópias do arquivo ruim (um loop de reinício não enche o disco)
        const r = recoverFromCopies('database.json corrompido'); if (r) return r;
        console.error('[DB] NÃO vou iniciar com banco vazio para não apagar suas contas. Restaure um arquivo da pasta backups/ ou corrija database.json.'); process.exit(1);
    }
}
/* STORAGE=sqlite grava em SQLite (node:sqlite, Node 22.5+); o padrão continua sendo database.json. Na 1ª vez, o JSON existente é importado (o arquivo original é mantido). */
/* Trava do banco antigo: quando o jogo passou a gravar em SQLite, o database.json ficou parado no tempo. Se o SQLite foi gravado por último e não dá para usá-lo, o servidor NÃO inicia:
   subir com o JSON velho faria todo mundo voltar no tempo. As datas são lidas antes de abrir qualquer arquivo. Com o JSON mais novo (o jogo está mesmo em JSON), nada muda. */
const SQL_FILE = path.join(DATA_DIR, 'database.sqlite'), lastWrite = (l) => { let t = 0; for (const f of l) try { const s = fs.statSync(f); if (s.size > 0) t = Math.max(t, s.mtimeMs); } catch (e) { } return t; };
const copiesOf = (ext) => { try { const d = path.join(DATA_DIR, 'backups'); return fs.readdirSync(d).filter((f) => f.startsWith('database-') && f.endsWith(ext)).map((f) => path.join(d, f)); } catch (e) { return []; } };
const jsonAt = lastWrite([DB_FILE, DB_FILE + '.tmp', DB_FILE + '.bak', ...copiesOf('.json')]), sqlCopyAt = lastWrite(copiesOf('.sqlite')), sqlAt = Math.max(sqlCopyAt, lastWrite([SQL_FILE, SQL_FILE + '-wal']));
function refuseOld(why, at) {
    if (!(at > jsonAt)) return; const last = copiesOf('.sqlite').sort().pop();
    console.error('[DB] ' + why + '\n[DB] NÃO vou iniciar com o banco antigo (database.json): todo mundo voltaria no tempo. Nada foi apagado nem alterado em ' + DATA_DIR + '.\n[DB] Para voltar: resolva o motivo acima' + (last ? ', ou pare o jogo, guarde database.sqlite (e -wal/-shm) em outro nome, copie ' + last + ' como database.sqlite e inicie de novo' : '') + '.'); process.exit(1);
}
let sql = null;
if ((process.env.STORAGE || '').toLowerCase() === 'sqlite') {
    try { fs.mkdirSync(DATA_DIR, { recursive: true }); sql = require('./sqlitestore').open(SQL_FILE); }
    catch (e) { refuseOld('database.sqlite não abriu: ' + e.message, sqlAt); console.error('[DB] SQLite indisponível (' + e.message + '). Usando database.json.'); sql = null; }
} else refuseOld('o jogo já grava em database.sqlite, mas STORAGE=sqlite não está definido.', sqlAt);
function loadDB() {
    if (!sql) return loadJsonDB();
    let d = null;
    try { d = sql.load(); } catch (e) { console.error('[DB] SQLite ilegível:', e.message, '— NÃO vou iniciar vazio para não apagar suas contas.'); process.exit(1); }
    if (d) return normalizeDB(d);
    refuseOld('database.sqlite está vazio ou sumiu, mas há cópias dele em backups/.', sqlCopyAt);
    const migrated = loadJsonDB();   // banco SQL vazio: importa o JSON (ou começa do zero se não houver)
    try { sql.save(migrated); console.log('[DB] SQLite inicializado com ' + Object.keys(migrated.users).length + ' conta(s).'); } catch (e) { console.error('[DB] falha ao inicializar o SQLite:', e.message); process.exit(1); }
    return migrated;
}
let db = loadDB();
/* antes da primeira vez com o mundo vivo: uma cópia do banco como ele estava, fora do rodízio das outras (nunca é apagada). healthz diz `cp` quando ela existe */
let copiaVivo = 0;
try {
    const dir = path.join(DATA_DIR, 'backups'), tem = () => { try { return fs.readdirSync(dir).some((f) => /^antes-do-mundo-vivo-.*\.(sqlite|json)$/.test(f)); } catch (e) { return false; } };
    if (!(db.vivo && db.vivo.w) && Object.keys(db.users || {}).length && !tem()) {
        fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, 'antes-do-mundo-vivo-' + new Date().toISOString().replace(/[:.]/g, '-')), json = path.join(DATA_DIR, 'database.json');
        if (sql) { sql.snapshot(f + '.sqlite.tmp'); fs.renameSync(f + '.sqlite.tmp', f + '.sqlite'); } else if (fs.existsSync(json)) { fs.copyFileSync(json, f + '.json.tmp'); fs.renameSync(f + '.json.tmp', f + '.json'); }
        console.log('[DB] cópia antes do mundo vivo: ' + f);
    }
    if (tem()) copiaVivo = 1;
} catch (e) { console.error('[DB] a cópia antes do mundo vivo falhou:', e.message); }
let humor = null;   // missões vivas (mvsrv.js)
let vivo = null;   // vila viva (criada no fim: precisa de quase tudo)
let estrada = null;   // mercenários e caravanas (idem)
let rei = null, reiOff = 0;   // missões do Rei (criada junto da vila viva). reiOff: quanto o servidor ficou parado
let eng = null;   // engajamento (criado depois: precisa de extras/activePlayers)
const sec = createSecurity({ dataDir: DATA_DIR, root: __dirname, getDB: () => db, extraMob: (m, id) => extraMob(m, id) });
const SEC_IP = (req) => String(req.ip || '').replace(/^::ffff:/, '');
let worldStr = db.worldData ? JSON.stringify(db.worldData) : '';
let dbStr = JSON.stringify([db.itemDB, db.npcDB]);

let dirty = false, flushTimer = null, lastSnap = 0, lastFlushMs = 0, lastBak = 0, flushErrs = 0;
let balMigrated = null;   // resultado da migração de balanceamento no início (aplicada depois que as funções de gravação existem)
/* O banco é regravado inteiro (JSON). Com milhares de contas isso custa CPU: o intervalo cresce com a duração da última gravação (8x), sem nunca passar de 30 s. STORAGE=sqlite só grava o que mudou. */
/* SQLite grava a conta quando o objeto playerData é trocado. Quem alterar playerData no lugar chama touchUser(nome). */
function touchUser(name) { if (sql && sql.touch) sql.touch(name); markDirty(); }
function markDirty() { dirty = true; if (!flushTimer) flushTimer = setTimeout(flushDB, Math.min(30000, Math.max(1500, lastFlushMs * 8))); }
/* operações que mexem em itens/moedas (mercado, troca, presente, missão, save com pendência) gravam NA HORA antes de responder: uma queda logo depois não faz o servidor "esquecer" algo que o cliente já viu.
   Se o banco for grande (gravação lenta), cai para um atraso curto (50 ms) para não travar o servidor. */
function persistNow() {
    dirty = true;
    if (lastFlushMs < 150) { flushDB(true); dirty = true; if (!flushTimer) flushTimer = setTimeout(flushDB, 1500); }   // grava já (sem fsync: sobrevive a kill -9) e confirma com fsync logo depois
    else { if (flushTimer) clearTimeout(flushTimer); flushTimer = setTimeout(flushDB, 50); }
}
/* mundo + catálogos já serializados (login e /api/map), com uma etiqueta do conteúdo (wtag) para o navegador guardar e não baixar de novo.
   A etiqueta vem do conteúdo, não do mapVersion: mudanças que não sobem a versão (migrações no início) também trocam a etiqueta. Refeito no máx. a cada 30 s. */
let _wp = { t: 0, ver: null, w: null, i: null, n: null, str: '', tag: '' };
function worldPack() {
    const now = Date.now();
    if (_wp.str && _wp.ver === db.mapVersion && _wp.w === db.worldData && _wp.i === db.itemDB && _wp.n === db.npcDB && now - _wp.t < 30000) return _wp;
    const str = JSON.stringify({ worldData: db.worldData, itemDB: db.itemDB, npcDB: db.npcDB });
    const tag = str === _wp.str ? _wp.tag : crypto.createHash('sha256').update(str).digest('base64url').slice(0, 22);
    _wp = { t: now, ver: db.mapVersion, w: db.worldData, i: db.itemDB, n: db.npcDB, str, tag }; return _wp;
}
/* ---------- balanceamento v2: migração única das contas, do catálogo de monstros e do mundo salvo (idempotente: playerData.balV, def.balV) ---------- */
/* chance do equipamento na lista dos monstros (public/quedas.js). Uma vez por monstro: o que o admin mudou à mão, antes ou depois, fica */
function dropRates() {
    const r = QUEDAS.apply(db.npcDB); if (r.n || r.kept.length) { console.log('[quedas] ' + r.n + ' chance(s) de equipamento ajustada(s)' + (r.kept.length ? '; mantido o que foi mudado no Dev: ' + r.kept.join(' | ') : '')); sec.slog('QUEDAS', '-', '-', r.n + ' chances de equipamento ajustadas' + (r.kept.length ? '; mantidas as do Dev: ' + r.kept.join(' | ').slice(0, 600) : '')); } return r.n;
}
/* receitas das peças de chefe e troféus (public/receitas.js). Também uma vez por peça e por monstro */
function bossRecipes() { const n = RECEITAS.apply(db.itemDB, db.npcDB); if (n) { console.log('[receitas] ' + n + ' mudança(s): peças de chefe com receita e troféus na lista dos chefes'); sec.slog('RECEITAS', '-', '-', n + ' mudanças: receitas das peças de chefe e troféus'); } return n; }
function balanceMigrate() {
    const out = { accounts: 0, mobs: 0, ents: 0, pets: 0, drops: 0 };
    const treeBonus = (tree, lv) => { const r = SKILLNODES.clean(tree, lv, Date.now()), b = SKILLNODES.bonusAll(r.tree); return { hp: b.maxHp || 0, mp: b.maxMp || 0 }; };
    for (const name of Object.keys(db.users)) { const u = db.users[name]; if (u && u.playerData && typeof u.playerData === 'object' && !(u.playerData.balV >= BAL.VERSION)) { try { BAL.migratePlayer(u.playerData, { tree: treeBonus }); out.accounts++; } catch (e) { console.error('[balanceamento] conta ' + name + ':', e.message); } } }
    for (const name of Object.keys(db.users)) { const u = db.users[name]; try { if (u && PETD.migrate(u.playerData)) { out.pets++; touchUser(name); } } catch (e) { console.error('[pets] conta ' + name + ':', e.message); } }   // níveis de pet 1..30 e de montaria 1..100, uma vez só
    if (db.npcDB) { out.mobs = BAL.applyNpcDB(db.npcDB); out.drops = dropRates() + bossRecipes(); }
    if (db.worldData) out.ents = BAL.applyWorld(db.worldData, db.npcDB || {});
    return out;
}
try { balMigrated = balanceMigrate(); if (balMigrated.accounts || balMigrated.mobs || balMigrated.ents || balMigrated.drops) { console.log('[balanceamento] migrado: ' + balMigrated.accounts + ' conta(s), ' + balMigrated.mobs + ' monstro(s) do catálogo, ' + balMigrated.ents + ' criatura(s) do mundo.'); worldStr = db.worldData ? JSON.stringify(db.worldData) : ''; dbStr = JSON.stringify([db.itemDB, db.npcDB]); markDirty(); } } catch (e) { console.error('[balanceamento] falha na migração:', e); }
/* layout: em Pedralta os dois bancos ficavam no meio da praça, tampando a estrada do norte. Vão para o canto nordeste da praça, colados (viram um prédio de banco só).
   Só mexe se ainda estiverem exatamente na posição antiga, então um ajuste feito à mão pelo admin nunca é desfeito. */
function layoutMigrate() {
    const m = db.worldData && hasOwn(db.worldData, 'pedralta') ? db.worldData.pedralta : null; if (!m || m.ed || !Array.isArray(m.entities)) return 0;
    const at = (x, y) => m.entities.find((o) => o && o.type === 'bank' && o.x === x && o.y === y);
    const a = at(830, 560), b = at(920, 560); if (!a || !b) return 0;
    a.x = 965; a.y = 530; b.x = 1045; b.y = 530; return 2;
}
/* kit da ferraria: fornalha e bigorna soltas perto de uma ferraria vão para a frente da forja dela (a forja vira a fornalha, a bigorna do desenho vira a bigorna).
   Só as que ainda estão na posição original do mapa; o que o admin mexeu à mão fica como está. */
const SMITH_KIT = { lumbridge: [[1400, 320], [['furnace', 1700, 380], ['anvil', 1700, 490]]], mina: [[260, 220], [['furnace', 600, 260], ['anvil', 690, 300]]], vila_real: [[1160, 821], [['anvil', 1426, 940]]], pedralta: [[240, 311], [['furnace', 420, 560]]] };
function smithKitMigrate() {
    let n = 0; if (!db.worldData) return 0;
    for (const mk of Object.keys(SMITH_KIT)) {
        const m = hasOwn(db.worldData, mk) ? db.worldData[mk] : null; if (!m || m.ed || !Array.isArray(m.entities)) continue;
        const [sp, list] = SMITH_KIT[mk], sm = m.entities.find((o) => o && o.type === 'house' && o.style === 'smithy' && o.x === sp[0] && o.y === sp[1]); if (!sm) continue;
        const k = (sm.w || 138) / 138, bot = sm.y + (sm.h || 108);
        for (const [t, x, y] of list) {
            const e = m.entities.find((o) => o && o.type === t && o.x === x && o.y === y); if (!e) continue;
            if (t === 'furnace') { e.h = 40; e.x = Math.round(sm.x + 35 * k - (e.w || 48) / 2); e.y = Math.round(bot + 16 - e.h); }   // mais baixa: o centro fica onde o jogador alcança pela frente
            else { e.x = Math.round(sm.x + 62 * k - (e.w || 46) / 2); e.y = Math.round(bot + 10 - (e.h || 39)); }
            n++;
        }
    }
    return n;
}
try { const n = layoutMigrate() + smithKitMigrate(); if (n) { db.mapVersion = Math.max(Date.now(), (db.mapVersion || 0) + 1); worldStr = JSON.stringify(db.worldData); markDirty(); console.log('[layout] ' + n + ' objeto(s) movidos (bancos de Pedralta / kit da ferraria).'); } } catch (e) { console.error('[layout] falha:', e.message); }

/* grava de forma atômica (arquivo temporário + fsync + rename + fsync da pasta) e mantém cópias: .bak (a cada gravação se o banco é pequeno; no máx. 1 por minuto se é grande) e snapshots de hora em hora (últimos 12) */
function flushDB(fast) {
    if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
    if (!dirty) return; dirty = false;
    const t0 = Date.now(); let syncMs = 0; const fsyncOk = fast !== true;   // fast: sem fsync (a pasta e o arquivo vão ao disco na próxima gravação normal)
    if (sql) {
        try {
            sql.save(db); flushErrs = 0;
            if (Date.now() - lastSnap > 3600000) { lastSnap = Date.now(); const dir = path.join(DATA_DIR, 'backups'); fs.mkdirSync(dir, { recursive: true }); sql.snapshot(path.join(dir, 'database-' + new Date().toISOString().replace(/[:.]/g, '-') + '.sqlite')); fs.readdirSync(dir).filter(f => f.startsWith('database-') && f.endsWith('.sqlite')).sort().slice(0, -12).forEach(f => { try { fs.unlinkSync(path.join(dir, f)); } catch (_) { } }); }
        } catch (e) { flushErrs++; console.error('[DB] erro ao gravar (SQLite):', e.message); dirty = true; if (!flushTimer) flushTimer = setTimeout(flushDB, Math.min(60000, 2000 * flushErrs)); }
        lastFlushMs = Date.now() - t0; return;
    }
    try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        const tmp = DB_FILE + '.tmp', json = JSON.stringify(db);
        const fd = fs.openSync(tmp, 'w'); try { fs.writeSync(fd, json, 0, 'utf8'); if (fsyncOk) { const a = Date.now(); try { fs.fsyncSync(fd); } catch (_) { } syncMs += Date.now() - a; } } finally { fs.closeSync(fd); }
        if (!recoveredFromBackup && t0 - lastBak > (lastFlushMs < 100 ? 0 : 60000) && fs.existsSync(DB_FILE)) { try { fs.copyFileSync(DB_FILE, DB_FILE + '.bak'); lastBak = t0; } catch (_) { } }
        fs.renameSync(tmp, DB_FILE); recoveredFromBackup = false; flushErrs = 0;
        if (fsyncOk) { const a = Date.now(); try { const dfd = fs.openSync(DATA_DIR, 'r'); try { fs.fsyncSync(dfd); } finally { fs.closeSync(dfd); } } catch (_) { } syncMs += Date.now() - a; }   // grava a entrada do diretório (sobrevive a queda de energia logo após o rename)
        if (Date.now() - lastSnap > 3600000) {
            lastSnap = Date.now();
            const dir = path.join(DATA_DIR, 'backups'); fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(path.join(dir, 'database-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json'), json, 'utf8');
            fs.readdirSync(dir).filter(f => /^database-.*\.json$/.test(f)).sort().slice(0, -12).forEach(f => { try { fs.unlinkSync(path.join(dir, f)); } catch (_) { } });
        }
    } catch (e) { flushErrs++; console.error('[DB] erro ao gravar:', e.message); dirty = true; if (!flushTimer) flushTimer = setTimeout(flushDB, Math.min(60000, 2000 * flushErrs)); }
    lastFlushMs = Math.max(0, Date.now() - t0 - syncMs);   // custo de CPU/E-S de gravar (o tempo de fsync não conta: espera de disco, não de processamento)
}
setInterval(() => { if (dirty) flushDB(); }, 10000).unref();
/* encerramento limpo (systemd usa SIGTERM no restart/stop): grava o que já tem, avisa quem está jogando, espera cada um salvar pela última vez e só então fecha (resumesrv.js).
   Um segundo sinal, ou um erro grave (code), fecha sem esperar. */
let shuttingDown = false, srv = null;
async function shutdown(sig, code) {
    if (shuttingDown) { if (!resume.shut) finishShutdown(code); return; } shuttingDown = true;
    console.log('[' + sig + '] salvando e encerrando...');
    if (!code) {
        try { dirty = true; flushDB(true); } catch (e) { console.error('[DB] salvamento antes de fechar:', e.message); }
        try {
            const r = await resume.close((n) => { const m = JSON.stringify({ t: 'closing', n }); for (const u of Object.keys(wsByUser)) for (const c of wsByUser[u]) c.send(m); }, () => Object.keys(wsByUser));
            if (r.n) console.log('[volta] ' + r.n + ' jogando; ' + (r.late.length ? r.late.length + ' não responderam a tempo (vale o último save): ' + r.late.join(', ') : 'todos salvaram.'));
        } catch (e) { console.error('[volta]', e); }
    }
    finishShutdown(code);
}
function finishShutdown(code) {
    try { if (vivo) vivo.store(); } catch (e) { console.error('[vila viva]', e.message); }
    try { if (humor) humor.store(); } catch (e) { console.error('[missões vivas]', e.message); }
    try { if (estrada) estrada.store(); } catch (e) { console.error('[estrada]', e.message); }
    try { if (rei) rei.store(); } catch (e) { console.error('[rei]', e.message); }
    if (resume.shut) return; resume.shut = true;
    try { if (srv) srv.close(); } catch (e) { }
    try { savePositions(); } catch (e) { console.error('[volta] posições:', e.message); } resume.save(true);
    try { dirty = true; flushDB(); } catch (e) { console.error('[DB] falha no salvamento final:', e.message); }
    try { if (sql && sql.close) sql.close(); } catch (e) { }
    setTimeout(() => process.exit(code || 0), code ? 0 : 120);   // um instante para as últimas respostas saírem
}
/* quem não conseguiu salvar no fim (aba congelada, página antiga) fica ao menos no lugar em que o servidor o viu por último; mochila e resto continuam os do último save dele */
function savePositions() {
    for (const user of Object.keys(activePlayers)) {
        const a = activePlayers[user], u = hasOwn(db.users, user) ? db.users[user] : null, pd = u && u.playerData; if (!pd || typeof pd !== 'object' || finalSaved.has(user) || Date.now() - a.lastSeen > 30000) continue;
        const own = /^casa_/.test(a.map) ? houseOwner(a.map) : null, gk = gbase.roomOf(a.map), map = own ? 'casa' : gk ? 'base_guilda' : a.map; if (!own && !(db.worldData && hasOwn(db.worldData, map))) continue;
        const n = Object.assign({}, pd, { x: a.x, y: a.y, currentMap: map }); if (own) n.house = Object.assign({ items: [], guests: [] }, pd.house, { at: own }); if (gk) n.gat = Object.assign({}, pd.gat, { k: gk }); if (pd.act && pd.currentMap !== map) delete n.act; u.playerData = n;
    }
}
const finalSaved = new Set();
['SIGINT', 'SIGTERM'].forEach(sig => process.on(sig, () => shutdown(sig, 0)));
process.on('exit', () => { try { flushDB(); } catch (e) { } });
/* exceções não tratadas são registradas e o jogo continua (uma rota com defeito não derruba todo mundo); se virar enxurrada (30 em 1 min) ou faltar memória, salva e sai para o systemd reiniciar */
const crashTimes = [];
function fatalGuard(kind, e) {
    console.error('[' + kind + ']', (e && e.stack) || e);
    const now = Date.now(); crashTimes.push(now); while (crashTimes.length && now - crashTimes[0] > 60000) crashTimes.shift();
    if (crashTimes.length > 30 || (e && (e.code === 'ERR_OUT_OF_MEMORY' || /out of memory/i.test(String(e.message))))) { console.error('[fatal] erros demais; salvando e saindo para o supervisor reiniciar'); shutdown(kind, 1); }
}
process.on('unhandledRejection', e => fatalGuard('unhandledRejection', e));
process.on('uncaughtException', e => fatalGuard('uncaughtException', e));

/* ---------------- SENHAS ---------------- */
async function hashPw(pw) {
    const salt = crypto.randomBytes(16);
    const h = await scrypt(pw, salt, 64);
    return 'scrypt$' + salt.toString('hex') + '$' + h.toString('hex');
}
async function checkPw(pw, stored) {
    if (typeof pw !== 'string' || typeof stored !== 'string') return false;
    if (stored.startsWith('scrypt$')) {
        const [, s, h] = stored.split('$'); if (!s || !h) return false; const hb = Buffer.from(h, 'hex');
        const calc = await scrypt(pw, Buffer.from(s, 'hex'), hb.length);
        return calc.length === hb.length && crypto.timingSafeEqual(calc, hb);
    }
    const a = Buffer.from(pw), b = Buffer.from(stored);   // contas antigas (texto puro)
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const DUMMY_HASH = 'scrypt$' + '00'.repeat(16) + '$' + '00'.repeat(64);

/* ---------------- ADMIN INICIAL ---------------- */
const ensureAdmin = () => accounts.ensureAdmin((process.env.ADMIN_USER || 'Admin').trim(), process.env.ADMIN_PASSWORD);   // accounts.js

/* ---------------- SESSÕES ---------------- */
const SESSION_MS = 30 * 24 * 3600 * 1000, MAX_TOMBS = 10, TOMB_MS = 7 * 24 * 3600 * 1000;   // 30 dias, renovável a cada uso; tokens "derrubados" guardados por conta (para avisar o cliente antigo)
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
/* SESSÃO ÚNICA: cada conta tem no máximo UM token válido. Um novo login marca o(s) anterior(es) como derrubados (rep=1, motivo 'outro_login') e só esse "túmulo" resta
   (para o cliente antigo receber 401 session_replaced em vez de "expirou"). `sid` cresce a cada login da conta e nunca volta. Tudo aqui é síncrono: não há janela com dois tokens válidos. */
const wsByUser = Object.create(null);   // user -> Set de conexões WebSocket abertas (derrubadas junto com a sessão)
/* from: { key, h } quando a conta voltou pelo código (a página antiga é a mesma, que recarregou): a sessão dela é trocada em silêncio, sem túmulo nem aviso de "outro login" */
function newSession(user, ip, from) {
    const token = crypto.randomBytes(32).toString('hex'); const now = Date.now(), oldSid = from && db.sessions[from.key] ? db.sessions[from.key].sid | 0 : 0; if (from) delete db.sessions[from.key];
    let maxSid = 0, hadLive = false; const mine = [];
    for (const h of Object.keys(db.sessions)) { const s = db.sessions[h]; if (s.user !== user) continue; mine.push(h); if ((s.sid | 0) > maxSid) maxSid = s.sid | 0; if (!s.rep && s.exp > now) hadLive = true; }
    for (const h of mine) { const t = db.sessions[h]; if (!t.rep) { t.rep = 1; t.repAt = now; } t.exp = Math.min(t.exp, now + TOMB_MS); }   // o túmulo só serve para avisar o cliente antigo: some em 7 dias
    const tombs = mine.sort((a, b) => (db.sessions[b].sid | 0) - (db.sessions[a].sid | 0));
    for (const h of tombs.slice(MAX_TOMBS)) delete db.sessions[h];
    const sid = Math.max(maxSid, oldSid) + 1, ns = db.sessions[sha(token)] = { user, exp: now + SESSION_MS, sid, rep: 0 }, code = resume.issue(ns, user); if (from) { ns.rs = 1; ns.ph = from.h; ns.pt = now; } chat.start(user, ns, from && from.s);
    const wasOnline = !!activePlayers[user] && now - activePlayers[user].lastSeen < 15000;
    if (hadLive || from) {
        if (hadLive) sec.slog('session_replaced', user, ip, 'sid ' + (sid - 1) + ' -> ' + sid + (wasOnline ? ' (estava online)' : ''));
        delete activePlayers[user];                                  // some do mapa na hora (sem fantasma duplicado)
        try { social.dropUser(user, 'outro login na conta'); } catch (e) { console.error('[sessão]', e); }   // cancela trocas pendentes (o depósito volta para quem tinha)
        const set = wsByUser[user]; if (set) for (const c of [...set]) { try { c.send(JSON.stringify({ t: 'replaced' })); c.close(1008); } catch (e) { } }
        delete wsByUser[user];
    }
    if (!from) idle.forget(user); markDirty(); if (hadLive || from) persistNow();   // o último save válido da sessão antiga já está em db.users: grava antes de seguir
    return { token, sid, back: code, replaced: hadLive && wasOnline };
}
/* senha trocada ou recuperada: as outras sessões da conta (todas, sem keep) viram túmulo e o código de volta delas morre */
function kickUser(user, keep) {
    const now = Date.now(); for (const h of Object.keys(db.sessions)) { const s = db.sessions[h]; if (s.user !== user || h === keep) continue; s.rep = 1; s.repAt = now; s.exp = Math.min(s.exp, now + TOMB_MS); for (const k of ['rh', 'rx', 'pf', 'ph', 'pt']) delete s[k]; }
    failedLogins.forEach((e, k) => { if (k.endsWith('|' + user.toLowerCase())) failedLogins.delete(k); }); userFails.delete(user.toLowerCase()); if (keep) return;
    delete activePlayers[user]; try { social.dropUser(user, 'senha trocada'); } catch (e) { console.error('[senha]', e); }
    const set = wsByUser[user]; if (set) for (const c of [...set]) { try { c.send(JSON.stringify({ t: 'replaced' })); c.close(1008); } catch (e) { } } delete wsByUser[user];
}
const REPLACED_MSG = 'Sua conta foi conectada em outro lugar. Você foi desconectado.';
function auth(req, res, next) {
    const h = req.headers.authorization || ''; const t = h.startsWith('Bearer ') ? h.slice(7, 200) : '';
    const key = t ? sha(t) : ''; const s = key && hasOwn(db.sessions, key) ? db.sessions[key] : null;
    if (s && s.rep) return res.status(401).json({ error: REPLACED_MSG, code: 'session_replaced' });
    if (!s || s.exp < Date.now() || !hasOwn(db.users, s.user)) {
        if (s) { delete db.sessions[key]; markDirty(); }
        return res.status(401).json({ error: 'Sessão expirada. Entre novamente.', code: 'AUTH' });
    }
    if (s.exp - Date.now() < SESSION_MS - 3600000) { s.exp = Date.now() + SESSION_MS; markDirty(); }   // renova (no máximo 1 gravação por hora)
    resume.touch(s); req.user = s.user; req.role = db.users[s.user].role; req.tokenKey = key; req.sess = s; next();
}
/* quem voltou pelo código joga normalmente, mas o que mexe em contas ou no banco inteiro pede a senha de novo */
function typedPassword(req, res, next) { if (req.sess && req.sess.rs) return res.status(403).json({ error: 'Por segurança, saia e entre com a senha para fazer isso.', code: 'PASSWORD' }); next(); }
function adminOnly(req, res, next) {
    if (req.role !== 'admin') return res.status(403).json({ error: 'Apenas administradores.' });
    next();
}

/* ---------------- LIMITES (anti-abuso) ---------------- */
const hits = new Map();
const resume = createResume({ getDB: () => db, dataDir: DATA_DIR, activePlayers: Object.create(null), markDirty, slog: (...a) => sec.slog(...a) });   // volta depois de atualização ou queda (resumesrv.js)
const failedLogins = new Map();      // ip|usuário -> {n, until}
const userFails = new Map();         // usuário -> {n, t}   (só gera ATRASO: nunca bloqueia a conta de outra pessoa)
const ipFails = new Map();           // ip -> {n, t, until}
const regByIp = new Map();           // ip -> [timestamps]
const REG_PER_IP_HOUR = process.env.REG_PER_IP_HOUR != null ? Math.max(0, +process.env.REG_PER_IP_HOUR) : 5;   // 0 = sem limite
function rateLimit(name, max, windowMs) {
    return (req, res, next) => {
        const key = name + '|' + req.ip; const now = Date.now();
        let e = hits.get(key); if (!e || e.reset < now) { e = { n: 0, reset: now + windowMs }; hits.set(key, e); }
        if (++e.n > max) { sec.slog('RATE:' + name, req.user || '-', SEC_IP(req), 'excedeu ' + max + '/' + windowMs + 'ms'); return res.status(429).json({ error: 'Muitas tentativas. Aguarde um pouco.' }); }
        next();
    };
}
/* limite por USUÁRIO (depois do login): token bucket simples */
const userHits = new Map();
function userLimit(name, max, windowMs) {
    return (req, res, next) => {
        const key = name + '|' + req.user; const now = Date.now();
        let e = userHits.get(key); if (!e || e.reset < now) { e = { n: 0, reset: now + windowMs }; userHits.set(key, e); }
        if (++e.n > max) { sec.slog('RATE:' + name, req.user, SEC_IP(req), 'excedeu ' + max + '/' + windowMs + 'ms'); return res.status(429).json({ error: 'Calma, aventureiro! Muitas ações seguidas.', code: 'RATE' }); }
        next();
    };
}
let hashing = 0;   // scrypt simultâneos: evita que uma enxurrada de logins/registros trave o servidor
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
setInterval(() => { const now = Date.now(); for (const [k, e] of failedLogins) if (e.until < now) failedLogins.delete(k); for (const [k, e] of hits) if (e.reset < now) hits.delete(k); for (const [k, e] of userHits) if (e.reset < now) userHits.delete(k); for (const [k, e] of userFails) if (now - e.t > 600000) userFails.delete(k); for (const [k, e] of ipFails) if (now - e.t > 600000 && e.until < now) ipFails.delete(k); for (const [k, a] of regByIp) { const b = a.filter(t => now - t < 3600000); if (b.length) regByIp.set(k, b); else regByIp.delete(k); } for (const h of Object.keys(db.sessions)) if (db.sessions[h].exp < now) delete db.sessions[h]; }, 60000).unref();

/* ---------------- ESTADO EM TEMPO REAL ---------------- */
const activePlayers = resume.players;   // user -> {x,y,map,facing,actionAnim,equipment,lastSeen}
const serverMobs = Object.create(null);      // map -> id -> {hp,maxHp,aggro,isDead,deadTime}
const mobPos = Object.create(null);          // map -> id -> {x,y}  (enviado pelo host)
/* posições em delta: mpMeta[map] = { ver, reset, by, v: id -> versão }. O host manda a lista completa de tempos em tempos (mobPos) e, no meio, só quem andou (mobD).
   Quem não é host informa a versão que já tem (mpv/mpm) e recebe só o que mudou (mobPosD); versão velha demais ou outro mapa recebe a lista completa. */
const mpMeta = Object.create(null);
let mpClock = Date.now();   // relógio único (cresce sempre, inclusive entre reinícios): versão de um mapa recriado nunca se confunde com a antiga
const cleanMP = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.y)) ? { x: Math.round(Math.max(-1000, Math.min(21000, p.x)) * 10) / 10, y: Math.round(Math.max(-1000, Math.min(21000, p.y)) * 10) / 10, a: Number.isInteger(p.a) && p.a > 0 && p.a < 32 ? p.a : undefined } : null;   // a: o que o bicho faz parado (public/wildlife.js)
const sig = (str) => { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0; return h.toString(36); };
/* frutinhas dos arbustos comidas pelos bichos (public/wildlife.js): wild[map] = { v, b: { x_y: { n, t } } }. O host avisa cada mordida; voltam uma a uma, com a mesma conta do cliente. Só na memória. */
const wild = Object.create(null), WILD_HOLD = 40000, WILD_EACH = 12000, WILD_KEY = /^-?\d{1,5}_-?\d{1,5}$/;
const wildLeft = (e, now) => Math.max(0, e.n - (now - e.t < WILD_HOLD ? 0 : 1 + Math.floor((now - e.t - WILD_HOLD) / WILD_EACH)));
function wildBite(map, L, now) {
    const w = wild[map] || (wild[map] = { v: 0, b: Object.create(null) }); let ch = false;
    for (const k of Object.keys(w.b)) if (!wildLeft(w.b[k], now)) delete w.b[k];   // já voltou tudo
    for (const k of L.slice(0, 20)) { if (typeof k !== 'string' || !WILD_KEY.test(k)) continue; const e = w.b[k]; if (!e && Object.keys(w.b).length >= 300) continue; w.b[k] = { n: Math.min(7, (e ? wildLeft(e, now) : 0) + 1), t: now }; ch = true; }
    if (ch) w.v = ++mpClock;
}
function wildView(map, now) { const w = wild[map], b = {}; if (w) for (const k of Object.keys(w.b)) if (wildLeft(w.b[k], now)) b[k] = [w.b[k].n, now - w.b[k].t]; return { v: w ? w.v : 0, b }; }
const hostByMap = Object.create(null);       // map -> username do host
const lastChat = Object.create(null);        // user -> timestamp
const social = createSocial({ db, activePlayers, markDirty, held: (u, i, q) => vivo.held(u, i, q), itemlv: () => itemlv, guild: () => gbase, check: (k, msg, t) => sec.chatCheck(k, msg, t), slog: (...a) => sec.slog(...a) });
const chat = createChat({ getDB: () => db, markDirty, visible: (u, c) => social.chatVisible(u, c) });   // conversa, hora de cada linha e de onde cada um começa a ler (chatsrv.js)
const crowd = createCrowd({ activePlayers });   // jogadores do mapa enviados aos poucos (crowdsrv.js)
const extras = createExtras({ db, activePlayers, markDirty, itemlv: () => itemlv, held: (u, i, q) => vivo.held(u, i, q), knownItem: (n) => sec.knownItem(n), stackable: (n) => sec.stackable(n), whyShut: (owner, user) => rent.whyShut(owner, user), onGuest: (owner, guest) => tellGuest(owner, guest) });
const vip = createVip({ getDB: () => db, sec, markDirty, persist: () => persistNow(), findUser: (n) => extras.findUser(n), house: (u, days, admin, ip) => rent.include(u, days * 24 * 3600000, admin, ip),
    say: (msg, color) => { chat.push({ sender: 'Sistema', msg, color }); } });
if (!db.toggles.fundador) { db.toggles.fundador = Date.now() + 30 * 24 * 3600000; markDirty(); }   // Pacote Fundador: à venda por 30 dias a partir da primeira vez que esta versão sobe
const rent = createRent({ getDB: () => db, dataDir: DATA_DIR, sec, findUser: (n) => extras.findUser(n), touch: (n) => touchUser(n), markDirty, persist: () => persistNow(), isAdmin: (u) => hasOwn(db.users, u) && db.users[u].role === 'admin',
    setWorld: (w) => { db.worldData = Object.assign({}, w); worldStr = JSON.stringify(db.worldData); db.mapVersion = Math.max(Date.now(), db.mapVersion + 1); markDirty(); } });   // objeto novo: SQLite e o cache do mundo comparam por referência
const sq = createSQ({ getDB: () => db, extras, sec, markDirty, giftLog: (o) => giftLog(o) });   // missões especiais do admin (specialquests.js)
const royal = createRoyal({ getDB: () => db, extras, sec, sq, markDirty, activePlayers, giftLog: (o) => giftLog(o), persist: () => persistNow(), isAdmin: (u) => hasOwn(db.users, u) && db.users[u].role === 'admin', respawnMs: (boss) => (boss ? BOSS_RESPAWN_MS : MOB_RESPAWN_MS),
    herald: (msg) => { chat.push({ sender: 'Arauto Real', msg: String(msg).slice(0, 200), color: '#ffd24a' }); } });
try { const RY = require('./public/royalitems').ITEMS; if (db.itemDB && typeof db.itemDB === 'object') { let ch = false; for (const k of Object.keys(RY)) if (!hasOwn(db.itemDB, k)) { db.itemDB[k] = RY[k]; ch = true; } if (ch) { dbStr = JSON.stringify([db.itemDB, db.npcDB]); markDirty(); } } } catch (e) { console.error('[relíquias]', e.message); }
eng = createEngageSrv({ getDB: () => db, extras, sec, markDirty, activePlayers, persist: () => persistNow(), say: (msg) => { chat.push({ sender: 'Sistema', msg, color: '#ff9d3a' }); } });
const gbase = createGuildBase({ getDB: () => db, extras, sec, markDirty, touch: (n) => touchUser(n), activePlayers, now: () => eng.now(), species: () => eng.species(), isBoss: (sp) => eng.isBoss(sp), guildOf: (u) => social.guildOf(u), create: (u, name) => social.act(u, { a: 'guild_create', name }), isAdmin: (u) => hasOwn(db.users, u) && db.users[u].role === 'admin' });   // base da guilda (guildbase.js)
try { const HI = require('./public/horda.js').ITEMS; if (db.itemDB && typeof db.itemDB === 'object') { let ch = false; for (const k of Object.keys(HI)) if (!hasOwn(db.itemDB, k)) { db.itemDB[k] = HI[k]; ch = true; } if (ch) { dbStr = JSON.stringify([db.itemDB, db.npcDB]); markDirty(); } } } catch (e) { console.error('[horda]', e); }   // peças da invasão
try { const RI = require('./public/riftitems.js'); if (db.itemDB && typeof db.itemDB === 'object') { let ch = false; for (const k of Object.keys(RI)) if (!hasOwn(db.itemDB, k)) { db.itemDB[k] = RI[k]; ch = true; } if (ch) { dbStr = JSON.stringify([db.itemDB, db.npcDB]); markDirty(); } } } catch (e) { console.error('[rift-items]', e); }   // itens das Fendas entram no catálogo do servidor (o correio só entrega itens conhecidos)
/* aviso no chat, só para quem foi convidado para uma casa. Tirar e pôr o mesmo nome não repete o aviso por 10 minutos */
const guestTold = new Map();
function tellGuest(owner, guest) {
    const k = owner + '|' + guest, now = Date.now(); if (now - (guestTold.get(k) || 0) < 600000) return; if (guestTold.size > 2000) guestTold.clear(); guestTold.set(k, now);
    const w = db.worldData || {}, l = owner.toLowerCase(), mk = Object.keys(w).find(m => w[m] && Array.isArray(w[m].entities) && w[m].entities.some(o => o && o.type === 'house_door' && typeof o.owner === 'string' && o.owner.trim().toLowerCase() === l));
    if (social.people.blocked(guest, owner)) return;
    chat.push({ sender: 'Casas', msg: owner + ' convidou você para visitar a casa. Para entrar, clique na porta com o nome ' + owner + (mk ? ' em ' + String(w[mk].name || mk).trim() : '') + '.', color: '#e0b84a', to: guest });
}
const chatFor = (user) => chat.view(user);

/* ---------- respawn autoritativo dos monstros e chefes ----------
   O servidor guarda o instante de cada morte (db.mobDeaths, persistido) e revive por relógio próprio: não depende de ter alguém no mapa, de ser o host nem de o admin estar online.
   MOB_RESPAWN_MS (padrão 15 s) vale para monstros comuns; BOSS_RESPAWN_MS (padrão = MOB_RESPAWN_MS) para chefes de área (npcDB group 'chefe').
   O chefe de mundo (id 424242) tem regra própria: volta a cada 1 h contada de quando o admin ligou (extras.bossHour). Mapas casa_ não participam. */
const MOB_RESPAWN_MS = Math.max(500, +process.env.MOB_RESPAWN_MS || 15000);
const BOSS_RESPAWN_MS = Math.max(500, +process.env.BOSS_RESPAWN_MS || MOB_RESPAWN_MS);
function extraMob(map, id) { return (eng ? eng.extraMob(map, id) : null) || (vivo ? vivo.mob(map, id) : null) || (estrada ? estrada.mob(map, id) : null) || (rei ? rei.mob(map, id) : null); }   // monstros que não estão no mapa salvo: invasão, portões das cidades, assaltos e o alvo da missão do Rei
function mobEntity(map, id) { const m = db.worldData && hasOwn(db.worldData, map) ? db.worldData[map] : null; return m && Array.isArray(m.entities) ? m.entities.find(o => o && String(o.id) === String(id)) : null; }
function mobSpecies(map, id) { if (String(id) === '424242') return 'wboss_golem'; const e = mobEntity(map, id); if (e) return typeof e.dbKey === 'string' ? e.dbKey : ''; const x = extraMob(map, id); return x ? x.sp : ''; }   // invasão: a espécie vem do relógio do servidor
const mobLv = (k) => (k && db.npcDB && hasOwn(db.npcDB, k) ? BAL.mobLevelOf(db.npcDB[k]) : 0);
function mobIsBoss(map, id) { const k = mobSpecies(map, id); const d = k && db.npcDB && hasOwn(db.npcDB, k) ? db.npcDB[k] : null; return !!(d && d.group === 'chefe'); }
function respawnMs(map, id) { return mobIsBoss(map, id) ? BOSS_RESPAWN_MS : MOB_RESPAWN_MS * (vivo && vivo.wild(map) ? vivo.slow(map, mobSpecies(map, id)) : 1); }   // onde se caçou demais, o bicho demora mais a voltar
function respawnDue(map, id, deadTime, now) { if ((eng && eng.invas.fallen(map, id)) || (vivo && vivo.fallen(map, id)) || (estrada && estrada.fallen(map, id)) || (rei && rei.fallen(map, id))) return false;   // invasor caído não volta nesta invasão
    return String(id) === '424242' ? extras.bossHour(now) !== extras.bossHour(deadTime) : now - deadTime >= respawnMs(map, id); }
const WB = '424242';
function moveBoss(to) {   // o Colosso mudou de mapa: leva a vida (ou a morte) dele junto; to = '' (desligado) apaga
    let sm = null, dead = 0;
    for (const m of Object.keys(serverMobs)) if (m !== to && serverMobs[m][WB]) { sm = serverMobs[m][WB]; delete serverMobs[m][WB]; }
    for (const m of Object.keys(db.mobDeaths)) if (m !== to && db.mobDeaths[m][WB]) { dead = db.mobDeaths[m][WB]; delete db.mobDeaths[m][WB]; if (!Object.keys(db.mobDeaths[m]).length) delete db.mobDeaths[m]; }
    for (const m of Object.keys(mobPos)) if (m !== to && mobPos[m]) delete mobPos[m][WB];
    if (!to) return; if (sm) { sm.aggro = null; (serverMobs[to] || (serverMobs[to] = Object.create(null)))[WB] = sm; } if (dead) (db.mobDeaths[to] || (db.mobDeaths[to] = Object.create(null)))[WB] = dead;
}
function noteDeath(map, id, t) { if (INST_RE.test(map)) return; if (!db.mobDeaths[map]) db.mobDeaths[map] = Object.create(null); db.mobDeaths[map][id] = t; markDirty(); }
function tickRespawns(now) {
    now = now || Date.now();
    for (const map of Object.keys(db.mobDeaths)) {
        const dm = db.mobDeaths[map]; let ch = false;
        for (const id of Object.keys(dm)) {
            if (!respawnDue(map, id, dm[id], now)) continue;
            delete dm[id]; ch = true; const sm = serverMobs[map] && serverMobs[map][id];
            if (sm) { sm.isDead = false; sm.hp = sm.maxHp; sm.aggro = null; }
        }
        if (ch) { if (!Object.keys(dm).length) delete db.mobDeaths[map]; markDirty(); }
    }
    { const h = extras.bossHour(now); for (const map of Object.keys(serverMobs)) { const sm = serverMobs[map][WB]; if (!sm) continue; if (sm.h !== undefined && sm.h !== h && !sm.isDead) { sm.hp = sm.maxHp; sm.aggro = null; } sm.h = h; } }   // sobreviveu à vez passada: na próxima acorda inteiro
    for (const map of Object.keys(serverMobs)) {   // mortos "soltos" (sem registro persistente) também voltam
        for (const id of Object.keys(serverMobs[map])) { const sm = serverMobs[map][id]; if (sm.isDead && respawnDue(map, id, sm.deadTime, now)) { sm.isDead = false; sm.hp = sm.maxHp; sm.aggro = null; } }
        if (!mapsLive(map) && !Object.keys(serverMobs[map]).length) delete serverMobs[map];
    }
}
const mapsLive = (m) => Object.values(activePlayers).some(p => p.map === m);
function hydrateDeaths() {   // depois de um reinício: quem estava morto continua morto até a hora certa
    for (const map of Object.keys(db.mobDeaths)) {
        if (!serverMobs[map]) serverMobs[map] = Object.create(null);
        for (const id of Object.keys(db.mobDeaths[map])) if (!serverMobs[map][id]) { const mx = sec.expectedMaxHp(map, id) || 1; serverMobs[map][id] = { hp: 0, maxHp: mx, aggro: null, isDead: true, deadTime: db.mobDeaths[map][id] }; }
    }
}
setInterval(() => { try { tickRespawns(Date.now()); } catch (e) { console.error('[respawn]', e); } }, 1000).unref();

const num = (v, d = 0) => Number.isFinite(v) ? v : d;
const OBJ_PROPS = Object.getOwnPropertyNames(Object.prototype).map(x => x.toLowerCase());   // __proto__, constructor, hasOwnProperty, isPrototypeOf, toString, valueOf, __defineGetter__...
const RESERVED = new Set([...OBJ_PROPS, 'prototype', 'sistema']);
const NAME_BLOCK = new Set(['sistema', 'system', 'servidor', 'server', 'administrador', 'admin', 'adm', 'moderador', 'suporte', 'staff', 'gm', 'null', 'undefined']);   // ninguém se passa por staff/sistema
const ID_RE = /^[A-Za-z0-9_\-]{1,30}$/;
const coord = (v, d) => Math.max(0, Math.min(20000, num(v, d)));
const dmgBudget = Object.create(null);   // user -> {t,d}
function cleanupPlayers() {
    const now = Date.now();
    for (const u of Object.keys(activePlayers)) if (now - activePlayers[u].lastSeen > 5000) delete activePlayers[u];
    crowd.sweep();
    const mapsInUse = new Set(Object.values(activePlayers).map(p => p.map));
    for (const m of Object.keys(hostByMap)) { const h = hostByMap[m]; if (!activePlayers[h] || activePlayers[h].map !== m) delete hostByMap[m]; }
    if (!resume.warming()) for (const m of Object.keys(serverMobs)) if (!mapsInUse.has(m)) {   // mapa vazio: só os mortos ficam guardados (o relógio de respawn continua); os feridos curam
        for (const id of Object.keys(serverMobs[m])) if (!serverMobs[m][id].isDead) delete serverMobs[m][id];
        if (!Object.keys(serverMobs[m]).length) delete serverMobs[m]; delete mobPos[m]; delete mpMeta[m];
    }
}
setInterval(cleanupPlayers, 2000).unref();
const ritmo = createRitmo({ online: () => Object.keys(activePlayers).length, alvo: +process.env.SYNC_ALVO }); setInterval(ritmo.beat, ritmo.TICK).unref();
function electHost(map) {
    const cur = hostByMap[map];
    if (cur && activePlayers[cur] && activePlayers[cur].map === map) return cur;
    const names = Object.keys(activePlayers).filter(u => activePlayers[u].map === map).sort();
    if (names.length) { hostByMap[map] = names[0]; return names[0]; }
    return null;
}

const accounts = createAccounts({ getDB: () => db, sec, hashPw, checkPw, findUser: (n) => extras.findUser(n), persist: () => persistNow(), resume, kick: kickUser, live: (req) => db.sessions[req.tokenKey] === req.sess && !req.sess.rep,
    slot: async (fn) => { if (hashing >= 12) return undefined; hashing++; try { return await fn(); } finally { hashing--; } } });

/* ---------------- ROTAS ---------------- */
app.get('/healthz', (req, res) => { res.set('Cache-Control', 'no-store'); if (itch.origin(req.headers.origin)) res.set({ 'Access-Control-Allow-Origin': req.headers.origin, Vary: 'Origin' }); const o = { ok: true, players: social.people.count(), boot: resume.BOOT, ver: CLIENT_VER, pk: CLIENT_PK, xr: +process.env.XP_RATE > 0 ? +process.env.XP_RATE : undefined, n: resume.expected() }; if (copiaVivo) o.cp = 1; if (resume.closing) o.closing = 1; res.json(o); });

/* tela de entrada: só o número de jogadores conectados, sem nome nenhum e sem contar o Admin. A conta é refeita no máximo a cada 5 s, não importa quantos perguntem */
app.get('/api/online', rateLimit('online', 60, 60000), (req, res) => { res.set('Cache-Control', 'public, max-age=10'); res.json({ n: social.people.count() }); });

app.post('/api/register', rateLimit('reg', 10, 60000), async (req, res) => {
    const rb = req.body || {};
    const username = typeof rb.username === 'string' ? rb.username.trim() : '';
    const password = typeof rb.password === 'string' ? rb.password : '';
    const ip = SEC_IP(req);
    if (RESERVED.has(username.toLowerCase()) || NAME_BLOCK.has(username.toLowerCase())) return res.status(400).json({ error: 'Nome não permitido.' });
    if (!NAME_RE.test(username)) return res.status(400).json({ error: 'Nome inválido (2 a 20 letras, números, espaço, _ . -).' });
    if (password.length > 100) return res.status(400).json({ error: 'A senha deve ter de 6 a 100 caracteres.' });
    const weak = await accounts.refuse(password, username); if (weak) return res.status(400).json({ error: weak });
    if (Object.keys(db.users).some(n => n.toLowerCase() === username.toLowerCase() || houseKeyOf(n) === houseKeyOf(username))) return res.status(400).json({ error: 'Esse nome já está em uso (ou é parecido demais com outro). Escolha outro.' });   // casa_<nome> precisa ser única
    if (Object.keys(db.users).length >= 5000) return res.status(400).json({ error: 'O reino está lotado no momento. Tente mais tarde.' });
    if (REG_PER_IP_HOUR > 0) {
        const now = Date.now(), arr = (regByIp.get(ip) || []).filter(t => now - t < 3600000);
        if (arr.length >= REG_PER_IP_HOUR) { sec.slog('REG-LIMIT', username, ip, 'limite de contas por IP/hora atingido'); return res.status(429).json({ error: 'Muitas contas criadas deste endereço. Tente novamente mais tarde.' }); }
    }
    if (hashing >= 12) return res.status(429).json({ error: 'O reino está movimentado. Tente de novo em instantes.' });
    hashing++; let pwHash; try { pwHash = await hashPw(password); } finally { hashing--; }
    if (Object.keys(db.users).some(n => n.toLowerCase() === username.toLowerCase() || houseKeyOf(n) === houseKeyOf(username))) return res.status(400).json({ error: 'Esse nome já está em uso (ou é parecido demais com outro). Escolha outro.' });   // rechecagem: outro pedido pode ter criado o nome durante o hash
    db.users[username] = { password: pwHash, role: 'player', playerData: null }; vip.born(username);   // nunca cria admin por aqui
    if (REG_PER_IP_HOUR > 0) { const arr = regByIp.get(ip) || []; arr.push(Date.now()); regByIp.set(ip, arr); }
    const rec = accounts.first(username); markDirty(); flushDB(); res.json({ success: true, rec });   // rec: código de recuperação, mostrado uma vez. Conta nova é gravada na hora
});

const userLocks = new Map();   // usuário -> fim da fila de logins em andamento
async function withUserLock(key, fn) {
    const prev = userLocks.get(key) || Promise.resolve(); let rel; const cur = new Promise(r => { rel = r; }); const tail = prev.then(() => cur); userLocks.set(key, tail);
    await prev;
    try { return await fn(); } finally { rel(); if (userLocks.get(key) === tail) userLocks.delete(key); }
}
app.post('/api/login', rateLimit('login', 20, 60000), async (req, res) => {
    const lb = req.body || {};
    const username = typeof lb.username === 'string' ? lb.username.trim().slice(0, 40) : '';
    const password = typeof lb.password === 'string' ? lb.password.slice(0, 200) : '';
    const ip = SEC_IP(req), now0 = Date.now(), lk = username.toLowerCase();
    const fk = req.ip + '|' + lk; const f = failedLogins.get(fk);
    if (f && f.until < now0) failedLogins.delete(fk);
    if (f && f.n >= 8 && f.until > now0) return res.status(429).json({ error: 'Muitas tentativas erradas. Tente em alguns minutos.' });
    const ipf = ipFails.get(req.ip); if (ipf && ipf.until > now0) return res.status(429).json({ error: 'Muitas tentativas erradas deste endereço. Tente em alguns minutos.' });
    /* atraso progressivo por usuário (qualquer IP): só atrasa, não bloqueia, então ninguém consegue trancar a conta de outra pessoa */
    const uf = userFails.get(lk); if (uf && now0 - uf.t < 600000 && uf.n > 3) await sleep(Math.min(3000, (uf.n - 3) * 250));
    /* SESSÃO ÚNICA: logins da mesma conta são atendidos um por vez (só o último vence e nunca existem dois tokens válidos) */
    return withUserLock(lk, async () => {
        // busca sem diferenciar maiúsculas/minúsculas (contas antigas continuam funcionando)
        const real = hasOwn(db.users, username) ? username : Object.keys(db.users).find(n => n.toLowerCase() === lk);
        const user = real ? db.users[real] : null;
        if (hashing >= 12) return res.status(429).json({ error: 'O reino está movimentado. Tente de novo em instantes.' });
        hashing++; let okPw = false, was = user ? user.password : '';
        try { if (!user) await checkPw(password, DUMMY_HASH); okPw = !!user && await checkPw(password, user.password); } finally { hashing--; }   // sem usuário: gasta o mesmo tempo (não revela se existe)
        if (!okPw) {
            const e = failedLogins.get(fk) || { n: 0, until: 0 }; e.n++; e.until = Date.now() + 5 * 60000; failedLogins.set(fk, e);
            const u2 = userFails.get(lk) || { n: 0, t: 0 }; u2.n++; u2.t = Date.now(); userFails.set(lk, u2);
            const i2 = ipFails.get(req.ip) || { n: 0, t: 0, until: 0 }; i2.n = (Date.now() - i2.t > 600000 ? 0 : i2.n) + 1; i2.t = Date.now(); if (i2.n >= 30) { i2.until = Date.now() + 5 * 60000; i2.n = 0; sec.slog('BRUTEFORCE', lk, ip, '30 senhas erradas em 10 min: IP em espera por 5 min', true); } ipFails.set(req.ip, i2);
            if (u2.n === 5 || u2.n === 20 || u2.n % 100 === 0) sec.slog('LOGIN-FAIL', lk, ip, u2.n + ' falhas recentes para este usuário', true);
            return res.status(401).json({ error: 'Usuário ou senha incorretos!' });
        }
        if (user.role === 'admin' && await accounts.retired(password)) { sec.slog('LOGIN-OLDPASS', real, ip, 'senha de Admin aposentada recusada', true); return res.status(401).json({ error: 'Essa senha não vale mais. Use "Esqueci a senha" com um código dado por outro Admin.', code: 'OLDPASS' }); }
        failedLogins.delete(fk); userFails.delete(lk);
        if (!user.password.startsWith('scrypt$')) { user.password = await hashPw(password); markDirty(); }   // migra conta antiga (texto puro) para scrypt
        if (db.users[real] !== user || user.password !== was) return res.status(401).json({ error: 'Usuário ou senha incorretos!' });   // a senha mudou enquanto esta era conferida
        vip.tick();
        const ns = newSession(real, ip); vip.hello(real);
        sendEntry(res, real, ns, lb.wtag);
    });
});
/* o que o navegador recebe ao entrar, com senha ou pelo código de volta */
function sendEntry(res, real, ns, wtag, extra) {
    const user = db.users[real], wp = worldPack();
    const base = Object.assign({ success: true, token: ns.token, sid: ns.sid, back: ns.back, boot: resume.BOOT, ver: CLIENT_VER, replaced: ns.replaced, username: real, role: user.role, rec: accounts.has(real), vip: vip.info(real), playerData: user.playerData, chat: chatFor(real), chatVer: db.chatVer, mapVersion: db.mapVersion, wtag: wp.tag }, extra);
    if (typeof wtag === 'string' && wtag === wp.tag) { base.cached = true; return res.json(base); }   // o navegador já tem este mundo guardado: não manda 2,5 MB de novo
    res.type('application/json').send(JSON.stringify(base).slice(0, -1) + ',' + wp.str.slice(1));
}
/* voltar sem senha: só quem estava com o jogo aberto tem o código (resumesrv.js). q = último save que a página antiga mandou ao recarregar: espera ele chegar, para não voltar com o estado de antes */
app.post('/api/resume', rateLimit('resume', 240, 60000), async (req, res) => {
    const b = req.body || {}, ip = SEC_IP(req), f0 = resume.find(b.code), no = (f) => { sec.slog('RESUME-DENY', '-', ip, f.why); return res.status(401).json(f.replaced ? { error: REPLACED_MSG, code: 'REPLACED' } : { error: 'Digite a senha para entrar de novo.', code: 'AUTH' }); };
    if (!f0.s) return no(f0); const q = Number.isInteger(b.q) && b.q > 0 ? b.q : 0;
    for (let i = 0; q && i < 15 && (f0.s.seq === undefined ? -1 : f0.s.seq) < q; i++) await sleep(100);
    const twin = () => { const u = f0.s.user, p = activePlayers[u]; return !!wsByUser[u] && !!p && Date.now() - p.lastSeen < 1200; };   // aba duplicada: a primeira continua conectada e jogando (a que recarregou já parou de falar)
    for (let i = 0; twin() && i < 20; i++) await sleep(100); if (twin()) return res.status(409).json({ error: 'Este aventureiro já está jogando em outra aba.', code: 'TWIN' });
    return withUserLock(f0.s.user.toLowerCase(), async () => {
        const f = resume.find(b.code); if (!f.s) return no(f); const user = f.s.user;   // confere de novo: um login com senha pode ter passado na frente
        vip.tick(); const ns = newSession(user, ip, f); vip.hello(user);
        const pd = db.users[user].playerData, mk = pd && typeof pd.currentMap === 'string' ? pd.currentMap : '', mob = mk && hasOwn(mobPos, mk) && !mapsLive(mk) ? mobPos[mk] : undefined;
        sendEntry(res, user, ns, b.wtag, { resumed: 1, playerData: backItems(pd), mine: dropsOwn(user), mobs: mob });
    });
});

app.post('/api/logout', auth, (req, res) => { delete db.sessions[req.tokenKey]; delete activePlayers[req.user]; try { social.dropUser(req.user, 'jogador saiu'); } catch (e) { console.error('[logout]', e); } const set = wsByUser[req.user]; if (set) for (const c of [...set]) { try { c.close(1000); } catch (e) { } } delete wsByUser[req.user]; markDirty(); res.json({ success: true }); });

/* senha: trocar, criar o próprio código, usar o código e, só o Admin, dar um código a um jogador (accounts.js) */
const passReply = (fn) => async (req, res) => { const r = await fn(req, SEC_IP(req)); if (r.ok) res.json(r); else res.status(r.status).json({ error: r.error, code: r.code }); };
app.post('/api/password', auth, userLimit('pass', 10, 60000), passReply((q, ip) => accounts.change(q, ip)));
app.post('/api/recovery', auth, userLimit('pass', 10, 60000), passReply((q, ip) => accounts.mine(q, ip)));
app.post('/api/admin/recovery', auth, adminOnly, typedPassword, userLimit('pass', 10, 60000), passReply((q, ip) => accounts.forPlayer(q, ip)));
app.post('/api/recover', rateLimit('recover', 10, 60000), passReply((q, ip) => accounts.recover(q, ip)));

/* diário de pesca e bônus temporários: só estruturas pequenas e válidas (qualquer outra coisa é descartada) */
function cleanFishData(pd) {
    const num = (v, a, b) => (typeof v === 'number' && isFinite(v) && v >= a && v <= b) ? v : null;
    if (pd.fish !== undefined) {
        const out = {}; let n = 0;
        if (pd.fish && typeof pd.fish === 'object' && !Array.isArray(pd.fish)) for (const k of Object.keys(pd.fish)) {
            if (n >= 64) break; if (!/^[a-z_]{2,24}$/.test(k)) continue; const v = pd.fish[k]; if (!v || typeof v !== 'object') continue;
            const max = num(v.max, 0.1, 2000); if (max === null) continue; const kg = num(v.kg, 0, 2000), c = num(v.count, 1, 1e7);
            out[k] = { max: Math.round(max * 10) / 10, kg: kg === null ? 0 : Math.round(kg * 100) / 100, count: c === null ? 1 : Math.floor(c) }; n++;
        }
        pd.fish = out;
    }
    if (pd.buffs !== undefined) {
        const out = {}; let n = 0, now = Date.now();
        if (pd.buffs && typeof pd.buffs === 'object' && !Array.isArray(pd.buffs)) for (const k of Object.keys(pd.buffs)) {
            if (n >= 16) break; if (!/^[a-z]{2,10}$/.test(k)) continue; const b = pd.buffs[k]; if (!b || typeof b !== 'object') continue;
            const v = num(b.v, -100, 1000), u = num(b.until, 0, now + 86400000); if (v === null || u === null) continue; out[k] = { v, until: u }; n++;
        }
        pd.buffs = out;
    }
    if (pd.bait !== undefined && pd.bait !== null && (typeof pd.bait !== 'string' || pd.bait.length > 40)) pd.bait = null;
    if (pd.fishMode !== undefined && pd.fishMode !== 'net' && pd.fishMode !== 'rod') delete pd.fishMode;
}

/* orações (public/oracaodata.js): Fé até o máximo do nível, só oração que o nível libera, e a recarga do Milagre não encurta */
const prayerOf = (pd) => { const s = pd && pd.stats && pd.stats.skills && pd.stats.skills.prayer; return s && Number.isFinite(s.level) ? s.level : 1; };
const savedPrayer = (user) => prayerOf(hasOwn(db.users, user) ? db.users[user].playerData : null);
function cleanPrayer(pd, prev, now) { const old = prev && typeof prev === 'object' ? prev.fe : null, o = ORA.clean(pd.fe === undefined ? old : pd.fe, prayerOf(pd), old, now); if (o) pd.fe = o; else delete pd.fe; }

/* energia de corrida (0 a 100): qualquer outra coisa vira 100 */
function cleanStatsData(pd) {
    if (pd.energy !== undefined) { const e = pd.energy; pd.energy = (typeof e === 'number' && isFinite(e)) ? Math.max(0, Math.min(100, Math.round(e * 10) / 10)) : 100; }
}

/* mundo salvo pelo admin: itens que os jogadores largaram/drops ficam de fora (temporários); itens fixos colocados no Dev ficam; marcas de "já pego" não persistem */
/* monstros vivem no mundo salvo SEMPRE vivos: quem está morto é decidido pelo servidor (db.mobDeaths). Um mundo salvo por um admin com monstros "mortos" (active:false) os deixava mortos para sempre. */
function healWorld(w) {
    if (!w || typeof w !== 'object') return w; let n = 0;
    for (const mk of Object.keys(w)) {
        const m = w[mk]; if (!m || typeof m !== 'object' || !Array.isArray(m.entities)) continue;
        for (const o of m.entities) if (o && typeof o === 'object' && o.type === 'enemy') {
            if (o.active === false) { o.active = true; n++; }
            const mx = Number.isFinite(o.maxHp) && o.maxHp > 0 ? o.maxHp : null; if (mx && !(o.hp >= mx)) o.hp = mx; if (o.aggroTarget) o.aggroTarget = null;
        }
    }
    if (n) console.log('[mundo] ' + n + ' monstro(s) salvo(s) como mortos foram revividos (o respawn agora é do servidor).');
    return w;
}
/* fogueiras do mundo salvo: ficam só as fixas do mapa, uma por lugar. As acesas por jogadores duram segundos e vivem em groundDrops, nunca no mundo salvo. Devolve quantas mudaram.
   old: mundo guardado antes deste conserto. Fogueira acesa começa em 1000 de vida; uma com bem mais que isso é cópia de uma fixa, e volta a ser fixa se a original sumiu. */
const litFire = (o) => o.type === 'fire' && typeof o.life === 'number' && o.life < 1e5, spotOf = (o) => Math.round(o.x) + '|' + Math.round(o.y);
function tidyFires(w, old) {
    let n = 0;
    for (const mk of Object.keys(w || {})) {
        const m = w[mk]; if (!m || typeof m !== 'object' || !Array.isArray(m.entities)) continue; const seen = new Set();
        const keep = m.entities.filter((o) => { if (!o || o.type !== 'fire') return true; if (old && litFire(o) && o.life > 1200) { o.life = 2e9; o.w = o.h = 34; n++; } if (litFire(o) || seen.has(spotOf(o))) { n++; return false; } seen.add(spotOf(o)); for (const k of ['sid', 'sh', 'np', '_ack']) delete o[k]; return true; });
        if (keep.length !== m.entities.length) m.entities = keep;
    }
    return n;
}
const mapFireAt = (map, d) => { const m = db.worldData && hasOwn(db.worldData, map) ? db.worldData[map] : null; return !!m && Array.isArray(m.entities) && m.entities.some((o) => o && o.type === 'fire' && !litFire(o) && spotOf(o) === spotOf(d)); };
function cleanWorld(w) {
    healWorld(w); tidyFires(w);
    for (const mk of Object.keys(w)) {
        const m = w[mk]; if (!m || typeof m !== 'object' || !Array.isArray(m.entities)) continue;
        m.entities = m.entities.filter(o => {
            if (!o || typeof o !== 'object') return false;
            if (o.type === 'ground_item' && (o.np || o.owner || (!o.wi && !(o.life >= 50000)))) return false;   // temporários: largados por jogadores (np), drops de monstro (life 3000-18000)
            return true;
        });
        for (const o of m.entities) if (o.type === 'ground_item') { if (o.tk) { o.active = true; delete o.tk; } delete o.rt; }
    }
    return w;
}
/* ---------- validação do mundo / catálogos enviados pelo admin ----------
   Estrutura inválida é recusada (400) ou corrigida; problemas "de conteúdo" (portal para mapa que não existe, NPC sem catálogo...) só viram AVISOS na resposta e no log, para nunca travar o trabalho do admin. */
const MAX_MAPS = 300, MAX_ENT = 6000, MAX_CATALOG = 6000, ENT_TYPE_RE = /^[\w\-]{1,32}$/;
let _entSeq = 0; const freshEntId = () => Date.now() * 100 + (_entSeq++ % 100);   // mesmo formato do cliente
function vetWorld(raw, npcCat, itemCat) {
    const w0 = sec.scrubDeep(raw); const warns = [];
    if (!w0 || typeof w0 !== 'object' || Array.isArray(w0)) return { error: 'Mundo inválido.' };
    const world = {}; let nMaps = 0;
    for (const mk of Object.keys(w0)) {
        if (!MAP_RE.test(mk) || INST_RE.test(mk) || RESERVED.has(mk.toLowerCase())) { warns.push('mapa "' + String(mk).slice(0, 30) + '" ignorado (nome inválido ou casa de jogador)'); continue; }
        const m = w0[mk]; if (!m || typeof m !== 'object' || Array.isArray(m)) { warns.push('mapa "' + mk + '" inválido: ignorado'); continue; }
        if (++nMaps > MAX_MAPS) return { error: 'Mapas demais (máximo ' + MAX_MAPS + ').' };
        if (!Array.isArray(m.entities)) m.entities = [];
        if (m.entities.length > MAX_ENT) return { error: 'O mapa "' + mk + '" tem entidades demais (máximo ' + MAX_ENT + ').' };
        for (const k of ['width', 'height']) if (m[k] !== undefined && !(Number.isFinite(m[k]) && m[k] >= 100 && m[k] <= 20000)) { warns.push('mapa "' + mk + '": ' + k + ' fora de 100..20000 (ajustado)'); m[k] = Math.max(100, Math.min(20000, Number.isFinite(m[k]) ? m[k] : 2000)); }
        const ids = new Set(); let dropped = 0, reid = 0;
        m.entities = m.entities.filter(o => {
            if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.type !== 'string' || !ENT_TYPE_RE.test(o.type)) { dropped++; return false; }
            for (const k of ['x', 'y', 'w', 'h']) if (o[k] !== undefined && typeof o[k] !== 'number') o[k] = 0;
            if (o.type === 'enemy' || o.type === 'npc') {   // ids de monstro: únicos no mapa e no formato que o servidor aceita nos relatórios de dano
                let id = o.id; const okId = (typeof id === 'number' && Number.isFinite(id) && id >= 0 && ID_RE.test(String(id))) || (typeof id === 'string' && ID_RE.test(id) && !RESERVED.has(id.toLowerCase()));
                if (!okId || ids.has(String(id))) { id = freshEntId(); while (ids.has(String(id))) id = freshEntId(); o.id = id; reid++; }
                ids.add(String(id));
            }
            return true;
        });
        if (dropped) warns.push('mapa "' + mk + '": ' + dropped + ' entidade(s) inválida(s) descartada(s)');
        if (reid) warns.push('mapa "' + mk + '": ' + reid + ' monstro/NPC com id repetido ou inválido receberam id novo');
        world[mk] = m;
    }
    if (!nMaps) return { error: 'O mundo precisa ter ao menos um mapa.' };
    if (!hasOwn(world, 'lumbridge')) warns.push('não existe o mapa "lumbridge" (ponto de entrada/retorno dos jogadores)');
    for (const mk of Object.keys(world)) {   // referências entre mapas e catálogos
        const m = world[mk]; let badPortal = 0, badNpc = 0, badItem = 0;
        for (const o of m.entities) {
            if (o.type === 'portal' && typeof o.destMap === 'string' && !hasOwn(world, o.destMap) && !/^casa/.test(o.destMap)) badPortal++;
            if ((o.type === 'enemy' || o.type === 'npc') && o.dbKey !== undefined && npcCat && !(typeof o.dbKey === 'string' && hasOwn(npcCat, o.dbKey))) badNpc++;
            if (o.type === 'ground_item' && typeof o.item === 'string' && !sec.knownItem(o.item) && !(itemCat && hasOwn(itemCat, o.item))) badItem++;
        }
        if (Array.isArray(m.edges)) for (const e of m.edges) if (e && typeof e.to === 'string' && !hasOwn(world, e.to)) badPortal++;
        if (badPortal) warns.push('mapa "' + mk + '": ' + badPortal + ' portal/borda aponta(m) para mapa inexistente');
        if (badNpc) warns.push('mapa "' + mk + '": ' + badNpc + ' monstro/NPC com dbKey fora do catálogo');
        if (badItem) warns.push('mapa "' + mk + '": ' + badItem + ' item(ns) de chão desconhecido(s)');
    }
    return { world, warns };
}
function vetCatalog(raw, what, extra) {
    const c = sec.scrubDeep(raw, 2000000); if (!c || typeof c !== 'object' || Array.isArray(c)) return { error: what + ' inválido.' };
    const keys = Object.keys(c); if (keys.length > MAX_CATALOG) return { error: what + ': itens demais (máximo ' + MAX_CATALOG + ').' };
    const out = {}; for (const k of keys) { if (k.length > 60 || !c[k] || typeof c[k] !== 'object' || Array.isArray(c[k])) continue; out[k] = c[k]; }
    if (extra) extra(out); return { cat: out };
}
/* cópia especial antes da primeira remodelagem das cidades (public/towns.js, marca m.c9): fica fora do rodízio das 20 e nunca é apagada. Lança erro se não gravar. */
const BAK_RE = /^(world|cidades|plantas|biomas|bordas|emendas)-[\dTZ\-]+\.json$/;
function keepBeforeCities(old, next) {
    if (!old || !Object.keys(next).some((k) => next[k] && next[k].c9 > 0 && hasOwn(old, k) && next[k].c9 > (old[k].c9 || 0) && !(old[k].c9 >= 2) && !old[k].c9x)) return;
    const dir = path.join(DATA_DIR, 'backups'); fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, 'cidades-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json'); fs.writeFileSync(f + '.tmp', JSON.stringify({ worldData: old, itemDB: db.itemDB, npcDB: db.npcDB, why: 'antes das cidades novas' }), 'utf8'); fs.renameSync(f + '.tmp', f);
    console.log('[mundo] cópia antes das cidades novas: ' + f);
}
/* e antes de trocar uma cidade pela planta nova (public/cityplan.js, m.c9 de 2 para 3) */
function keepBeforePlans(old, next) {
    if (!old || !Object.keys(next).some((k) => next[k] && next[k].c9 >= 3 && hasOwn(old, k) && old[k].c9 === 2)) return;
    const dir = path.join(DATA_DIR, 'backups'); fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, 'plantas-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json'); fs.writeFileSync(f + '.tmp', JSON.stringify({ worldData: old, itemDB: db.itemDB, npcDB: db.npcDB, why: 'antes da planta nova da cidade' }), 'utf8'); fs.renameSync(f + '.tmp', f);
    console.log('[mundo] cópia antes da planta nova: ' + f);
}
/* a mesma coisa antes da primeira transição de biomas (public/biomes.js, marca m.c10) */
function keepBeforeBiomes(old, next) {
    const any = (w) => Object.keys(w).some((k) => w[k] && (w[k].c10 || w[k].c10x)); if (!old || !Object.keys(old).length || any(old) || !any(next)) return;
    const dir = path.join(DATA_DIR, 'backups'); fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, 'biomas-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json'); fs.writeFileSync(f + '.tmp', JSON.stringify({ worldData: old, itemDB: db.itemDB, npcDB: db.npcDB, why: 'antes da transição de biomas' }), 'utf8'); fs.renameSync(f + '.tmp', f);
    console.log('[mundo] cópia antes da transição de biomas: ' + f);
}
/* e antes de tirar as fileiras de pedra das bordas (public/mapedge.js, marca m.c12) */
function keepBeforeRims(old, next) {
    const any = (w) => Object.keys(w).some((k) => w[k] && w[k].c12); if (!old || !Object.keys(old).length || any(old) || !any(next)) return;
    const dir = path.join(DATA_DIR, 'backups'); fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, 'bordas-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json'); fs.writeFileSync(f + '.tmp', JSON.stringify({ worldData: old, itemDB: db.itemDB, npcDB: db.npcDB, why: 'antes de tirar as pedras das bordas' }), 'utf8'); fs.renameSync(f + '.tmp', f);
    console.log('[mundo] cópia antes de tirar as pedras das bordas: ' + f);
}
/* e antes de emendar os rios, o mar e as matas das divisas (public/mapseam.js, marca m.c13) */
function keepBeforeSeams(old, next) {
    const any = (w) => Object.keys(w).some((k) => w[k] && w[k].c13); if (!old || !Object.keys(old).length || any(old) || !any(next)) return;
    const dir = path.join(DATA_DIR, 'backups'); fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, 'emendas-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json'); fs.writeFileSync(f + '.tmp', JSON.stringify({ worldData: old, itemDB: db.itemDB, npcDB: db.npcDB, why: 'antes de emendar os mapas' }), 'utf8'); fs.renameSync(f + '.tmp', f);
    console.log('[mundo] cópia antes de emendar os mapas: ' + f);
}
function listWorldBackups() {
    const dir = path.join(DATA_DIR, 'backups'); let fl = []; try { fl = fs.readdirSync(dir).filter((f) => BAK_RE.test(f)); } catch (_) { }
    return fl.map((f) => { const st = fs.statSync(path.join(dir, f)); return { file: f, at: st.mtimeMs, size: st.size, cities: f.startsWith('cidades-'), plans: f.startsWith('plantas-'), biomes: f.startsWith('biomas-'), rims: f.startsWith('bordas-'), seams: f.startsWith('emendas-') }; }).sort((a, b) => b.at - a.at);
}
/* mapas das cidades como eram antes da versão 1 (cópia mais recente de cada um que ainda não tinha a marca c9): public/towns.js refaz a partir deles */
function cityBases() {
    const out = {}, dir = path.join(DATA_DIR, 'backups'), now = db.worldData || {}, want = new Set(Object.keys(now).filter((k) => now[k] && now[k].c9 > 0));
    for (const f of listWorldBackups().filter((x) => x.cities)) {
        if (!want.size) break; let w = null; try { w = JSON.parse(fs.readFileSync(path.join(dir, f.file), 'utf8')).worldData; } catch (_) { } if (!w) continue;
        for (const k of [...want]) if (hasOwn(w, k) && w[k] && Array.isArray(w[k].entities) && !(w[k].c9 > 0)) { out[k] = w[k]; want.delete(k); }
    }
    return out;
}
/* volta para uma cópia: what = 'cidades' (só os mapas remodelados e as portas que levam a eles) ou 'tudo'. O que volta ganha c9x (ou c9y, se era de antes da planta nova, public/cityplan.js): não é remodelado de novo. */
function restoreWorld(file, what, who) {
    if (typeof file !== 'string' || !BAK_RE.test(file) || (what !== 'cidades' && what !== 'tudo')) return { ok: false, error: 'Cópia inválida.' };
    let w = null; try { w = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'backups', file), 'utf8')).worldData; } catch (_) { } if (!w || typeof w !== 'object') return { ok: false, error: 'Não consegui ler essa cópia.' };
    const now = db.worldData || {}, ids = Object.keys(w).filter((k) => what === 'tudo' || (hasOwn(now, k) && now[k].c9 > 0)); if (!ids.length) return { ok: false, error: 'Nenhuma cidade remodelada para voltar.' };
    const set = new Set(ids), next = what === 'tudo' ? {} : Object.assign({}, now);
    lastWorldBak = 0; backupWorld(db.worldData, 'antes de ' + who + ' voltar a cópia ' + file);
    ids.forEach((k) => { next[k] = w[k]; if (now[k] && ((now[k].c9 || 0) > (w[k].c9 || 0) || now[k].c9x) && !(w[k].c9 >= 2)) next[k].c9x = 1; if (now[k] && (now[k].c9 >= 3 || now[k].c9y) && !(w[k].c9 >= 3)) next[k].c9y = 1; if (now[k] && (now[k].c10 || now[k].c10x) && !w[k].c10) next[k].c10x = 1; if (now[k] && now[k].c12 && !w[k].c12) next[k].c12 = 1; if (now[k] && now[k].c13 && !w[k].c13) next[k].c13 = now[k].c13; });
    if (what === 'cidades') Object.keys(next).forEach((k) => { if (set.has(k) || !hasOwn(w, k)) return; ((next[k] && next[k].entities) || []).forEach((o) => { if (!o || !set.has(o.destMap)) return; const p = (w[k].entities || []).find((q) => q && q.id === o.id && q.destMap === o.destMap); if (p) { o.destX = p.destX; o.destY = p.destY; } }); ((next[k] && next[k].edges) || []).forEach((e) => { const p = set.has(e.to) && (w[k].edges || []).find((q) => q && q.id === e.id); if (p) { e.ta = p.ta; e.tb = p.tb; } }); });   // e as estradas dos vizinhos voltam a dar no portão antigo
    tidyFires(next, true); db.worldData = next; worldStr = JSON.stringify(next); db.mapVersion = Math.max(Date.now(), db.mapVersion + 1); persistNow(); sec.slog('WORLD-RESTORE', who, '', file + ' (' + what + '): ' + ids.length + ' mapa(s)', true); return { ok: true, maps: ids.length };
}
let lastWorldBak = 0;
function backupWorld(old, why) {   // antes de substituir o mundo, guarda o anterior (no máx. 1 a cada 5 min, últimos 20)
    try {
        if (!old || Date.now() - lastWorldBak < 300000) return; lastWorldBak = Date.now();
        const dir = path.join(DATA_DIR, 'backups'); fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'world-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json'), JSON.stringify({ worldData: old, itemDB: db.itemDB, npcDB: db.npcDB, why }), 'utf8');
        fs.readdirSync(dir).filter(f => /^world-.*\.json$/.test(f)).sort().slice(0, -20).forEach(f => { try { fs.unlinkSync(path.join(dir, f)); } catch (_) { } });
    } catch (e) { console.error('[mundo] backup falhou:', e.message); }
}
const lastSaveAt = Object.create(null), saveBurst = Object.create(null);
app.post('/api/save', (req, res) => {
    /* sessão única: o corpo grande é lido DEPOIS do auth; se outro login derrubou esta sessão nesse meio tempo, o save velho é descartado (nunca sobrescreve o da sessão nova) */
    if (db.sessions[req.tokenKey] !== req.sess || req.sess.rep) { sec.slog('SAVE-STALE', req.user, SEC_IP(req), 'save de sessão derrubada ignorado'); return res.status(401).json({ error: REPLACED_MSG, code: 'session_replaced' }); }
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    /* numeração opcional dos saves (body.seq, crescente por sessão): um save mais antigo que chega atrasado (rede fora de ordem) é ignorado em vez de sobrescrever o mais novo */
    if (Number.isInteger(body.seq) && body.seq >= 0 && body.seq <= 1e12) { if (body.seq <= (req.sess.seq === undefined ? -1 : req.sess.seq)) { sec.slog('SAVE-OLD', req.user, SEC_IP(req), 'seq ' + body.seq + ' <= ' + req.sess.seq); return res.json({ success: true, stale: true, mapVersion: db.mapVersion }); } req.sess.seq = body.seq; }
    const final = body.final === 1 && resume.closing; if (final) res.on('finish', () => { if (res.statusCode < 300) finalSaved.add(req.user); resume.done(req.user); });   // último save antes de fechar
    const { playerData, worldData, itemDB, npcDB } = body;
    const u = hasOwn(db.users, req.user) ? db.users[req.user] : null; if (!u) return res.status(401).json({ error: 'Conta não encontrada.', code: 'AUTH' });
    const ip = SEC_IP(req), now = Date.now(), isAdmin = req.role === 'admin';
    /* admin: valida o mundo/catálogos ANTES de aplicar qualquer coisa (um pedido inválido não aplica nada) */
    let wv = null, iv = null, nv = null;
    if (isAdmin) {
        if (itemDB !== undefined && itemDB !== null) { iv = vetCatalog(itemDB, 'itemDB', (o) => { delete o['Caixa Mímica']; }); if (iv.error) return res.status(400).json({ error: iv.error }); }
        if (npcDB && typeof npcDB === 'object') for (const k of Object.keys(npcDB)) if (/^(rf_|vv_|rk_)/.test(k)) delete npcDB[k];   // criaturas da Fenda só existem na memória de quem está lá dentro
        if (npcDB !== undefined && npcDB !== null) { nv = vetCatalog(npcDB, 'npcDB'); if (nv.error) return res.status(400).json({ error: nv.error }); }
        if (iv && !Object.keys(iv.cat).length && db.itemDB && Object.keys(db.itemDB).length) return res.status(400).json({ error: 'itemDB vazio: recusado para não apagar o catálogo.' });
        if (nv && !Object.keys(nv.cat).length && db.npcDB && Object.keys(db.npcDB).length) return res.status(400).json({ error: 'npcDB vazio: recusado para não apagar o catálogo.' });
        if (worldData !== undefined && worldData !== null) { wv = vetWorld(worldData, nv ? nv.cat : db.npcDB, iv ? iv.cat : db.itemDB); if (wv.error) return res.status(400).json({ error: wv.error }); }
    }
    let adjusted = null, pendChanged = false;
    if (playerData !== undefined) {
        /* o admin mexeu na mochila/banco/correio desta conta (Dev > Inventários): saves feitos com o estado antigo são recusados até o cliente recarregar o estado do servidor */
        const irev = invRev(u);
        if (irev && !(playerData && typeof playerData === 'object' && playerData.irev === irev)) { sec.slog('SAVE-IREV', req.user, SEC_IP(req), 'save com inventário antigo (irev ' + (playerData && playerData.irev) + ' != ' + irev + ')'); return res.status(409).json({ error: 'Seu inventário foi atualizado pelo administrador. Recarregando...', code: 'IREV', irev }); }
        if (!isAdmin) {
            const lu = sec.lockedUntil(req.user);
            if (lu) return res.status(423).json({ error: 'Atividade suspeita detectada. Seu progresso fica em pausa por alguns minutos; tente novamente mais tarde.', code: 'LOCKED', until: lu, retryAfter: Math.max(1, Math.ceil((lu - now) / 1000)) });
            const sb = saveBurst[req.user] || (saveBurst[req.user] = []); while (sb.length && now - sb[0] > 10000) sb.shift();   // no máximo 12 saves em 10 s (o jogo salva a cada 2,5 s no máximo, mais salvamentos manuais)
            if (sb.length >= 12 && !final) { sec.slog('RATE:save-burst', req.user, ip, '12 saves em 10s'); return res.status(429).json({ error: 'Calma! O jogo está salvando rápido demais.', code: 'RATE', retryAfter: 3 }); }
            sb.push(now);
        }
        let pdLen = 0; try { pdLen = (playerData && typeof playerData === 'object' && !Array.isArray(playerData)) ? JSON.stringify(playerData).length : -1; } catch (e) { pdLen = -1; }   // JSON profundo demais estoura a pilha: tratado como inválido
        if (pdLen < 0 || pdLen > 1500000) { sec.slog('SAVE-REJECT', req.user, ip, 'playerData inválido/grande (' + pdLen + ')', true); return res.status(400).json({ error: 'Não foi possível salvar o seu progresso agora. Tente de novo em instantes.', code: 'INVALID' }); }
        if (playerData && typeof playerData === 'object' && !Array.isArray(playerData) && !(playerData.balV >= BAL.VERSION)) { sec.slog('SAVE-OUTDATED', req.user, ip, 'save sem balV (cliente desatualizado)'); return res.status(409).json({ error: 'O jogo foi atualizado (novo balanceamento). Recarregue a página (Ctrl+F5) para continuar.', code: 'OUTDATED' }); }
        gbase.guard(req.user, playerData);   // pedido ao baú da guilda já atendido não volta num save atrasado
        const r = sec.checkSave(req.user, req.role, draco.stamp(req.user, playerData), ip);
        if (r.error) { sec.slog('SAVE-REJECT', req.user, ip, r.error, true); return res.status(400).json({ error: r.error, code: 'INVALID' }); }
        const pd = r.pd; const pendSig = (x) => x ? JSON.stringify([x.mkt || null, x.escrow || null, (x.mailDone || []).length, (x.tradeDone || []).length, (x.mailDone || []).slice(-1)[0] || '', (x.tradeDone || []).slice(-1)[0] || '']) : '';
        pendChanged = pendSig(pd) !== pendSig(u.playerData);
        cleanFishData(pd); cleanStatsData(pd); cleanPrayer(pd, u.playerData, now); { const act = resume.cleanAct(pd.act, (n) => sec.knownItem(n)); if (act) pd.act = act; else delete pd.act; } sec.cleanTree(req.user, ip, pd, req.role); eng.cleanEngage(pd); extras.cleanPetData(pd); PETD.keepBest(pd, u.playerData); require('./mimicnames').cleanMimicData(pd);
        sec.checkCollections(req.user, req.role, pd, u.playerData, ip);
        { const cut = sq.checkTake(req.user, pd); if (cut) { sec.slog('SQ-TAKE', req.user, ip, cut + ' item(ns) da entrega da missão especial retirados pelo servidor', true); } }
        { const irev = invRev(u); if (irev) pd.irev = irev; else delete pd.irev; }
        r.notes.push(...itemlv.check(req.user, req.role, pd, u.playerData));   // nível e raridade do equipamento: vale o que o servidor marcou
        rent.guard(req.user, pd, u.playerData);   // casa apagada por falta de aluguel não volta de uma aba antiga
        u.playerData = pd; lastSaveAt[req.user] = now; vip.check(req.user, pd);
        if (r.notes.length) adjusted = r.notes.slice(0, 12);   // o cliente deve avisar: o servidor corrigiu parte do progresso enviado
        if (isAdmin && Array.isArray(body.itemNames)) sec.learnItems(body.itemNames);
    }
    let warnings = null, refetch = false;
    if (isAdmin) {   // somente admin altera o mundo
        let changed = false;
        if (iv) { db.itemDB = iv.cat; sec.learnItems(Object.keys(iv.cat)); }
        if (nv) db.npcDB = nv.cat;
        if (wv) {
            cleanWorld(wv.world);
            for (const n of rent.strip(wv.world)) { refetch = true; wv.warns.unshift('a casa de ' + n + ' foi encerrada por falta de aluguel: a porta ficou sem dono. Libere o aluguel e defina o dono de novo.'); }
            const s = JSON.stringify(wv.world);
            if (s !== worldStr) {
                try { keepBeforeCities(db.worldData, wv.world); keepBeforePlans(db.worldData, wv.world); keepBeforeBiomes(db.worldData, wv.world); keepBeforeRims(db.worldData, wv.world); keepBeforeSeams(db.worldData, wv.world); } catch (e) { console.error('[mundo] cópia antes da troca falhou:', e.message); return res.status(500).json({ error: 'Não foi possível guardar a cópia do mundo antigo; os mapas não foram trocados.', code: 'BACKUP' }); }
                backupWorld(db.worldData, 'antes do save de ' + req.user);
                const nOld = db.worldData ? Object.keys(db.worldData).length : 0, nNew = Object.keys(wv.world).length;
                db.worldData = wv.world; worldStr = s; changed = true;
                sec.slog('ADMIN-WORLD', req.user, ip, 'mundo salvo: ' + nNew + ' mapa(s) (antes ' + nOld + '), ' + Math.round(s.length / 1024) + ' KB, ' + wv.warns.length + ' aviso(s)', true);
            }
            if (wv.warns.length) { warnings = wv.warns.slice(0, 30); sec.slog('WORLD-WARN', req.user, ip, wv.warns.slice(0, 8).join(' | ')); }
        }
        if (nv || wv) {   // HP final = base + HP por nível x nível (Balance.mobHp): recalcula o catálogo, as criaturas do mundo e os monstros vivos do servidor
            try {
                BAL.applyNpcDB(db.npcDB || {}); if (db.npcDB) dropRates();   // save de uma aba aberta antes da mudança, ou pacote importado
                if (db.worldData && BAL.applyWorld(db.worldData, db.npcDB || {})) { worldStr = JSON.stringify(db.worldData); changed = true; }
                for (const mk of Object.keys(serverMobs)) for (const id of Object.keys(serverMobs[mk])) { const sm = serverMobs[mk][id], ex = sec.expectedMaxHp(mk, id); if (sm && ex > 0 && ex !== sm.maxHp) { sm.maxHp = ex; sm.hp = sm.isDead ? 0 : ex; } }
            } catch (e) { console.error('[balanceamento] HP dos monstros:', e.message); }
        }
        if (iv || nv) { try { bossRecipes(); } catch (e) { console.error('[receitas]', e.message); } const s = JSON.stringify([db.itemDB, db.npcDB]); if (s !== dbStr) { dbStr = s; changed = true; sec.slog('ADMIN-CATALOG', req.user, ip, 'catálogo de itens/NPCs salvo', true); } }
        if (changed) db.mapVersion = Math.max(Date.now(), db.mapVersion + 1);
    }
    if (pendChanged) persistNow(); else markDirty(); const out = { success: true, mapVersion: refetch ? db.mapVersion - 1 : db.mapVersion, role: u.role, vip: vip.info(req.user) }; if (adjusted) { out.adjusted = adjusted; out.warn = 'ADJUSTED'; } if (warnings) out.warnings = warnings; res.json(out);
});
/* estado salvo da conta (o cliente pode re-sincronizar depois de um aviso "adjusted") */
app.get('/api/me', auth, userLimit('me', 20, 60000), (req, res) => { const u = db.users[req.user]; const lu = sec.lockedUntil(req.user); res.json({ ok: true, username: req.user, role: req.role, playerData: u ? u.playerData : null, locked: lu || 0 }); });

/* aparência do personagem (look): só aceita campos conhecidos com valores válidos; qualquer coisa fora disso é descartada */
const LOOK_RACES = new Set(['human', 'elf', 'dwarf', 'orc']);
const LOOK_HEX = /^#[0-9a-fA-F]{6}$/;
function cleanLook(l) {
    if (!l || typeof l !== 'object' || Array.isArray(l)) return null;
    const sex = l.sex, race = l.race, hs = l.hairStyle;
    if (sex !== 'm' && sex !== 'f') return null;
    if (typeof race !== 'string' || !LOOK_RACES.has(race)) return null;
    if (typeof hs !== 'number' || !Number.isInteger(hs) || hs < 0 || hs > 7) return null;
    for (const k of ['hair', 'skin', 'shirt', 'pants']) if (typeof l[k] !== 'string' || !LOOK_HEX.test(l[k])) return null;
    return { sex, race, hairStyle: hs, hair: l.hair.toLowerCase(), skin: l.skin.toLowerCase(), shirt: l.shirt.toLowerCase(), pants: l.pants.toLowerCase(), beard: l.beard === 1 ? 1 : 0 };
}

const invRev = (u) => (u && u.playerData && typeof u.playerData === 'object' && Number.isInteger(u.playerData.irev) && u.playerData.irev > 0) ? u.playerData.irev : 0;   // versão do inventário mexido pelo admin (0 = nunca)
function savedLook(user) { const u = hasOwn(db.users, user) ? db.users[user] : null; return u && u.playerData && typeof u.playerData === 'object' ? cleanLook(u.playerData.look) : null; }
/* raça draconiana. O porão é liberado pelos favores do rei (royalfavor.js, instância "royal"); sem esse módulo, só o admin alcança o altar */
const draco = createDraco({ getDB: () => db, sec, invRev, persistNow, playerAt: (user) => (hasOwn(activePlayers, user) ? activePlayers[user] : null), hasVault: (user) => { try { return typeof royal !== 'undefined' && !!royal.hasVault(user); } catch (e) { return false; } },
    say: (msg, color) => { chat.push({ sender: 'Sistema', msg, color }); } });
const dracoReply = (res, r) => (r.ok ? res.json(r) : res.status(r.status).json({ error: r.error }));
const itemlv = createItemLevel({ getDB: () => db, sec, invRev, persistNow, markDirty, playerAt: (user) => (hasOwn(activePlayers, user) ? activePlayers[user] : null) });
try { itemlv.migrate(); } catch (e) { console.error('[raridade]', e); }   // uma vez só: peças já reforjadas ganham a raridade que mostravam
app.post('/api/forge', auth, userLimit('forge', 40, 60000), (req, res) => { if (sec.lockedUntil(req.user)) return res.status(423).json({ error: 'Seu progresso está em pausa por alguns minutos. Tente mais tarde.' }); const r = itemlv.act(req.user, req.role, req.body, SEC_IP(req)); if (r.status) return res.status(r.status).json({ error: r.error }); res.json(r); });
app.post('/api/vivo', auth, userLimit('vivo', 90, 60000), (req, res) => { if (sec.lockedUntil(req.user)) return res.status(423).json({ error: 'Seu progresso está em pausa por alguns minutos. Tente mais tarde.' }); const r = vivo.act(req.user, req.body, SEC_IP(req)); if (r.status) return res.status(r.status).json(Object.assign({ ok: false }, r, { status: undefined })); res.json(r); });
app.get('/api/rei', auth, userLimit('rei', 120, 60000), (req, res) => res.json(rei.state(req.user)));
const reiSend = (res, r) => (r.status ? res.status(r.status).json({ ok: false, error: r.error }) : res.json(r));
app.post('/api/rei', auth, userLimit('reia', 60, 60000), (req, res) => { if (sec.lockedUntil(req.user)) return res.status(423).json({ error: 'Seu progresso está em pausa por alguns minutos. Tente mais tarde.' }); reiSend(res, rei.act(req.user, req.body, SEC_IP(req))); });
app.get('/api/admin/rei', auth, adminOnly, userLimit('reiadm', 120, 60000), (req, res) => res.json(rei.adminView()));
app.post('/api/admin/rei', auth, adminOnly, userLimit('reiadma', 120, 60000), (req, res) => reiSend(res, rei.adminAct(req.user, req.body, SEC_IP(req))));
app.get('/api/admin/vivo', auth, adminOnly, userLimit('vivoadm', 120, 60000), (req, res) => res.json(vivo.adminView(req.query.c)));
app.post('/api/admin/vivo', auth, adminOnly, userLimit('vivoadma', 120, 60000), (req, res) => { const r = vivo.adminAct(req.user, req.body, SEC_IP(req)); if (r.status) return res.status(r.status).json({ error: r.error }); res.json(r); });
// missões vivas: a ficha de um NPC, aceitar, entregar, conversar e dar presente (mvsrv.js)
app.post('/api/mv', auth, userLimit('mv', 90, 60000), (req, res) => { if (sec.lockedUntil(req.user)) return res.status(423).json({ error: 'Seu progresso está em pausa por alguns minutos. Tente mais tarde.' }); const r = humor.act(req.user, req.body, SEC_IP(req)); if (r.status) return res.status(r.status).json(Object.assign({ ok: false }, r, { status: undefined })); res.json(r); });
app.get('/api/admin/mv', auth, adminOnly, userLimit('mvadm', 120, 60000), (req, res) => res.json(humor.adminView({ c: String(req.query.c || '') })));
app.post('/api/admin/mv', auth, adminOnly, userLimit('mvadma', 120, 60000), (req, res) => { const r = humor.adminAct(req.user, req.body, SEC_IP(req)); if (r.status) return res.status(r.status).json({ error: r.error }); res.json(r); });
createEstrada.routes(app, auth, adminOnly, userLimit, SEC_IP, sec, () => estrada);   // /api/merc, /api/carv e os painéis do Admin
app.post('/api/ascend', auth, userLimit('ascend', 6, 60000), (req, res) => { if (sec.lockedUntil(req.user)) return res.status(423).json({ error: 'Seu progresso está em pausa por alguns minutos. Tente mais tarde.' }); dracoReply(res, draco.ascend(req.user, req.role, req.body, SEC_IP(req))); });
app.post('/api/ascend/undo', auth, adminOnly, userLimit('ascend', 6, 60000), (req, res) => dracoReply(res, draco.undo(req.user, SEC_IP(req))));
/* casa_<dono>: só o dono, convidados e admin entram (o mesmo critério de /api/house) */
const houseKeyOf = (n) => 'casa_' + String(n).toLowerCase().replace(/[^\w\-]/g, '_').slice(0, 34);
/* dono da casa pela chave do mapa: índice refeito só quando o conjunto de contas muda (antes cada sync dentro de uma casa percorria todas as contas) */
let _houseIdx = { db: null, n: -1, m: new Map() };
function houseOwner(map) {
    const n = Object.keys(db.users).length;
    if (_houseIdx.db !== db || _houseIdx.n !== n) { const m = new Map(); for (const u of Object.keys(db.users)) { const k = houseKeyOf(u); if (!m.has(k)) m.set(k, u); } _houseIdx = { db, n, m }; }
    const o = _houseIdx.m.get(map); return o && hasOwn(db.users, o) ? o : null;
}
function houseMapAllowed(user, map) {
    try {
        if (db.users[user] && db.users[user].role === 'admin') return true;
        const owner = houseOwner(map); if (!owner || rent.shut(owner)) return false; if (owner === user) return true;
        const h = db.users[owner].playerData && db.users[owner].playerData.house; const me = user.toLowerCase();
        return !!(h && Array.isArray(h.guests) && h.guests.some(g => String(g).toLowerCase() === me));
    } catch (e) { return false; }   // na dúvida, NÃO entra (antes falhava aberto)
}
/* itens no chão compartilhados: o cliente que gera o drop o publica (sync.drops) e todos no mesmo mapa o veem; quem pega confirma em /api/drop (primeiro a chegar leva). Só memória (somem com o tempo). */
const groundDrops = Object.create(null);   // mapa -> sid -> { item, qty, x, y, by, exp }
function dropsOf(map) { return groundDrops[map] || (groundDrops[map] = Object.create(null)); }
const dropMap = (s, map) => (groundDrops[map] && groundDrops[map][s] ? map : Object.keys(groundDrops).find((k) => groundDrops[k][s]));   // em que mapa a marca está
/* cada marca (sid) é entregue uma vez só, a uma pessoa só. gone: acabou (alguém pegou, ou sumiu com o tempo).
   own: quem largou pega de volta algo que não está (ou não está mais) publicado: a marca é queimada, e ninguém mais consegue publicar nem pegar o mesmo item */
function takeDrop(user, s, own, name, iid) {
    const a = activePlayers[user]; if (!a || typeof s !== 'string' || !/^[a-z0-9]{6,14}$/.test(s)) return { ok: false }; if (resume.wasTaken(s)) return { ok: false, gone: 1 };
    const map = dropMap(s, a.map), d = map && groundDrops[map][s];
    if (!d || (d.by !== user && (map !== a.map || d.exp < Date.now())) || d.k === 'fire') { if (d || !own) return { ok: false, gone: 1 }; resume.noteTaken(s); return itemlv.back(user, name, iid, s); }
    if (d.rs && d.rs !== user) return { ok: false, gone: 1 };   // achado por mercenários: é de quem contratou, e são eles que trazem (sem limite de distância)
    if (!d.rs && map === a.map && Math.hypot(d.x - a.x, d.y - a.y) > 420) return { ok: false, far: 1 };   // longe demais do item
    delete groundDrops[map][s]; resume.noteTaken(s); return itemlv.taken(user, d, s);
}
/* itens no chão guardados no save da pessoa (act.gi) que ela traz de volta ao recarregar: só os que ninguém pegou e que não estão publicados. Fora de casa, só enquanto o servidor ainda lembra o que foi pego */
function backItems(pd) {
    const act = pd && pd.act, gi = act && act.gi; if (!Array.isArray(gi) || act.m === 'casa' || act.m === 'base_guilda') return pd; const old = Date.now() - act.t > 10 * 60000;
    const keep = gi.filter((g) => !g.s || !(old || resume.wasTaken(g.s) || dropMap(g.s, act.m))); return keep.length === gi.length ? pd : Object.assign({}, pd, { act: Object.assign({}, act, { gi: keep }) });
}
function pubDrops(user, map, list) {
    if (!Array.isArray(list) || INST_RE.test(map)) return; const m = dropsOf(map), now = Date.now();
    let mine = 0; for (const k in m) if (m[k].by === user) mine++;
    for (const d of list.slice(0, 6)) {
        if (!d || typeof d.s !== 'string' || !/^[a-z0-9]{6,14}$/.test(d.s) || m[d.s] || mine >= 40 || resume.wasTaken(d.s)) continue;
        if (d.k === 'fire') { if (mapFireAt(map, d)) continue; m[d.s] = { k: 'fire', item: 'fire', qty: 1, x: coord(d.x, 0), y: coord(d.y, 0), by: user, exp: now + Math.max(5, Math.min(300, num(d.ttl, 60))) * 1000 }; mine++; continue; }
        if (typeof d.item !== 'string' || !(sec.knownItem(d.item) || (db.itemDB && hasOwn(db.itemDB, d.item)))) continue;
        const q = Math.floor(num(d.qty, 1)); if (!(q >= 1)) continue;
        m[d.s] = { item: d.item, qty: Math.min(q, 100000), x: coord(d.x, 0), y: coord(d.y, 0), by: user, exp: now + Math.max(5, Math.min(300, num(d.ttl, 60))) * 1000, ...(d.iid ? itemlv.ground(user, d.item, d.iid, d.s) : null) }; mine++;   // peça com nível ou raridade: a marca fica presa ao item do chão
        if (Object.keys(m).length > 400) break;
    }
}
/* equipamento que o monstro solta: item, nível e raridade saem daqui, e a peça já nasce no chão do servidor, para todos verem a mesma. luck: a sorte de quem matou, como na queda comum (teto de Stats.CAPS) */
function gearDrop(user, map, id, spc, luck) {
    const def = db.npcDB && hasOwn(db.npcDB, spc) ? db.npcDB[spc] : null, l = itemlv.onKill(user, def, mobLv(spc), 1 + Math.max(0, Math.min(100, num(luck, 0))) / 100); if (!l.length || INST_RE.test(map)) return;
    const p = (mobPos[map] && mobPos[map][id]) || mobEntity(map, id) || activePlayers[user], m = dropsOf(map); if (!p || Object.keys(m).length > 400) return;
    const rs = estrada ? estrada.achou(user, map, l.map((d) => d.item)) : -1;   // o item que os mercenários procuravam: guardado para quem contratou (rs), por 5 min
    l.forEach((d, i) => { m[crypto.randomBytes(5).toString('hex')] = { item: d.item, il: d.il, rd: d.rd, qty: 1, x: coord(p.x + Math.random() * 24 - 12, 0), y: coord(p.y + 6, 0), by: '', exp: Date.now() + (i === rs ? 300000 : 120000), rs: i === rs ? user : undefined }; });
}
function dropsView(user, map) {
    const m = groundDrops[map]; if (!m) return []; const now = Date.now(), out = [];
    for (const k of Object.keys(m)) { const d = m[k]; if (d.exp < now) { delete m[k]; continue; } if (d.by !== user && !(d.rs && d.rs !== user)) out.push({ s: k, k: d.k, item: d.item, il: d.il, rd: d.rd, qty: d.qty, x: d.x, y: d.y, mq: d.rs ? 1 : undefined, ttl: Math.round((d.exp - now) / 1000) }); }
    return out.slice(0, 120);
}
const depleted = Object.create(null);   // mapa -> id -> { exp, by }  (árvores/rochas esgotadas: todos veem o toco)
function pubDep(user, map, list) {
    if (!Array.isArray(list) || INST_RE.test(map)) return; const m = depleted[map] || (depleted[map] = Object.create(null)), now = Date.now();
    for (const d of list.slice(0, 8)) { if (!d || typeof d.i !== 'string' || !/^[A-Za-z0-9_\-]{1,30}$/.test(d.i)) continue; if (Object.keys(m).length >= 300) break; m[d.i] = { exp: now + Math.max(4, Math.min(120, num(d.s, 10))) * 1000, by: user }; }
}
function depView(user, map) { const m = depleted[map]; if (!m) return []; const now = Date.now(), out = []; for (const k of Object.keys(m)) { const d = m[k]; if (d.exp < now) { delete m[k]; continue; } if (d.by !== user) out.push({ i: k, s: Math.round((d.exp - now) / 1000) }); } return out.slice(0, 150); }
function dropsOwn(user) { const now = Date.now(), out = []; for (const map of Object.keys(groundDrops)) for (const s of Object.keys(groundDrops[map])) { const d = groundDrops[map][s]; if (d.by === user && d.exp > now && out.length < 80) out.push({ s, map, k: d.k, item: d.item, il: d.il, rd: d.rd, qty: d.qty, x: d.x, y: d.y, ttl: Math.round((d.exp - now) / 1000) }); } return out; }   // quem recarregou a página volta a ver o que largou
function dropsMine(user, map) { const m = groundDrops[map]; if (!m) return []; const now = Date.now(); return Object.keys(m).filter(k => m[k].by === user && m[k].exp >= now).slice(0, 60); }
let lastTick = 0;
function doSync(user, b, ip) {
    b = b || {}; const now = Date.now(); ip = ip || '-';
    let map = (typeof b.map === 'string' && MAP_RE.test(b.map) && !RESERVED.has(b.map.toLowerCase())) ? b.map : 'lumbridge';
    if (!INST_RE.test(map) && db.worldData && !hasOwn(db.worldData, map)) map = hasOwn(db.worldData, 'lumbridge') ? 'lumbridge' : (Object.keys(db.worldData)[0] || map);   // mapa inexistente nunca cria estado novo
    let evict = /^casa_/.test(map) && rent.blocks(user, houseOwner(map)) ? 1 : 0; if (evict) map = 'lumbridge';   // o cliente sai da casa (hx): 1 = aluguel vencido, 2 = sem convite
    if (/^casa_/.test(map) && sec.STRICT() && !houseMapAllowed(user, map)) { sec.slog('HOUSE-DENY', user, ip, 'sync em ' + map + ' sem convite'); map = 'lumbridge'; evict = 2; }
    if ((/^guilda_/.test(map) && !gbase.allowed(user, map)) || (map === createGuildBase.INNER && !(hasOwn(db.users, user) && db.users[user].role === 'admin'))) { sec.slog('GUILD-DENY', user, ip, 'sync em ' + map + ' sem ser da guilda'); map = 'lumbridge'; evict = 3; }   // 3 = saiu da guilda ou a base foi tirada do mapa
    let deny = false; if (!royal.canEnter(user, map)) { deny = true; sec.slog('ROYAL-DENY', user, ip, 'porão sem favor do Rei'); map = db.worldData && hasOwn(db.worldData, 'castelo_real') ? 'castelo_real' : 'lumbridge'; }
    const still = idle.check(user, map, hasOwn(db.users, user) && db.users[user].role === 'admin', b.ac, now);
    if (still && still.k) {   // some do mapa na hora; o cliente salva, sai e mostra o motivo
        if (still.first) { resume.cancel(user); sec.slog('IDLE-KICK', user, ip, 'parado em ' + map); delete activePlayers[user]; try { social.dropUser(user, 'jogador saiu'); } catch (e) { console.error('[parado]', e); } }
        return { t: now, idle: { k: 1 } };
    }
    if (b.rz === 1) resume.seen(user);
    const prev = activePlayers[user];
    const eq = (b.equipment !== undefined && b.equipment && typeof b.equipment === 'object' && JSON.stringify(b.equipment).length < 6000) ? sec.cleanSyncEquip(b.equipment) : (prev ? prev.equipment : ((hasOwn(db.users, user) && db.users[user].playerData && db.users[user].playerData.equipment && typeof db.users[user].playerData.equipment === 'object') ? sec.cleanSyncEquip(db.users[user].playerData.equipment) : null));   // sem estado (servidor reiniciou): usa o equipamento salvo
    try { if (eq) require('./mimicnames').syncVisual(eq, hasOwn(db.users, user) ? db.users[user].playerData : null); } catch (e) { }   // estágio/aparência dos Mímicos vistos pelos outros vêm do estado salvo
    const fc = (b.facing && typeof b.facing === 'object') ? { x: Math.max(-1, Math.min(1, num(b.facing.x) | 0)), y: Math.max(-1, Math.min(1, num(b.facing.y) | 0)) } : { x: 0, y: 1 };
    const role = hasOwn(db.users, user) ? db.users[user].role : 'player';
    let px = coord(b.x, 400), py = coord(b.y, 300);
    const sz = (!INST_RE.test(map) && db.worldData && hasOwn(db.worldData, map) && db.worldData[map]) || (db.worldData && (/^guilda_/.test(map) ? db.worldData[createGuildBase.INNER] : db.worldData.casa));   // limites do mapa (as casas usam o tamanho do mapa "casa")
    if (sz && Number.isFinite(sz.width) && Number.isFinite(sz.height)) { px = Math.min(px, sz.width + 40); py = Math.min(py, sz.height + 40); }
    const mv = sec.checkMove(user, role, prev, map, px, py, now, ip, b.tp === 1);   // tp: o cliente avisa um teleporte do próprio jogo (portal/renascer) px = mv.x; py = mv.y;
    activePlayers[user] = { x: px, y: py, map, facing: fc, actionAnim: Math.max(0, Math.min(60, num(b.actionAnim) | 0)), equipment: eq, hp: Math.max(0, Math.min(99999, num(b.hp) | 0)), maxHp: Math.max(0, Math.min(99999, num(b.maxHp) | 0)), lastSeen: now,
        title: typeof b.title === 'string' ? vip.title(user, extras.cleanTitle(b.title)) : (prev ? prev.title : ''), emote: prev ? prev.emote : null,
        look: vip.look(user, draco.look(user, (b.look !== undefined && cleanLook(b.look)) || (prev ? prev.look : null) || savedLook(user))),
        pet: b.pet !== undefined ? extras.cleanPetSync(b.pet) : (prev ? prev.pet : null), mount: b.mount !== undefined ? extras.cleanMountId(b.mount) : (prev ? prev.mount : null), ms: b.ms !== undefined ? extras.cleanMountStage(b.ms) : (prev ? prev.ms : 0),
        rn: b.rn !== undefined ? (b.rn ? 1 : 0) : (prev ? prev.rn | 0 : 0),   // rn: correndo (os outros veem o galope da montaria)
        fl: b.fl !== undefined ? (b.fl ? 1 : 0) : (prev ? prev.fl | 0 : 0) };   // fl: dragão no ar (os outros veem a decolagem e o pouso)
    if (typeof b.emote === 'string' && /^[a-z]{2,10}$/.test(b.emote) && (!prev || !prev.emote || now - prev.emote.t > 1500) && (!BAL.VIP_EMOTES.includes(b.emote) || BAL.perks(role).rank >= 2)) activePlayers[user].emote = { k: b.emote, t: now };
    try { if (b.au !== undefined) { const a = b.au, hx = (v) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)) ? v : null; activePlayers[user].au = (a && typeof a === 'object' && (hx(a.b) || hx(a.f))) ? { b: hx(a.b), f: hx(a.f) } : null; } else if (prev && prev.au) activePlayers[user].au = prev.au; } catch (e) { }
    try { if (b.tr !== undefined) { const t = b.tr; activePlayers[user].tr = (t && typeof t === 'object' && /^(dummy|archery|punchbag|library|hottub)$/.test(t.k)) ? { k: t.k, fx: Math.max(-1, Math.min(1, num(t.fx) | 0)), fy: Math.max(-1, Math.min(1, num(t.fy) | 0)) } : null; } else if (prev && prev.tr) activePlayers[user].tr = prev.tr; } catch (e) { }
    { const gc = gbase.cape(user, b.gc === 1); if (gc) activePlayers[user].gc = gc; }   // capa da guilda (só de quem é membro de uma guilda com base)
    if (Number.isInteger(b.pr) && b.pr > 0 && (b.pr === ORA.PRAY || ORA.has(b.pr, savedPrayer(user)))) activePlayers[user].pr = b.pr;   // oração ligada ou rezando: só a que o nível salvo permite
    if (b.st === 1) activePlayers[user].st = 1;   // sentado num banco ou cadeira (public/seat.js)
    try {   // magias/flechas: eventos curtos só para os outros jogadores desenharem (sem efeito no jogo)
        let fx = (prev && Array.isArray(prev.fx)) ? prev.fx.filter(f => now - f.t < 2500) : [];
        if (Array.isArray(b.fx) && (!prev || !prev.fxAt || now - prev.fxAt > 120)) {
            for (const f of b.fx.slice(0, 14)) {
                if (!f || !/^(magic|ranged|ring|flash|bolt|slash|beam|cone|burst|arrow|dmg|xp|sp)$/.test(f.k)) continue; if (f.k === 'sp' && !(typeof f.n === 'string' && /^[a-z0-9_]{1,24}$/.test(f.n))) continue;
                const col = (typeof f.c === 'string' && /^#[0-9a-fA-F]{6}$/.test(f.c)) ? f.c : '#1abc9c';
                const o = { k: f.k, c: col, x: coord(f.x, px), y: coord(f.y, py), tx: coord(f.tx, px), ty: coord(f.ty, py), t: now + fx.length };
                if (f.r !== undefined) o.r = Math.max(0, Math.min((f.k === 'dmg' || f.k === 'xp') ? 99999 : 400, Number(f.r) || 0));
                if (f.k === 'sp') o.n = f.n;
                fx.push(o);
            }
            activePlayers[user].fxAt = now;
        } else if (prev) activePlayers[user].fxAt = prev.fxAt;
        activePlayers[user].fx = fx.slice(-24);
    } catch (e) { }
    try { if (!INST_RE.test(map)) { sq.onVisit(user, map); eng.onVisit(user, map); royal.onVisit(user, map); } } catch (e) { }
    try { if (eng.isLegend(user) && !activePlayers[user].title) activePlayers[user].title = 'Lenda da Semana'; } catch (e) { }
    try { if (Array.isArray(b.drel)) for (const s of b.drel.slice(0, 20)) if (typeof s === 'string' && groundDrops[map] && groundDrops[map][s] && groundDrops[map][s].by === user) delete groundDrops[map][s]; pubDrops(user, map, b.drops); pubDep(user, map, b.dep); } catch (e) { }
    crowd.note(user);
    const host = electHost(map); const isHost = host === user;

    if (!serverMobs[map]) serverMobs[map] = Object.create(null);
    const killed = [];   // mortes decididas por ESTE pedido (o cliente só deve soltar o loot dos monstros que aparecem aqui)
    if (Array.isArray(b.combatLogs)) {
        const cap = sec.hitCap(user);
        for (const log of b.combatLogs.slice(0, 20)) {
            if (!log || (typeof log.id !== 'number' && typeof log.id !== 'string')) continue;
            const id = String(log.id); if (!ID_RE.test(id) || RESERVED.has(id.toLowerCase())) continue;
            if ((eng.invas.isId(id) || vivo.isId(id) || estrada.isId(id)) && !extraMob(map, id)) continue;   // invasor de uma invasão que já acabou
            if (rei.isId(id) && !rei.mine(user, map, id)) continue;   // o alvo da missão do Rei só apanha de quem foi chamado
            if (id === WB && !extras.bossHere(map)) continue;   // o Colosso só apanha acordado e no mapa dele
            const rawDmg = num(log.dmg); let dmg = Math.max(0, Math.min(250000, rawDmg)); let maxHp = Math.max(1, Math.min(2000000, num(log.maxHp, 10)));
            if (sec.STRICT() && role !== 'admin') {
                if (dmg > cap) { sec.strike(user, ip, 'dmg', 1, 'golpe ' + Math.round(rawDmg) + ' acima do teto ' + cap + ' (mob ' + id + ' em ' + map + ')'); dmg = cap; }
                if (dmg > 0 && !sec.dmgOk(user, now)) { sec.slog('RATE:dmg', user, ip, 'mais de 20 relatórios de dano por segundo'); continue; }
                const ex = sec.expectedMaxHp(map, id); if (ex > 0) maxHp = ex;   // a vida máxima vem do catálogo do servidor, não do cliente
            }
            if (dmg > 0 && sec.STRICT() && role !== 'admin' && mobPos[map] && mobPos[map][id] && Math.hypot(mobPos[map][id].x - px, mobPos[map][id].y - py) > 1400) { sec.slog('FAR-HIT', user, ip, 'golpe em mob ' + id + ' a ' + Math.round(Math.hypot(mobPos[map][id].x - px, mobPos[map][id].y - py)) + 'px (ignorado)'); continue; }   // o alcance máximo do jogo é ~220 px; 1400 cobre atraso de rede com folga
            if (dmg > 0) { const bd = dmgBudget[user] || (dmgBudget[user] = { t: now, d: 0 }); if (now - bd.t > 1000) { bd.t = now; bd.d = 0; } bd.d += dmg; if (bd.d > (role === 'admin' ? 1e9 : sec.dmgPerSec(user))) continue; }   // teto de dano por segundo (Balance.dmgPerSecCap: melhor arma/habilidade/crítico do nível mais atual do jogador; o cliente limita a si mesmo bem abaixo)
            let sm = serverMobs[map][id];
            if (!sm) {
                if (Object.keys(serverMobs[map]).length >= 400) continue;
                if (mobPos[map] && !mobPos[map][id]) continue;   // só existem monstros que o host do mapa reportou
                sm = { hp: maxHp, maxHp, aggro: null, isDead: false, deadTime: 0 }; serverMobs[map][id] = sm;
            }
            if (!sm.isDead && eng.invas.fallen(map, id)) { sm.hp = 0; sm.isDead = true; sm.deadTime = now; sm.aggro = null; }   // já tinha caído (o servidor reiniciou no meio)
            if (!sm.isDead) {
                if (dmg === 0 && sm.aggro && sm.aggro !== user && activePlayers[sm.aggro] && activePlayers[sm.aggro].map === map) continue;   // "vi você" (dano 0) não rouba o alvo de outro jogador
                const hp0 = sm.hp; sm.hp -= dmg; sm.aggro = user;   // o monstro foca em quem bateu por último
                if (dmg > 0 && eng.invas.isId(id)) eng.invas.onHit(user, map, id, Math.min(dmg, Math.max(0, hp0)));   // quem ajudou na invasão
                if (dmg > 0 && vivo.isId(id)) vivo.onHit(user, map, id, Math.min(dmg, Math.max(0, hp0)));
                if (dmg > 0) estrada.onHit(user, map, id, Math.min(dmg, Math.max(0, hp0)));   // mercenário bate no que o contratante bate; assalto conta quem defendeu
                if (dmg > 0 && id === '424242') { try { eng.onBossDamage(user, Math.min(dmg, Math.max(0, hp0))); } catch (e) { } }   // placar semanal do Colosso (dano que o servidor aceitou)
                if (sm.hp <= 0) { sm.hp = 0; sm.isDead = true; sm.deadTime = now; sm.aggro = null; noteDeath(map, id, now); killed.push(id); if (rei.isId(id)) { try { const spc = mobSpecies(map, id); rei.onKillRei(user, map, id); estrada.onKill(user, spc, map, id); } catch (e) { console.error('[rei]', e); } } else try { const spc = mobSpecies(map, id); sq.onKill(user, spc, map, id); gearDrop(user, map, id, spc, b.lk); eng.onKill(user, spc, map, id); royal.onKill(user, spc); gbase.onKill(user, spc); vivo.onKill(user, spc, map); humor.onKill(user, spc, map); estrada.onKill(user, spc, map, id); rei.onKill(user, spc, map); } catch (e) { } }
            }
        }
    }
    if (now - lastTick > 250) { lastTick = now; try { tickRespawns(now); } catch (e) { console.error('[respawn]', e); } }   // o relógio global também roda aqui (no máx. 4x/s); o respawn não depende de quem está no mapa
    for (const id of Object.keys(serverMobs[map])) {
        const sm = serverMobs[map][id];
        if (sm.aggro && (!activePlayers[sm.aggro] || activePlayers[sm.aggro].map !== map)) sm.aggro = null;
    }
    let needFull = false;
    if (isHost && b.mobPos && typeof b.mobPos === 'object') {   // lista completa: substitui (monstros que sumiram saem)
        const mp = Object.create(null), old = mobPos[map], M = mpMeta[map] || (mpMeta[map] = { ver: 0, reset: 0, by: '', v: Object.create(null) }); let n = 0; const ver = M.ver = ++mpClock, vv = Object.create(null);
        const fresh = !old || M.by !== user; if (fresh) M.reset = ver;
        for (const id of Object.keys(b.mobPos)) { if (++n > 400) break; if (!ID_RE.test(id) || RESERVED.has(id.toLowerCase())) continue; const p = cleanMP(b.mobPos[id]); if (!p) continue; mp[id] = p; const o = old && old[id]; vv[id] = (!fresh && o && o.x === p.x && o.y === p.y && o.a === p.a && M.v[id]) ? M.v[id] : ver; }
        if (old && !fresh) for (const id of Object.keys(old)) if (!mp[id]) { M.reset = ver; break; }   // algum monstro saiu: quem só recebe delta precisa da lista nova
        mobPos[map] = mp; M.v = vv; M.by = user;
    } else if (isHost && b.mobD && typeof b.mobD === 'object') {   // delta: só quem andou
        const mp = mobPos[map], M = mpMeta[map];
        if (!mp || !M || M.by !== user) needFull = true;
        else { let n = 0, ver = 0; for (const id of Object.keys(b.mobD)) { if (++n > 400) break; if (!ID_RE.test(id) || RESERVED.has(id.toLowerCase())) continue; if (!mp[id] && Object.keys(mp).length >= 400) continue; const p = cleanMP(b.mobD[id]); if (!p) continue; if (!ver) ver = M.ver = ++mpClock; mp[id] = p; M.v[id] = ver; } }
    } else if (isHost && b.mpd === 1 && (!mobPos[map] || !mpMeta[map] || mpMeta[map].by !== user)) needFull = true;   // host que manda delta vazio sem o servidor ter a lista
    if (mobPos[map]) {   // "leash": o monstro desiste se o alvo ficou muito longe
        for (const id of Object.keys(serverMobs[map])) {
            const sm = serverMobs[map][id], mp0 = mobPos[map][id], ap = sm.aggro && activePlayers[sm.aggro];
            if (sm.aggro && mp0 && ap && Math.hypot(mp0.x - ap.x, mp0.y - ap.y) > 450) sm.aggro = null;
        }
    }

    const slim = b.pa !== undefined, players = slim ? undefined : {};   // slim: cliente novo, recebe só o que mudou em cada jogador
    if (!slim) for (const u of Object.keys(activePlayers)) if (u !== user && activePlayers[u].map === map) players[u] = activePlayers[u];
    const out = { t: now, ver: CLIENT_VER, boot: resume.BOOT, cl: resume.closing ? 1 : undefined, drops: dropsView(user, map), dmine: dropsMine(user, map), dep: depView(user, map), toggles: db.toggles, boss: extras.bossInfo(), players, mapVersion: db.mapVersion, serverMobs: serverMobs[map], isHost, chatVer: db.chatVer, social: social.view(user) };
    if (slim) crowd.view(user, map, b, isHost, now, out, ritmo.every() < 150);
    if (b.chatVer !== db.chatVer) out.chat = chatFor(user);
    if (activePlayers[user] && activePlayers[user].gc) out.gc = activePlayers[user].gc;
    { const iv = eng.invas.sig(user); if (b.iv !== iv) out.iv = iv; }   // invasão: caídos, vitória e baús (só quando muda)
    if (isHost && b.va) vivo.scent(map, b.va);   // bicho bravo sentiu um morador
    if (b.rk !== undefined) { const rk = rei.view(user, map, b.rk); if (rk) out.rk = rk; }   // missões do Rei: só quando muda
    if (b.vv !== undefined) { const vv = vivo.view(map, b.vv); if (vv) out.vv = vv; }   // vila viva: o plano de cada morador, só quando muda
    if (b.mv !== undefined) { const v = humor.view(user, map, b.mv); if (v) out.mv = v; }   // missões vivas: humor de quem está neste mapa, só quando muda
    if (slim && b.df === 1) out.rt = ritmo.every();   // de quanto em quanto tempo mandar a posição (ritmo.js)
    estrada.sync(user, map, b, out);   // mercenários (mk) e caravanas (ck), só quando muda
    out.gv = gbase.ver();   // versão dos estandartes das guildas com base
    if (b.gm !== undefined) { const gm = gbase.active(user); if (gm.s !== b.gm) out.gm = gm; }   // missões da guilda aceitas (só quando mudam)
    out.rv = royal.sig(user); if (deny) out.deny = 1; { const hr = rent.sig(user); if (hr) out.hr = hr; if (evict) out.hx = evict; }   // favores do Rei: o cliente pede o estado quando a assinatura muda
    { const g = itemlv.gems(user); if (g) out.ilg = g; }   // gemas de raridade guardadas na conta
    if (killed.length) out.kills = killed; if (still) out.idle = still;
    const lk = sec.lockedUntil(user); if (lk) out.lock = lk;
    { const ir = invRev(hasOwn(db.users, user) ? db.users[user] : null); if (ir) out.irev = ir; }   // o admin mexeu no inventário: o cliente recarrega mochila/banco/equipamento do servidor   // salvamento suspenso: o cliente deve avisar o jogador
    if (needFull) out.mpFull = 1;
    if (isHost && Array.isArray(b.wb)) wildBite(map, b.wb, now);
    if (b.wv !== (wild[map] ? wild[map].v : 0)) out.wf = wildView(map, now);
    if (!isHost && mobPos[map]) {
        const M = mpMeta[map], have = Number.isInteger(b.mpv) && b.mpm === map ? b.mpv : -1;
        if (!M || have < M.reset || have > M.ver) out.mobPos = mobPos[map];
        else if (have < M.ver) { const d = {}; for (const id of Object.keys(M.v)) if (M.v[id] > have && mobPos[map][id]) d[id] = mobPos[map][id]; out.mobPosD = d; }
        if (M) { out.mpv = M.ver; out.mpm = map; const h = activePlayers[M.by]; if (h) out.mpa = now - h.lastSeen; }   // mpa: idade destas posições em ms (o cliente desliza na hora certa)
    }
    if (b.lite === 1) {   // cliente novo: toggles e social só quando mudam (ele guarda o último e informa a assinatura)
        const tg = sig(JSON.stringify(out.toggles || null)), so = sig(JSON.stringify(out.social || null));
        out.tgs = tg; out.sos = so; if (b.tgs === tg) delete out.toggles; if (b.sos === so) delete out.social;
    }
    if (slim && b.df === 1) crowd.trim(user, out);   // cliente novo: só o que mudou desde a última resposta que ele leu (crowdsrv.js)
    return out;
}
/* sync: no máximo ~25/s por jogador (o jogo manda 10/s) e 150/s por IP (várias pessoas na mesma rede); acima disso o pedido é ignorado e o cliente tenta de novo */
const syncBucket = Object.create(null), syncIp = Object.create(null); const SYNC_IP_MAX = +process.env.SYNC_IP_MAX || 600;   // por IP: comunidade inteira atrás do mesmo NAT/escola
function syncAllowed(user, ip) {
    const now = Date.now(); let u = syncBucket[user]; if (!u || now - u.t > 1000) u = syncBucket[user] = { t: now, n: 0 }; u.n++;
    let i = syncIp[ip]; if (!i || now - i.t > 1000) i = syncIp[ip] = { t: now, n: 0 }; i.n++;
    if (u.n > 25 || i.n > SYNC_IP_MAX) { sec.slog('RATE:sync', user, ip, (u.n > 25 ? 'usuário ' + u.n : 'ip ' + i.n) + ' syncs/s'); return false; }
    return true;
}
setInterval(() => { const n = Date.now(); idle.sweep(n); for (const k of Object.keys(syncBucket)) if (n - syncBucket[k].t > 5000) delete syncBucket[k]; for (const k of Object.keys(syncIp)) if (n - syncIp[k].t > 5000) delete syncIp[k]; for (const k of Object.keys(lastSaveAt)) if (n - lastSaveAt[k] > 3600000) { delete lastSaveAt[k]; delete saveBurst[k]; } for (const k of Object.keys(saveBurst)) { const a = saveBurst[k]; if (!a.length || n - a[a.length - 1] > 60000) delete saveBurst[k]; } for (const k of Object.keys(dmgBudget)) if (n - dmgBudget[k].t > 60000) delete dmgBudget[k]; for (const k of Object.keys(lastChat)) if (n - lastChat[k] > 3600000) delete lastChat[k]; }, 60000).unref();
app.post('/api/sync', auth, (req, res) => { if (!syncAllowed(req.user, SEC_IP(req))) return res.status(429).json({ error: 'Muitas ações seguidas. Aguarde um instante.', code: 'RATE' }); res.type('json').send(encode(doSync(req.user, req.body, SEC_IP(req)))); });
app.post('/api/social', auth, userLimit('social', 120, 60000), (req, res) => { const r = social.act(req.user, req.body); if (r && !r.error && req.body && typeof req.body.a === 'string' && req.body.a.startsWith('trade_')) persistNow(); res.json(Object.assign({}, r, { social: social.view(req.user) })); });

app.post('/api/guild', auth, userLimit('guild', 120, 60000), (req, res) => { const r = gbase.act(req.user, req.role, req.body); if (r && r.save) { persistNow(); delete r.save; } res.json(r); });
app.post('/api/drop', auth, userLimit('drop', 300, 60000), (req, res) => { const b = req.body || {}; res.json(b.a === 'take' ? takeDrop(req.user, b.s, b.own === 1, b.item, b.iid) : { ok: false }); });
app.post('/api/house', auth, userLimit('house', 60, 60000), (req, res) => { res.json(extras.house(req.user, req.body)); });
app.post('/api/market', auth, userLimit('market', 90, 60000), (req, res) => { const r = extras.market(req.user, req.body); if (r && r.ok && req.body && req.body.a !== 'browse' && req.body.a !== 'mail') persistNow(); res.json(r); });
app.post('/api/rank', auth, userLimit('rank', 30, 60000), (req, res) => { res.json(extras.ranking(req.user, req.body || {})); });

app.get('/api/map', auth, userLimit('map', 30, 60000), (req, res) => { const wp = worldPack(); res.type('application/json').send('{"mapVersion":' + JSON.stringify(db.mapVersion) + ',"wtag":"' + wp.tag + '",' + wp.str.slice(1)); });

app.post('/api/chat', auth, (req, res) => {
    const cb = req.body || {};
    let msg = typeof cb.msg === 'string' ? cb.msg.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 200) : '';
    const now = Date.now();
    if (msg) { const why = sec.chatCheck(req.user, msg, now); if (why) { sec.slog('CHAT-BLOCK', req.user, SEC_IP(req), why + ' | ' + msg.slice(0, 40)); return res.status(429).json({ error: why, chat: chatFor(req.user), chatVer: db.chatVer }); } }
    if (msg) {
        lastChat[req.user] = now;
        const role = req.role;
        const color = role === 'admin' ? '#e74c3c' : BAL.VIP[role] ? BAL.VIP[role].color : '#ecf0f1';
        const prefix = role === 'admin' ? '[ADM] ' : BAL.VIP[role] ? '[' + BAL.VIP[role].name + '] ' : '';
        const gid = cb.guild ? social.guildOf(req.user) : null;
        if (cb.guild && !gid) return res.json({ error: 'Você não está em uma guilda.', chat: chatFor(req.user), chatVer: db.chatVer });
        const pid = cb.party ? social.partyOf(req.user) : null;
        if (cb.party && !pid) return res.json({ error: 'Você não está em um grupo.', chat: chatFor(req.user), chatVer: db.chatVer });
        chat.push(Object.assign({ u: req.user, msg }, gid ? { sender: '[Guilda] ' + req.user, color: '#6ec6ff', guild: gid } : pid ? { sender: '[Grupo] ' + req.user, color: '#7bd67b', party: pid } : { sender: prefix + req.user, color }));
    }
    res.json({ chat: chatFor(req.user), chatVer: db.chatVer });
});


/* ---------------- WEBSOCKET (opcional; o cliente cai para HTTP se falhar) ---------------- */
const wsByIp = Object.create(null);
function onWsConnect(conn, req) {
    let ip = req && req.socket ? String(req.socket.remoteAddress || '').replace(/^::ffff:/, '') : '-';
    if (req && req.headers && req.headers['x-forwarded-for'] && app.get('trust proxy fn')(ip, 0)) { const parts = String(req.headers['x-forwarded-for']).split(',').map(x => x.trim()).filter(Boolean); if (parts.length) ip = parts[parts.length - 1].replace(/^::ffff:/, ''); }   // confia só no último salto (nosso proxy)
    conn.ip = ip; wsByIp[ip] = (wsByIp[ip] || 0) + 1; conn.on('close', () => { if (--wsByIp[ip] <= 0) delete wsByIp[ip]; });
    if (wsByIp[ip] > 20) { sec.slog('RATE:ws-conns', '-', ip, 'mais de 20 conexões WebSocket do mesmo IP'); return conn.close(1008); }
    let user = null, key = '', n = 0, win = Date.now();
    const kill = setTimeout(() => { if (!user) conn.close(1008); }, 5000); kill.unref();
    conn.on('close', () => clearTimeout(kill));
    conn.on('message', (txt) => {
        if (resume.shut) return;
        let m; try { m = JSON.parse(txt); } catch (e) { return conn.close(1003); }
        if (!m || typeof m !== 'object') return;
        const t0 = Date.now(); if (t0 - win > 1000) { win = t0; n = 0; } if (++n > 40) return;   // no máximo 40 mensagens por segundo
        if (!user) {
            if (m.t !== 'auth' || typeof m.token !== 'string') return conn.close(1008);
            key = sha(m.token); const s = db.sessions[key];
            if (s && s.rep) { conn.send(JSON.stringify({ t: 'auth', ok: false, code: 'session_replaced' })); return conn.close(1008); }
            if (!s || s.exp < Date.now() || !hasOwn(db.users, s.user)) { conn.send(JSON.stringify({ t: 'auth', ok: false })); return conn.close(1008); }
            user = s.user; (wsByUser[user] || (wsByUser[user] = new Set())).add(conn); conn.on('close', () => { const set = wsByUser[user]; if (set) { set.delete(conn); if (!set.size) delete wsByUser[user]; } });
            if (m.rz === 1) resume.seen(user); conn.send(JSON.stringify({ t: 'auth', ok: true })); if (resume.closing) conn.send(JSON.stringify({ t: 'closing', n: 1 })); return;
        }
        const s = db.sessions[key]; if (!s || s.exp < Date.now() || s.rep) { conn.send(JSON.stringify(s && s.rep ? { t: 'replaced' } : { t: 'auth', ok: false })); return conn.close(1008); }
        resume.touch(s);
        try {   // um defeito num pedido não pode derrubar o servidor nem a conexão dos outros
            if (m.t === 'sync') { if (!syncAllowed(user, conn.ip || '-')) return void conn.send(JSON.stringify({ t: 'sync', i: m.i, d: { error: 'Muitas ações seguidas. Aguarde um instante.', code: 'RATE' } })); conn.send('{"t":"sync","i":' + JSON.stringify(m.i === undefined ? null : m.i) + ',"d":' + encode(doSync(user, m.d, conn.ip)) + '}'); }
            else if (m.t === 'social') { const r = social.act(user, m.d); conn.send(JSON.stringify({ t: 'social', i: m.i, d: Object.assign({}, r, { social: social.view(user) }) })); }
        } catch (e) { console.error('[ws]', e); try { conn.send(JSON.stringify({ t: String(m.t || 'x').slice(0, 10), i: m.i, d: { error: 'Erro interno.' } })); } catch (_) { } }
    });
}

/* ---------- administração ---------- */
/* presentes do admin; o log é trilha de auditoria: 20 arquivos de 2 MB, nunca sobrescreve o histórico (todas as rotas /api/admin/* exigem sessão admin verificada no servidor) */
const GIFT_LOG = path.join(DATA_DIR, 'admin-gifts.log');
function giftLog(obj) { try { fs.mkdirSync(DATA_DIR, { recursive: true }); try { if (fs.statSync(GIFT_LOG).size > 2 * 1024 * 1024) sec.rotate(GIFT_LOG, 20); } catch (e) { } fs.appendFileSync(GIFT_LOG, JSON.stringify(obj) + '\n'); } catch (e) { } }
app.post('/api/admin/give', auth, adminOnly, userLimit('give', 60, 60000), (req, res) => {
    const b = req.body || {}; const to = extras.findUser(b.to);
    if (!to) return res.status(404).json({ error: 'Jogador não encontrado.' });
    const item = typeof b.item === 'string' ? b.item.trim() : ''; const qty = b.qty;
    if (!sec.knownItem(item)) return res.status(400).json({ error: 'Item desconhecido.' });
    if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1 || qty > 2147483647) return res.status(400).json({ error: 'Quantidade inválida (1 a 2.147.483.647).' });
    if (qty > 1) {   // item que não empilha: no máximo 1 por presente (999 espadas nunca cabem na mochila e travam o correio)
        const st = sec.stackable(item);
        if (st === false) return res.status(400).json({ error: '"' + item + '" não é empilhável: envie no máximo 1 por presente.', code: 'NOSTACK' });
        if (st === null) return res.status(400).json({ error: 'Não consegui confirmar se "' + item + '" empilha. Recarregue a página (Ctrl+F5) e tente de novo, ou envie 1.', code: 'NOSTACK' });
    }
    const msg = typeof b.msg === 'string' ? b.msg.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) : '';
    const id = extras.giveMail(to, item, qty, msg);
    if (!id) return res.status(400).json({ error: 'O correio de ' + to + ' está cheio (peça para ele esvaziar).' });
    const rec = { t: new Date().toISOString(), admin: req.user, to, item, qty, msg, id, ip: SEC_IP(req) };
    giftLog(rec); sec.slog('ADMIN-GIVE', req.user, SEC_IP(req), to + ' <- ' + qty + 'x ' + item + ' (' + id + ')', true); persistNow();
    res.json({ success: true, id, to, online: !!activePlayers[to] && Date.now() - activePlayers[to].lastSeen < 6000 });
});
/* destrava o salvamento de um jogador (suspensão automática por atividade suspeita) — só admin, registrado no log */
app.post('/api/admin/unlock', auth, adminOnly, userLimit('unlock', 30, 60000), (req, res) => {
    const to = extras.findUser((req.body || {}).user); if (!to) return res.status(404).json({ error: 'Jogador não encontrado.' });
    const was = sec.clearLock(to); sec.slog('ADMIN-UNLOCK', req.user, SEC_IP(req), to + (was ? ' destravado' : ' (não estava suspenso)'), true); res.json({ success: true, was });
});
/* catálogo do admin: quais itens empilham (o cliente junta vários catálogos; o servidor aprende o resultado final).
   Depois de aprender, conserta presentes antigos de item não empilhável com quantidade > 1 que estão presos no correio. */
app.post('/api/admin/itemmeta', auth, adminOnly, userLimit('itemmeta', 6, 60000), (req, res) => {
    const b = req.body || {}; const n = sec.learnStack(b.stack, b.single);
    const fixed = extras.fixGiftStacks((u, e) => { giftLog({ t: new Date().toISOString(), act: 'fix', admin: req.user, to: u, item: e.item, qty: e.qty, id: e.id, why: 'presente de item não empilhável com quantidade ' + e.qty + ' reduzido para 1', ip: SEC_IP(req) }); sec.slog('ADMIN-FIX', req.user, SEC_IP(req), u + ': correio ' + e.id + ' ' + e.qty + 'x ' + e.item + ' -> 1 (não empilhável)', true); });
    if (fixed) persistNow(); res.json({ ok: true, learned: n, fixed });
});
/* Dev > Inventários: o admin vê mochila, equipamento, banco e correio pendente de qualquer conta (online ou offline) e remove itens.
   A mudança vale na hora: o estado salvo é trocado por uma cópia nova, playerData.irev sobe e o cliente do jogador (se online) recarrega mochila/banco/equipamento
   do servidor no próximo sync; saves com o estado antigo são recusados (código IREV) e nada "volta". Tudo vai para admin-gifts.log e security.log. */
const EQ_SLOTS = ['head', 'body', 'weapon', 'shield', 'ammo', 'amulet', 'ring'];
function adminInvView(user) {
    const u = db.users[user], pd = u.playerData && typeof u.playerData === 'object' ? u.playerData : {}, now = Date.now();
    const one = (x, k) => (x && typeof x === 'object' && typeof x.name === 'string') ? { k, name: x.name, qty: Number.isFinite(x.qty) ? x.qty : null, ench: Number.isFinite(x.ench) && x.ench > 0 ? x.ench : 0, st: sec.stackable(x.name) } : null;
    const list = (a) => (Array.isArray(a) ? a : []).map(one).filter(Boolean);
    const eq = pd.equipment && typeof pd.equipment === 'object' ? pd.equipment : {};
    return { ok: true, user, role: u.role, online: !!activePlayers[user] && now - activePlayers[user].lastSeen < 6000, irev: invRev(u), locked: sec.lockedUntil(user) || 0, saved: pd._sv && Number.isFinite(pd._sv.t) ? pd._sv.t : 0, hasData: !!u.playerData,
        inv: list(pd.inventory), bank: list(pd.bank), chest: list(pd.chest), eq: EQ_SLOTS.map((s) => one(eq[s], s)).filter(Boolean),
        mail: extras.mailOf(user).map((e) => ({ k: e.id, name: e.item, qty: e.qty, why: String(e.why || '').slice(0, 80), t: e.t, st: sec.stackable(e.item) })) };
}
app.get('/api/admin/inv', auth, adminOnly, userLimit('adminv', 120, 60000), (req, res) => {
    const user = extras.findUser(String(req.query.user || '')); if (!user) return res.status(404).json({ error: 'Jogador não encontrado.' });
    res.json(adminInvView(user));
});
app.post('/api/admin/inv', auth, adminOnly, userLimit('adminvw', 90, 60000), (req, res) => {
    const b = req.body || {}; const user = extras.findUser(b.user); if (!user) return res.status(404).json({ error: 'Jogador não encontrado.' });
    const name = typeof b.name === 'string' ? b.name : '', where = b.where, ip = SEC_IP(req);
    if (!name || name.length > 60) return res.status(400).json({ error: 'Item inválido.' });
    if (!['inv', 'bank', 'chest', 'eq', 'mail', 'all'].includes(where)) return res.status(400).json({ error: 'Local inválido.' });
    const qty = where === 'all' ? 2147483647 : b.qty; if (!Number.isInteger(qty) || qty < 1 || qty > 2147483647) return res.status(400).json({ error: 'Quantidade inválida.' });
    const u = db.users[user]; const pd = u.playerData && typeof u.playerData === 'object' ? JSON.parse(JSON.stringify(u.playerData)) : null;   // cópia nova: o SQLite grava a conta (compara por referência) e ninguém segura o objeto antigo pela metade
    let removed = 0, mailN = 0, pdN = 0; const STALE = 'O inventário mudou desde que você abriu. Atualize e tente de novo.';
    const cut = (list, i) => {   // tira até "left" unidades da entrada i (pilha: diminui; item único: some); devolve quantas saíram
        const x = list[i]; if (!x || x.name !== name) return 0;
        if (Number.isFinite(x.qty) && x.qty > left) { x.qty -= left; return left; }
        list.splice(i, 1); return Number.isFinite(x.qty) ? x.qty : 1;
    };
    let left = qty;
    if (where === 'inv' || where === 'bank' || where === 'chest') {
        if (!pd) return res.status(400).json({ error: STALE }); const src = where === 'inv' ? pd.inventory : pd[where], list = Array.isArray(src) ? src : [];
        const i = b.key; if (!Number.isInteger(i) || i < 0 || i >= list.length || !list[i] || list[i].name !== name) return res.status(409).json({ error: STALE, code: 'STALE' });
        pdN = cut(list, i);
    } else if (where === 'eq') {
        if (!pd || !pd.equipment || !EQ_SLOTS.includes(b.key) || !pd.equipment[b.key] || pd.equipment[b.key].name !== name) return res.status(409).json({ error: STALE, code: 'STALE' });
        const x = pd.equipment[b.key]; if (Number.isFinite(x.qty) && x.qty > qty) { x.qty -= qty; pdN = qty; } else { pd.equipment[b.key] = null; pdN = Number.isFinite(x.qty) ? x.qty : 1; }
    } else if (where === 'mail') {
        if (typeof b.key !== 'string') return res.status(400).json({ error: 'Entrada inválida.' });
        mailN = extras.mailRemove(user, b.key, name, qty); if (!mailN) return res.status(409).json({ error: 'Essa entrada do correio já foi entregue ou removida. Atualize.', code: 'STALE' });
    } else {   // all: o item inteiro some da conta (mochila, banco, baú da casa, equipamento e correio pendente)
        if (pd) {
            for (const k of ['inventory', 'bank', 'chest']) if (Array.isArray(pd[k])) for (let i = pd[k].length - 1; i >= 0; i--) if (pd[k][i] && pd[k][i].name === name) { left = 2147483647; pdN += cut(pd[k], i); }
            if (pd.equipment && typeof pd.equipment === 'object') for (const s of EQ_SLOTS) { const x = pd.equipment[s]; if (x && x.name === name) { pd.equipment[s] = null; pdN += Number.isFinite(x.qty) ? x.qty : 1; } }
        }
        for (const e of extras.mailOf(user).slice()) if (e.item === name) mailN += extras.mailRemove(user, e.id, name, e.qty);
    }
    removed = pdN + mailN; if (!removed) return res.json(Object.assign(adminInvView(user), { removed: 0, note: 'Nada para remover.' }));
    if (pd) { pd.irev = invRev(u) + 1; u.playerData = pd; }   // o cliente online vê o irev novo no sync e recarrega; saves antigos passam a ser recusados
    markDirty();
    giftLog({ t: new Date().toISOString(), act: 'remove', admin: req.user, to: user, item: name, qty: removed, where, ip });
    sec.slog('ADMIN-REMOVE', req.user, ip, user + ' -> ' + removed + 'x ' + name + ' (' + where + (where === 'all' ? '' : ' ' + String(b.key).slice(0, 30)) + ')', true); persistNow();
    res.json(Object.assign(adminInvView(user), { removed }));
});
app.get('/api/admin/gifts', auth, adminOnly, userLimit('gifts', 30, 60000), (req, res) => {
    let rows = []; try { rows = fs.readFileSync(GIFT_LOG, 'utf8').trim().split('\n').slice(-40).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean).reverse(); } catch (e) { }
    res.json({ gifts: rows });
});
app.get('/api/admin/search', auth, adminOnly, userLimit('search', 120, 60000), (req, res) => {
    const q = String(req.query.q || '').toLowerCase().slice(0, 30); const now = Date.now();
    const list = Object.keys(db.users).filter(n => !q || n.toLowerCase().includes(q)).sort().slice(0, 30).map(n => ({ name: n, role: db.users[n].role, online: !!activePlayers[n] && now - activePlayers[n].lastSeen < 6000 }));
    res.json({ users: list });
});

/* engajamento: recompensa diária (/api/daily), missões, Códice, maestria e placar (/api/engage). Relógio e recompensas SEMPRE do servidor; entrega pelo correio com id único. */
app.get('/api/daily', auth, userLimit('daily', 30, 60000), (req, res) => { const st = eng.state(req.user); res.json({ ok: true, now: st.now, daily: st.daily, boost: st.boost }); });
app.post('/api/daily', auth, userLimit('daily', 20, 60000), (req, res) => { const r = eng.act(req.user, { a: 'daily' }, SEC_IP(req)); if (r && r.ok) persistNow(); res.json(r); });
app.post('/api/engage', auth, userLimit('engage', 90, 60000), (req, res) => { const b = req.body; const r = eng.act(req.user, b, SEC_IP(req)); if (r && r.ok && b && (b.a === 'rstart' || b.a === 'rend')) resume.save(false); if (r && r.ok && b && ['daily', 'qclaim', 'qbonus', 'mclaim', 'lclaim', 'rend', 'rclaim', 'iopen', 'icraft'].includes(b.a)) persistNow(); res.json(r); });

/* missões especiais: jogadores listam e resgatam; só o admin cria/edita (specialquests.js) */
app.get('/api/specialquest/list', auth, userLimit('sqlist', 60, 60000), (req, res) => res.json({ ok: true, quests: (db.toggles && db.toggles.especiais === false) ? [] : sq.list(req.user) }));
app.post('/api/specialquest/claim', auth, userLimit('sqclaim', 20, 60000), (req, res) => { if (db.toggles && db.toggles.especiais === false) return res.json({ ok: false, error: 'Evento desativado.' }); const r = sq.claim(req.user, req.body, SEC_IP(req)); if (r && r.ok) persistNow(); res.json(r); });
/* favores do Rei (royalfavor.js) */
app.get('/api/royal', auth, userLimit('royal', 120, 60000), (req, res) => res.json(royal.state(req.user)));
app.post('/api/royal', auth, userLimit('royala', 40, 60000), (req, res) => { const r = royal.act(req.user, req.body, SEC_IP(req)); if (r && r.ok) persistNow(); res.json(r); });
app.get('/api/admin/royal', auth, adminOnly, userLimit('royadm', 60, 60000), (req, res) => res.json(royal.adminList()));
app.post('/api/admin/royal', auth, adminOnly, userLimit('royadma', 90, 60000), (req, res) => { const r = royal.adminAct(req.user, req.body, SEC_IP(req)); if (r && r.ok && !['draft', 'reroll'].includes(req.body && req.body.a)) persistNow(); res.json(r); });
/* aluguel das casas (houserent.js) */
app.get('/api/admin/rent', auth, adminOnly, userLimit('rentadm', 60, 60000), (req, res) => res.json(rent.adminList()));
app.post('/api/admin/rent', auth, adminOnly, userLimit('rentadma', 60, 60000), (req, res) => { const r = rent.adminAct(req.user, req.body, SEC_IP(req)); if (r.ok && req.body.a !== 'get') persistNow(); res.json(r); });
app.get('/api/admin/worldbackups', auth, adminOnly, userLimit('wbak', 30, 60000), (req, res) => res.json({ ok: true, list: listWorldBackups() }));
app.get('/api/admin/worldbackups/cities', auth, adminOnly, userLimit('wbakc', 6, 60000), (req, res) => res.json({ ok: true, maps: cityBases() }));
app.post('/api/admin/worldbackups', auth, adminOnly, userLimit('wbakr', 6, 60000), (req, res) => { const b = req.body || {}; res.json(restoreWorld(b.file, b.what, req.user)); });
app.get('/api/admin/events', auth, adminOnly, userLimit('evadm', 60, 60000), (req, res) => res.json({ ok: true, toggles: db.toggles }));
app.post('/api/admin/events', auth, adminOnly, userLimit('evadm', 60, 60000), (req, res) => {
    const b = req.body || {}; if (!['fenda', 'especiais', 'colosso'].includes(b.k)) return res.json({ ok: false, error: 'Evento desconhecido.' });
    db.toggles = db.toggles || { fenda: false, especiais: true };
    if (b.at !== undefined) { const at = b.k === 'fenda' || b.k === 'colosso' ? cleanSpot(b.at) : null; if (!at || !db.worldData || !hasOwn(db.worldData, at.m)) return res.json({ ok: false, error: 'Lugar inválido.' }); db.toggles[b.k + 'Em'] = at; }
    if (b.k === 'colosso') {
        if (b.on === true && !db.toggles.colossoEm) return res.json({ ok: false, error: 'Escolha um lugar no mapa primeiro.' });
        if (b.on === true && db.toggles.colosso !== true) { moveBoss(''); db.toggles.colossoT = Date.now(); } else moveBoss(b.on === true ? db.toggles.colossoEm.m : '');   // ligar = desperta agora, inteiro; mudar de lugar mantém a vida e o relógio
    }
    db.toggles[b.k] = b.on === true; sec.slog('EVENT', req.user, SEC_IP(req), b.k + ' = ' + db.toggles[b.k]); persistNow(); res.json({ ok: true, toggles: db.toggles, boss: extras.bossInfo() });
});
/* Dev > Pets: troca o bônus de um pet para todo mundo. b = { id, st: { atributo: valor no nível 30 } } ou { id, reset: true }. Chega aos jogadores pelo /sync, sem recarregar a página */
app.post('/api/admin/pets', auth, adminOnly, userLimit('petadm', 60, 60000), (req, res) => {
    const b = req.body || {}; if (typeof b.id !== 'string' || !hasOwn(PETD.PETS, b.id)) return res.json({ ok: false, error: 'Pet desconhecido.' });
    const st = b.reset === true ? PETD.PETS[b.id][1] : PETD.cleanStats(b.st); if (!st) return res.json({ ok: false, error: 'Bônus inválidos.' });
    const c = PETD.cleanCfg(Object.assign({}, db.toggles.pets, { [b.id]: st })); if (Object.keys(c).length) db.toggles.pets = c; else delete db.toggles.pets;
    sec.slog('PET-CFG', req.user, SEC_IP(req), b.id + ' = ' + JSON.stringify(c[b.id] || 'original')); persistNow(); res.json({ ok: true, toggles: db.toggles });
});
app.get('/api/admin/specialquest', auth, adminOnly, userLimit('sqadm', 60, 60000), (req, res) => res.json({ ok: true, quests: sq.adminList(req.user) }));
app.post('/api/admin/specialquest', auth, adminOnly, userLimit('sqadm', 60, 60000), (req, res) => res.json(sq.adminAct(req.user, req.body, SEC_IP(req))));

app.get('/api/users', auth, adminOnly, userLimit('users', 30, 60000), (req, res) => {
    const users = {}; for (const u of Object.keys(db.users)) users[u] = vip.row(u);
    res.json({ users, activePlayers: Object.keys(activePlayers) });
});

app.post('/api/users/role', auth, adminOnly, typedPassword, userLimit('role', 30, 60000), (req, res) => {
    const { targetUser, newRole } = req.body || {};
    if (typeof targetUser !== 'string' || !hasOwn(db.users, targetUser)) return res.status(404).json({ error: 'Usuário não encontrado.' });
    if (!ROLES.includes(newRole)) return res.status(400).json({ error: 'Cargo inválido.' });
    const admins = Object.keys(db.users).filter(n => db.users[n].role === 'admin');
    if (db.users[targetUser].role === 'admin' && newRole !== 'admin' && admins.length <= 1) return res.status(400).json({ error: 'Precisa existir ao menos 1 admin.' });
    if (db.users[targetUser].role !== newRole) vip.manual(targetUser);
    db.users[targetUser].role = newRole; markDirty(); sec.slog('ADMIN-ROLE', req.user, SEC_IP(req), targetUser + ' -> ' + newRole, true); res.json({ success: true });
});

/* VIP por dias, Pacote Fundador e traje em uso (vippromo.js) */
app.post('/api/admin/vip', auth, adminOnly, userLimit('vipadm', 60, 60000), (req, res) => res.json(vip.adminAct(req.user, req.body, SEC_IP(req))));
app.post('/api/outfit', auth, userLimit('outfit', 30, 60000), (req, res) => { const k = (req.body || {}).k; res.json(vip.wear(req.user, typeof k === 'string' ? k : '')); });

app.get('/api/backup', auth, adminOnly, typedPassword, userLimit('backup', 6, 60000), (req, res) => {
    sec.slog('ADMIN-BACKUP', req.user, SEC_IP(req), 'download do banco', true);
    const copy = { ...db }; delete copy.sessions; delete copy.adminEnv; res.json(copy);
});

app.post('/api/restore', auth, adminOnly, userLimit('restore', 4, 60000), (req, res) => {
    const { dbData } = req.body || {};
    if (!dbData || typeof dbData !== 'object' || !dbData.users) return res.status(400).json({ error: 'Backup inválido.' });
    try { const dir = path.join(DATA_DIR, 'backups'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'antes-do-restore-' + Date.now() + '.json'), JSON.stringify(db), 'utf8'); } catch (e) { console.error('[DB] snapshot pré-restore falhou:', e.message); }
    sec.slog('ADMIN-RESTORE', req.user, SEC_IP(req), 'restauração de backup', true);
    const restored = normalizeDB(dbData); restored.sessions = db.sessions; restored.chat = db.chat; restored.adminEnv = db.adminEnv; restored.secV = 1; restored.toggles.fundador = db.toggles.fundador;
    if (!hasOwn(restored.users, req.user)) restored.users[req.user] = db.users[req.user]; else restored.users[req.user].password = db.users[req.user].password;   // quem restaura não perde o acesso
    restored.users[req.user].role = 'admin';
    tidyFires(restored.worldData, true); db = restored; if (vivo) vivo.rebind(); if (humor) humor.rebind(); if (estrada) estrada.rebind(); if (rei) rei.rebind(); try { itemlv.migrate(); } catch (e) { console.error('[raridade] restauração:', e.message); } try { balanceMigrate(); } catch (e) { console.error('[balanceamento] restauração:', e.message); } social.rebind(db); extras.rebind(db); gbase.rebind(); rent.rebind(); for (const m of Object.keys(serverMobs)) delete serverMobs[m]; hydrateDeaths(); worldStr = db.worldData ? JSON.stringify(db.worldData) : ''; dbStr = JSON.stringify([db.itemDB, db.npcDB]);
    db.mapVersion = Math.max(Date.now(), db.mapVersion + 1); db.chatVer++; markDirty(); flushDB();
    res.json({ success: true, mapVersion: db.mapVersion });
});

/* ---------- erros ---------- */
app.use('/api', (req, res) => res.status(404).json({ error: 'Não foi possível concluir. Tente de novo.' }));
app.use((err, req, res, next) => {
    if (res.headersSent) { try { res.end(); } catch (e) { } return; }
    if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Não foi possível concluir. Tente de novo.' });
    if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'Não foi possível concluir. Tente de novo.' });
    if (err instanceof URIError || (err && (err.status === 400 || err.statusCode === 400)) || (err instanceof RangeError)) return res.status(400).json({ error: 'Não foi possível concluir. Tente de novo.' });
    if (err && err.status === 404) return res.status(404).end();
    console.error('[erro]', err); res.status(500).json({ error: 'Erro interno.' });
});

try { const fx = extras.fixGiftStacks((u, e) => { giftLog({ t: new Date().toISOString(), act: 'fix', admin: '(início)', to: u, item: e.item, qty: e.qty, id: e.id, why: 'presente de item não empilhável com quantidade ' + e.qty + ' reduzido para 1' }); sec.slog('ADMIN-FIX', '-', '-', u + ': correio ' + e.id + ' ' + e.qty + 'x ' + e.item + ' -> 1 (não empilhável)', true); }); if (fx) console.log('[correio] ' + fx + ' presente(s) de item não empilhável com quantidade > 1 corrigido(s) para 1.'); } catch (e) { console.error('[correio] correção de presentes:', e.message); }
const PORT = process.env.PORT || 3000, HOST = process.env.HOST || undefined;   // HOST=127.0.0.1 quando há um proxy (Caddy/nginx) na frente: ninguém acessa a porta do jogo direto nem forja X-Forwarded-For
/* o que só existia na memória e atravessa o reinício. off = tempo com o servidor parado: os relógios (item no chão, prova do Rei, parado) não andam nesse tempo */
{
    const U = createResume.util, okMap = (m) => U.MAP_RE.test(m) && !RESERVED.has(m.toLowerCase()), each = (o, fn) => { if (U.isObj(o)) for (const k of Object.keys(o)) if (!U.BAD.has(k)) fn(k, o[k]); };
    resume.add('mobs', () => { const o = {}; for (const m of Object.keys(serverMobs)) for (const id of Object.keys(serverMobs[m])) { const s = serverMobs[m][id]; if (!s.isDead && s.hp < s.maxHp) (o[m] || (o[m] = {}))[id] = [s.hp, s.maxHp, s.h]; } return o; },
        (d) => each(d, (m, ids) => { if (okMap(m)) each(ids, (id, v) => { if (!ID_RE.test(id) || !Array.isArray(v) || !(v[0] > 0) || (serverMobs[m] && serverMobs[m][id])) return; const mx = sec.expectedMaxHp(m, id) || v[1]; if (!(mx > 0)) return; const s = { hp: Math.min(v[0], mx), maxHp: mx, aggro: null, isDead: false, deadTime: 0 }; if (Number.isFinite(v[2])) s.h = v[2]; (serverMobs[m] || (serverMobs[m] = Object.create(null)))[id] = s; }); }));
    resume.add('pos', () => mobPos, (d) => each(d, (m, ids) => { if (!okMap(m)) return; const o = Object.create(null); each(ids, (id, v) => { const p = ID_RE.test(id) && cleanMP(v); if (p) o[id] = p; }); mobPos[m] = o; }));
    resume.add('drops', (clean) => (clean ? groundDrops : undefined), (d, off) => each(d, (m, l) => { if (okMap(m)) each(l, (s, v) => { if (U.SID_RE.test(s) && U.isObj(v) && typeof v.by === 'string' && Number.isFinite(v.exp) && (v.k === 'fire' || (sec.knownItem(v.item) && v.qty >= 1)) && !resume.wasTaken(s) && !(v.k === 'fire' && mapFireAt(m, v))) dropsOf(m)[s] = { k: v.k === 'fire' ? 'fire' : undefined, item: v.item, qty: v.qty, x: coord(v.x, 0), y: coord(v.y, 0), by: v.by, exp: v.exp + off, ...createItemLevel.okDrop(v.item, v) }; }); }));   // sem aviso (queda): quem largou publica de novo (drops.js)
    resume.add('dep', () => depleted, (d, off) => each(d, (m, l) => { if (okMap(m)) each(l, (id, v) => { if (ID_RE.test(id) && U.isObj(v) && Number.isFinite(v.exp)) (depleted[m] || (depleted[m] = Object.create(null)))[id] = { exp: v.exp + off, by: String(v.by || '') }; }); }));
    resume.add('party', () => social.partyDump(), (d) => social.partyLoad(d));
    resume.add('dm', () => social.people.dump(), (d) => social.people.load(d));   // mensagens entre dois jogadores
    resume.add('rift', () => eng.riftDump(), (d, off) => eng.riftLoad(d, off));
    resume.add('idle', () => idle.dump(Date.now()), (d) => idle.load(d, Date.now()));
    resume.add('royal', () => 1, (d, off) => royal.pause(off));
    resume.add('rei', () => 1, (d, off) => { reiOff = off; });
}
/* fogueiras repetidas que ficaram guardadas no mundo: saem uma vez, com uma cópia do mundo de antes em backups/ */
try { const old = worldStr, n = tidyFires(db.worldData, true); if (n) { lastWorldBak = 0; backupWorld(JSON.parse(old), 'antes de tirar fogueiras repetidas'); db.worldData = Object.assign({}, db.worldData); worldStr = JSON.stringify(db.worldData); db.mapVersion = Math.max(Date.now(), (db.mapVersion || 0) + 1); markDirty(); console.log('[mundo] ' + n + ' fogueira(s) repetida(s) saíram do mundo salvo.'); } } catch (e) { console.error('[mundo] fogueiras:', e.message); }
hydrateDeaths(); resume.load();
vivo = createVivo({ only: process.env.VIVO_CIDADES ? process.env.VIVO_CIDADES.split(',') : null, wait: process.env.VIVO_ESPERA === undefined ? undefined : +process.env.VIVO_ESPERA, getDB: () => db, sec, invRev, persistNow, markDirty, playerAt: (user) => (hasOwn(activePlayers, user) ? activePlayers[user] : null), itemlv: () => itemlv, mobs: () => serverMobs, mobPos: () => mobPos, players: () => activePlayers, species: (m, id) => mobSpecies(m, id), maxHp: (m, id) => sec.expectedMaxHp(m, id), noteDeath: (m, id, t) => noteDeath(m, id, t), guild: (u) => { const id = social.guildOf(u); return id && db.guilds[id] ? [id, db.guilds[id].members] : ['', []]; }, isNew: (u) => { const v = db.vip && hasOwn(db.vip, u) ? db.vip[u] : null, t = v && Number.isFinite(v.born) ? v.born : 0; return t > 0 && Date.now() - t < 24 * 3600000; } });
estrada = createEstrada({ getDB: () => db, sec, invRev, persistNow, markDirty, players: () => activePlayers, mobs: () => serverMobs, mobPos: () => mobPos, species: (m, id) => mobSpecies(m, id), maxHp: (m, id) => sec.expectedMaxHp(m, id), mail: (u, item, q, msg) => extras.giveMail(u, item, q, msg), special: (m, id, u) => id === WB || eng.invas.isId(id) || vivo.isId(id) || (!!rei && rei.isId(id) && !rei.mine(u, m, id)), prova: (u, sp) => royal.hunting(u, sp), golpe: (m, id, d, u) => (rei && rei.isId(id) ? rei.ajudante(m, id, d, u) : null), soDono: (id) => !!rei && rei.isId(id), junto: true, vivo: () => vivo });
setInterval(() => estrada.tick(), 1000).unref();
rei = createRei({ getDB: () => db, sec, royal, extras, players: () => activePlayers, mobs: () => serverMobs, markDirty, persistNow, vivo: () => vivo, invasao: () => eng.invas, aux: (u) => estrada.forca(u) });   // aux: { n, dps } dos mercenários de pé com a pessoa
if (reiOff) rei.pause(reiOff);
const reiTick = () => { try { rei.tick(); } catch (e) { console.error('[rei]', e); } }; setInterval(reiTick, 1000).unref();
const vivoTick = () => { try { vivo.tick(); } catch (e) { console.error('[vila viva]', e); } }; vivoTick(); setInterval(vivoTick, 1000).unref();   // só trabalha quando a atividade de alguém acaba
humor = createMV({ getDB: () => db, sec, invRev, persistNow, markDirty, playerAt: (user) => (hasOwn(activePlayers, user) ? activePlayers[user] : null), vivo: () => vivo, guild: (u) => { const id = social.guildOf(u); return id && db.guilds[id] ? [id, db.guilds[id].members] : ['', []]; }, isNew: (u) => { const v = db.vip && hasOwn(db.vip, u) ? db.vip[u] : null, t = v && Number.isFinite(v.born) ? v.born : 0; return t > 0 && Date.now() - t < 24 * 3600000; } });
/* as partes do mundo vivo conversam: missão cumprida e carga entregue viram fama aos olhos do Rei; caravana que chega ou se perde muda o dia da cidade */
humor.on('feita', (d) => rei.feito(d.user, 'missao', { cidade: d.cidade, detalhe: d.nome }));
estrada.on('carga', (d) => { if (d.tipo === 'entregue') rei.feito(d.user, 'caravana', { cidade: d.para }); });
estrada.on('caravana', (d) => { if (d.tipo === 'chegou' || d.tipo === 'atrasada') humor.fato({ cidade: d.para, tipo: 'caravana' }); else if (d.tipo === 'atacada' || d.tipo === 'perdida') humor.fato({ cidade: d.para, tipo: 'perdida' }); });
setInterval(() => { try { humor.tick(); } catch (e) { console.error('[missões vivas]', e); } }, 5000).unref();   // só guarda; humor e pedido são calculados quando alguém olha
const rentTick = () => { try { rent.tick(); } catch (e) { console.error('[aluguel]', e); } }; rentTick(); setInterval(rentTick, +process.env.RENT_TICK_MS || 60000).unref();
const vipTick = () => { try { vip.tick(); } catch (e) { console.error('[vip]', e); } }; vipTick(); setInterval(vipTick, +process.env.VIP_TICK_MS || 60000).unref();
ensureAdmin().then(() => {
    const onUp = () => console.log(`Dragonmoor rodando na porta ${PORT}${HOST ? ' (' + HOST + ')' : ''} (dados em ${sql ? path.join(DATA_DIR, "database.sqlite") : DB_FILE})`);
    srv = HOST ? app.listen(PORT, HOST, onUp) : app.listen(PORT, onUp);
    srv.on('error', (e) => { console.error('[http] não consegui abrir a porta ' + PORT + ':', e.message); process.exit(1); });   // ex.: EADDRINUSE: sai (o supervisor tenta de novo) em vez de ficar "vivo" sem atender
    srv.on('clientError', (e, sock) => { try { if (sock.writable) sock.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); else sock.destroy(); } catch (_) { } });
    srv.headersTimeout = 20000; srv.requestTimeout = 300000; srv.keepAliveTimeout = 65000;
    if (typeof srv.on === 'function') wsServer.attach(srv, { path: '/ws', onConnect: onWsConnect, originOk: itch.origin });
}).catch((e) => { console.error('[start]', e); process.exit(1); });
