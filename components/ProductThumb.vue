<template>
	<view class="thumb" :class="{ 'thumb--large': large }">
		<image v-if="source && !failed" :key="source" class="thumb__image" :src="source" :alt="description" mode="aspectFit" @error="failed = true" />
		<text v-else class="thumb__empty">暂无商品图</text>
	</view>
</template>

<script>
import { productImage } from '../common/product-images.js'
import { getApiBaseUrl } from '../common/api.js'

export default {
	name: 'ProductThumb',
	// Remove the native custom-component wrapper so 100% dimensions use the photo container.
	options: { virtualHost: true },
	props: { product: { type: Object, default: () => ({}) }, large: { type: Boolean, default: false } },
	data: () => ({ failed: false }),
	computed: {
		source() { return productImage(this.product, getApiBaseUrl()) },
		description() { return this.product.name || this.product.productName || '商品图片' }
	},
	watch: { source() { this.failed = false } }
}
</script>

<style scoped>
.thumb { display: flex; align-items: center; justify-content: center; width: 112rpx; height: 112rpx; flex: 0 0 auto; border: 1rpx solid var(--line); border-radius: 14rpx; background: #fff; overflow: hidden; }
.thumb__image { display: block; width: 100%; height: 100%; }
.thumb__empty { padding: 8rpx; color: var(--muted); font-size: 20rpx; text-align: center; }
.thumb--large { width: 100%; height: 100%; border: 0; border-radius: inherit; }
</style>
