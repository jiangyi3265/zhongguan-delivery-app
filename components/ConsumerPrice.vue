<template>
  <view class="consumer-price" :class="{ 'consumer-price--compact': compact }">
    <text class="consumer-price__retail">零售价 ¥{{ formatPrice(product.retailPrice ?? product.price) }} / {{ product.unit }}</text>
    <view class="consumer-price__member"><text class="consumer-price__label">会员价</text><text class="consumer-price__amount">¥{{ formatPrice(product.memberPrice ?? product.price) }}</text><text class="consumer-price__unit"> / {{ product.unit }}</text></view>
    <text v-if="hint" class="consumer-price__hint">注册后下单享会员价</text>
  </view>
</template>
<script>
import { formatPrice } from '../common/session.js'
export default {
  props: { product: { type: Object, required: true }, compact: Boolean, hint: Boolean },
  methods: { formatPrice }
}
</script>
<style scoped>
.consumer-price { min-width:0; margin:12rpx 0; line-height:1.5; }
.consumer-price__retail { display:block; color:var(--muted); font-size:25rpx; overflow-wrap:anywhere; }
.consumer-price__member { display:flex; flex-wrap:wrap; align-items:baseline; column-gap:10rpx; margin-top:5rpx; color:var(--wine-800,var(--forest-800)); }
.consumer-price__label { font-size:25rpx; font-weight:600; }
.consumer-price__amount { font-size:38rpx; font-weight:800; overflow-wrap:anywhere; min-width:0; }
.consumer-price__unit { font-size:23rpx; color:var(--muted); overflow-wrap:anywhere; }
.consumer-price__hint { display:block; margin-top:6rpx; color:var(--muted); font-size:23rpx; }
.consumer-price--compact { margin:0; }
.consumer-price--compact .consumer-price__retail { font-size:22rpx; }
.consumer-price--compact .consumer-price__member { column-gap:8rpx; }
.consumer-price--compact .consumer-price__label { font-size:22rpx; }
.consumer-price--compact .consumer-price__amount { font-size:34rpx; }
.consumer-price--compact .consumer-price__unit { font-size:21rpx; }
</style>
