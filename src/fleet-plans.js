import {MODES} from './catalog.js';
import {SHIP_MAP, compatible, createWorkspace, fleetIdentity, slotsForFleet} from './domain.js';

// A v1 slot is either null or an application ID. Catalog availability never
// decides what the player has saved, even if no feed has loaded yet.
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const onlyKeys = (value, keys) => record(value) && Object.keys(value).every(key => keys.includes(key));
const emptyPlans = () => Object.fromEntries(MODES.map(({id}) => [id, createWorkspace(id)]));
const malformed = 'Some saved plans could not be read. The original data is protected. Changes are temporary. Export your plan before leaving.';
const unavailable = 'Browser storage is unavailable. Changes are temporary. Export your plan before leaving.';
export const planConflict = 'Saved plans changed in another tab. Reload to see them before making edits. Export any temporary plans first.';

export function readPlans(read) {
  const workspaces = emptyPlans();
  let raw, saved;
  try { raw = read(); }
  catch { return {workspaces, warning:unavailable}; }
  if (raw === null) return {workspaces, raw};
  try { saved = JSON.parse(raw); }
  catch { return {workspaces, raw, warning:malformed}; }
  // Recover readable slots for display and export. Never overwrite the source
  // document if even one field has an unknown shape.
  let valid = onlyKeys(saved, Object.keys(workspaces));
  for (const {id, fleetTypes} of MODES) {
    if (!record(saved) || !Object.hasOwn(saved, id)) continue;
    const plan = saved[id];
    if (!onlyKeys(plan, ['modeId','fleets']) || plan.modeId !== id || !onlyKeys(plan.fleets, fleetTypes)) {
      valid = false;
    }
    if (!record(plan?.fleets)) continue;
    for (const fleet of fleetTypes) {
      if (!Object.hasOwn(plan.fleets, fleet)) continue;
      const slots = plan.fleets[fleet];
      const target = workspaces[id].fleets[fleet];
      if (!onlyKeys(slots, Object.keys(target))) valid = false;
      if (!record(slots)) continue;
      for (const slot of Object.keys(target)) {
        if (!Object.hasOwn(slots, slot)) continue;
        const value = slots[slot];
        if (value === null || (typeof value === 'string' && /^[\w-]{1,96}$/.test(value))) target[slot] = value;
        else valid = false;
      }
    }
  }
  // No legal mode, slot, fleet or ship key contains a colon. A lost field
  // after parsing means duplicate JSON keys. Protect those bytes too.
  if(valid&&raw.split(':').length!==JSON.stringify(saved).split(':').length)valid=false;
  return {workspaces, raw, warning:valid ? '' : malformed};
}

// Write only an explicitly edited mode. A storage failure still permits
// session-only planning and export. A stale tab cannot apply a stale preview.
export function updatePlan(snapshot, plan, read, write) {
  const {raw, warning} = snapshot;
  const workspaces = {...snapshot.workspaces, [plan.modeId]:plan};
  if (warning === planConflict) return snapshot;
  if (warning) return {...snapshot, workspaces};
  try {
    if (read() !== raw) return {...snapshot, warning:planConflict};
    const next = JSON.stringify({...JSON.parse(raw ?? '{}'), [plan.modeId]:plan});
    write(next);
    return {workspaces, raw:next};
  } catch {
    return {workspaces, raw, warning:unavailable};
  }
}

export function assignmentIssues(plan, ships = SHIP_MAP) {
  const ids = Object.values(plan.fleets).flatMap(slots => Object.values(slots));
  const issues = [];
  for (const [fleet, assignments] of Object.entries(plan.fleets)) {
    for (const {id:slot, kind} of slotsForFleet(fleet)) {
      const id = assignments[slot];
      if (id === null) continue;
      const {ship, label, identityConflict} = fleetIdentity(ships.get(id));
      const duplicate = ids.indexOf(id) !== ids.lastIndexOf(id);
      const incompatible = Boolean(ship && !compatible(ship, kind));
      if (duplicate || label || incompatible) {
        const labels = [duplicate && 'Duplicate', label, incompatible && 'Wrong hull'];
        const blocksSuggestions = duplicate || incompatible;
        issues.push({fleet, slot, id, label:labels.filter(Boolean).join(' · '),
          identityConflict, blocksSuggestions, conflict:blocksSuggestions || Boolean(identityConflict)});
      }
    }
  }
  return issues;
}
