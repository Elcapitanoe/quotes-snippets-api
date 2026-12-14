import { randomInt } from 'node:crypto';
import quotesData from '../data/quotes.min.json';

export interface QuoteRecord {
  id: string;
  from: string;
  quote: string;
}

const BASE_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
};

function isQuoteRecord(value: unknown): value is QuoteRecord {
  if (value === null || typeof value !== 'object') {
    return false;
  }

  const record = value as Record<string, unknown>;
  return typeof record.id === 'string'
    && record.id.length > 0
    && typeof record.from === 'string'
    && record.from.trim().length > 0
    && typeof record.quote === 'string'
    && record.quote.trim().length > 0;
}

if (!Array.isArray(quotesData) || quotesData.length === 0 || !quotesData.every(isQuoteRecord)) {
  throw new Error('The quote dataset contains invalid or missing records.');
}

const quotes: readonly QuoteRecord[] = quotesData;

function jsonResponse(
  payload: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...BASE_HEADERS, ...extraHeaders },
  });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const startedAt = performance.now();

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: BASE_HEADERS,
      });
    }

    if (request.method !== 'GET') {
      return jsonResponse(
        { error: 'Method not allowed' },
        405,
        { Allow: 'GET, OPTIONS' },
      );
    }

    const quote = quotes[randomInt(0, quotes.length)];
    const responseTime = `${(performance.now() - startedAt).toFixed(3)}ms`;

    return jsonResponse({ ...quote, responseTime });
  },
};
