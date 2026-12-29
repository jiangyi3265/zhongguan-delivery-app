<template>
	<view class="page product-page">
		<AppHeader title="商品详情" :back="true" />
        <view v-if="!purchaseEnabled" class="product-content panel" role="status"><text>商品详情与在线购买暂未开放</text><button class="btn btn--outline" @tap="browse">返回商品列表</button></view>
        <template v-else>
		<view v-if="loading" class="product-content panel" role="status">正在更新商品信息…</view>
		<view v-if="error" class="product-content panel" role="alert"><text>{{ error }}</text><button class="btn btn--outline" @tap="load">重新加载</button></view>
		<view v-else-if="!loading && product.id" class="product-visual" role="button" aria-label="点击放大商品图片" @tap="previewOpen = !!photo">
			<ProductThumb :product="product" large />
		</view>
		<view v-if="!error && !loading && product.id" class="product-content">
			<view class="tags"><StatusTag :text="meta.priceLabel" tone="green" /><StatusTag :text="product.stock > 0 ? '现货' : '暂时缺货'" :tone="product.stock > 0 ? 'green' : 'sand'" /></view>
			<text class="product-name">{{ product.name }}</text>
			<ConsumerPrice v-if="product.audience === 'consumer'" :product="product" /><text v-else class="price">¥{{ price }}<text class="price__unit"> / {{ product.unit }}</text></text>
			<text class="product-subtitle">{{ product.subtitle }} · 支持整箱采购</text>
			<view class="tier-row"><view><text class="tier-row__price">¥{{ price }}</text><text>当前身份价</text></view><view><text class="tier-row__price">{{ product.stock }}</text><text>可售库存</text></view><view><text class="tier-row__price">{{ product.sku }}</text><text>商品编码</text></view></view>
			<view v-if="inStock" class="info-row"><text>仓内现货</text><text>确认有货后付款，现场取走商品</text></view>
            <view v-else class="info-row"><text>配送</text><text>按收货地址由运营确认配送时间</text></view>
			<view class="info-row"><text>规格</text><text>{{ product.subtitle || product.sku }}</text></view>
			<view class="info-row"><text>库存</text><text>{{ product.stock > 0 ? product.stock + ' ' + product.unit : '暂时缺货' }}</text></view>
			<view class="section-heading parameters"><text class="section-title">商品信息</text><text class="section-link">数据已同步</text></view>
		</view>
		<view class="fixed-action product-actions"><view class="cart-link" role="button" @tap="openCart"><CartIcon /><text>购物车</text></view>
			<button class="btn btn--outline" :disabled="loading || adding || !!error || !product.id || Number(product.stock) <= 0" @tap="add">加入购物车</button>
			<button class="btn btn--primary" :disabled="loading || !!error || !product.id || product.stock <= 0" @tap="buy">{{ loading ? '正在更新…' : error ? '无法采购' : product.stock > 0 ? '立即采购' : '暂时缺货' }}</button></view>
		<ImagePreview v-if="previewOpen && photo" title="商品图片放大预览" :urls="[photo]" @close="previewOpen = false" />
        </template>
	</view>
</template>

<script>
import { shoppingChoice } from '../../common/fulfillment.js'
import CartIcon from '../../components/CartIcon.vue'
import { addToCart } from '../../common/cart.js'
import AppHeader from '../../components/AppHeader.vue'
import { refreshStoreFeatures, requirePurchasing } from '../../common/store-features.js'
import ConsumerPrice from '../../components/ConsumerPrice.vue'
import ProductThumb from '../../components/ProductThumb.vue'
import ImagePreview from '../../components/ImagePreview.vue'
import { productImage } from '../../common/product-images.js'
import { getApiBaseUrl } from '../../common/api.js'
import StatusTag from '../../components/StatusTag.vue'
import { audiences, formatPrice, getAudienceMeta, getProductPrice, setAudience } from '../../common/session.js'
import { api, productKind, getSessionRevision } from '../../common/api.js'
export default {
	components: { CartIcon, ConsumerPrice, ImagePreview, AppHeader, ProductThumb, StatusTag },
	data() { return { adding: false, previewOpen: false, id: null, product: {}, meta: getAudienceMeta(), loading: false, error: '', generation: 0, pageActive: true, pageRevision: getSessionRevision() } },
	computed: { inStock() { return this.meta.key === 'consumer' && shoppingChoice()?.mode === 'IN_STOCK' }, photo() { return productImage(this.product, getApiBaseUrl()) }, price() { return formatPrice(getProductPrice(this.product)) } },
	onLoad(options) { this.id = options.id },
	onShow() { this.pageActive = true; return this.load() },
	onHide() { this.previewOpen = false; this.leave() },
	onUnload() { this.previewOpen = false; this.leave() },
	methods: {
		openCart() { uni.navigateTo({ url: '/pages/buyer/cart' }) },
        browse() { uni.reLaunch({ url: '/pages/index/index' }) },
		current(generation) { return this.pageActive && generation === this.generation && this.pageRevision === getSessionRevision() },
		leave() { this.pageActive = false; this.generation++; this.loading = false; this.product = {} },
		async load() {
            await refreshStoreFeatures()
            if (!this.purchaseEnabled) { this.product = {}; this.loading = false; return }
			if (!this.id || !this.pageActive || this.loading) return
			if (this.pageRevision !== getSessionRevision()) { this.product = {}; this.error = '账号已变化，请重新进入商品'; return }
			const generation = ++this.generation; this.loading = true; this.error = ''; this.product = {}
			try {
				const product = await api.product(this.id)
				if (!this.current(generation)) return
				if (product.audience) { const audience = setAudience(product.audience); this.meta = audiences[audience] }
				this.product = { ...product, kind: productKind(product) }
			} catch (error) { if (this.current(generation)) { this.product = {}; this.error = error.message }; if (!error.qicaiHandled) throw error }
			finally { if (generation === this.generation) { this.loading = false; if (this.pageActive && this.pageRevision !== getSessionRevision()) { this.product = {}; this.error = '账号已变化，请重新进入商品' } } }
		},
		async add() {
			if (this.adding || this.loading || !this.product.id) return
			const generation = this.generation
			this.adding = true
			try {
				if (!await requirePurchasing() || !this.current(generation)) return
				const profile = await api.profile()
				if (this.current(generation)) addToCart(profile, this.product)
			} catch (error) {
				if (this.current(generation) && !error.qicaiHandled) uni.showToast({ title: error.message, icon: 'none' })
			} finally { this.adding = false }
		},
		async buy() { if (!await requirePurchasing()) return; if (this.current(this.generation) && !this.loading && !this.error && this.product.id && this.product.stock > 0) uni.navigateTo({ url: `/pages/buyer/checkout?id=${this.product.id}` }) }
	}
}
</script>

<style scoped>
.cart-link { display:flex; flex-direction:column; justify-content:center; align-items:center; gap:5rpx; min-width:96rpx; font-size:22rpx; color:var(--forest-800); }
.fixed-action .btn { padding:0 10rpx; }
.product-page { padding-bottom: 150rpx; }
.product-visual { height: 420rpx; background: #fff; overflow: hidden; }
.product-content { padding: 28rpx 30rpx; }
.tags { display: flex; gap: 10rpx; margin-bottom: 18rpx; }
.product-name { display: block; font-size: 38rpx; font-weight: 800; line-height: 1.35; }
.price { display: block; margin-top: 20rpx; }
.product-subtitle { display: block; margin-top: 8rpx; color: var(--muted); font-size: 23rpx; }
.tier-row { display: flex; margin: 30rpx 0 12rpx; padding: 22rpx 0; border-top: 1rpx solid var(--line); border-bottom: 1rpx solid var(--line); }
.tier-row view { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 5rpx; color: var(--muted); font-size: 20rpx; }
.tier-row view:not(:last-child) { border-right: 1rpx solid var(--line); }
.tier-row view:not(:first-child) { padding-left: 20rpx; }
.tier-row__price { color: var(--ink); font-size: 26rpx; font-weight: 750; overflow-wrap: anywhere; word-break: break-all; }
.info-row { display: flex; gap: 36rpx; padding: 22rpx 0; border-bottom: 1rpx solid var(--line); font-size: 25rpx; }
.info-row text:first-child { width: 72rpx; flex: 0 0 auto; color: var(--muted); }
.info-row text:last-child { min-width: 0; overflow-wrap: anywhere; }
.parameters { margin-top: 34rpx; }
.product-actions .btn { width: 100%; }
</style>
