import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { priceCache, parsePrices } from '../src/essent.js';
import { normalizeConfig } from '../src/config.js';
import { HOUR, buildBody } from './fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig();
const declaration = (key) => manifest.scene_actions.find((a) => a.key === key);

function setup(t, options) {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-03-10T05:30:00Z') });
  const dayStart = Date.parse('2026-03-10T00:00:00Z');
  const data = parsePrices(buildBody(dayStart, '2026-03-10', '2026-03-11', options));
  const get = t.mock.method(priceCache, 'get', async () => data);
  return { get, gladys: createFakeGladys() };
}

function assertDeclaredOutputs(key, outputs) {
  const declared = declaration(key).outputs.map((o) => o.key);
  for (const output of Object.keys(outputs)) {
    assert.ok(declared.includes(output), `output "${output}" is not declared`);
  }
}

test('refresh_prices forces a refresh and returns the current prices', async (t) => {
  const { get, gladys } = setup(t);
  const outputs = await SCENE_ACTIONS.refresh_prices(gladys, { fields: {}, config });
  assert.deepEqual(get.mock.calls[0].arguments[0], { force: true });
  assert.equal(outputs.electricity_price, 0.15);
  assert.equal(outputs.gas_price, 0.6);
  assertDeclaredOutputs('refresh_prices', outputs);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'an action never fires a trigger');
});

test('refresh_prices leaves out the gas price when Essent sends none', async (t) => {
  const { gladys } = setup(t, { gas: false });
  const outputs = await SCENE_ACTIONS.refresh_prices(gladys, { fields: {}, config });
  assert.deepEqual(Object.keys(outputs), ['electricity_price']);
});

test('find_cheapest_hour returns the cheapest tariff of the window', async (t) => {
  const { gladys } = setup(t);
  const outputs = await SCENE_ACTIONS.find_cheapest_hour(gladys, {
    fields: { energy: 'electricity', hours: 24 },
    config,
  });
  assert.equal(outputs.price, 0.05);
  assert.equal(outputs.unit, 'kWh');
  assert.equal(outputs.start, new Date(Date.parse('2026-03-11T00:00:00Z')).toISOString());
  assert.equal(outputs.hours_from_now, 19);
  assertDeclaredOutputs('find_cheapest_hour', outputs);
});

test('find_cheapest_hour clamps the window and fails when nothing is priced', async (t) => {
  const { gladys } = setup(t);
  const outputs = await SCENE_ACTIONS.find_cheapest_hour(gladys, {
    fields: { energy: 'gas', hours: 0.2 },
    config,
  });
  assert.equal(outputs.price, 0.6, 'one hour minimum: the current one');
  t.mock.timers.tick(100 * HOUR);
  await assert.rejects(
    SCENE_ACTIONS.find_cheapest_hour(gladys, { fields: { energy: 'gas' }, config }),
    /No gas price/,
  );
});
