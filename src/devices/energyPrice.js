// -----------------------------------------------------------------------------
// Device type: ENERGY PRICE (one device per energy: electricity, gas).
//
// Read-only sensors refreshed by polling: the current tariff, the next one and
// the min / average / max of the day. Each new hourly tariff also fires the
// `price_changed` scene trigger, with the price level for the day.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { priceCache, summarize } from '../essent.js';

const DEVICE_TYPE = 'price';

const logger = createLogger({ name: DEVICE_TYPE });

// Scene trigger key, as declared in the manifest. Keys are forever.
export const PRICE_CHANGED_TRIGGER = 'price_changed';

// Feature keys, kept in one place so discovery and polling always agree.
export const FEATURE = {
  CURRENT: 'current',
  NEXT: 'next',
  MIN: 'min',
  AVG: 'avg',
  MAX: 'max',
};

const FEATURE_NAMES = {
  [FEATURE.CURRENT]: 'Current price',
  [FEATURE.NEXT]: 'Next hour price',
  [FEATURE.MIN]: 'Lowest price today',
  [FEATURE.AVG]: 'Average price today',
  [FEATURE.MAX]: 'Highest price today',
};

const DEVICE_NAMES = { electricity: 'Essent electricity', gas: 'Essent gas' };

/**
 * Build the blueprint of one energy.
 * @param {'electricity'|'gas'} energy also the platform id of the device
 */
export function createEnergyPriceDevice(energy) {
  const ids = (gladys) => gladys.externalIds(DEVICE_TYPE, energy);
  // Hour (start of the tariff) of the last trigger fired: only a CHANGE fires.
  let lastTariffStart;

  return {
    key: `${DEVICE_TYPE}-${energy}`,
    energy,
    sceneTriggers: [PRICE_CHANGED_TRIGGER],

    deviceExternalId: (gladys) => ids(gladys).device,

    buildDevice(gladys) {
      const { device, feature } = ids(gladys);
      return {
        name: DEVICE_NAMES[energy],
        external_id: device,
        // Prices change on the hour: a one-minute poll (the finest Gladys
        // offers) keeps the switch accurate, the cache avoids the requests.
        should_poll: true,
        poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
        features: Object.values(FEATURE).map((key) => ({
          name: FEATURE_NAMES[key],
          external_id: feature(key),
          category: DEVICE_FEATURE_CATEGORIES.CURRENCY,
          type: DEVICE_FEATURE_TYPES.CURRENCY.DECIMAL,
          unit: DEVICE_FEATURE_UNITS.EURO,
          min: -10,
          max: 10,
          read_only: true,
          has_feedback: false,
          keep_history: key === FEATURE.CURRENT,
        })),
      };
    },

    async onPoll(gladys, config) {
      const data = await priceCache.get();
      const summary = summarize(data[energy], Date.now(), config.price_basis);
      if (!summary) {
        // E.g. no gas tariff in the answer: nothing to publish.
        logger.debug(`No ${energy} price covers now`);
        return;
      }
      const { feature } = ids(gladys);
      const states = [
        [FEATURE.CURRENT, summary.price],
        [FEATURE.NEXT, summary.next_price],
        [FEATURE.MIN, summary.min],
        [FEATURE.AVG, summary.avg],
        [FEATURE.MAX, summary.max],
      ]
        .filter(([, state]) => state !== null)
        .map(([key, state]) => ({ device_feature_external_id: feature(key), state }));
      await gladys.publishStates(states);

      const previous = lastTariffStart;
      lastTariffStart = summary.valid_from;
      if (previous !== undefined && previous !== summary.valid_from) {
        // A trigger failure must not fail the poll: the states are published.
        await gladys
          .publishSceneEvent(PRICE_CHANGED_TRIGGER, {
            energy,
            level: summary.level,
            price: summary.price,
            next_price: summary.next_price,
            unit: summary.unit,
          })
          .catch((err) => logger.warn(`price_changed not published: ${err.message}`));
      }
    },

    // Manifest action: test the connection to Essent from the Configuration.
    actions:
      energy === 'electricity'
        ? {
            async test_connection(gladys, { config }) {
              const data = await priceCache.get({ force: true });
              const summary = summarize(data.electricity, Date.now(), config.price_basis);
              const price = summary ? `${summary.price} €/${summary.unit}` : '—';
              return {
                en: `Essent reachable: electricity ${price} right now.`,
                fr: `Essent joignable : électricité à ${price} actuellement.`,
                de: `Essent erreichbar: Strom aktuell ${price}.`,
                es: `Essent accesible: electricidad a ${price} ahora.`,
              };
            },
          }
        : {},
  };
}

export const electricity = createEnergyPriceDevice('electricity');
export const gas = createEnergyPriceDevice('gas');
