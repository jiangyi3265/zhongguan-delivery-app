<template>
  <view v-if="order.fulfillmentMode !== 'IN_STOCK' && order.pickupCode" class="pickup-code" :class="{ 'pickup-code--compact': compact, 'pickup-code--invalid': !order.pickupCodeValid }">
    <view class="pickup-code__heading"><text>提货码</text><text v-if="!order.pickupCodeValid" class="pickup-code__state">已失效</text></view>
    <text class="pickup-code__number" :selectable="true">{{ order.pickupCode }}</text>
    <text v-if="order.pickupCodeValid" class="pickup-code__hint">{{ compact ? '到前置仓提货时，请出示此码' : '请向前置仓工作人员出示，核对订单后提货。是否可提货以前置仓实际到货为准。' }}</text>
    <text v-else class="pickup-code__hint">订单已取消或正在退款，此码不可用于提货</text>
  </view>
</template>

<script>
export default { props: { order: { type: Object, required: true }, compact: Boolean } }
</script>

<style scoped>
.pickup-code { padding: 26rpx 0; margin-bottom: 20rpx; border-bottom: 1rpx solid var(--line); color: var(--forest-800); }
.pickup-code__heading { display: flex; align-items: center; gap: 16rpx; font-size: 25rpx; font-weight: 700; }
.pickup-code__state { font-size: 22rpx; font-weight: 400; }
.pickup-code__number { display: block; margin: 8rpx 0 10rpx; font-size: 66rpx; line-height: 1.25; letter-spacing: 8rpx; font-weight: 800; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.pickup-code__hint { display: block; font-size: 23rpx; line-height: 1.6; color: var(--muted); }
.pickup-code--compact { margin-bottom: 0; padding: 20rpx 0; }
.pickup-code--compact .pickup-code__number { font-size: 44rpx; letter-spacing: 6rpx; }
.pickup-code--invalid { color: var(--muted); }
</style>
