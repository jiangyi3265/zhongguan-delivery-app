import { reactive } from 'vue'
import { api } from './api.js'

export const storeFeatures = reactive({ purchaseEnabled: false, businessEntryVisible: false, courierEntryVisible: false, loaded: false })
let pending
export function refreshStoreFeatures() {
  if (pending) return pending
  pending = api.storeFeatures().then(value => {
    storeFeatures.purchaseEnabled = value?.purchaseEnabled === true
    storeFeatures.businessEntryVisible = value?.businessEntryVisible === true
    storeFeatures.courierEntryVisible = value?.courierEntryVisible === true
    storeFeatures.loaded = true
    return storeFeatures
  }).catch(() => {
    storeFeatures.purchaseEnabled = false
    storeFeatures.businessEntryVisible = false
    storeFeatures.courierEntryVisible = false
    storeFeatures.loaded = false
    return storeFeatures
  }).finally(() => { pending = null })
  return pending
}

export async function requirePurchasing() {
  await refreshStoreFeatures()
  if (storeFeatures.purchaseEnabled) return true
  uni.showToast({ title: '商品详情与在线购买暂未开放', icon: 'none' })
  return false
}
