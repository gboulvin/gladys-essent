// -----------------------------------------------------------------------------
// Scene actions (SDK v0.14+, Gladys 5.1+), declared in the manifest
// `scene_actions` and handled here by the same `key`.
//
// Rules that matter:
//   - `fields` arrive RESOLVED (variables substituted, defaults applied);
//   - resolve an object of the declared scalar `outputs`: other keys are
//     dropped by the core;
//   - throwing fails THIS action only;
//   - never fire a scene event as a consequence of a received action: a scene
//     bound to that event would loop through the integration. That is why
//     refreshing here only updates the cache, never the `price_changed`
//     trigger (the next poll, a minute later, publishes the states).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { ENERGIES, cheapestTariff, priceCache, summarize } from './essent.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async refresh_prices(gladys, { config }) {
    logger.info('Scene action refresh_prices');
    const data = await priceCache.get({ force: true });
    const now = Date.now();
    const outputs = {};
    for (const energy of ENERGIES) {
      const summary = summarize(data[energy], now, config.price_basis);
      if (summary) {
        outputs[`${energy}_price`] = summary.price;
      }
    }
    return outputs;
  },

  async find_cheapest_hour(gladys, { fields, config }) {
    const energy = ENERGIES.includes(fields.energy) ? fields.energy : 'electricity';
    const hours = Math.min(48, Math.max(1, Number(fields.hours) || 24));
    logger.info(`Scene action find_cheapest_hour <- ${energy}, ${hours} h`);
    const data = await priceCache.get();
    const now = Date.now();
    const best = cheapestTariff(data[energy], now, config.price_basis, hours);
    if (!best) {
      throw new Error(`No ${energy} price available for the next ${hours} hours`);
    }
    return {
      start: new Date(best.start).toISOString(),
      price: best.price,
      unit: data[energy].unit,
      hours_from_now: Math.max(0, Math.round((best.start - now) / 3_600_000)),
    };
  },
};
