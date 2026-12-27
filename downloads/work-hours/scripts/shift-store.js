import { MAX_SHIFTS, readShifts } from './hour-math.js';

export const legacyStorageKey = 'taipopo.work-hours.private.v1';
export const storageKey = 'taipopo.work-hours.private.v2';
const emptyState = { version: 2, session: null, shifts: [] };

function parse(raw) {
  try { return JSON.parse(raw); } catch { return null; }
}

export function readSaved() {
  const saved = parse(localStorage.getItem(storageKey));
  if (saved?.version !== 2 || typeof saved.session !== 'string') return emptyState;
  return { ...saved, shifts: readShifts({version: 1, shifts: saved.shifts}) };
}

function save(session, shifts) {
  const state = { version: 2, session, shifts };
  localStorage.setItem(storageKey, JSON.stringify(state));
  return state;
}

function withLock(action) {
  return navigator.locks.request(storageKey, action);
}

function readOrMigrate() {
  if (localStorage.getItem(storageKey) !== null) {
    localStorage.removeItem(legacyStorageKey);
    return readSaved();
  }
  const old = parse(localStorage.getItem(legacyStorageKey));
  if (old?.version !== 1 || !Array.isArray(old.shifts)) return emptyState;
  const migrated = save(crypto.randomUUID(), readShifts(old));
  localStorage.removeItem(legacyStorageKey);
  return migrated;
}

export function openSaved() {
  return withLock(readOrMigrate);
}

export function discardLegacyIfMigrated() {
  return withLock(() => {
    if (localStorage.getItem(storageKey) !== null) localStorage.removeItem(legacyStorageKey);
  });
}

export function enableSaving(localShifts) {
  return withLock(() => {
    const state = readOrMigrate();
    const shifts = state.shifts.concat(localShifts);
    if (shifts.length > MAX_SHIFTS) return { status: 'full' };
    return { status: 'saved', state: save(state.session ?? crypto.randomUUID(), shifts) };
  });
}

function changeSaved(session, update) {
  return withLock(() => {
    const state = readSaved();
    if (state.session !== session) return { status: 'detached' };
    return update(state);
  });
}

export function appendSaved(session, shift) {
  return changeSaved(session, state => {
    if (state.shifts.length >= MAX_SHIFTS) return { status: 'full', state };
    return { status: 'saved', state: save(session, state.shifts.concat(shift)) };
  });
}

export function clearSaved(session) {
  return changeSaved(session, () => ({ status: 'saved', state: save(session, []) }));
}

export function disableSaving(session) {
  // Keep an empty marker so an older tab cannot reintroduce the old format.
  return changeSaved(session, () => {
    const state = save(null, []);
    localStorage.removeItem(legacyStorageKey);
    return { status: 'saved', state };
  });
}
