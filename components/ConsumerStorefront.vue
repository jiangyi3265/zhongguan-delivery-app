<template>
 <view class="page catalog-page">
  <AppHeader title="泼皮侠" :back="back" />
  <view class="catalog-heading"><view><text class="catalog-title">品牌选购</text><text class="catalog-copy">好物与规格，一目了然</text></view><button v-if="businessEntryVisible" class="enterprise-entry" @tap="business">企业采购 ›</button></view>
  <BrandShelf :brands="brands" :categories="categories" :brand-id="brandId" :products="products" :keyword="keyword" :category="category" :loading="loading" :error="error" :total="total" :page-num="pageNum" :page-size="pageSize" @keyword="keyword = $event" @search="search" @brand="selectBrand" @category="selectCategory" @page="changePage" @open="open" @reset="reset" @retry="load"><button class="catalog-account" @tap="identity">{{ courierEntryVisible ? '已有账号 / 配送员入口' : '已有账号登录' }}</button></BrandShelf>
  <BuyerTabbar :active="focusCategory ? 'category' : 'home'" :consumer="true" />
 </view>
</template>
<script>
import AppHeader from './AppHeader.vue'
import BrandShelf from './BrandShelf.vue'
import BuyerTabbar from './BuyerTabbar.vue'
import { refreshStoreFeatures } from '../common/store-features.js'
import { api } from '../common/api.js'
export default {
 components: { AppHeader, BrandShelf, BuyerTabbar },
 props: { back: { type: Boolean, default: false }, focusCategory: { type: Boolean, default: false } },
 data: () => ({ keyword: '', category: '', brands: [], categories: [], brandId: null, products: [], loading: false, error: '', generation: 0, pageNum: 1, pageSize: 20, total: 0 }),
 beforeUnmount() { this.cancel() },
 methods: {
  cancel() { this.generation++; this.loading = false },
  search(value = this.keyword) { this.keyword = value; this.pageNum = 1; return this.load() },
  selectBrand(value) { this.brandId = value; this.category = ''; this.pageNum = 1; return this.load() },
  selectCategory(value) { this.category = value; this.pageNum = 1; return this.load() },
  changePage(step) { if (this.loading) return; this.pageNum = Math.max(1, Math.min(Math.ceil(this.total / this.pageSize), this.pageNum + step)); return this.load() },
  async load() {
   refreshStoreFeatures()
   const generation = ++this.generation; this.loading = true; this.error = ''; this.products = []; this.total = 0
   const query = { keyword: this.keyword.trim(), category: this.category, brandId: this.brandId, pageNum: this.pageNum, pageSize: this.pageSize }
   try {
    const brands = await api.catalogBrands(); if (generation !== this.generation) return
    this.brands = brands
    if (query.brandId && !brands.some(b => b.id === query.brandId)) { query.brandId = null; this.brandId = null; query.pageNum = 1 }
    const categories = await api.catalogCategories({ brandId: query.brandId }); if (generation !== this.generation) return
    this.categories = categories
    if (query.category && !categories.includes(query.category)) { query.category = ''; this.category = ''; query.pageNum = 1 }
    let products = await api.catalogProducts(query); if (generation !== this.generation) return
    while (query.pageNum > Math.max(1, Math.ceil(products.total / query.pageSize))) { query.pageNum = Math.max(1, Math.ceil(products.total / query.pageSize)); products = await api.catalogProducts(query); if (generation !== this.generation) return }
    this.products = products.rows; this.total = products.total; this.pageNum = products.pageNum
   } catch (error) { if (generation !== this.generation) return; this.error = error.message; if (!error.qicaiHandled) throw error }
   finally { if (generation === this.generation) this.loading = false }
  },
  reset() { this.keyword = ''; this.category = ''; this.brandId = null; this.pageNum = 1; return this.load() },
  open(product) { uni.navigateTo({ url: `/pages/catalog/product?id=${product.id}` }) },
  identity() { uni.navigateTo({ url: '/pages/auth/identity' }) },
  business() { uni.navigateTo({ url: '/pages/auth/business' }) }
 }
}
</script>
<style scoped>
.catalog-page { position:fixed;top:0;right:0;bottom:0;left:0;box-sizing:border-box;display:flex;flex-direction:column;height:100vh;box-sizing:border-box;min-height:0;overflow:hidden;padding-bottom:calc(116rpx + env(safe-area-inset-bottom)); }.catalog-heading { display:flex;align-items:center;justify-content:space-between;gap:16rpx;padding:8rpx 28rpx 12rpx;flex:none; }.catalog-title { display:block;font-size:38rpx;font-weight:750; }.catalog-copy { display:block;margin-top:6rpx;font-size:22rpx;color:var(--muted); }.enterprise-entry { margin:0;padding:14rpx 0 14rpx 18rpx;font-size:24rpx;line-height:1.6;background:transparent;color:var(--forest-800); }.catalog-account { margin:28rpx auto 0;padding:18rpx 0;background:transparent;color:var(--forest-800);font-size:21rpx;line-height:1.6; }
</style>
