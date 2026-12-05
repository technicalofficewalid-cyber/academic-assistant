/**
 * Production proxy for the academic sources that either send no CORS headers
 * or need a key that must not reach the browser.
 *
 * Deploy as a Cloudflare Worker on the free plan, then set VITE_PROXY_BASE to
 * the Worker URL. The route shape is the same as the Vite dev server, so the
 * app code does not change: /<sourceId>/<path>.
 *
 * Nothing is open here: the caller's Origin must be on the allowlist, and the
 * source id must be one of the hosts below, so this cannot be used to reach
 * arbitrary sites.
 */

const HOSTS = {
  openalex: 'api.openalex.org',
  crossref: 'api.crossref.org',
  semanticscholar: 'api.semanticscholar.org',
  arxiv: 'export.arxiv.org',
  doaj: 'doaj.org',
  europepmc: 'www.ebi.ac.uk',
  core: 'api.core.ac.uk',
  consensus: 'api.consensus.app',
  hal: 'api.archives-ouvertes.fr',
};

const DEFAULT_ORIGINS = [
  'https://technicalofficewalid-cyber.github.io',
  'http://127.0.0.1:5173',
  'http://localhost:5173',
  'http://127.0.0.1:4173',
  'http://localhost:4173',
];

const RATE_LIMIT = 60; // requests per minute per client
const WINDOW_MS = 60_000;
const hits = new Map(); // best effort, per isolate

function rateLimited(ip, now) {
  const slot = hits.get(ip);
  if (!slot || now - slot.start > WINDOW_MS) {
    hits.set(ip, { start: now, count: 1 });
    return false;
  }
  slot.count += 1;
  return slot.count > RATE_LIMIT;
}

function corsHeaders(origin, allowed) {
  return {
    'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0],
    'Access-Control-Allow-Methods': 'GET,HEAD,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Accept',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export default {
  async fetch(request, env) {
    const allowed = (env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    if (allowed.length === 0) allowed.push(...DEFAULT_ORIGINS);

    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);
    const cors = corsHeaders(origin, allowed);

    if (url.pathname === '/health') {
      return new Response(JSON.stringify({ ok: true, sources: Object.keys(HOSTS) }), {
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: cors });
    }

    if (origin && !allowed.includes(origin)) {
      return new Response('Origin not allowed', { status: 403, headers: cors });
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (rateLimited(ip, Date.now())) {
      return new Response('Too many requests', { status: 429, headers: cors });
    }

    const match = url.pathname.match(/^\/([a-z]+)(\/.*)$/);
    const host = match ? HOSTS[match[1]] : null;
    if (!match || !host) {
      return new Response('Unknown source', { status: 404, headers: cors });
    }

    const target = new URL(`https://${host}${match[2]}${url.search}`);

    const headers = new Headers({
      Accept: request.headers.get('Accept') || 'application/json',
      'User-Agent': 'academic-assistant/1.0 (https://github.com/technicalofficewalid-cyber/academic-assistant)',
    });

    // Provider keys are OFF by default and must stay off until the route has
    // real caller authorization. The Origin check above is not authentication
    // (any client can send an Origin header) and the rate limit is per-IP and
    // per-isolate, so a key stored here would be spendable by anyone who finds
    // the URL. Set ALLOW_KEY_ROUTES=true only after adding caller auth and
    // per-caller quotas; until then the keyless routes are the whole service.
    const keysAllowed = env.ALLOW_KEY_ROUTES === 'true';

    // Keys live only here, never in the browser bundle.
    if (keysAllowed && match[1] === 'openalex' && env.OPENALEX_API_KEY) {
      target.searchParams.set('api_key', env.OPENALEX_API_KEY);
    }
    if (keysAllowed && match[1] === 'semanticscholar' && env.SEMANTIC_SCHOLAR_API_KEY) {
      headers.set('x-api-key', env.SEMANTIC_SCHOLAR_API_KEY);
    }
    if (keysAllowed && match[1] === 'core' && env.CORE_API_KEY) {
      headers.set('Authorization', `Bearer ${env.CORE_API_KEY}`);
    }
    if (keysAllowed && match[1] === 'consensus' && env.CONSENSUS_API_KEY) {
      headers.set('x-api-key', env.CONSENSUS_API_KEY);
    }

    const upstream = await fetch(target.toString(), {
      method: request.method,
      headers,
      redirect: 'follow',
    });

    const response = new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: {
        ...cors,
        'Content-Type': upstream.headers.get('Content-Type') || 'application/json',
        'Cache-Control': 'public, max-age=300',
      },
    });
    return response;
  },
};
