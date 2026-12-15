import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isolatedWebPreferences } from '../dist/shared/window-policy.js';

test('the Electron renderer runs without direct Node access', () => {
  assert.equal(isolatedWebPreferences.contextIsolation, true);
  assert.equal(isolatedWebPreferences.nodeIntegration, false);
  assert.equal(isolatedWebPreferences.sandbox, true);
});
