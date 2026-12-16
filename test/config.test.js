import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps a valid price basis', () => {
  assert.equal(normalizeConfig({ price_basis: 'excl_vat' }).price_basis, 'excl_vat');
});

test('normalizeConfig falls back to the default for an unknown price basis', () => {
  assert.equal(normalizeConfig({ price_basis: 'nope' }).price_basis, 'total');
});
