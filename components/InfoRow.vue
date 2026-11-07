<template>
	<view class="info-row" :class="{ 'info-row--multiline': multiline }" @tap="copy">
		<text class="info-row__label">{{ label }}</text>
		<view class="info-row__content"><text>{{ value }}</text><text v-if="copyable" class="info-row__copy">复制</text></view>
	</view>
</template>

<script>
import { requireNativePrivacy } from '../common/privacy.js'
export default {
	name: 'InfoRow',
	props: {
		label: { type: String, default: '' },
		value: { type: String, default: '' },
		copyable: { type: Boolean, default: false },
		multiline: { type: Boolean, default: false }
	},
	methods: {
		async copy() {
			if (!this.copyable || !this.value) return
			try { await requireNativePrivacy() } catch (error) { uni.showToast({ title: error.message, icon: 'none' }); return }
			uni.setClipboardData({ data: this.value, showToast: false, success: () => uni.showToast({ title: '已复制', icon: 'none' }) })
		}
	}
}
</script>

<style scoped>
.info-row { display: flex; align-items: center; justify-content: space-between; min-height: 88rpx; gap: 28rpx; border-bottom: 1rpx solid var(--line); }
.info-row:last-child { border-bottom: 0; }
.info-row--multiline { align-items: flex-start; padding: 23rpx 0; }
.info-row__label { width: 190rpx; flex: 0 0 auto; color: var(--muted); font-size: 23rpx; }
.info-row__content { display: flex; align-items: center; justify-content: flex-end; gap: 12rpx; min-width: 0; text-align: right; }
.info-row__content > text:first-child { font-size: 24rpx; line-height: 1.45; word-break: break-all; }
.info-row__copy { padding: 7rpx 10rpx; flex: 0 0 auto; border-radius: 8rpx; color: var(--forest-800); font-size: 18rpx; background: var(--forest-100); }
</style>
