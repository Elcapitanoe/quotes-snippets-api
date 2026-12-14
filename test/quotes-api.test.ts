import { describe, expect, it } from 'vitest';
import quotes from '../data/quotes.min.json';
import handler, { type QuoteRecord } from '../api/quotes.ts';

interface ApiQuoteResponse extends QuoteRecord {
  responseTime: string;
}

const createRequest = (method = 'GET'): Request =>
  new Request('http://localhost/api', { method });

describe('quotes API handler', () => {
  it('GET returns one quote using the documented response schema', async () => {
    const response = await handler.fetch(createRequest());
    const payload = (await response.json()) as ApiQuoteResponse;

    expect(response.status).toBe(200);
    expect(typeof payload.id).toBe('string');
    expect(typeof payload.from).toBe('string');
    expect(typeof payload.quote).toBe('string');
    expect(payload.responseTime).toMatch(/^\d+\.\d{3}ms$/);
    expect(
      (quotes as QuoteRecord[]).some(
        (quote) =>
          quote.id === payload.id
          && quote.from === payload.from
          && quote.quote === payload.quote,
      ),
    ).toBe(true);
  });

  it('GET sets public CORS and disables caching for randomized responses', async () => {
    const response = await handler.fetch(createRequest());

    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.get('access-control-allow-methods')).toBe('GET, OPTIONS');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-type') ?? '').toMatch(/^application\/json; charset=utf-8$/);
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('OPTIONS returns 204 without a response body', async () => {
    const response = await handler.fetch(createRequest('OPTIONS'));

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
  });

  it('unsupported methods return 405 with an Allow header', async () => {
    const response = await handler.fetch(createRequest('POST'));

    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('GET, OPTIONS');
    expect(await response.json()).toEqual({ error: 'Method not allowed' });
  });
});
