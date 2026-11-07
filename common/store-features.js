import { reactive } from 'vue'
import { api } from './api.js'

export const storeFeatures = reactive({ businessEntryVisible: false, courierEntryVisible: false, loaded: false })
let pending
export function refreshStoreFeatures() {
  if (pending) return pending
  pending = api.storeFeatures().then(value => {
    storeFeatures.businessEntryVisible = value?.businessEntryVisible === true
    storeFeatures.courierEntryVisible = value?.courierEntryVisible === true
    storeFeatures.loaded = true
    return storeFeatures
  }).catch(() => {
    storeFeatures.businessEntryVisible = false
    storeFeatures.courierEntryVisible = false
    storeFeatures.loaded = false
    return storeFeatures
  }).finally(() => { pending = null })
  return pending
}
