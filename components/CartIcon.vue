<template>
	<view class="cart-icon" aria-label="购物车">
		<view class="basket"></view>
		<text v-if="count" class="badge">{{ count > 99 ? '99+' : count }}</text>
	</view>
</template>
<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { onPageShow } from '@dcloudio/uni-app'
import { getToken } from '../common/api.js'
import { readCart } from '../common/cart.js'
const props = defineProps({ consumer: Boolean })
const count = ref(0)
function update() {
	const profile = getToken() && uni.getStorageSync('qc_profile')
	count.value = !profile || (props.consumer && profile.audience !== 'consumer') ? 0 :
		readCart(profile).reduce((n, item) => n + item.quantity, 0)
}
onMounted(() => { update(); uni.$on('qc-cart-change', update) })
onPageShow(update)
onBeforeUnmount(() => uni.$off('qc-cart-change', update))
</script>
<style scoped>
.cart-icon { position:relative; width:36rpx; height:31rpx; color:inherit; }
.basket { position:absolute; left:5rpx; top:4rpx; width:30rpx; height:19rpx; border:3rpx solid currentColor; border-top:2rpx solid currentColor; border-radius:2rpx 2rpx 5rpx 5rpx; transform:skew(8deg); }
.basket::before { content:''; position:absolute; left:-10rpx; top:-7rpx; width:9rpx; height:5rpx; border-top:3rpx solid; border-right:3rpx solid; }
.basket::after { content:''; position:absolute; left:1rpx; bottom:-11rpx; width:6rpx; height:6rpx; background:currentColor; border-radius:50%; box-shadow:16rpx 0 currentColor; }
.badge { position:absolute; top:-13rpx; left:25rpx; padding:0 6rpx; border-radius:14rpx; min-width:26rpx; background:var(--danger); color:white; font-size:18rpx; text-align:center; line-height:26rpx; }
</style>
