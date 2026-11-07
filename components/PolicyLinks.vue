<template>
  <view class="policy-links"><text @tap="open('terms')">《用户服务协议》</text><text @tap="open('privacy')">《隐私政策》</text><text @tap="manage">隐私管理与联系</text></view>
</template>
<script>
export default { methods: {
  open(type) { uni.navigateTo({ url: '/pages/legal/document?type=' + type }) },
  manage() { uni.navigateTo({ url: '/pages/legal/privacy' }) }
} }
</script>
<style scoped>
.policy-links { display:flex;flex-wrap:wrap;justify-content:center;gap:16rpx;padding:24rpx 16rpx;color:var(--forest-800);font-size:24rpx;line-height:1.7; }.policy-links text { text-decoration:underline; }
</style>
