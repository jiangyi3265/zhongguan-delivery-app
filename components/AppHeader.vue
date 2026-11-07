<template>
	<view class="header" :class="{ 'header--transparent': transparent }" :style="nativeHeaderStyle">
		<view class="header__side" :style="nativeSideStyle"><view v-if="back" class="header__back" :style="nativeBackStyle" role="button" @tap="goBack">‹</view></view>
		<text class="header__title" :style="nativeTitleStyle">{{ title }}</text>
		<!-- #ifndef MP-WEIXIN -->
		<view class="header__capsule"><text class="header__dots">•••</text><view class="header__ring"></view></view>
		<!-- #endif -->
	</view>
</template>

<script>
// #ifdef MP-WEIXIN
function nativeHeaderLayout() {
	let windowInfo = {}, menu = {}
	try { windowInfo = uni.getWindowInfo?.() || {} } catch {}
	if (!Number.isFinite(Number(windowInfo.statusBarHeight)) || Number(windowInfo.statusBarHeight) <= 0) {
		try { const fallback = uni.getSystemInfoSync?.() || {}; windowInfo = { ...fallback, ...windowInfo, statusBarHeight: fallback.statusBarHeight } } catch {}
	}
	try { menu = uni.getMenuButtonBoundingClientRect?.() || {} } catch {}
	const positive = value => Number.isFinite(Number(value)) && Number(value) > 0
	const menuValid = positive(menu.top) && positive(menu.height)
	// With no usable native metrics, reserve a conservative status area. A
	// successful menu measurement can still align the header without CSS env().
	const status = positive(windowInfo.statusBarHeight) ? Number(windowInfo.statusBarHeight)
		: positive(windowInfo.safeArea?.top) ? Number(windowInfo.safeArea.top)
			: menuValid ? Math.max(0, Number(menu.top) - 8) : 64
	const gap = menuValid ? Math.max(4, Number(menu.top) - status) : 8
	const navHeight = menuValid ? Math.max(44, Number(menu.top) + Number(menu.height) + gap - status) : 44
	const width = Number(windowInfo.windowWidth || windowInfo.screenWidth)
	const inset = menuValid && positive(width) && positive(menu.left) && Number(menu.left) < width
		? Math.max(56, Math.ceil(width - Number(menu.left) + 8)) : 96
	// Without viewport width, anchor to the measured menu rather than guessing
	// a centred width that could overlap the native capsule.
	const anchoredTitleWidth = !positive(width) && positive(menu.left) ? Math.max(0, Number(menu.left) - 64) : null
	return { status, navHeight, inset, anchoredTitleWidth }
}
// #endif

export default {
	name: 'AppHeader',
	props: { title: { type: String, default: '' }, back: { type: Boolean, default: false }, transparent: { type: Boolean, default: false } },
	data() {
		let nativeLayout = null
		// #ifdef MP-WEIXIN
		nativeLayout = nativeHeaderLayout()
		// #endif
		return { nativeLayout }
	},
	computed: {
		nativeHeaderStyle() { const m = this.nativeLayout; return m ? { height: `${m.status + m.navHeight}px`, padding: `${m.status}px 0 0`, boxSizing: 'border-box', alignItems: 'center' } : {} },
		nativeSideStyle() { const m = this.nativeLayout; return m ? { top: `${m.status}px`, bottom: 'auto', height: `${m.navHeight}px`, width: '44px', display: 'flex', alignItems: 'center' } : {} },
		nativeBackStyle() { return this.nativeLayout ? { width: '44px', height: '44px', lineHeight: '40px', textAlign: 'center' } : {} },
		nativeTitleStyle() { const m = this.nativeLayout; return m ? { width: `calc(100% - ${m.inset * 2}px)`, boxSizing: 'border-box', height: `${m.navHeight}px`, lineHeight: `${m.navHeight}px`, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...(m.anchoredTitleWidth !== null ? { position: 'absolute', left: '56px', top: `${m.status}px`, width: `${m.anchoredTitleWidth}px` } : {}) } : {} }
	},
	mounted() {
		// Some clients return a zero menu rectangle before the first render.
		// #ifdef MP-WEIXIN
		this.nativeLayout = nativeHeaderLayout()
		// #endif
	},
	methods: {
		goBack() {
			const pages = getCurrentPages()
			if (pages.length > 1) uni.navigateBack()
			else uni.reLaunch({ url: '/pages/index/index' })
		}
	}
}
</script>

<style scoped>
.header { position: relative; z-index: 20; display: flex; align-items: flex-end; justify-content: center; height: calc(104rpx + env(safe-area-inset-top)); padding: 0 28rpx 18rpx; background: var(--paper); }
.header--transparent { background: transparent; }
.header__title { font-size: 31rpx; font-weight: 750; line-height: 60rpx; }
.header__side { position: absolute; left: 24rpx; bottom: 16rpx; width: 90rpx; height: 60rpx; }
.header__back { width: 60rpx; height: 60rpx; font-size: 58rpx; line-height: 52rpx; color: var(--ink); }
.header__capsule { position: absolute; right: 22rpx; bottom: 18rpx; display: flex; align-items: center; justify-content: space-around; width: 174rpx; height: 56rpx; border: 1rpx solid rgba(73, 72, 66, .26); border-radius: 30rpx; background: rgba(255, 253, 248, .78); }
.header__dots { font-size: 24rpx; letter-spacing: 2rpx; transform: translateY(-5rpx); }
.header__ring { width: 22rpx; height: 22rpx; border: 5rpx solid var(--ink); border-radius: 50%; box-shadow: inset 0 0 0 3rpx #fffdf8; }
</style>
