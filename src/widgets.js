// -----------------------------------------------------------------------------
// Dashboard widgets (SDK v0.14+, Gladys 5.1+).
//
// `essent_prices` shows one energy (a per-instance setting): the live current
// price, a status list (level, next hour, cheapest moment), the curve of the
// coming hours and a refresh button. Content is declarative: no HTML.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { ENERGIES, cheapestTariff, priceCache, summarize, upcomingTariffs } from './essent.js';
import { FEATURE } from './devices/energyPrice.js';

const logger = createLogger({ name: 'widgets' });

export const ESSENT_PRICES_WIDGET = 'essent_prices';
const ACTIONS = { REFRESH: 'refresh' };

const LEVEL_STATUS = {
  low: {
    value: { en: 'Low', fr: 'Bas', de: 'Niedrig', es: 'Bajo' },
    color: WIDGET_COLORS.SUCCESS,
  },
  medium: {
    value: { en: 'Medium', fr: 'Moyen', de: 'Mittel', es: 'Medio' },
    color: WIDGET_COLORS.WARNING,
  },
  high: {
    value: { en: 'High', fr: 'Élevé', de: 'Hoch', es: 'Alto' },
    color: WIDGET_COLORS.DANGER,
  },
};

const TITLES = {
  electricity: { en: 'Electricity', fr: 'Électricité', de: 'Strom', es: 'Electricidad' },
  gas: { en: 'Gas', fr: 'Gaz', de: 'Gas', es: 'Gas' },
};

// Built once: each Intl.DateTimeFormat holds native ICU memory the garbage
// collector does not see, so one per widget render would grow the container.
const HOUR_FORMAT = new Intl.DateTimeFormat('nl-NL', {
  timeZone: 'Europe/Amsterdam',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const hourLabel = (ms) => HOUR_FORMAT.format(new Date(ms));

export const WIDGETS = {
  [ESSENT_PRICES_WIDGET]: {
    async get(gladys, { settings, config }) {
      const energy = ENERGIES.includes(settings?.energy) ? settings.energy : 'electricity';
      logger.debug(`onWidgetGet <- ${ESSENT_PRICES_WIDGET} (${energy})`);
      const data = await priceCache.get();
      const now = Date.now();
      const summary = summarize(data[energy], now, config.price_basis);
      if (!summary) {
        throw new Error(`No ${energy} price available`);
      }
      const cheapest = cheapestTariff(data[energy], now, config.price_basis, 24);
      const level = LEVEL_STATUS[summary.level];
      const items = [
        {
          label: {
            en: 'Level today',
            fr: 'Niveau du jour',
            de: 'Tagesniveau',
            es: 'Nivel del día',
          },
          ...level,
        },
      ];
      if (summary.next_price !== null) {
        items.push({
          label: {
            en: 'Next hour',
            fr: 'Heure suivante',
            de: 'Nächste Stunde',
            es: 'Próxima hora',
          },
          value: `${summary.next_price} €/${summary.unit}`,
          color: WIDGET_COLORS.NEUTRAL,
        });
      }
      if (cheapest) {
        items.push({
          label: {
            en: 'Cheapest (24 h)',
            fr: 'Moins cher (24 h)',
            de: 'Günstigste (24 h)',
            es: 'Más barata (24 h)',
          },
          value: `${hourLabel(cheapest.start)} · ${cheapest.price} €/${summary.unit}`,
          color: WIDGET_COLORS.SUCCESS,
        });
      }
      const points = upcomingTariffs(data[energy], now, config.price_basis, 48).map((t) => ({
        t: new Date(t.start).toISOString(),
        v: t.price,
      }));
      return {
        // Tariffs change on the hour: reload at least every 5 minutes.
        ttl_seconds: 300,
        components: [
          {
            type: 'value',
            label: TITLES[energy],
            icon: energy === 'gas' ? 'flame' : 'zap',
            device_feature: gladys.externalIds('price', energy).feature(FEATURE.CURRENT),
          },
          { type: 'status', items },
          {
            type: 'chart',
            chart_type: 'stepline',
            series: [{ name: TITLES[energy], points }],
            unit: `€/${summary.unit}`,
            now_marker: true,
          },
          {
            type: 'button',
            label: {
              en: 'Refresh prices',
              fr: 'Actualiser les prix',
              de: 'Preise aktualisieren',
              es: 'Actualizar precios',
            },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH, params: {} },
          },
        ],
      };
    },

    async action(gladys, { actionKey }) {
      logger.info(`onWidgetAction <- ${ESSENT_PRICES_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await priceCache.get({ force: true });
        return {
          en: 'Prices refreshed.',
          fr: 'Prix actualisés.',
          de: 'Preise aktualisiert.',
          es: 'Precios actualizados.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Freshness nudge: ask the core to re-pull every widget now. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
