import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setTimeout } from 'node:timers/promises';
import { test } from 'node:test';
import { GlooAIClient } from '../dist/agent/ai-client.js';

const { request, proposal } = JSON.parse(await readFile(new URL('../fixtures/inference.json', import.meta.url), 'utf8'));
const endpoint = 'https://gloo.example/v1/infer';
const token = 'test-token';

function client(fetch, timeoutMs) {
  return new GlooAIClient({ endpoint, token, fetch, timeoutMs });
}

test('sends one scoped HTTPS inference request and consumes a validated proposal', async () => {
  const api = client(async (url, init) => {
    assert.equal(url, endpoint);
    assert.equal(init.method, 'POST');
    assert.equal(init.redirect, 'manual');
    assert.equal(init.headers.Authorization, 'Bearer test-token');
    assert.deepEqual(JSON.parse(init.body), request);
    return Response.json(proposal);
  });
  assert.deepEqual(await api.infer(request), proposal);
});

test('distinguishes token, quota, rate, provider, and upstream timeout errors', async () => {
  for (const [status, code] of [
    [401, 'invalid_token'], [429, 'quota_exceeded'], [429, 'rate_limited'],
    [502, 'provider_error'], [504, 'timeout'],
  ]) {
    const api = client(async () => Response.json({ error: { code } }, { status }));
    await assert.rejects(api.infer(request), { code });
  }
});

test('rejects malformed responses, cross-session proposals, and oversized bodies', async () => {
  for (const fetch of [
    async () => new Response('malformed'),
    async () => Response.json({ ...proposal, session_id: '77777777-7777-4777-8777-777777777777' }),
    async () => Response.json({ ...proposal, overflow: 'x'.repeat(65_536) }),
    async () => Response.redirect('https://other.example/v1/infer', 307),
  ]) {
    await assert.rejects(client(fetch).infer(request), { code: 'malformed_response' });
  }
});

test('classifies local timeout, cancellation, network failure, and insecure endpoint', async () => {
  const slowFetch = async (_, { signal }) => {
    await setTimeout(200, null, { signal });
    return Response.json(proposal);
  };
  await assert.rejects(client(slowFetch, 5).infer(request), { code: 'timeout' });
  const cancel = new AbortController();
  const inference = client(slowFetch).infer(request, cancel.signal);
  cancel.abort();
  await assert.rejects(inference, { code: 'cancelled' });
  await assert.rejects(client(async () => { throw new Error('sensitive transport detail'); }).infer(request), {
    code: 'api_unavailable',
  });
  assert.throws(() => new GlooAIClient({ endpoint: 'http://gloo.example/v1/infer', token }), {
    code: 'invalid_input',
  });
});
