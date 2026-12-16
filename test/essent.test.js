import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  amsterdamDate,
  cheapestTariff,
  createPriceCache,
  fetchPrices,
  levelOf,
  parsePrices,
  parseTariffTime,
  summarize,
  upcomingTariffs,
} from '../src/essent.js';
import { HOUR, buildBody } from './fixtures.js';

// 2026-03-10 00:00 in Amsterdam (CET, UTC+1) is 2026-03-09T23:00:00Z.
const DAY_START = Date.parse('2026-03-09T23:00:00Z');
const body = () => buildBody(DAY_START, '2026-03-10', '2026-03-11');

test('a date-time without offset is read as Dutch local time, DST included', () => {
  assert.equal(parseTariffTime('2026-01-15T10:00:00'), Date.parse('2026-01-15T09:00:00Z'));
  assert.equal(parseTariffTime('2026-07-15T10:00:00'), Date.parse('2026-07-15T08:00:00Z'));
  assert.equal(parseTariffTime('2026-07-15T10:00:00+02:00'), Date.parse('2026-07-15T08:00:00Z'));
  assert.ok(Number.isNaN(parseTariffTime(undefined)));
});

test('amsterdamDate gives the Dutch calendar day', () => {
  assert.equal(amsterdamDate(Date.parse('2026-03-09T23:30:00Z')), '2026-03-10');
});

test('parsePrices normalizes units and sorts both days', () => {
  const { electricity, gas } = parsePrices(body());
  assert.equal(electricity.unit, 'kWh');
  assert.equal(gas.unit, 'm³');
  assert.equal(electricity.tariffs.length, 48);
  assert.ok(electricity.tariffs.every((t, i, a) => i === 0 || a[i - 1].start <= t.start));
});

test('parsePrices accepts an answer without gas and refuses one without electricity', () => {
  const { gas } = parsePrices(buildBody(DAY_START, '2026-03-10', '2026-03-11', { gas: false }));
  assert.equal(gas, null);
  assert.throws(() => parsePrices({ prices: [] }), /electricity/);
  assert.throws(() => parsePrices({}), /electricity/);
});

test('summarize returns the current and next price, with today range and level', () => {
  const { electricity } = parsePrices(body());
  // 05:30 Amsterdam: tariff index 5, 0.15 €/kWh.
  const now = DAY_START + 5.5 * HOUR;
  const s = summarize(electricity, now);
  assert.equal(s.price, 0.15);
  assert.equal(s.next_price, 0.16);
  assert.equal(s.min, 0.1);
  assert.equal(s.max, 0.33);
  assert.equal(s.avg, 0.215);
  assert.equal(s.level, 'low');
  assert.equal(summarize(electricity, DAY_START + 20.5 * HOUR).level, 'high');
  assert.equal(summarize(electricity, DAY_START + 12.5 * HOUR).level, 'medium');
});

test('summarize can read the price without VAT, and is null outside the tariffs', () => {
  const { electricity } = parsePrices(body());
  const now = DAY_START + 0.5 * HOUR;
  assert.equal(summarize(electricity, now, 'excl_vat').price, 0.08264);
  assert.equal(summarize(electricity, DAY_START - HOUR), null);
  assert.equal(summarize(null, now), null);
});

test('levelOf is medium on a flat day', () => {
  assert.equal(levelOf(0.1, 0.1, 0.1), 'medium');
});

test('upcomingTariffs starts with the current hour and cheapestTariff scans the window', () => {
  const { electricity } = parsePrices(body());
  const now = DAY_START + 5.5 * HOUR;
  const upcoming = upcomingTariffs(electricity, now);
  assert.equal(upcoming[0].price, 0.15);
  assert.equal(upcoming.length, 43);
  // Tomorrow is flat at 0.05, the first hour of it is the cheapest of 24 h.
  const best = cheapestTariff(electricity, now, 'total', 24);
  assert.equal(best.price, 0.05);
  assert.equal(best.start, DAY_START + 24 * HOUR);
  assert.equal(cheapestTariff(electricity, now, 'total', 1).price, 0.15);
  assert.equal(cheapestTariff(electricity, DAY_START + 90 * HOUR), null);
});

test('fetchPrices parses the answer and rejects an HTTP error', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json(body()));
  const data = await fetchPrices();
  assert.equal(data.electricity.tariffs.length, 48);
  assert.match(fetchMock.mock.calls[0].arguments[0], /^https:\/\/www\.essent\.nl\//);

  fetchMock.mock.mockImplementation(async () => new Response('nope', { status: 503 }));
  await assert.rejects(fetchPrices(), /HTTP 503/);
});

test('the cache shares one request, honours its TTL, and survives a failed refresh', async () => {
  const data = parsePrices(body());
  let calls = 0;
  let fail = false;
  const cache = createPriceCache({
    ttlMs: 1000,
    load: async () => {
      calls += 1;
      if (fail) throw new Error('down');
      return data;
    },
  });
  const now = DAY_START + HOUR;
  await Promise.all([cache.get({ now }), cache.get({ now })]);
  assert.equal(calls, 1, 'concurrent callers share one request');
  await cache.get({ now: now + 500 });
  assert.equal(calls, 1, 'within the TTL');
  await cache.get({ now: now + 2000 });
  assert.equal(calls, 2, 'after the TTL');
  fail = true;
  assert.equal(await cache.get({ now: now + 5000 }), data, 'a failed refresh keeps the old data');
  const empty = createPriceCache({ load: async () => Promise.reject(new Error('down')) });
  await assert.rejects(empty.get(), /down/);
});
