import { reactive } from 'vue'

export const PRIVACY_VERSION = '2026-10-27.1'
const KEY = 'qc_privacy_consent'
export const privacyState = reactive({ accepted: false })
export function hasPrivacyConsent() {
  const value = uni.getStorageSync(KEY)
  privacyState.accepted = value?.version === PRIVACY_VERSION && value?.accepted === true
  return privacyState.accepted
}
export function acceptPrivacyConsent() {
  uni.setStorageSync(KEY, { version: PRIVACY_VERSION, accepted: true, acceptedAt: Date.now() })
  privacyState.accepted = true
}
export function clearPrivacyConsent() {
  uni.removeStorageSync(KEY)
  privacyState.accepted = false
}
export function requirePrivacyConsent() {
  if (hasPrivacyConsent()) return
  const error = new Error('请先阅读并主动同意用户服务协议和隐私政策')
  error.qicaiHandled = true
  uni.showToast({ title: error.message, icon: 'none' })
  throw error
}
export function privacyHeaders() {
  return hasPrivacyConsent() ? { 'X-Qicai-Privacy-Accepted': '1', 'X-Qicai-Privacy-Version': PRIVACY_VERSION } : {}
}
export function collectsInformation(path, method) {
  return ['POST', 'PUT'].includes(method) && (/^\/auth\//.test(path) || ['/courier/login', '/profile', '/orders', '/orders/in-stock', '/upload', '/payments/wechat/identity'].includes(path) || /^\/orders\/\d+\/(receipt|location|arrival-subscription)$/.test(path) || /^\/courier\/tasks\/\d+\/(status|resume)$/.test(path))
}
export async function requireNativePrivacy() {
  requirePrivacyConsent()
  // #ifdef MP-WEIXIN
  if (typeof wx !== 'undefined' && wx.requirePrivacyAuthorize) {
    await new Promise((resolve, reject) => wx.requirePrivacyAuthorize({ success: resolve, fail() {
      const error = new Error('尚未同意微信隐私授权，可继续浏览商品'); error.qicaiHandled = true; reject(error)
    } }))
  }
  // #endif
}
