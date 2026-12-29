<template>
 <view class="page catalog-page">
  <AppHeader title="泼皮侠" :back="back" />
  <BrandShelf food-navigation :food-categories="foodCategories" :food-category-id="foodCategoryId" :show-brands="showBrands" @food="selectFood" :brands="brands" :brand-id="brandId" :products="products" :keyword="keyword" :loading="loading" :error="error" :total="total" :page-num="pageNum" :page-size="pageSize" @keyword="keyword = $event" @search="search" @brand="selectBrand" @page="changePage" @open="open" @reset="reset" @retry="load">
    <template #title><text class="catalog-title">严选</text></template>
    <template #enterprise>
      <button v-if="businessEntryVisible" class="enterprise-entry" @tap="business">企业采购 ›</button>
    </template>
    <template #promotion>
      <button class="store-point" @tap="changeWarehouse">
        <text class="method">{{ choice ? (choice.mode === 'IN_STOCK' ? '仓内现货' : '订送至仓') : '提货方式' }}</text>
        <text class="site">{{ choice ? choice.name : '选择前置仓' }}</text>
        <text class="swap">{{ choice ? '切换' : '选择' }} ›</text>
      </button>
      <button v-if="purchaseEnabled && hasGroups && (!choice || choice.mode !== 'IN_STOCK')" class="group-entry" @tap="openGroups">
        <view class="group-icon" aria-hidden="true"><view class="person" /><view class="person person--small" /></view>
        <text class="group-title">今日拼团</text>
        <text class="group-copy">未成团全额退款</text>
        <view class="group-action">去参团<view class="arrow" /></view>
      </button>
    </template>
    <button class="catalog-account" @tap="identity">{{ courierEntryVisible ? '已有账号 / 配送员入口' : '已有账号登录' }}</button>
  </BrandShelf>
  <BuyerTabbar :active="focusCategory ? 'category' : 'home'" :consumer="true" />
 </view>
</template>
<script>
import { shoppingChoice } from '../common/fulfillment.js'
import AppHeader from './AppHeader.vue'
import BrandShelf from './BrandShelf.vue'
import BuyerTabbar from './BuyerTabbar.vue'
import { refreshStoreFeatures, requirePurchasing } from '../common/store-features.js'
import { api } from '../common/api.js'
export default {
 components: { AppHeader, BrandShelf, BuyerTabbar },
 props: { back: { type: Boolean, default: false }, focusCategory: { type: Boolean, default: false } },
 data: () => ({ choice: shoppingChoice(), hasGroups: false, foodCategories: [], foodCategoryId: null, showBrands: false, keyword: '', brands: [], brandId: null, products: [], loading: false, error: '', generation: 0, pageNum: 1, pageSize: 20, total: 0 }),
 beforeUnmount() { this.cancel() },
 methods: {
  cancel() { this.generation++; this.loading = false },
  search(value = this.keyword) { this.keyword = value; this.pageNum = 1; return this.load() },
  setFoodCategory(id) {
   if (this.foodCategoryId !== null) this.keyword = ''
   this.foodCategoryId = id
   this.brands = []
   this.brandId = null; this.pageNum = 1
  },
  selectFood(id) {
   // Returning to the category list changes the navigation, never the product scope.
   this.showBrands = id != null
   if (id != null && id !== this.foodCategoryId) {
    this.setFoodCategory(id)
    return this.load()
   }
   return this.selectBrand(null)
  },
  selectBrand(value) { this.brandId = value; this.pageNum = 1; return this.load() },
  changePage(step) { if (this.loading) return; this.pageNum = Math.max(1, Math.min(Math.ceil(this.total / this.pageSize), this.pageNum + step)); return this.load() },
  changeWarehouse() { uni.navigateTo({ url: '/pages/index/index?retail=1&choose=1' }) },
  async openGroups() { if (await requirePurchasing()) uni.navigateTo({ url: '/pages/catalog/group-buy' }) },
  async load() {
   this.choice = shoppingChoice()
   refreshStoreFeatures()
   const generation = ++this.generation; this.loading = true; this.error = ''; this.products = []; this.total = 0
   api.hasGroupBuys().then(available => { if (generation === this.generation) this.hasGroups = available === true })
    .catch(() => { if (generation === this.generation) this.hasGroups = false })
   try {
    const foods = await api.catalogFoodCategories(); if (generation !== this.generation) return
    this.foodCategories = foods
    // The public list contains visible categories in the administrator's display order.
    if (!foods.some(item => item.id === this.foodCategoryId)) {
     this.showBrands = false
     this.setFoodCategory(foods[0]?.id || null)
    }
    if (!this.foodCategoryId) return
    const query = { keyword: this.keyword.trim(), brandId: this.brandId, foodCategoryId: this.foodCategoryId, pageNum: this.pageNum, pageSize: this.pageSize }
    const brands = await api.catalogBrands({ foodCategoryId: query.foodCategoryId }); if (generation !== this.generation) return
    this.brands = brands
    if (query.brandId && !brands.some(b => b.id === query.brandId)) { query.brandId = null; this.brandId = null; query.pageNum = 1 }
    let products = await api.catalogProducts(query); if (generation !== this.generation) return
    while (query.pageNum > Math.max(1, Math.ceil(products.total / query.pageSize))) { query.pageNum = Math.max(1, Math.ceil(products.total / query.pageSize)); products = await api.catalogProducts(query); if (generation !== this.generation) return }
    this.products = products.rows; this.total = products.total; this.pageNum = products.pageNum
   } catch (error) { if (generation !== this.generation) return; this.error = error.message; if (!error.qicaiHandled) throw error }
   finally { if (generation === this.generation) this.loading = false }
  },
  reset() { this.keyword = ''; return this.selectBrand(null) },
  async open(product) { if (!await requirePurchasing()) return; uni.navigateTo({ url: `/pages/catalog/product?id=${product.id}` }) },
  identity() { uni.navigateTo({ url: '/pages/auth/identity' }) },
  business() { uni.navigateTo({ url: '/pages/auth/business' }) }
 }
}
</script>
<style scoped>
.store-point { display:flex;align-items:center;gap:14rpx;width:100%;background:transparent;box-sizing:border-box;flex:none;padding:6rpx 24rpx 14rpx;font-size:24rpx;line-height:1.55;text-align:left;color:var(--forest-800); }
.store-point::after { border:0; }
.method { font-weight:700; }
.site { flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis; }
.swap { color:#7a233b;font-weight:650; }
.catalog-page { position:fixed;inset:0;box-sizing:border-box;display:flex;flex-direction:column;height:100vh;min-height:0;overflow:hidden;padding-bottom:calc(116rpx + env(safe-area-inset-bottom)); }
.catalog-title { flex:none;font-size:37rpx;font-weight:750;line-height:1.2; }
.enterprise-entry { flex:none;margin:0;padding:0 18rpx;border-radius:14rpx;font-size:26rpx;font-weight:700;line-height:72rpx;background:var(--forest-800);color:#fffaf1; }
.group-entry { display:flex;flex:none;align-items:center;gap:14rpx;margin:0 24rpx 14rpx;padding:12rpx 16rpx 12rpx 22rpx;border-radius:16rpx;background:#84273f;color:#fffaf1;font-size:24rpx;line-height:1.4;text-align:left; }
.group-icon { position:relative;flex:none;width:49rpx;height:40rpx; }
.person { position:absolute;bottom:0;left:0;width:31rpx;height:17rpx;background:#ffedcd;border-radius:18rpx 18rpx 4rpx 4rpx; }
.person::before { content:'';position:absolute;width:20rpx;height:20rpx;bottom:20rpx;left:5rpx;background:inherit;border-radius:50%; }
.person--small { left:34rpx;width:14rpx;height:14rpx;border-radius:0 16rpx 4rpx 0;background:#eeb798; }
.person--small::before { width:15rpx;height:15rpx;left:-4rpx;bottom:17rpx; }
.group-title { font-size:32rpx;font-weight:750;letter-spacing:1rpx;white-space:nowrap; }
.group-copy { flex:1;min-width:0;color:#ffe7d8;padding-left:18rpx;border-left:1px solid #bc7182;line-height:1.2; }
.group-action { display:flex;align-items:center;gap:8rpx;flex:none;color:#73213a;background:#ffedcd;font-weight:700;padding:0 18rpx;line-height:54rpx;border-radius:12rpx; }
.arrow { width:12rpx;height:12rpx;border-top:3rpx solid currentColor;border-right:3rpx solid currentColor;transform:rotate(45deg); }
.enterprise-entry:active,.group-entry:active { opacity:.87; }
.enterprise-entry:focus-visible,.group-entry:focus-visible { outline:3px solid var(--forest-700);outline-offset:3px; }
.catalog-account { margin:28rpx auto 0;padding:18rpx 0;background:transparent;color:var(--forest-800);font-size:21rpx;line-height:1.6; }
</style>
