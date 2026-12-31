// manda os arquivos de saida/ pelo registro do trabalho, em pedaços
const fs = require('fs'); for (const f of fs.existsSync('saida') ? fs.readdirSync('saida') : []) { const b = fs.readFileSync('saida/' + f).toString('base64'), N = 48000, k = Math.ceil(b.length / N); for (let i = 0; i < k; i++) console.log('ARQ ' + f + ' ' + i + ' ' + k + ' ' + b.slice(i * N, (i + 1) * N) + ' FIM'); }
