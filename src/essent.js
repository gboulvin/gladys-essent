// -----------------------------------------------------------------------------
// Essent dynamic prices: API client, parsing and price analysis.
//
// The public endpoint needs no account or key. It returns the hourly tariffs of
// today and (once published, in the afternoon) tomorrow, for electricity and
// gas. Everything here is pure except `fetchPrices`, so it is tested offline.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'essent' });

export const API_ENDPOINT = 'https://www.essent.nl/api/public/dynamicpricing/dynamic-prices/v1';
const TIME_ZONE = 'Europe/Amsterdam';
const HOUR_MS = 3_600_000;

// The tariffs change once an hour and tomorrow's arrive once a day: a cached
// answer is reused for this long (the devices are polled every minute).
export const CACHE_TTL_MS = 30 * 60_000;

export const ENERGIES = ['electricity', 'gas'];
export const PRICE_BASES = ['total', 'excl_vat'];

// Price levels, from the position of the current price in today's range.
export const LEVELS = ['low', 'medium', 'high'];

const zoneFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const offsetFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  timeZoneName: 'longOffset',
});

/** Calendar date (YYYY-MM-DD) of a timestamp in the Netherlands. */
export function amsterdamDate(ms) {
  return zoneFormat.format(new Date(ms));
}

function amsterdamOffsetMs(ms) {
  const part = offsetFormat.formatToParts(new Date(ms)).find((p) => p.type === 'timeZoneName');
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(part?.value ?? '');
  if (!match) {
    return 0; // "GMT": UTC offset zero
  }
  return (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) * 60_000;
}

/**
 * Parse a tariff date-time. A value without an offset is local Dutch time,
 * like the Home Assistant integration reads it.
 */
export function parseTariffTime(value) {
  if (typeof value !== 'string') {
    return NaN;
  }
  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(value)) {
    return Date.parse(value);
  }
  const asUtc = Date.parse(`${value}Z`);
  if (Number.isNaN(asUtc)) {
    return NaN;
  }
  const first = asUtc - amsterdamOffsetMs(asUtc);
  return asUtc - amsterdamOffsetMs(first);
}

function normalizeUnit(raw) {
  const unit = String(raw ?? '')
    .replace('³', '3')
    .trim();
  if (unit.toLowerCase() === 'kwh') return 'kWh';
  if (['m3', 'm^3'].includes(unit.toLowerCase())) return 'm³';
  return unit;
}

function parseBlock(block, day) {
  if (!block) {
    return null;
  }
  const unit = normalizeUnit(block.unitOfMeasurement ?? block.unit);
  const tariffs = (block.tariffs ?? [])
    .map((t) => ({
      day,
      start: parseTariffTime(t.startDateTime),
      end: parseTariffTime(t.endDateTime),
      total: t.totalAmount == null ? null : Number(t.totalAmount),
      excl_vat: t.totalAmountEx == null ? null : Number(t.totalAmountEx),
    }))
    .filter((t) => Number.isFinite(t.start) && Number.isFinite(t.end));
  return { unit, tariffs };
}

/**
 * Normalize the API answer into `{ electricity, gas }`, each `null` or
 * `{ unit, tariffs }` with the tariffs of every published day sorted by start.
 * @throws when the answer holds no usable electricity price
 */
export function parsePrices(body) {
  const days = Array.isArray(body?.prices) ? body.prices : [];
  const result = { electricity: null, gas: null };
  for (const energy of ENERGIES) {
    const blocks = days.map((d) => parseBlock(d?.[energy], d?.date)).filter(Boolean);
    if (blocks.length > 0) {
      const tariffs = blocks.flatMap((b) => b.tariffs).sort((a, b) => a.start - b.start);
      result[energy] = { unit: blocks[0].unit, tariffs };
    }
  }
  if (!result.electricity || result.electricity.tariffs.length === 0) {
    throw new Error('Essent answered without electricity prices');
  }
  return result;
}

/** Fetch and parse the current prices (network). */
export async function fetchPrices() {
  logger.debug('Essent request ->', API_ENDPOINT);
  const response = await fetch(API_ENDPOINT, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Essent HTTP ${response.status}`);
  }
  return parsePrices(await response.json());
}

/**
 * Cache of the last answer. Concurrent callers share one request, and a failed
 * refresh falls back on the previous answer while it still covers the present.
 */
export function createPriceCache({ load = fetchPrices, ttlMs = CACHE_TTL_MS } = {}) {
  let data = null;
  let loadedAt = 0;
  let inflight = null;
  return {
    async get({ force = false, now = Date.now() } = {}) {
      const covered = data?.electricity.tariffs.some((t) => t.end > now);
      if (!force && data && covered && now - loadedAt < ttlMs) {
        return data;
      }
      inflight ??= load().finally(() => {
        inflight = null;
      });
      try {
        data = await inflight;
        loadedAt = now;
      } catch (err) {
        if (!data || !covered) {
          throw err;
        }
        logger.warn(`Refresh failed, serving the previous prices: ${err.message}`);
      }
      return data;
    },
  };
}

export const priceCache = createPriceCache();

const priceOf = (tariff, basis) => (basis === 'excl_vat' ? tariff.excl_vat : tariff.total);
const round = (n) => Math.round(n * 100_000) / 100_000;

/** Level of a price within a range: lower, middle or upper third. */
export function levelOf(price, min, max) {
  if (max <= min) return 'medium';
  const position = (price - min) / (max - min);
  if (position <= 1 / 3) return 'low';
  if (position >= 2 / 3) return 'high';
  return 'medium';
}

/**
 * Summary of one energy at `now`: current and next price, level and the
 * min/avg/max of today. `null` when no tariff covers `now`.
 */
export function summarize(energyData, now, basis = 'total') {
  if (!energyData) return null;
  const usable = energyData.tariffs.filter((t) => priceOf(t, basis) != null);
  const current = usable.find((t) => t.start <= now && now < t.end);
  if (!current) return null;
  const today = usable.filter((t) => t.day === amsterdamDate(now)).map((t) => priceOf(t, basis));
  const range = today.length > 0 ? today : [priceOf(current, basis)];
  const min = Math.min(...range);
  const max = Math.max(...range);
  const next = usable.find((t) => t.start >= current.end);
  const price = priceOf(current, basis);
  return {
    unit: energyData.unit,
    price: round(price),
    next_price: next ? round(priceOf(next, basis)) : null,
    level: levelOf(price, min, max),
    min: round(min),
    avg: round(range.reduce((a, b) => a + b, 0) / range.length),
    max: round(max),
    valid_from: current.start,
    valid_until: current.end,
  };
}

/** The coming hours (current one included), as `{ start, end, price }`. */
export function upcomingTariffs(energyData, now, basis = 'total', limit = 48) {
  if (!energyData) return [];
  return energyData.tariffs
    .filter((t) => t.end > now && priceOf(t, basis) != null)
    .slice(0, limit)
    .map((t) => ({ start: t.start, end: t.end, price: round(priceOf(t, basis)) }));
}

/** Cheapest tariff within the next `hours` hours (current one included). */
export function cheapestTariff(energyData, now, basis = 'total', hours = 24) {
  const horizon = now + hours * HOUR_MS;
  const candidates = upcomingTariffs(energyData, now, basis, Infinity).filter(
    (t) => t.start < horizon,
  );
  if (candidates.length === 0) return null;
  return candidates.reduce((best, t) => (t.price < best.price ? t : best));
}
