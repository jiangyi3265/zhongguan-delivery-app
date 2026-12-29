<template>
	<view class="tabbar">
		<view v-for="item in items" :key="item.key" class="tabbar__item" :class="{ 'tabbar__item--active': active === item.key }" @tap="open(item)">
			<CartIcon v-if="item.key === 'cart'" :consumer="consumer" />
			<view v-else class="tabbar__icon" :class="`tabbar__icon--${item.key}`"></view>
			<text>{{ item.label }}<text v-if="item.key === 'messages' && unread" class="notice-count">{{ unread > 99 ? '99+' : unread }}</text></text>
		</view>
	</view>
</template>

<script>
import CartIcon from './CartIcon.vue'
import { watchNotices, refreshNotices } from '../common/notices.js'
import { getToken } from '../common/api.js'
export default {
	name: 'BuyerTabbar',
	components: { CartIcon },
	computed: { items() { return this.links.filter(item => item.key !== 'cart' || this.purchaseEnabled) } },
	props: { active: { type: String, default: 'home' }, consumer: { type: Boolean, default: false } },
	data() {
		return { unread: 0, links: [
			{ key: 'home', label: '首页', url: '/pages/buyer/home' },
			{ key: 'category', label: '分类', url: '/pages/buyer/home?focus=category' },
			{ key: 'cart', label: '购物车', url: '/pages/buyer/cart' },
			{ key: 'orders', label: '订单', url: '/pages/buyer/orders' },
			{ key: 'messages', label: '消息', url: '/pages/buyer/messages' },
			{ key: 'profile', label: '我的', url: '/pages/buyer/profile' }
		] }
	},
	mounted() { this.stopNoticeWatch = watchNotices(state => { this.unread = state.role === 'customer' ? state.unread : 0 }); refreshNotices() },
	beforeUnmount() { this.stopNoticeWatch?.() },
	methods: { open(item) {
		if (item.key === this.active) return
		const business = !this.consumer && getToken() && uni.getStorageSync('qc_profile')?.audience === 'business'
		let url = item.url
		if (item.key === 'cart') return uni.navigateTo({ url: url + (this.consumer ? '?retail=1' : '') })
		if (item.key === 'home' || item.key === 'category') url = business ? item.url : '/pages/index/index?retail=1' + (item.key === 'category' ? '&focus=category' : '')
		uni.redirectTo({ url })
	} }
}
</script>

<style scoped>
.tabbar { position: fixed; z-index: 35; left: 0; right: 0; bottom: 0; display: flex; height: calc(116rpx + env(safe-area-inset-bottom)); padding: 14rpx 34rpx env(safe-area-inset-bottom); background: rgba(251,246,237,.98); border-top: 1rpx solid var(--line); }
.tabbar__item { position: relative; display: flex; flex: 1; flex-direction: column; align-items: center; justify-content: center; gap: 7rpx; color: #8a8a80; font-size: 22rpx; }
.tabbar__item--active { color: var(--forest-800); font-weight: 700; }
.tabbar__item--active::after { content: ''; position: absolute; bottom: -2rpx; width: 28rpx; height: 5rpx; border-radius: 4rpx; background: var(--sand-300); }
.tabbar__icon { width: 28rpx; height: 28rpx; border: 3rpx solid currentColor; border-radius: 6rpx; }
.tabbar__icon--home { transform: rotate(45deg); border-radius: 3rpx; }
.tabbar__icon--category { border-radius: 50%; box-shadow: 15rpx 0 0 -5rpx currentColor, 0 15rpx 0 -5rpx currentColor, 15rpx 15rpx 0 -5rpx currentColor; }
.tabbar__icon--orders { border-radius: 3rpx; border-top-width: 7rpx; }
.tabbar__icon--profile { border-radius: 50% 50% 7rpx 7rpx; height: 30rpx; }
.notice-count { display:inline-block; min-width:30rpx; margin-left:6rpx; padding:0 6rpx; border-radius:16rpx; background:var(--danger); color:#fffaf2; font-size:20rpx; }
</style>
