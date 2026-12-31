'use strict';

const crypto = require('node:crypto');
const analyticsCore = require('./analytics-core');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const PUBLIC_FILES = new Set(['index.html','admin.html','manifest.webmanifest','service-worker.js','creator-studio.js','task-reminders.js','usage-analytics.js','goal-planner.js','icon.svg','icon-192.png','icon-512.png']);
const MAX_BODY_BYTES = 12_000;
const MAX_MESSAGE_CHARS = 4_000;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_PER_WINDOW = 10;
const PROVIDER_TIMEOUT_MS = 45_000;
const requestBuckets = new Map();
const adminSessions = new Map();
const analyticsRateBuckets = new Map();
const analyticsSourceBuckets = new Map();
const adminLoginBuckets = new Map();
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
let analyticsCache = null;

const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-src 'self' blob:; connect-src 'self'; font-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    ...securityHeaders,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function getClientAddress(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    const addresses = forwarded.split(',').map(value => value.trim()).filter(Boolean);
    if (addresses.length) return addresses[addresses.length - 1];
  }
  return req.socket.remoteAddress || 'unknown';
}

function isRateLimited(req) {
  const now = Date.now();
  const address = getClientAddress(req);
  const recent = (requestBuckets.get(address) || []).filter(time => now - time < RATE_WINDOW_MS);

  if (recent.length >= RATE_LIMIT_PER_WINDOW) {
    requestBuckets.set(address, recent);
    return true;
  }

  recent.push(now);
  requestBuckets.set(address, recent);

  if (requestBuckets.size > 5_000) {
    for (const [key, timestamps] of requestBuckets) {
      if (!timestamps.some(time => now - time < RATE_WINDOW_MS)) requestBuckets.delete(key);
      if (requestBuckets.size <= 4_000) break;
    }
  }

  return false;
}

async function readJsonBody(req) {
  let body = '';
  let size = 0;
  let tooLarge = false;

  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      tooLarge = true;
    } else if (!tooLarge) {
      body += chunk.toString('utf8');
    }
  }

  if (tooLarge) {
    const error = new Error('Pedido demasiado grande.');
    error.statusCode = 413;
    error.appCode = 'REQUEST_TOO_LARGE';
    throw error;
  }

  try {
    return JSON.parse(body || '{}');
  } catch {
    const error = new Error('O pedido não contém JSON válido.');
    error.statusCode = 400;
    error.appCode = 'INVALID_JSON';
    throw error;
  }
}

function getAssistantConfig() {
  const apiKey = process.env.AI_API_KEY;
  const apiUrl = process.env.AI_API_URL;
  const model = process.env.AI_MODEL;

  if (!apiKey) return { code: 'AI_API_KEY_MISSING', error: 'A ligação à IA ainda não está ativa: falta configurar a chave no servidor.' };
  if (!apiUrl) return { code: 'AI_API_URL_MISSING', error: 'A ligação à IA ainda não está ativa: falta configurar o endereço do fornecedor no servidor.' };
  if (!model) return { code: 'AI_MODEL_MISSING', error: 'A ligação à IA ainda não está ativa: falta configurar o modelo no servidor.' };

  let endpoint;
  try {
    endpoint = new URL(apiUrl);
  } catch {
    return { code: 'AI_PROVIDER_URL_INVALID', error: 'A configuração do fornecedor de IA é inválida.' };
  }

  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) {
    return { code: 'AI_PROVIDER_URL_NOT_HTTPS', error: 'O endereço do fornecedor tem de ser HTTPS e não pode incluir credenciais.' };
  }

  return { apiKey, endpoint: endpoint.toString(), model };
}

async function handleAssistant(req, res) {
  if (isRateLimited(req)) {
    return sendJson(res, 429, { code: 'RATE_LIMITED', error: 'Atingiste o limite temporário de mensagens. Tenta novamente dentro de um minuto.' });
  }

  if (!String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) {
    return sendJson(res, 415, { code: 'INVALID_CONTENT_TYPE', error: 'O pedido tem de ser enviado em formato JSON.' });
  }

  let data;
  try {
    data = await readJsonBody(req);
  } catch (error) {
    return sendJson(res, error.statusCode || 400, { code: error.appCode || 'INVALID_JSON', error: error.message || 'Pedido inválido.' });
  }

  if (typeof data.message !== 'string' || !data.message.trim() || data.message.length > MAX_MESSAGE_CHARS) {
    return sendJson(res, 400, { code: 'INVALID_MESSAGE', error: 'Escreve uma mensagem válida com, no máximo, 4.000 caracteres.' });
  }

  const config = getAssistantConfig();
  if (config.error) return sendJson(res, 503, { code: config.code, error: config.error });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  if (typeof timeout.unref === 'function') timeout.unref();

  try {
    const providerResponse = await fetch(config.endpoint, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + config.apiKey,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          {
            role: 'system',
            content: process.env.AI_SYSTEM_PROMPT || 'És o assistente de IA da QUELVIXA. Responde de forma útil, clara e responsável. Usa português europeu quando o utilizador escrever em português.'
          },
          { role: 'user', content: data.message.trim() }
        ],
        max_tokens: 512,
        temperature: 0.7
      }),
      signal: controller.signal
    });

    let providerData = {};
    try {
      providerData = await providerResponse.json();
    } catch {
      providerData = {};
    }

    if (!providerResponse.ok) {
      if (providerResponse.status === 401 || providerResponse.status === 403) {
        return sendJson(res, 502, { code: 'AI_AUTH_FAILED', error: 'O fornecedor recusou a autenticação. Verifica a configuração da chave no servidor.' });
      }
      if (providerResponse.status === 429) {
        return sendJson(res, 503, { code: 'AI_PROVIDER_RATE_LIMIT', error: 'O fornecedor atingiu o limite de utilização. Tenta novamente mais tarde.' });
      }
      return sendJson(res, 502, { code: 'AI_PROVIDER_ERROR', error: 'O fornecedor de IA não conseguiu responder. Verifica o modelo e a configuração do serviço.' });
    }

    const content = providerData && providerData.choices && providerData.choices[0] && providerData.choices[0].message
      ? providerData.choices[0].message.content
      : null;
    let reply = '';

    if (typeof content === 'string') {
      reply = content;
    } else if (Array.isArray(content)) {
      reply = content.map(part => part && typeof part.text === 'string' ? part.text : '').join('');
    }

    reply = reply.trim();
    if (!reply) {
      return sendJson(res, 502, { code: 'AI_EMPTY_RESPONSE', error: 'O fornecedor respondeu sem texto. Tenta novamente.' });
    }

    return sendJson(res, 200, { reply: reply.slice(0, 6_000) });
  } catch (error) {
    if (error && error.name === 'AbortError') {
      return sendJson(res, 504, { code: 'AI_TIMEOUT', error: 'A resposta da IA demorou demasiado tempo. Tenta novamente.' });
    }
    return sendJson(res, 502, { code: 'AI_NETWORK_ERROR', error: 'Não foi possível contactar o fornecedor de IA. Tenta novamente mais tarde.' });
  } finally {
    clearTimeout(timeout);
  }
}

function getCookieValue(req, name) {
  const header = String(req.headers.cookie || '');
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return '';
}

function hasAdminSession(req) {
  const token = getCookieValue(req, 'qv_admin_session');
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  const expiresAt = adminSessions.get(token);
  if (!expiresAt || expiresAt <= Date.now()) { adminSessions.delete(token); return false; }
  return true;
}

function createUuidV7() {
  const bytes = crypto.randomBytes(16);
  let timestamp = BigInt(Date.now());
  for (let index = 5; index >= 0; index--) {
    bytes[index] = Number(timestamp & 255n);
    timestamp >>= 8n;
  }
  bytes[6] = (bytes[6] & 15) | 112;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = bytes.toString('hex');
  return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
}

function constantTimeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function isAdminLoginRateLimited(req) {
  const now = Date.now();
  const address = getClientAddress(req);
  const recent = (adminLoginBuckets.get(address) || []).filter(time => now - time < 15 * 60_000);
  if (recent.length >= 5) { adminLoginBuckets.set(address, recent); return true; }
  recent.push(now);
  adminLoginBuckets.set(address, recent);
  if (adminLoginBuckets.size > 5_000) {
    for (const [key, timestamps] of adminLoginBuckets) {
      if (!timestamps.some(time => now - time < 15 * 60_000)) adminLoginBuckets.delete(key);
      if (adminLoginBuckets.size <= 4_000) break;
    }
  }
  return false;
}

async function handleAdminLogin(req, res) {
  if (isAdminLoginRateLimited(req)) return sendJson(res, 429, { code: 'ADMIN_RATE_LIMITED', error: 'Demasiadas tentativas. Tenta novamente mais tarde.' });
  const expected = process.env.ADMIN_PASSWORD || '';
  if (expected.length < 20) return sendJson(res, 503, { code: 'ADMIN_NOT_CONFIGURED', error: 'O acesso privado ainda não foi configurado pelo responsável da aplicação.' });
  if (!String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) return sendJson(res, 415, { code: 'INVALID_CONTENT_TYPE', error: 'Formato de pedido inválido.' });
  let data;
  try { data = await readJsonBody(req); } catch (error) { return sendJson(res, error.statusCode || 400, { code: error.appCode || 'INVALID_JSON', error: 'Pedido inválido.' }); }
  if (typeof data.password !== 'string' || data.password.length > 256 || !constantTimeEqual(data.password, expected)) return sendJson(res, 401, { code: 'ADMIN_LOGIN_FAILED', error: 'Palavra-passe incorreta.' });
  const now = Date.now();
  for (const [token, expiry] of adminSessions) if (expiry <= now) adminSessions.delete(token);
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, now + ADMIN_SESSION_TTL_MS);
  res.writeHead(200, { ...securityHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Set-Cookie': 'qv_admin_session=' + token + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200' });
  res.end(JSON.stringify({ ok: true }));
}

function getPostHogCaptureConfig() {
  if (process.env.ANALYTICS_ENABLED !== 'true') return null;
  const region = analyticsCore.getRegion(process.env.POSTHOG_REGION || 'eu');
  const projectToken = process.env.POSTHOG_PROJECT_TOKEN || '';
  if (!region || !/^phc_[A-Za-z0-9_-]{10,500}$/.test(projectToken)) return null;
  return { region, projectToken, captureHost: 'https://' + region + '.i.posthog.com', queryHost: 'https://' + region + '.posthog.com' };
}

function getPostHogQueryConfig() {
  const capture = getPostHogCaptureConfig();
  if (!capture) return null;
  const projectId = process.env.POSTHOG_PROJECT_ID || '';
  const personalKey = process.env.POSTHOG_PERSONAL_API_KEY || '';
  if (!/^\d{1,12}$/.test(projectId) || !/^phx_[A-Za-z0-9_-]{10,500}$/.test(personalKey)) return null;
  return { ...capture, projectId, personalKey };
}

function isAnalyticsRateLimited(req, distinctId) {
  const now = Date.now();
  const address = getClientAddress(req);
  const sourceRecent = (analyticsSourceBuckets.get(address) || []).filter(time => now - time < RATE_WINDOW_MS);
  if (sourceRecent.length >= 300) { analyticsSourceBuckets.set(address, sourceRecent); return true; }
  sourceRecent.push(now); analyticsSourceBuckets.set(address, sourceRecent);
  if (analyticsSourceBuckets.size > 5_000) {
    for (const [key, timestamps] of analyticsSourceBuckets) {
      if (!timestamps.some(time => now - time < RATE_WINDOW_MS)) analyticsSourceBuckets.delete(key);
      if (analyticsSourceBuckets.size <= 4_000) break;
    }
  }
  const recent = (analyticsRateBuckets.get(distinctId) || []).filter(time => now - time < RATE_WINDOW_MS);
  if (recent.length >= 120) { analyticsRateBuckets.set(distinctId, recent); return true; }
  recent.push(now); analyticsRateBuckets.set(distinctId, recent);
  if (analyticsRateBuckets.size > 20000) {
    for (const [key, timestamps] of analyticsRateBuckets) {
      if (!timestamps.some(time => now - time < RATE_WINDOW_MS)) analyticsRateBuckets.delete(key);
      if (analyticsRateBuckets.size <= 16000) break;
    }
  }
  return false;
}

async function handleAnalyticsIngest(req, res) {
  if (!String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) return sendJson(res, 415, { code: 'INVALID_CONTENT_TYPE' });
  let data;
  try { data = await readJsonBody(req); } catch (error) { return sendJson(res, error.statusCode || 400, { code: error.appCode || 'INVALID_JSON' }); }
  const event = analyticsCore.normalizeEvent(data);
  if (!event) return sendJson(res, 400, { code: 'INVALID_ANALYTICS_EVENT' });
  if (isAnalyticsRateLimited(req, event.distinctId)) return sendJson(res, 429, { code: 'ANALYTICS_RATE_LIMITED' });
  const config = getPostHogCaptureConfig();
  if (!config) return sendJson(res, 503, { code: 'ANALYTICS_NOT_CONFIGURED' });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  if (typeof timeout.unref === 'function') timeout.unref();
  try {
    const eventUuid = createUuidV7();
    const requestTimestamp = new Date().toISOString();
    const response = await fetch(config.captureHost + '/i/v1/analytics/events', { method: 'POST', headers: { 'Authorization': 'Bearer ' + config.projectToken, 'Content-Type': 'application/json', 'Accept': 'application/json', 'User-Agent': 'QUELVIXA/0.7.0', 'PostHog-Sdk-Info': 'quelvixa-server/0.7.0', 'PostHog-Request-Id': crypto.randomUUID(), 'PostHog-Attempt': '1', 'PostHog-Request-Timestamp': requestTimestamp }, body: JSON.stringify(analyticsCore.buildCapturePayload(event, eventUuid, requestTimestamp)), signal: controller.signal });
    if (!response.ok) return sendJson(res, 502, { code: 'ANALYTICS_PROVIDER_ERROR' });
    let result = {};
    try { result = await response.json(); } catch (error) { return sendJson(res, 502, { code: 'ANALYTICS_PROVIDER_INVALID_RESPONSE' }); }
    const eventResult = result && result.results && result.results[eventUuid.toLowerCase()];
    if (!eventResult || !['ok','warning'].includes(eventResult.result)) return sendJson(res, 502, { code: 'ANALYTICS_EVENT_NOT_ACCEPTED' });
    return sendJson(res, 202, { accepted: true });
  } catch (error) {
    return sendJson(res, 502, { code: error && error.name === 'AbortError' ? 'ANALYTICS_TIMEOUT' : 'ANALYTICS_NETWORK_ERROR' });
  } finally { clearTimeout(timeout); }
}

async function queryPostHog(config, query) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  if (typeof timeout.unref === 'function') timeout.unref();
  try {
    const response = await fetch(config.queryHost + '/api/projects/' + config.projectId + '/query', { method: 'POST', headers: { 'Authorization': 'Bearer ' + config.personalKey, 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify({ query: { kind: 'HogQLQuery', query } }), signal: controller.signal });
    if (!response.ok) throw new Error('POSTHOG_QUERY_FAILED');
    return analyticsCore.rowsFromQueryResponse(await response.json());
  } finally { clearTimeout(timeout); }
}

async function handleAdminAnalytics(req, res) {
  if (!hasAdminSession(req)) return sendJson(res, 401, { code: 'ADMIN_AUTH_REQUIRED' });
  const config = getPostHogQueryConfig();
  if (!config) return sendJson(res, 503, { code: 'ANALYTICS_NOT_CONFIGURED', error: 'O responsável ainda precisa de configurar o PostHog e as variáveis secretas no alojamento.' });
  if (analyticsCache && analyticsCache.expiresAt > Date.now()) return sendJson(res, 200, analyticsCache.data);
  try {
    const [metricsRows, dailyRows, screenRows, controlRows] = await Promise.all([
      queryPostHog(config, analyticsCore.QUERIES.metrics),
      queryPostHog(config, analyticsCore.QUERIES.daily),
      queryPostHog(config, analyticsCore.QUERIES.screens),
      queryPostHog(config, analyticsCore.QUERIES.controls)
    ]);
    const asNumber = value => { const number = Number(value || 0); return Number.isFinite(number) && number >= 0 ? number : 0; };
    const data = {
      metrics: analyticsCore.metricsFromRows(metricsRows),
      daily: dailyRows.map(row => ({ day: String(row[0] || ''), users: asNumber(row[1]), events: asNumber(row[2]) })),
      screens: screenRows.map(row => ({ screen: String(row[0] || 'other'), views: asNumber(row[1]), clicks: asNumber(row[2]) })),
      controls: controlRows.map(row => ({ control: String(row[0] || 'other'), clicks: asNumber(row[1]) })),
      updatedAt: new Date().toISOString(),
      periodDays: 30
    };
    analyticsCache = { expiresAt: Date.now() + 60_000, data };
    return sendJson(res, 200, data);
  } catch (error) {
    return sendJson(res, 502, { code: 'ANALYTICS_QUERY_FAILED', error: 'Não foi possível consultar as estatísticas. Verifica a configuração do PostHog no servidor.' });
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname;

    if (req.method === 'GET' && pathname === '/healthz') {
      return sendJson(res, 200, { status: 'ok', service: 'QUELVIXA' });
    }

    if (req.method === 'POST' && pathname === '/api/analytics/ingest') return await handleAnalyticsIngest(req, res);
    if (req.method === 'POST' && pathname === '/api/admin/login') return await handleAdminLogin(req, res);
    if (req.method === 'POST' && pathname === '/api/admin/logout') {
      const token = getCookieValue(req, 'qv_admin_session');
      if (token) adminSessions.delete(token);
      res.writeHead(200, { ...securityHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Set-Cookie': 'qv_admin_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0' });
      return res.end(JSON.stringify({ ok: true }));
    }
    if (req.method === 'GET' && pathname === '/api/admin/analytics') return await handleAdminAnalytics(req, res);
    if (req.method === 'POST' && pathname === '/api/assistant') {
      return await handleAssistant(req, res);
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { ...securityHeaders, 'Content-Type': 'text/plain; charset=utf-8', 'Allow': 'GET, HEAD, POST' });
      return res.end('Method not allowed');
    }

    let decodedPath;
    try {
      decodedPath = decodeURIComponent(pathname);
    } catch {
      res.writeHead(400, securityHeaders);
      return res.end('Bad request');
    }

    const requested = decodedPath === '/' ? 'index.html' : decodedPath === '/admin' ? 'admin.html' : decodedPath.replace(/^\/+/, '');
    if (!PUBLIC_FILES.has(requested)) {
      res.writeHead(404, { ...securityHeaders, 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    const file = path.join(ROOT, requested);

    fs.readFile(file, (error, content) => {
      if (error) {
        res.writeHead(404, { ...securityHeaders, 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Not found');
      }

      const extension = path.extname(file);
      const contentTypes = {
        '.html': 'text/html; charset=utf-8',
        '.js': 'text/javascript; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.webmanifest': 'application/manifest+json; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.png': 'image/png'
      };
      const contentType = contentTypes[extension] || 'application/octet-stream';
      const cacheControl = requested === 'admin.html' ? 'no-store' : requested === 'index.html' || requested === 'service-worker.js' ? 'no-cache' : 'public, max-age=3600';
      res.writeHead(200, { ...securityHeaders, 'Content-Type': contentType, 'Cache-Control': cacheControl });
      if (req.method === 'HEAD') return res.end();
      return res.end(content);
    });
  } catch {
    if (!res.headersSent) sendJson(res, 500, { code: 'INTERNAL_ERROR', error: 'Ocorreu um erro interno. Tenta novamente.' });
    else res.end();
  }
});

server.listen(PORT, () => console.log('QUELVIXA running on port ' + PORT));
