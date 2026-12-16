// -----------------------------------------------------------------------------
// Device registry. Each device blueprint exposes:
//   - key, energy
//   - deviceExternalId(gladys)    : the device external_id (for dispatch)
//   - buildDevice(gladys, config) : the discovery payload. Every feature carries
//     `name`, `min`, `max`, `read_only` and `has_feedback`
//   - onPoll(gladys, config)      : periodic read
//   - actions                     : manifest action handlers, by action key
//   - sceneTriggers               : keys of the manifest `scene_triggers` fired
// -----------------------------------------------------------------------------

import { electricity, gas } from './energyPrice.js';

export const DEVICE_BLUEPRINTS = [electricity, gas];

// Every scene trigger key the devices fire (each one must be declared in the
// manifest `scene_triggers`, or the core answers 404: see the tests).
export const SCENE_TRIGGER_KEYS = [...new Set(DEVICE_BLUEPRINTS.flatMap((bp) => bp.sceneTriggers))];

export function buildDiscoveredDevices(gladys, config) {
  return DEVICE_BLUEPRINTS.map((bp) => bp.buildDevice(gladys, config));
}

/** Find the blueprint owning a device, from its external_id. */
export function findBlueprintByDevice(gladys, device) {
  return DEVICE_BLUEPRINTS.find((bp) => bp.deviceExternalId(gladys) === device.external_id);
}

/** Poll one device. Resolves `false` when the device is unknown. */
export async function pollDevice(gladys, device, config) {
  const blueprint = findBlueprintByDevice(gladys, device);
  if (!blueprint) {
    return false;
  }
  await blueprint.onPoll(gladys, config);
  return true;
}
