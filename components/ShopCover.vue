<template>
  <view class="cover">
    <view class="feast">
      <image class="photographs" src="/static/storefront.jpg" mode="scaleToFill" />
      <view class="shade" />
      <view class="message" aria-label="全程-18℃保冷，规避外卖化冻">
        <view>全程<text class="degrees">-18℃</text>保冷，</view>
        <view>规避外卖化冻</view>
      </view>
    </view>
    <view class="choice">
      <view class="illustration" aria-hidden="true">
        <image class="artwork" src="/static/storefront.jpg" mode="scaleToFill" />
      </view>
      <view class="modes">
        <button class="mode delivery" hover-class="pressed" @tap="choose('DELIVERY')">
          <view class="label">订送至仓<view class="arrow" /></view>
          <view class="caption">到仓后凭码提货</view>
        </button>
        <button class="mode stock" hover-class="pressed" @tap="choose('IN_STOCK')">
          <view class="label">仓内现货<view class="arrow" /></view>
          <view class="caption">付款后现场提货</view>
        </button>
      </view>
      <view class="quick">
        <button @tap="orders">我的订单</button>
        <button v-if="businessEntryVisible" @tap="business">企业采购</button>
        <button @tap="login">{{ courierEntryVisible ? '账号 / 配送员登录' : '账号登录' }}</button>
      </view>
    </view>
  </view>
</template>

<script>
export default {
  methods: {
    choose(mode) { uni.navigateTo({ url: '/pages/catalog/warehouse?mode=' + mode }) },
    orders() { uni.navigateTo({ url: '/pages/buyer/orders' }) },
    business() { uni.navigateTo({ url: '/pages/auth/business' }) },
    login() { uni.navigateTo({ url: '/pages/auth/identity' }) }
  }
}
</script>

<style scoped>
.cover { height:100vh;display:flex;flex-direction:column;overflow:hidden;background:#f6f1e4;color:#23372e; }
.feast { flex:1;position:relative;overflow:hidden;max-height:104.5vw;min-height:30vh;background:#17231f; }
.photographs { position:absolute;top:0;left:0;width:100%;height:216.53vw;max-height:207%; }
.shade { position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,15,15,.22),transparent 34%,rgba(5,17,14,.08) 51%,rgba(5,20,17,.82) 100%); }
.message { position:absolute;bottom:36rpx;left:42rpx;color:#fffdf5;font-size:49rpx;font-weight:750;letter-spacing:3rpx;line-height:1.23;text-shadow:0 2rpx 12rpx rgba(3,14,12,.48); }
.degrees { color:#ffe0a3;font-size:74rpx;line-height:1.15;font-weight:850;letter-spacing:-2rpx;margin:0 9rpx; }
.choice { flex:none;display:flex;flex-direction:column;background:linear-gradient(#a6b69d,#e3e3cc 72%,#f6f1e4);padding-bottom:env(safe-area-inset-bottom); }
.illustration { position:relative;height:30vh;max-height:65vw;overflow:hidden; }
.artwork { position:absolute;top:-162%;left:0;width:100%;height:335%; }
.illustration::after { content:"";position:absolute;left:0;right:0;bottom:0;height:6%;background:linear-gradient(transparent,#dedfc8); }
.modes { display:flex;gap:26rpx;padding:6rpx 36rpx 0;background:linear-gradient(#dedfc8,transparent); }
.mode { flex:1;min-width:0;margin:0;padding:22rpx 4rpx 21rpx;color:#fff9e9;border-radius:24rpx;line-height:1.35; }
.delivery { background:#274d40;box-shadow:0 9rpx 18rpx rgba(25,64,46,.14); }
.stock { background:#812e40;box-shadow:0 9rpx 18rpx rgba(99,32,48,.14); }
.pressed { opacity:.88;transform:translateY(2rpx); }
.label { display:flex;align-items:center;justify-content:center;font-size:38rpx;font-weight:750;letter-spacing:3rpx; }
.arrow { width:13rpx;height:13rpx;transform:rotate(45deg);margin-left:14rpx;border-top:3rpx solid currentColor;border-right:3rpx solid currentColor; }
.caption { margin-top:6rpx;font-size:23rpx;letter-spacing:1rpx;color:#fff2db; }
.quick { display:flex;align-items:center;justify-content:center;min-height:98rpx; }
.quick button { background:transparent;font-size:24rpx;padding:12rpx 24rpx;line-height:1.6;color:#465545;margin:0; }
.quick button + button { position:relative; }
.quick button + button::before { content:"";position:absolute;left:0;top:35%;height:30%;width:1px;background:#a2ab93; }
button::after { border:none; }
@media (max-height: 610px) {
  .mode { padding:14rpx 0; }
  .quick { min-height:72rpx; }
  .message { font-size:43rpx;bottom:24rpx; }
  .degrees { font-size:62rpx; }
}
</style>
