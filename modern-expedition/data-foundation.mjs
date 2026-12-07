/**
 * FIELDKIT Modern Expedition — non-destructive data compatibility foundation.
 * Pure functions only. Does not access IndexedDB, localStorage or the DOM.
 * Integration into the live app requires separate review and testing.
 */
export const MODERN_SCHEMA_VERSION = 1;
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const clone = value => JSON.parse(JSON.stringify(value));

export function inspectLegacyState(value) {
  const errors = [], warnings = [];
  if (!isObject(value)) return { valid:false, errors:['Application state must be an object'], warnings, counts:null };
  for (const key of ['trips','vehicles','equipment']) {
    if (!Array.isArray(value[key])) errors.push(key + ' must be an array');
  }
  if (errors.length) return {valid:false,errors,warnings,counts:null};
  const seen = new Set();
  for (const trip of value.trips) {
    if (!isObject(trip) || typeof trip.id !== 'string' || !trip.id.trim()) {
      errors.push('Every trip must have a non-empty string ID');
      continue;
    }
    if (seen.has(trip.id)) errors.push('Duplicate trip ID: ' + trip.id);
    seen.add(trip.id);
    if (trip.loadout != null && !Array.isArray(trip.loadout)) errors.push('Invalid loadout for trip: ' + trip.id);
  }
  const inventoryIds = new Set();
  for (const item of value.equipment) {
    if (!isObject(item) || typeof item.id !== 'string' || !item.id.trim()) {
      errors.push('Every equipment item must have a non-empty string ID');
      continue;
    }
    if (inventoryIds.has(item.id)) errors.push('Duplicate equipment ID: ' + item.id);
    inventoryIds.add(item.id);
  }
  for (const trip of value.trips) {
    if (!isObject(trip) || !Array.isArray(trip.loadout)) continue;
    for (const entry of trip.loadout) {
      if (!isObject(entry)) { errors.push('Invalid loadout entry in trip: ' + trip.id); continue; }
      if (entry.source === 'inventory' && typeof entry.key === 'string') {
        const id = entry.key.startsWith('inventory:') ? entry.key.slice('inventory:'.length) : null;
        if (!id || !inventoryIds.has(id)) warnings.push('Unresolved inventory reference in trip: ' + trip.id);
      }
    }
  }
  return {valid:errors.length===0,errors,warnings,counts:{trips:value.trips.length,vehicles:value.vehicles.length,equipment:value.equipment.length}};
}

/**
 * Produce a separate, reversible migration candidate.
 * Never mutates the original state or assumes that old statuses mean "Ready".
 */
export function prepareModernCandidate(legacy) {
  const inspection = inspectLegacyState(legacy);
  if (!inspection.valid) return {ok:false,inspection,candidate:null};
  const candidate = clone(legacy);
  for (const item of candidate.equipment) {
    if (!item.condition) item.condition = 'Not Checked';
  }
  for (const trip of candidate.trips) {
    if (!isObject(trip.lifecycle)) trip.lifecycle = {state:'planning',actualStartAt:null,actualEndAt:null};
    if (!isObject(trip.archive)) trip.archive = {isArchived:false,archivedAt:null};
    if (!Array.isArray(trip.loadout)) trip.loadout = [];
    for (const entry of trip.loadout) {
      if (entry.source === 'inventory' && typeof entry.key === 'string' && entry.key.startsWith('inventory:')) {
        const id = entry.key.slice('inventory:'.length);
        if (candidate.equipment.some(item => item.id === id)) entry.inventoryItemId = id;
      }
    }
  }
  return {ok:true,inspection,candidate:{schemaVersion:MODERN_SCHEMA_VERSION,state:candidate}};
}
