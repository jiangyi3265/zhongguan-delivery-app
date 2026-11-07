<template>
	<view class="tabbar">
		<view v-for="item in items" :key="item.key" class="tabbar__item" :class="{ active: active === item.key }" @tap="open(item)">
			<view class="dot"></view><text>{{ item.label }}<text v-if="item.key === 'messages' && unread" class="notice-count">{{ unread > 99 ? '99+' : unread }}</text></text>
		</view>
	</view>
</template>

<script>
import { watchNotices, refreshNotices } from '../common/notices.js'
import { api } from '../common/api.js'
export default {
	name: 'CourierTabbar',
	props: { active: { type: String, default: 'tasks' } },
	data: () => ({ unread: 0, items: [
		{ key: 'tasks', label: '任务', url: '/pages/courier/home' },
		{ key: 'active', label: '配送中', url: '/pages/courier/home?status=IN_DELIVERY' },
		{ key: 'messages', label: '消息', url: '/pages/buyer/messages?role=courier' },
		{ key: 'profile', label: '退出', logout: true }
	] }),
	mounted() { this.stopNoticeWatch = watchNotices(state => { this.unread = state.role === 'courier' ? state.unread : 0 }); refreshNotices() },
	beforeUnmount() { this.stopNoticeWatch?.() },
	methods: { async open(item) { if (item.logout) { if (await api.logout('courier')) uni.reLaunch({ url: '/pages/index/index' }); return } if (item.key !== this.active) uni.redirectTo({ url: item.url }) } }
}
</script>

<style scoped>
.tabbar { position: fixed; z-index: 35; left: 0; right: 0; bottom: 0; display: flex; height: calc(116rpx + env(safe-area-inset-bottom)); padding: 14rpx 30rpx env(safe-area-inset-bottom); background: rgba(251,246,237,.98); border-top: 1rpx solid var(--line); }
.tabbar__item { display: flex; flex: 1; flex-direction: column; align-items: center; justify-content: center; gap: 8rpx; color: #8a8a80; font-size: 22rpx; }
.dot { width: 22rpx; height: 22rpx; border: 3rpx solid currentColor; border-radius: 50%; }
.active { color: var(--forest-800); font-weight: 700; }
.active .dot { border: 6rpx solid var(--sand-300); background: var(--forest-800); }
.notice-count { display:inline-block; min-width:30rpx; margin-left:6rpx; padding:0 6rpx; border-radius:16rpx; background:var(--danger); color:#fffaf2; font-size:20rpx; }
</style>
