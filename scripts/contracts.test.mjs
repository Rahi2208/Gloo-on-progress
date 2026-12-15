import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { inferenceRequestSchema, inferenceResponseSchema, toolProposalSchema } from '../dist/shared/contracts.js';
import { publicError } from '../dist/shared/errors.js';
import { appendLocalEvent } from '../dist/storage/local-events.js';

const fixture = JSON.parse(await readFile(new URL('../fixtures/inference.json', import.meta.url), 'utf8'));

test('accepts well-formed instructions, clarification, and tool proposals', () => {
  assert.deepEqual(inferenceRequestSchema.parse(fixture.request), fixture.request);
  assert.deepEqual(inferenceResponseSchema.parse(fixture.proposal), fixture.proposal);
  assert.deepEqual(inferenceResponseSchema.parse(fixture.clarification), fixture.clarification);
});

test('rejects unknown tools, missing session, free paths, and empty targets', () => {
  const withoutSession = { ...fixture.proposal };
  delete withoutSession.session_id;
  const { unknown_tool, free_path, empty_target } = fixture.invalid;
  for (const invalid of [
    { ...fixture.proposal, ...unknown_tool },
    withoutSession,
    { ...fixture.proposal, input: free_path },
    { ...fixture.proposal, tool: 'send_telegram', input: empty_target },
    { ...fixture.proposal, input: { ...fixture.proposal.input, path: '/tmp/file.pdf' } },
  ]) {
    assert.equal(toolProposalSchema.safeParse(invalid).success, false);
  }
  assert.equal(inferenceRequestSchema.safeParse({ instruction: fixture.invalid.missing_session }).success, false);
});

test('local events persist by session and execution without storing content', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'gloo-events-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'logs', 'events.jsonl');
  const at = '2026-12-15T08:00:00.000Z';
  const session_id = fixture.proposal.session_id;
  const execution_id = '66666666-6666-4666-8666-666666666666';
  const started = { event: 'session_started', session_id, at };
  const finished = { event: 'execution_failed', session_id, execution_id, at, error_code: 'execution_failed' };
  await appendLocalEvent(file, started);
  await appendLocalEvent(file, finished);
  await assert.rejects(appendLocalEvent(file, { ...finished, body: 'private email content', token: 'private-token' }), {
    code: 'invalid_input',
  });
  const lines = (await readFile(file, 'utf8')).trimEnd().split('\n');
  assert.deepEqual(lines.map((line) => JSON.parse(line)), [started, finished]);
});

test('unknown exceptions produce a safe public error', () => {
  const shown = publicError(new Error('provider-token and private document'));
  assert.equal(shown.code, 'execution_failed');
  assert.doesNotMatch(JSON.stringify(shown), /provider-token|private document|stack/);
});
