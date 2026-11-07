<template>
  <view>
    <view v-if="!privacyGranted" class="privacy-gate panel">
      <text class="privacy-title">使用前请阅读并选择</text>
      <text class="privacy-copy">浏览商品无需登录。继续后，我们仅为登录、订单与配送处理必要信息：登录身份、你填写的姓名、联系电话、收货地址及订单；选择地图地点或上传凭证时，另行请求相应授权。详情与联系方式见下方协议。</text>
      <PolicyLinks />
      <checkbox-group @change="checked = $event.detail.value.includes('agree')"><label class="privacy-check"><checkbox value="agree" :checked="checked" color="#46573b" /><text>我已阅读并同意《用户服务协议》和《隐私政策》</text></label></checkbox-group>
      <button class="btn btn--primary" :disabled="!checked" @tap="accept">同意并继续</button>
      <button class="btn btn--outline" @tap="decline">暂不同意，继续浏览商品</button>
    </view>
    <template v-else><PolicyLinks /><slot /></template>
  </view>
</template>
<script>
import { acceptPrivacyConsent, hasPrivacyConsent } from '../common/privacy.js'
export default {
  emits: ['accepted'], data: () => ({ checked: false }),
  mounted() { hasPrivacyConsent() },
  methods: {
    accept() { if (!this.checked) return; acceptPrivacyConsent(); this.$emit('accepted') },
    decline() { this.checked = false; uni.reLaunch({ url: '/pages/index/index' }) }
  }
}
</script>
<style scoped>
.privacy-gate { margin:28rpx;padding:28rpx; }.privacy-title { display:block;font-size:32rpx;font-weight:750; }.privacy-copy { display:block;margin-top:20rpx;font-size:25rpx;line-height:1.8;color:var(--muted); }.privacy-check { display:flex;align-items:flex-start;gap:12rpx;font-size:25rpx;line-height:1.7; }.privacy-gate button { margin-top:24rpx;font-size:26rpx; }
</style>
