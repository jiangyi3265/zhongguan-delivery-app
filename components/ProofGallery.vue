<template>
	<view v-if="files.length" class="proof-gallery">
		<text class="section-title">{{ title }}</text>
		<text v-if="loading" class="proof-message">正在读取凭证…</text>
		<view v-if="error" class="proof-error" role="alert"><text>{{ error }}</text><button @tap="load">重新加载</button></view>
		<view class="proof-images"><image v-for="(image, index) in images" :key="image" :src="image" mode="aspectFill" class="proof-image" @tap="selected = image" @error="imageError" /></view>
		<view v-if="selected" class="proof-preview" @tap="selected = ''"><image :src="selected" mode="aspectFit" /><button @tap.stop="selected = ''">关闭凭证</button></view>
	</view>
</template>
<script>
import { api, releaseProof } from '../common/api.js'
export default {
	props: { files: { type: Array, default: () => [] }, role: { type: String, default: 'customer' }, title: { type: String, default: '配送凭证' } },
	data: () => ({ images: [], selected: '', loading: false, error: '', generation: 0 }),
	watch: { files: { deep: true, handler() { this.load() } }, role() { this.load() } },
	mounted() { this.sessionHandler = () => { this.clear(); this.error = '账号已变化，请重新进入详情' }; uni.$on('qicai-session-change', this.sessionHandler); this.load() },
	beforeUnmount() { uni.$off('qicai-session-change', this.sessionHandler); this.clear() },
	methods: {
		clear() { this.generation++; this.selected = ''; this.images.forEach(releaseProof); this.images = []; this.loading = false },
		async load() {
			this.clear(); this.error = ''; const generation = this.generation
			if (!this.files.length) return
			this.loading = true
			const paths = await Promise.all(this.files.map(async file => { try { return await api.downloadProof(file, this.role) } catch (error) { return { error: error.message } } }))
			if (generation !== this.generation) { paths.filter(path => typeof path === 'string').forEach(releaseProof); return }
			this.images = paths.filter(path => typeof path === 'string'); this.error = paths.find(path => path.error)?.error || ''; this.loading = false
		},
		imageError() { this.error = '凭证图片未能显示，请重新加载' }
	}
}
</script>
<style scoped>
.proof-gallery { margin-top: 28rpx; padding-top: 24rpx; border-top: 1rpx solid var(--line); }.proof-message { display: block; padding: 18rpx 0; color: var(--muted); font-size: 24rpx; }.proof-images { display: flex; flex-wrap: wrap; gap: 14rpx; margin-top: 18rpx; }.proof-image { width: 190rpx; height: 160rpx; border-radius: 12rpx; background: var(--sand-100); }.proof-error { color: var(--danger); font-size: 24rpx; padding: 14rpx 0; }.proof-error button { display: inline-block; margin: 12rpx 0; padding: 12rpx 20rpx; font-size: 24rpx; line-height: 1.5; color: var(--forest-800); background: var(--sand-100); }.proof-preview { position: fixed; inset: 0; z-index: 1000; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24rpx; background: rgba(0,0,0,.9); }.proof-preview image { width: 94vw; height: 75vh; }.proof-preview button { padding: 20rpx 36rpx; color: var(--ink); font-size: 28rpx; line-height: 1.5; }
</style>
