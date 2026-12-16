// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the `config_schema` of
// the manifest. This module provides the defaults and normalizes the received
// object, so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

import { PRICE_BASES } from './essent.js';

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // 'total' = price including VAT and taxes, 'excl_vat' = without VAT.
  price_basis: 'total',
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    price_basis: PRICE_BASES.includes(raw.price_basis)
      ? raw.price_basis
      : DEFAULT_CONFIG.price_basis,
  };
}
