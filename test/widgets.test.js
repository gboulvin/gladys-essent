import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { ESSENT_PRICES_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { priceCache, parsePrices } from '../src/essent.js';
import { normalizeConfig } from '../src/config.js';
import { buildBody } from './fixtures.js';

const gladys = createFakeGladys();
const config = normalizeConfig();
const widget = WIDGETS[ESSENT_PRICES_WIDGET];

function serve(t) {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-03-10T05:30:00Z') });
  const data = parsePrices(
    buildBody(Date.parse('2026-03-10T00:00:00Z'), '2026-03-10', '2026-03-11'),
  );
  return t.mock.method(priceCache, 'get', async () => data);
}

const getContent = (energy) =>
  widget.get(gladys, { settings: { energy }, language: 'en', units: 'metric', config });

test('the content is rendered exactly as sent, for both energies', async (t) => {
  serve(t);
  for (const energy of ['electricity', 'gas']) {
    assert.deepEqual(validateWidgetContent(await getContent(energy)), [], energy);
  }
});

test('the live tile references a published feature, the chart covers the coming hours', async (t) => {
  serve(t);
  const content = await getContent('electricity');
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tile = content.components.find((c) => c.type === 'value');
  assert.ok(featureIds.has(tile.device_feature));
  const chart = content.components.find((c) => c.type === 'chart');
  assert.equal(chart.series[0].points.length, 43);
  assert.equal(chart.series[0].points[0].v, 0.15);
});

test('an unknown energy falls back on electricity', async (t) => {
  serve(t);
  const content = await getContent('oil');
  assert.equal(content.components[0].device_feature.includes('electricity'), true);
});

test('the refresh button forces a refresh and answers a short toast', async (t) => {
  const get = serve(t);
  const message = await widget.action(gladys, { actionKey: 'refresh', params: {}, config });
  assert.deepEqual(get.mock.calls[0].arguments[0], { force: true });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.ok(message[lang] && message[lang].length <= 200);
  }
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(gladys, { actionKey: 'unknown', params: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
