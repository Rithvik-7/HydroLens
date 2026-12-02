import { createServer } from 'node:http';
import { prepareRequest, answerQuestion, resolveGeminiModel } from './advisor.ts';
import { findSuppliers } from './suppliers.ts';

const defaultOrigins = [
  'https://hydrolens-water-planner.onrender.com', 'https://rithvik-7.github.io',
  'http://localhost:4173', 'http://127.0.0.1:4173', 'http://localhost:5173', 'http://127.0.0.1:5173',
];
const origins = new Set(process.env.ALLOWED_ORIGINS?.split(',').map(origin => origin.trim()) || defaultOrigins);
const buckets = new Map<string, {start: number; count: number}>();
let active = 0;
function allowed(id: string, limit: number) {
  const now = Date.now();
  for (const [key, value] of buckets) if (now - value.start > 60000) buckets.delete(key);
  const bucket = buckets.get(id) || {start: now, count: 0};
  bucket.count++; buckets.set(id, bucket);
  return bucket.count <= limit;
}
createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const reply = (status: number, data: object) => {res.writeHead(status); res.end(JSON.stringify(data));};
  const origin = req.headers.origin;
  if (origin && !origins.has(origin)) return reply(403, {error: 'Origin not allowed.'});
  if (origin) {res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin');}
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.writeHead(204); res.end(); return;
  }
  if (req.url === '/health' && req.method === 'GET') return reply(200, {status: 'ok', configured: Boolean(process.env.GEMINI_API_KEY), provider: 'Google Gemini', model: resolveGeminiModel(process.env.GEMINI_MODEL)});
  const suppliers = req.url === '/api/suppliers';
  if ((!suppliers && req.url !== '/api/chat') || req.method !== 'POST') return reply(404, {error: 'Not found.'});
  if (!suppliers && !process.env.GEMINI_API_KEY) return reply(503, {error: 'AI is being configured. Please try later.'});
  const bucket = suppliers ? "suppliers" : "chat";
  if (active >= 5 || !allowed(bucket, 30) || !allowed(bucket + (req.socket.remoteAddress || 'unknown'), 15)) return reply(429, {error: 'Please try again in a minute.'});
  if (!req.headers['content-type']?.startsWith('application/json')) return reply(415, {error: 'JSON required.'});
  let body: unknown;
  try {
    const chunks: Buffer[] = []; let size = 0;
    for await (const chunk of req) {size += chunk.length; if (size > 32000) {reply(413, {error: 'Request too large.'}); return;} chunks.push(chunk);}
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!suppliers) prepareRequest(body);
  } catch {return reply(400, {error: 'Please send a valid plan and a question of up to 500 characters.'});}
  active++;
  try {
    const result = suppliers
      ? await findSuppliers(body, process.env.GOOGLE_PLACES_API_KEY)
      : await answerQuestion(body, process.env.GEMINI_API_KEY ?? "", process.env.GEMINI_MODEL);
    reply(result.status, result.data);
  } catch {reply(502, {error: "The AI request failed. Please retry."});}
  finally {active--;}
}).listen(Number(process.env.PORT || 3001), '0.0.0.0', () => console.log('HydroLens advisor server listening'));
