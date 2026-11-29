import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { config } from 'dotenv';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { createRealtime, rawSql } from '@neon/realtime/server';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
config({ path: resolve(projectRoot, '.env.local') });

const requiredVariables = [
  'DATABASE_URL',
  'NEON_AUTH_BASE_URL',
  'NEON_AUTH_JWKS_URL',
  'NEON_REALTIME_URL',
  'NEON_REALTIME_SECRET',
];
const missingVariables = requiredVariables.filter((name) => !process.env[name]);
if (missingVariables.length) {
  throw new Error(`Missing Neon configuration: ${missingVariables.join(', ')}`);
}

const authIssuer = process.env.NEON_AUTH_BASE_URL;
const jwks = createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL));
const databaseName = new URL(process.env.DATABASE_URL).pathname.slice(1);
const realtime = createRealtime({
  url: process.env.NEON_REALTIME_URL,
  secret: process.env.NEON_REALTIME_SECRET,
  db: databaseName,
});
const allowedOrigins = new Set([
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

const sendJson = (response, statusCode, body) => {
  response.writeHead(statusCode, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
};

const readJson = async (request) => {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 8192) {
      throw new Error('Request body is too large');
    }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
};

const server = createServer(async (request, response) => {
  const origin = request.headers.origin;
  if (origin && !allowedOrigins.has(origin)) {
    sendJson(response, 403, { detail: 'Origin is not allowed' });
    return;
  }
  if (origin) {
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');
    response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  }

  if (request.method === 'OPTIONS') {
    response.writeHead(204);
    response.end();
    return;
  }
  if (request.method === 'GET' && request.url === '/healthz') {
    sendJson(response, 200, { status: 'ok' });
    return;
  }
  if (request.method !== 'POST' || request.url !== '/api/v1/carpools/live') {
    sendJson(response, 404, { detail: 'Not found' });
    return;
  }

  const authorization = request.headers.authorization;
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) {
    sendJson(response, 401, { detail: 'Not authenticated' });
    return;
  }

  try {
    await jwtVerify(token, jwks, { issuer: authIssuer });
  } catch {
    sendJson(response, 401, { detail: 'Invalid or expired Neon Auth token' });
    return;
  }

  let filters;
  try {
    filters = await readJson(request);
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Invalid request body';
    sendJson(response, 400, { detail });
    return;
  }

  const fromCity = typeof filters?.from_city === 'string' ? filters.from_city.trim() : '';
  const toCity = typeof filters?.to_city === 'string' ? filters.to_city.trim() : '';
  if (fromCity.length > 100 || toCity.length > 100) {
    sendJson(response, 400, { detail: 'City filters must be 100 characters or fewer' });
    return;
  }

  try {
    const query = rawSql(
      `SELECT id, available_seats
       FROM carpool_rides
       WHERE status = $1
         AND ($2 = '' OR origin_city ILIKE '%' || $2 || '%')
         AND ($3 = '' OR destination_city ILIKE '%' || $3 || '%')`,
      ['published', fromCity, toCity],
    );
    const sealedQuery = await realtime.seal({ query });
    sendJson(response, 200, sealedQuery);
  } catch (error) {
    console.error('Could not seal the carpool live query:', error instanceof Error ? error.message : 'Unknown error');
    sendJson(response, 503, { detail: 'Neon Realtime could not seal the query' });
  }
});

const port = Number(process.env.REALTIME_API_PORT || 8001);
server.listen(port, '127.0.0.1', () => {
  console.log(`GOHOP Neon Realtime API listening on http://127.0.0.1:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close();
    realtime.close();
  });
}
