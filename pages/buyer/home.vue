<template>
	<view class="page page--canvas buyer-home">
		<AppHeader title="" />
		<view class="home-head">
			<view><text class="home-head__eyebrow">{{ meta.short }} · {{ meta.priceLabel }}</text><text class="home-head__title">{{ displayName }}</text></view>
			<view class="avatar">{{ displayName.slice(0, 1) }}</view>
		</view>
		<view v-if="profile.status && profile.status !== 'ACTIVE'" class="home-review panel"><text>企业资料{{ statusText(profile.status) }}，通过后可查看采购价格并下单。</text><button class="btn btn--outline" @tap="openProfile">查看或编辑资料</button></view>
		<view v-if="error" class="home-review panel" role="alert">{{ error }}<button class="btn btn--outline" @tap="load">重试</button></view>

		<view class="summary">
			<view v-for="item in summary" :key="item.label" class="summary__item"><text class="summary__value">{{ item.value }}</text><text class="summary__label">{{ item.label }}</text></view>
		</view>

  <BrandShelf v-if="profile.audience === 'business'" :brands="brands" :categories="categories" :brand-id="brandId" :products="products" :keyword="keyword" :category="category" :loading="loading" :error="error" :total="total" :page-num="pageNum" :page-size="pageSize" :price-label="audience === 'business' ? '采购价' : '会员价'" @keyword="keyword = $event" @search="search" @brand="selectBrand" @category="selectCategory" @page="changePage" @open="openProduct" @reset="reset" @retry="load" />
		<BuyerTabbar active="home" />
	</view>
</template>

<script>
import AppHeader from '../../components/AppHeader.vue'
import BuyerTabbar from '../../components/BuyerTabbar.vue'
import BrandShelf from '../../components/BrandShelf.vue'
import { audiences, getAudience, getAudienceMeta, getProductPrice, setAudience } from '../../common/session.js'
import { api, productKind, statusText, getToken, getSessionRevision } from '../../common/api.js'
export default {
	components: { AppHeader, BuyerTabbar, BrandShelf },
	data() { return { focusCategory: false, audience: getAudience(), meta: getAudienceMeta(), products: [], profile: {}, keyword: '', category: '', brands: [], brandId: null, loading: false, generation: 0, error: '', pageNum: 1, pageSize: 20, total: 0, categories: [], summary: [ { value: 0, label: '待收货' }, { value: 0, label: '配送中' }, { value: 0, label: '全部订单' }, { value: 0, label: '优惠券' } ] } },
	computed: { displayName() { return this.profile.companyName || this.profile.contactName || '中关数字产业用户' } },
	onLoad(options = {}) { this.focusCategory = options.focus === 'category' },
	onShow() { this.generation++; this.products = []; this.profile = {}; this.summary = this.summary.map(item => ({ ...item, value: 0 })); if (!getToken()) { uni.reLaunch({ url: '/pages/index/index' }); return }; return this.load() },
	onHide() { this.generation++; this.loading = false },
	onUnload() { this.generation++; this.loading = false },
	methods: {
		statusText,
		openProfile() { uni.redirectTo({ url: '/pages/buyer/profile' }) },
		price(product) { return getProductPrice(product) },
		openProduct(product) { uni.navigateTo({ url: `/pages/buyer/product?id=${product.id}` }) },
		syncKeyword(event) { if (typeof event?.detail?.value === 'string') this.keyword = event.detail.value },
		confirmSearch(event) { this.syncKeyword(event); return this.search() },
		search(value = this.keyword) { this.keyword = value; this.pageNum = 1; return this.load() },
  selectBrand(value) { this.brandId = value; this.category = ''; this.pageNum = 1; return this.load() },
  reset() { this.keyword = ''; this.category = ''; this.brandId = null; this.pageNum = 1; return this.load() },
		changePage(step) { if (this.loading) return; this.pageNum = Math.max(1, Math.min(Math.ceil(this.total / this.pageSize), this.pageNum + step)); return this.load() },
		selectCategory(category) { this.category = category; this.pageNum = 1; return this.load() },
		async load() {
			const generation = ++this.generation; const revision = getSessionRevision()
			const query = { keyword: this.keyword.trim(), category: this.category, brandId: this.brandId, pageNum: this.pageNum, pageSize: this.pageSize }
			this.loading = true; this.error = ''; this.products = []
			try {
				const profile = await api.profile()
				if (generation !== this.generation || revision !== getSessionRevision()) return
				this.audience = setAudience(profile.audience); this.meta = audiences[this.audience]; this.profile = profile; uni.setStorageSync('qc_profile', profile)
				// Old links can still open the buyer dashboard with a personal session.
				if (profile.audience === 'consumer') {
					uni.reLaunch({ url: '/pages/index/index?retail=1' + (this.focusCategory ? '&focus=category' : '') })
					return
				}
				if (profile.status !== 'ACTIVE') { this.products = []; this.total = 0; return }
    const brands = await api.catalogBrands(); if (generation !== this.generation || revision !== getSessionRevision()) return
    this.brands = brands
    if (query.brandId && !brands.some(b => b.id === query.brandId)) { query.brandId = null; this.brandId = null; query.pageNum = 1 }
    const categories = await api.catalogCategories({ brandId: query.brandId }); if (generation !== this.generation || revision !== getSessionRevision()) return
    this.categories = categories
    if (query.category && !categories.includes(query.category)) { query.category = ''; this.category = ''; query.pageNum = 1 }
				let [products, orders, coupons, incoming, assigned, pickedUp] = await Promise.all([
					api.products(query),
					api.orders({ pageSize: 1 }), api.coupons(), api.orders({ status: 'IN_DELIVERY', pageSize: 1 }),
					api.orders({ status: 'ASSIGNED', pageSize: 1 }), api.orders({ status: 'PICKED_UP', pageSize: 1 })
				])
				if (generation !== this.generation || revision !== getSessionRevision()) return
				while (query.pageNum > Math.max(1, Math.ceil(products.total / query.pageSize))) {
					query.pageNum = Math.max(1, Math.ceil(products.total / query.pageSize))
					products = await api.products(query)
					if (generation !== this.generation || revision !== getSessionRevision()) return
				}
				this.audience = setAudience(profile.audience)
				this.meta = audiences[this.audience]
				this.profile = profile
				this.products = products.rows.map(item => ({ ...item, kind: productKind(item) })); this.total = products.total; this.pageNum = products.pageNum
				this.summary = [
					{ value: incoming.total || 0, label: '待收货' },
					{ value: Number(incoming.total || 0) + Number(assigned.total || 0) + Number(pickedUp.total || 0), label: '配送中' },
					{ value: orders.total || 0, label: '全部订单' },
					{ value: coupons.filter(item => item.claimStatus === 'AVAILABLE').length, label: '优惠券' }
				]
			} catch (error) { if (generation === this.generation && revision === getSessionRevision()) this.error = error.message; if (!error.qicaiHandled) throw error }
			finally { if (generation === this.generation) this.loading = false }
		}
	}
}
</script>

<style scoped>
.buyer-home { position:fixed;top:0;right:0;bottom:0;left:0;box-sizing:border-box;display:flex;flex-direction:column;height:100vh;min-height:0;overflow:hidden;padding-bottom:calc(116rpx + env(safe-area-inset-bottom));padding-top:0; }
.home-head { display:flex;align-items:center;justify-content:space-between;padding:8rpx 28rpx 12rpx;flex:none; }.home-head__eyebrow,.home-head__title { display:block; }.home-head__eyebrow { color:var(--muted);font-size:20rpx; }.home-head__title { font-size:31rpx;font-weight:750;margin-top:4rpx; }.avatar { width:58rpx;height:58rpx;display:flex;align-items:center;justify-content:center;border-radius:50%;background:var(--sand-300); }
.summary { display:flex;flex:none;margin:0 28rpx 18rpx;padding:12rpx 0;border-top:1rpx solid var(--line);border-bottom:1rpx solid var(--line); }.summary__item { display:flex;flex:1;justify-content:center;gap:8rpx;align-items:baseline; }.summary__value { font-size:26rpx;font-weight:750; }.summary__label { color:var(--muted);font-size:20rpx; }
.home-review { padding:20rpx;margin:12rpx 28rpx;line-height:1.6;flex:none; }.home-review button { margin-top:12rpx; }
</style>
