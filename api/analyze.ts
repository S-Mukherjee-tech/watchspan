import { analyzeYouTubePlaylist, UserInputError } from '../server/youtube.js';

const SECURITY_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Permitted-Cross-Domain-Policies': 'none',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'none'; base-uri 'none'; form-action 'none'",
  'Cache-Control': 'no-store',
};

const MAX_BODY_BYTES = 16 * 1024;
const MAX_URL_LENGTH = 500;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
const rateBucket = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateBucket.get(ip);
  if (!entry || now > entry.resetAt) {
    if (rateBucket.size > 2000) {
      rateBucket.clear();
    }
    rateBucket.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: SECURITY_HEADERS,
  });
}

export async function POST(request: Request): Promise<Response> {
  const forwarded = request.headers.get('x-forwarded-for') || '';
  const clientIp =
    forwarded.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';

  if (!checkRateLimit(clientIp)) {
    return jsonResponse(
      { error: 'Too many requests. Please wait a minute before analyzing another playlist.' },
      429
    );
  }

  let rawText: string;
  try {
    const contentLength = Number(request.headers.get('content-length') || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return jsonResponse({ error: 'Request payload is too large.' }, 413);
    }
    rawText = await request.text();
    if (rawText.length > MAX_BODY_BYTES) {
      return jsonResponse({ error: 'Request payload is too large.' }, 413);
    }
  } catch {
    return jsonResponse({ error: 'Unable to read request body.' }, 400);
  }

  let parsed: unknown = null;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return jsonResponse({ error: 'Invalid request body. Expected a JSON object.' }, 400);
  }

  const rawUrl = typeof (parsed as { url?: unknown }).url === 'string' ? (parsed as { url: string }).url : '';
  if (!rawUrl.trim()) {
    return jsonResponse({ error: 'Please paste a YouTube playlist link to analyze.' }, 400);
  }
  if (rawUrl.trim().length > MAX_URL_LENGTH) {
    return jsonResponse({ error: 'The URL provided is too long.' }, 400);
  }

  try {
    const analysis = await analyzeYouTubePlaylist(rawUrl);
    return jsonResponse(analysis, 200);
  } catch (err) {
    if (err instanceof UserInputError) {
      return jsonResponse({ error: err.message }, err.status);
    }
    console.error(
      '[WatchSpan] Serverless playlist analysis error:',
      err instanceof Error ? err.message : 'unknown'
    );
    return jsonResponse(
      {
        error:
          'Could not retrieve this playlist from YouTube right now. Please verify the link is public and try again.',
      },
      502
    );
  }
}
