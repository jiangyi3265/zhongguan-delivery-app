<template>
	<view class="page catalog-detail">
		<AppHeader title="商品详情" :back="true" />
        <view v-if="!purchaseEnabled" class="catalog-message" role="status"><text>商品详情与在线购买暂未开放</text><button class="btn btn--outline" @tap="browse">返回商品列表</button></view>
        <template v-else>
		<view v-if="loading" class="catalog-message" role="status">正在加载商品…</view>
		<view v-else-if="error" class="catalog-message" role="alert"><text>{{ error }}</text><button class="btn btn--outline" @tap="load">重新加载</button><button class="btn btn--outline" @tap="browse">返回商品目录</button></view>
		<view v-else-if="product.id" class="catalog-detail__body">
			<view class="catalog-detail__visual" role="button" aria-label="点击放大商品图片" @tap="previewOpen = !!photo"><ProductThumb :product="product" large /></view>
			<text class="catalog-detail__name">{{ product.name }}</text><text class="catalog-detail__subtitle">{{ product.subtitle }}</text>
			<ConsumerPrice :product="product" hint />
			<view class="catalog-info"><text>商品编码</text><text class="catalog-sku">{{ product.sku }}</text></view>
			<view class="catalog-info"><text>分类</text><text>{{ product.category }}</text></view>
			<view class="catalog-info"><text>单位</text><text>{{ product.unit }}</text></view>
			<view class="catalog-info"><text>可售库存</text><text>{{ product.stock }} {{ product.unit }}</text></view>
			<view class="catalog-note">{{ switchingBusiness ? '当前为企业账号。加入购物车或立即购买将切换为个人身份，按会员价下单。' : '可先加入购物车，选好后一起付款。微信小程序会建立个人身份，按会员价结算。' }}</view>
			<view v-if="authMessage" class="catalog-note" role="alert">{{ authMessage }}<button class="btn btn--outline" @tap="existingLogin">已有个人账号登录</button></view>
		</view>
		<PrivacyGate v-if="consentRequested && !privacyGranted" @accepted="resumeAction" />
		<view v-if="!consentRequested || privacyGranted" class="fixed-action"><view class="cart-link" role="button" @tap="openCart"><CartIcon consumer /><text>购物车</text></view>
			<button class="btn btn--outline" :disabled="loading || buying || !!error || !product.id || Number(product.stock) <= 0" @tap="add">加入购物车</button>
			<button class="btn btn--primary" :disabled="loading || buying || !!error || !product.id || Number(product.stock) <= 0" @tap="continuePurchase">{{ buying ? '正在进入…' : Number(product.stock) <= 0 ? '暂时售罄' : '立即购买' }}</button></view>
		<ImagePreview v-if="previewOpen && photo" title="商品图片放大预览" :urls="[photo]" @close="previewOpen = false" />
        </template>
	</view>
</template>

<script>
import CartIcon from '../../components/CartIcon.vue'
import { addToCart } from '../../common/cart.js'
import AppHeader from '../../components/AppHeader.vue'
import { refreshStoreFeatures, requirePurchasing } from '../../common/store-features.js'
import ConsumerPrice from '../../components/ConsumerPrice.vue'
import ProductThumb from '../../components/ProductThumb.vue'
import ImagePreview from '../../components/ImagePreview.vue'
import { productImage } from '../../common/product-images.js'
import { getApiBaseUrl } from '../../common/api.js'
import { api, getToken, productKind } from '../../common/api.js'
import { formatPrice } from '../../common/session.js'
import { ensureWechatSession } from '../../common/wechat-session.js'
export default {
	components: { CartIcon, ConsumerPrice, ImagePreview, AppHeader, ProductThumb },
	data: () => ({ action: "", previewOpen: false, consentRequested: false, id: '', product: {}, error: '', loading: false, generation: 0, buying: false, authMessage: '', switchingBusiness: false }),
	computed: { photo() { return productImage(this.product, getApiBaseUrl()) } },
	onLoad(options) { this.id = options.id },
	onShow() { this.switchingBusiness = Boolean(getToken() && uni.getStorageSync('qc_profile')?.audience === 'business'); return this.load() },
	onHide() { this.previewOpen = false; this.generation++; this.loading = false; this.buying = false },
	onUnload() { this.previewOpen = false; this.generation++; this.loading = false; this.buying = false },
	methods: {
		openCart() { uni.navigateTo({ url: '/pages/buyer/cart?retail=1' }) },
		productKind, formatPrice,
		async load() {
            await refreshStoreFeatures()
            if (!this.purchaseEnabled) { this.product = {}; this.loading = false; return }
			const generation = ++this.generation; this.loading = true; this.error = ''; this.product = {}
			try { const product = await api.catalogProduct(this.id); if (generation === this.generation) this.product = product }
			catch (error) { if (generation !== this.generation) return; this.error = error.message; if (!error.qicaiHandled) throw error }
			finally { if (generation === this.generation) this.loading = false }
		},
		browse() { uni.reLaunch({ url: '/pages/index/index' }) },
		existingLogin() { uni.navigateTo({ url: `/pages/auth/login?audience=consumer&productId=${this.product.id}` + (this.action === "add" ? "&returnTo=product" : "") }) },
		add() { this.action = 'add'; return this.resumeAction() },
		continuePurchase() { this.action = 'buy'; return this.resumeAction() },
		async resumeAction() {
            if (!await requirePurchasing()) return
			if (!this.privacyGranted) { this.consentRequested = true; return }
			if (this.loading || this.buying || this.error || !this.product.id || Number(this.product.stock) <= 0) return
			const generation = this.generation; this.buying = true; this.authMessage = ''
			try {
				const profile = await ensureWechatSession({ audience: 'consumer', owner: this, isCurrent: () => generation === this.generation })
				if (generation !== this.generation) return
				if (this.action === 'add') return addToCart(profile, this.product)
				uni.navigateTo({ url: `/pages/buyer/checkout?id=${this.product.id}` })
			} catch (error) { if (generation === this.generation && error.code !== 'STALE_LOGIN') this.authMessage = error.message }
			finally { if (generation === this.generation) this.buying = false }
		}
	}
}
</script>

<style scoped>
.cart-link { display:flex; flex-direction:column; justify-content:center; align-items:center; gap:5rpx; min-width:96rpx; font-size:22rpx; color:var(--forest-800); }
.fixed-action .btn { padding:0 10rpx; }
.catalog-detail__price { display: block; color: var(--forest-800); font-size: 36rpx; font-weight: 800; }.catalog-note button { margin-top: 20rpx; }
.catalog-detail__body { padding: 20rpx 32rpx 36rpx; }.catalog-detail__visual { display: flex; align-items: center; justify-content: center; height: 400rpx; margin-bottom: 28rpx; border-radius: 20rpx; background: #fff; overflow: hidden; }.catalog-detail__name { display: block; font-size: 38rpx; font-weight: 750; line-height: 1.4; }.catalog-detail__subtitle { display: block; margin: 16rpx 0 28rpx; color: var(--muted); font-size: 26rpx; }.catalog-info { display: flex; justify-content: space-between; gap: 24rpx; padding: 24rpx 0; border-bottom: 1rpx solid var(--line); font-size: 26rpx; }.catalog-sku { overflow-wrap: anywhere; text-align: right; }.catalog-note { margin-top: 28rpx; padding: 24rpx; border-radius: 14rpx; color: var(--muted); background: var(--sand-100); font-size: 24rpx; line-height: 1.6; }.catalog-message { padding: 48rpx 32rpx; text-align: center; line-height: 1.6; }.catalog-message button { margin-top: 24rpx; }
</style>
