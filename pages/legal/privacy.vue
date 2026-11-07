<template>
  <view class="page"><AppHeader title="隐私管理与联系" :back="true" /><view class="privacy-manage"><text class="title">咨询、售后与个人信息申请</text><text selectable class="email">529600491@qq.com</text><text class="copy">如需查询、更正、删除个人信息或注销账号，请联系上述邮箱，说明申请事项及相关账号或订单编号。不要提供密码、验证码或支付密码。</text><PolicyLinks /><text class="copy">撤回本设备授权将退出当前账号、清除本地个人资料缓存，并暂停需要个人信息的功能。仍可浏览商品。服务器上的历史订单、依法需保留的记录不会被直接删除；账号注销与删除申请请联系邮箱。</text><button class="btn btn--outline" :disabled="busy || !privacyGranted" @tap="withdraw">{{ busy ? '正在撤回…' : privacyGranted ? '撤回同意并退出登录' : '本设备尚未同意' }}</button></view></view>
</template>
<script>
import AppHeader from '../../components/AppHeader.vue'
import { api, getToken, clearToken } from '../../common/api.js'
import { clearPrivacyConsent } from '../../common/privacy.js'
export default { components: { AppHeader }, data: () => ({ busy: false }), methods: {
  async withdraw() {
    if (this.busy) return
    this.busy = true
    try {
      for (const role of ['customer', 'courier']) { if (getToken(role)) await api.logout(role); clearToken(role) }
      for (const key of ['qc_profile', 'qc_courier_profile']) uni.removeStorageSync(key)
      for (const key of uni.getStorageInfoSync().keys) {
        if (!key.startsWith('qc_pending_order_') && !key.startsWith('qc_checkout_submission_')) continue
        const pending = uni.getStorageSync(key)
        if (pending?.idempotencyKey) uni.setStorageSync(key, { idempotencyKey: pending.idempotencyKey, uncertain: true, reconfirm: true })
        else uni.removeStorageSync(key)
      }
      clearPrivacyConsent()
      uni.reLaunch({ url: '/pages/index/index' })
    } finally { this.busy = false }
  }
} }
</script>
<style scoped>
.privacy-manage { padding:32rpx; }.title { display:block;font-size:32rpx;font-weight:750; }.email { display:block;margin:24rpx 0;color:var(--forest-800);font-size:30rpx; }.copy { display:block;line-height:1.8;margin:28rpx 0;color:var(--muted);font-size:27rpx; }
</style>
