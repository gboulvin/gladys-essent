import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  SCENE_TRIGGER_KEYS,
  buildDiscoveredDevices,
  findBlueprintByDevice,
  pollDevice,
} from '../src/devices/index.js';
import { FEATURE, PRICE_CHANGED_TRIGGER } from '../src/devices/energyPrice.js';
import { priceCache, parsePrices } from '../src/essent.js';
import { normalizeConfig } from '../src/config.js';
import { HOUR, buildBody } from './fixtures.js';

const config = normalizeConfig();

// Serve fixed prices through the shared cache (no network).
function serve(t, { now, gas = true }) {
  const dayStart = now - (now % (24 * HOUR));
  const day = (ms) => new Date(ms).toISOString().slice(0, 10);
  const data = parsePrices(buildBody(dayStart, day(dayStart), day(dayStart + 24 * HOUR), { gas }));
  t.mock.method(priceCache, 'get', async () => data);
  return dayStart;
}

test('every blueprint exposes the required shape', () => {
  for (const bp of DEVICE_BLUEPRINTS) {
    assert.equal(typeof bp.key, 'string');
    assert.equal(typeof bp.deviceExternalId, 'function');
    assert.equal(typeof bp.buildDevice, 'function');
    assert.equal(typeof bp.onPoll, 'function');
  }
});

test('Gladys accepts the discovery payload', async () => {
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  assert.equal(gladys.fake.discoveredDevices.length, 2);
});

test('every feature carries the columns Gladys needs to create it', () => {
  const gladys = createFakeGladys();
  for (const device of buildDiscoveredDevices(gladys, config)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(feature.read_only, true, `${where}: read_only`);
      assert.equal(feature.has_feedback, false, `${where}: has_feedback`);
    }
  }
});

test('the devices are polled every minute and have stable external ids', () => {
  const gladys = createFakeGladys();
  for (const device of buildDiscoveredDevices(gladys, config)) {
    assert.equal(device.should_poll, true);
    assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  }
  const [electricity, gas] = DEVICE_BLUEPRINTS;
  assert.equal(
    electricity.deviceExternalId(gladys),
    gladys.externalIds('price', 'electricity').device,
  );
  assert.equal(gas.deviceExternalId(gladys), gladys.externalIds('price', 'gas').device);
  assert.equal(findBlueprintByDevice(gladys, { external_id: 'other' }), undefined);
});

test('polling publishes the prices of the current hour', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-03-10T05:30:00Z') });
  serve(t, { now: Date.now() });
  const gladys = createFakeGladys();
  const device = { external_id: DEVICE_BLUEPRINTS[0].deviceExternalId(gladys) };
  assert.equal(await pollDevice(gladys, device, config), true);
  const { feature } = gladys.externalIds('price', 'electricity');
  const states = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id, s.state]),
  );
  assert.equal(states[feature(FEATURE.CURRENT)], 0.15);
  assert.equal(states[feature(FEATURE.NEXT)], 0.16);
  assert.equal(states[feature(FEATURE.MIN)], 0.1);
  assert.equal(states[feature(FEATURE.MAX)], 0.33);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first poll fires nothing');
});

test('a new hourly tariff fires price_changed once, with declared data only', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-03-10T05:30:00Z') });
  serve(t, { now: Date.now() });
  const gladys = createFakeGladys();
  const device = { external_id: DEVICE_BLUEPRINTS[1].deviceExternalId(gladys) };
  await pollDevice(gladys, device, config);
  await pollDevice(gladys, device, config);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'same hour, no event');
  t.mock.timers.tick(HOUR);
  await pollDevice(gladys, device, config);
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, PRICE_CHANGED_TRIGGER);
  assert.equal(event.data.energy, 'gas');
  assert.equal(event.data.unit, 'm³');
  assert.ok(['low', 'medium', 'high'].includes(event.data.level));
  assert.deepEqual(SCENE_TRIGGER_KEYS, [PRICE_CHANGED_TRIGGER]);
});

test('a device without a covering tariff publishes nothing', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-03-10T05:30:00Z') });
  serve(t, { now: Date.now(), gas: false });
  const gladys = createFakeGladys();
  await pollDevice(gladys, { external_id: DEVICE_BLUEPRINTS[1].deviceExternalId(gladys) }, config);
  assert.equal(gladys.fake.states.length, 0);
});

test('the test_connection action reports the current electricity price', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-03-10T05:30:00Z') });
  serve(t, { now: Date.now() });
  const message = await DEVICE_BLUEPRINTS[0].actions.test_connection(createFakeGladys(), {
    config,
  });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.match(message[lang], /0\.15/);
  }
});

test('pollDevice ignores an unknown device', async () => {
  assert.equal(await pollDevice(createFakeGladys(), { external_id: 'x' }, config), false);
});
