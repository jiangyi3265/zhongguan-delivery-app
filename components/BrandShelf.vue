<template>
	<view class="brand-shelf" :class="{ 'brand-shelf--consumer': foodNavigation }">
		<view class="catalog-toolbar">
			<slot name="title" />
			<view class="catalog-search search"><text v-if="!foodNavigation" class="search-symbol" aria-hidden="true">⌕</text><input v-model="draft" maxlength="100" confirm-type="search" placeholder="搜索商品名称或 SKU" @blur="sync" @confirm="submit" /><button @tap="submit">搜索</button></view>
			<slot name="enterprise" />
		</view>
		<slot name="promotion" />
		<view v-if="foodNavigation && showBrands" class="food-back"><button @tap="$emit('food', null)">返回</button><text>{{ foodCategoryName }}</text></view>
        <view class="brand-layout" @touchstart="touchStart" @touchend="touchEnd">
			<scroll-view v-if="foodNavigation && !showBrands" class="brand-rail" scroll-y aria-label="食品大类选择">
				<view class="brand-option food-root">类别</view>
				<button v-for="item in foodCategories" :key="item.id" class="brand-option" :class="{ 'brand-option--active': item.id === foodCategoryId }" :aria-pressed="item.id === foodCategoryId" @tap="$emit('food', item.id)">
					<image v-if="brandImage(item.imageUrl) && failedFoodImages[item.id] !== item.imageUrl" class="brand-option__logo" :src="brandImage(item.imageUrl)" mode="aspectFill" :alt="item.name" @error="failedFoodImages[item.id] = item.imageUrl" />
					<view v-else class="brand-letter">{{ item.name.slice(0, 1) }}</view>
					<text>{{ item.name }}</text>
				</button>
			</scroll-view>
            <scroll-view v-else class="brand-rail" scroll-y aria-label="品牌选择">
				<button class="brand-option" :class="{ 'brand-option--active': !brandId }" :aria-pressed="!brandId" @tap="$emit('brand', null)"><view class="brand-all-icon"><view></view><view></view><view></view><view></view></view><text>全部品牌</text></button>
				<button v-for="brand in brands" :key="brand.id" class="brand-option" :class="{ 'brand-option--active': brandId === brand.id }" :aria-pressed="brandId === brand.id" @tap="$emit('brand', brand.id)"><image v-if="brandImage(brand.logoUrl) && !brokenLogos[brand.id]" class="brand-option__logo" :src="brandImage(brand.logoUrl)" mode="aspectFit" :alt="brand.name" @error="brokenLogos[brand.id] = true" /><view v-else class="brand-letter">{{ brand.name.slice(0, 1) }}</view><text>{{ brand.name }}</text></button>
			</scroll-view>
			<view class="brand-content">
				<view class="brand-content__inner">
					<view v-if="currentBrand && (!foodNavigation || showBrands)" class="brand-intro">
						<view class="brand-intro__heading"><text class="brand-intro__name">{{ currentBrand.name }}</text><text class="brand-intro__label">品牌介绍</text></view>
						<view v-if="slides.length" class="brand-carousel" @touchstart.stop @touchend.stop>
							<swiper :key="currentBrand.id" class="brand-swiper" :current="slideIndex" :autoplay="false" :circular="slides.length > 1" :duration="220" @change="slideIndex = $event.detail.current">
								<swiper-item v-for="(slide, index) in slides" :key="slide.imageUrl + index"><view class="brand-slide" role="button" aria-label="点击放大品牌介绍图" @tap="openPreview(index)" :class="{ 'brand-slide--identity': slide.imageUrl === '/static/brands/pps-intro.jpg' }"><view v-if="slide.imageUrl === '/static/brands/pps-intro.jpg'" class="brand-slide__identity"><text>泼皮侠</text><text>PPS</text><text class="brand-slide__hint">品牌商品 · 随心选购</text></view><image v-if="!brokenSlides[currentBrand.id + ':' + index]" class="brand-slide__image" :src="brandImage(slide.imageUrl)" :mode="slide.imageUrl === '/static/brands/pps-intro.jpg' ? 'aspectFit' : 'aspectFill'" :alt="slide.caption || currentBrand.name + '品牌介绍图'" @error="brokenSlides[currentBrand.id + ':' + index] = true" /><text v-else class="brand-slide__unavailable">品牌图片暂时无法显示</text><text v-if="slide.caption && slide.imageUrl !== '/static/brands/pps-intro.jpg'" class="brand-slide__caption">{{ slide.caption }}</text></view></swiper-item>
							</swiper>
							<view v-if="slides.length > 1" class="brand-carousel__controls"><button aria-label="上一张品牌介绍图" @tap="moveSlide(-1)">‹</button><view class="brand-dots"><view v-for="(_, i) in slides" :key="i" :class="{ active: i === slideIndex }"></view></view><text>{{ slideIndex + 1 }} / {{ slides.length }}</text><button aria-label="下一张品牌介绍图" @tap="moveSlide(1)">›</button></view>
						</view>
					</view>
					<template v-if="!foodNavigation">
						<view class="sku-heading"><text>{{ brandId ? '品牌商品' : '全部商品' }}</text><text class="sku-heading__count">{{ total }} 款</text></view>
						<view class="catalog-filters">
							<scroll-view class="catalog-categories" scroll-x>
								<view class="catalog-categories__inner">
									<button :class="{ selected: !category }" @tap="$emit('category', '')">全部</button>
									<button v-for="item in categories" :key="item" :class="{ selected: category === item }" @tap="$emit('category', item)">{{ item }}</button>
								</view>
							</scroll-view>
						</view>
					</template>
					<scroll-view class="sku-scroll" scroll-y :scroll-top="scrollTop" :bounces="false" aria-label="商品列表，上下滑动查看更多商品" @scroll="lastScrollTop = $event.detail.scrollTop">
					<view class="sku-scroll__inner">
					<view v-if="loading" class="catalog-message" role="status">正在加载商品…</view>
					<view v-else-if="error" class="catalog-message" role="alert"><text>{{ error }}</text><button @tap="$emit('retry')">重新加载</button></view>
					<view v-else-if="foodNavigation && !foodCategoryId" class="catalog-message">暂无可展示的类别</view>
					<view v-else-if="foodNavigation && !products.length" class="catalog-message">
						<text>{{ keyword || brandId ? '本类没有找到匹配的商品' : '本类暂无上架商品' }}</text>
						<button v-if="keyword || brandId" @tap="$emit('reset')">清除筛选</button>
					</view>
					<view v-else-if="!products.length" class="catalog-message"><text>{{ keyword || category ? '没有找到匹配的商品' : '商品尚未上架' }}</text><text class="catalog-message__copy">{{ keyword || category ? '试试其他名称、SKU 或分类。' : '该品牌商品上架后会在这里展示。' }}</text><button @tap="$emit('reset')">查看全部商品</button></view>
					<view v-else class="catalog-products"><view v-for="product in products" :key="product.id" class="catalog-product product" role="button" :aria-label="product.name + '，查看规格'" @tap="$emit('open', product)"><view class="catalog-product__photo"><ProductThumb :product="product" :large="true" /></view><view class="catalog-product__body"><text class="catalog-product__name product__name">{{ product.name }}</text><text v-if="product.subtitle || !foodNavigation" class="catalog-product__meta product__meta">{{ product.subtitle || product.unit }}</text><text class="catalog-product__sku">SKU：{{ product.sku }}</text><text class="catalog-product__stock">{{ Number(product.stock) > 0 ? '库存 ' + product.stock + ' ' + product.unit : '暂时售罄' }}</text><view class="catalog-product__bottom"><ConsumerPrice v-if="product.audience !== 'business'" :product="product" compact /><view v-else class="catalog-product__price product__price"><text class="catalog-product__price-label">{{ priceLabel }}</text><text>¥{{ formatPrice(product.price) }}</text><text class="catalog-product__unit"> / {{ product.unit }}</text></view><text class="catalog-product__choose">选规格</text></view></view></view></view>
					<view v-if="total > pageSize" class="catalog-pagination list-pagination"><button :disabled="loading || pageNum <= 1" @tap="$emit('page', -1)">上一页</button><text>{{ pageNum }} / {{ Math.ceil(total / pageSize) }}</text><button :disabled="loading || pageNum * pageSize >= total" @tap="$emit('page', 1)">下一页</button></view>
					<slot></slot>
					</view>
					</scroll-view>
				</view>
			</view>
		</view>
		<ImagePreview v-if="previewOpen" :urls="slides.map(slide => brandImage(slide.imageUrl))" :index="slideIndex" @change="slideIndex = $event" @close="previewOpen = false" />
	</view>
</template>

<script>
import ConsumerPrice from './ConsumerPrice.vue'
import ProductThumb from './ProductThumb.vue'
import ImagePreview from './ImagePreview.vue'
import { brandImage } from '../common/brand-images.js'
import { formatPrice } from '../common/session.js'
export default {
	// Native component wrappers otherwise interrupt the viewport flex-height chain.
	options: { virtualHost: true },
	components: { ConsumerPrice, ProductThumb, ImagePreview },
	props: { foodNavigation: Boolean, showBrands: Boolean, foodCategoryId: { type: Number, default: null }, foodCategories: { type: Array, default: () => [] }, categories: { type: Array, default: () => [] }, brands: { type: Array, default: () => [] }, brandId: { type: Number, default: null }, products: { type: Array, default: () => [] }, keyword: { type: String, default: '' }, category: { type: String, default: '' }, loading: Boolean, error: String, total: { type: Number, default: 0 }, pageNum: { type: Number, default: 1 }, pageSize: { type: Number, default: 20 }, priceLabel: { type: String, default: '零售价' } },
	emits: ['food', 'search', 'keyword', 'brand', 'category', 'page', 'open', 'reset', 'retry'],
	data: () => ({ swipeStart: null, previewOpen: false, draft: '', slideIndex: 0, scrollTop: 0, lastScrollTop: 0, brokenLogos: {}, brokenSlides: {}, failedFoodImages: {} }),
	computed: { foodCategoryName() { return this.foodCategories.find(item => item.id === this.foodCategoryId)?.name || '' }, currentBrand() { return this.brands.find(b => b.id === this.brandId) || (!this.brandId ? this.brands[0] : null) }, slides() { return (this.currentBrand?.slides || []).filter(s => brandImage(s.imageUrl)) } },
	watch: { keyword: { immediate: true, handler(value) { this.draft = value } }, foodCategoryId() { this.toTop() }, showBrands() { this.toTop() }, brandId() { this.previewOpen = false; this.slideIndex = 0; this.toTop() }, category() { this.toTop() }, pageNum() { this.toTop() }, 'currentBrand.id'() { this.slideIndex = 0 }, 'slides.length'() { this.slideIndex = 0 } },
	methods: { touchStart(e) { const t = e.touches?.[0]; this.swipeStart = t ? { x: t.clientX, y: t.clientY } : null }, touchEnd(e) { const t = e.changedTouches?.[0], start = this.swipeStart; this.swipeStart = null; if (this.foodNavigation && this.showBrands && t && start && t.clientX - start.x > 100 && Math.abs(t.clientY - start.y) < 45) this.$emit('food', null) }, openPreview(index) { if (this.brokenSlides[this.currentBrand.id + ':' + index]) return; this.slideIndex = index; this.previewOpen = true }, brandImage, formatPrice, sync(event) { if (typeof event?.detail?.value === 'string') this.draft = event.detail.value; this.$emit('keyword', this.draft) }, submit(event) { this.sync(event); this.$emit('search', this.draft); this.toTop() }, toTop() { this.scrollTop = this.lastScrollTop; this.$nextTick(() => { this.scrollTop = 0; this.lastScrollTop = 0 }) }, moveSlide(step) { this.slideIndex = (this.slideIndex + step + this.slides.length) % this.slides.length } }
}
</script>
<style scoped src="./brand-shelf.css"></style>
<style scoped>.food-back{display:flex;align-items:center;gap:20rpx;padding:0 24rpx 12rpx;flex-shrink:0;font-size:25rpx}.food-back button{margin:0;flex:none;min-width:112rpx;padding:14rpx 20rpx;font-size:25rpx;line-height:1.5;background:#e7e9df;color:#34432b}</style>
