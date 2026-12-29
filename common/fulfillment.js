// One visit, including sign-in and tab changes. Never persist GPS coordinates or
// silently reuse a previous cold start's pickup location.
let current = null

export function shoppingChoice() {
  return current
}

export function chooseWarehouse(mode, point) {
  if (!['DELIVERY', 'IN_STOCK'].includes(mode) || !Number.isSafeInteger(point?.id) || point.id < 1 ||
    !Number.isSafeInteger(point.version) || point.version < 0) return false
  current = { mode, id: point.id, version: point.version, name: point.name }
  return true
}

export function matchesWarehouse(point, choice) {
  return Boolean(point && choice && point.id === choice.id && point.version === choice.version)
}
