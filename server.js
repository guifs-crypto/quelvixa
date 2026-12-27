const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const PORT = process.env.PORT || 3000;
const root = __dirname;
const server = http.createServer(async (req, res) => {
  const headers = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
  if (req.method === 'POST' && req.url === '/api/assistant') {
    let body = ''; req.on('data', chunk => { body += chunk; if (body.length > 12000) req.destroy(); });
    req.on('end', () => {
      try {
        const data = JSON.parse(body || '{}');
        if (typeof data.message !== 'string' || !data.message.trim() || data.message.length > 4000) {
          res.writeHead(400, { ...headers, 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'Mensagem inválida.' }));
        }
        if (!process.env.AI_API_KEY) {
          res.writeHead(503, { ...headers, 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'IA ainda não configurada. A chave deve ser adicionada apenas no servidor.' }));
        }
        res.writeHead(501, { ...headers, 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Fornecedor de IA ainda não configurado no adaptador do servidor.' }));
      } catch { res.writeHead(400, { ...headers, 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Pedido inválido.' })); }
    }); return;
  }
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const requested = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const file = path.resolve(root, requested);
  if (!file.startsWith(root + path.sep) && file !== path.join(root, 'index.html')) { res.writeHead(403, headers); return res.end('Forbidden'); }
  fs.readFile(file, (err, content) => { if (err) { res.writeHead(404, headers); return res.end('Not found'); }
    const ext = path.extname(file); const type = ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.json' ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8';
    res.writeHead(200, { ...headers, 'Content-Type': type }); res.end(content);
  });
});
server.listen(PORT, () => console.log(`QUELVIXA running on port ${PORT}`));
