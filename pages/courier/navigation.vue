<template>
	<view class="page navigation-page">
		<AppHeader title="配送导航" :back="true" />
		<view class="nav-panel panel">
			<view v-if="loading" role="status">正在核对配送信息…</view>
			<view v-else-if="error" role="alert">{{ error }}<button class="btn btn--outline" @tap="load">重试</button></view>
			<template v-else-if="task.id">
				<StatusTag :text="statusText(task.status)" tone="green" />
				<text class="nav-title">收货地点</text>
				<text class="nav-address">{{ task.deliveryAddress }}</text>
				<text class="nav-contact">{{ task.contactName }} · {{ task.contactPhone }}</text>
				<view class="nav-note">{{ hasLocation ? '导航地点：' + task.deliveryLocationName : '该订单尚未选择导航地点，请联系客户在订单详情补选。' }}</view>
				<text v-if="!nativeLocation" class="nav-note">请在微信小程序中打开地图导航。</text>
				<button v-if="hasLocation && nativeLocation" class="btn btn--primary" :disabled="opening" @tap="openMap">{{ opening ? '打开地图中…' : '打开微信地图导航' }}</button>
				<button class="btn btn--outline contact-action" @tap="call">联系收货人</button>
				<text class="nav-note">导航使用订单保存的地点。到达后请核对详细地址与收货人，再提交签收凭证。</text>
			</template>
		</view>
		<view class="fixed-action"><button class="btn btn--primary" :disabled="loading || !!error || task.status !== 'IN_DELIVERY'" @tap="arrive">到达收货点</button></view>
	</view>
</template>

<script>
import AppHeader from '../../components/AppHeader.vue'
import StatusTag from '../../components/StatusTag.vue'
import { callContact } from '../../common/device.js'
import { api, getSessionRevision, statusText } from '../../common/api.js'
import { canChooseLocation, hasDeliveryLocation, openDeliveryLocation } from '../../common/location.js'
export default {
	components: { AppHeader, StatusTag },
	data: () => ({ id: null, task: {}, error: '', loading: false, opening: false, pageActive: true, pageRevision: getSessionRevision(), generation: 0, nativeLocation: canChooseLocation() }),
	computed: { hasLocation() { return hasDeliveryLocation(this.task) } },
	onLoad(options) { this.id = options.id },
	onShow() { this.pageActive = true; return this.load() },
	onHide() { this.pageActive = false; this.generation++; this.loading = false },
	onUnload() { this.pageActive = false; this.generation++; this.loading = false },
	methods: {
		statusText,
		current(generation) { return this.pageActive && generation === this.generation && this.pageRevision === getSessionRevision() },
		async load() {
			if (!this.id) return
			if (this.pageRevision !== getSessionRevision()) { this.task = {}; this.error = '账号已变化，请重新进入页面'; return }
			const generation = ++this.generation; this.loading = true; this.error = ''; this.task = {}
			try { const task = await api.courierTask(this.id); if (!this.current(generation)) return; this.task = task; if (task.status !== 'IN_DELIVERY') { uni.showToast({ title: '任务状态已更新，请查看配送任务', icon: 'none' }); uni.redirectTo({ url: `/pages/courier/task?id=${this.id}` }) } }
			catch (error) { if (this.current(generation)) this.error = error.message; if (!error.qicaiHandled) throw error }
			finally { if (generation === this.generation) this.loading = false }
		},
		async openMap() { if (this.loading || this.error || this.opening || !this.current(this.generation)) return; this.opening = true; try { await openDeliveryLocation(this.task) } finally { this.opening = false } },
		call() { if (!this.loading && !this.error && this.current(this.generation)) callContact(this.task.contactPhone) },
		arrive() { if (!this.loading && !this.error && this.current(this.generation) && this.task.status === 'IN_DELIVERY') uni.navigateTo({ url: `/pages/courier/complete?id=${this.id}` }) }
	}
}
</script>

<style scoped>
.navigation-page { padding-bottom: 160rpx; }
.nav-panel { margin: 24rpx 28rpx; padding: 28rpx; }
.nav-title, .nav-address, .nav-contact, .nav-note { display: block; }
.nav-title { margin-top: 28rpx; color: var(--muted); font-size: 23rpx; }
.nav-address { margin-top: 12rpx; font-size: 32rpx; font-weight: 750; line-height: 1.6; }
.nav-contact { margin-top: 20rpx; font-size: 25rpx; }
.nav-note { margin: 24rpx 0; color: var(--muted); font-size: 23rpx; line-height: 1.6; }
.contact-action { margin-top: 20rpx; }
</style>
