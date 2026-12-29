<template>
	<view class="page page--canvas courier-home">
		<view class="courier-head">
			<text class="courier-head__date">{{ today }}</text><text class="courier-head__title">你好，{{ profile.name || '配送员' }}</text><view class="courier-head__avatar">{{ (profile.name || '配').slice(0,1) }}</view>
		</view>
		<view class="availability"><view><text class="availability__label">当前状态</text><text class="availability__value">{{ !availabilityReady ? '状态待核对' : availabilityBusy ? '正在同步…' : available ? '接单中' : '暂停接单' }}</text></view><switch :checked="available" :disabled="availabilityBusy || !availabilityReady" color="#e3bf99" @change="changeAvailability" /></view>
		<view v-if="availabilityError" class="availability-error panel" role="alert">{{ availabilityError }}<button class="btn btn--outline" :disabled="availabilityBusy" @tap="loadAvailability">重试接单状态</button></view>
		<view class="metrics"><view><text>{{ summary.total }}</text><text class="metric-label">全部任务</text></view><view><text>{{ activeCount }}</text><text class="metric-label">配送中</text></view><view><text>{{ completedCount }}</text><text class="metric-label">已完成</text></view></view>
		<view class="section tasks-section">
			<view class="section-heading"><text class="section-title">配送任务</text><text class="section-link">实时同步</text></view>
			<view v-if="error" class="list-message" role="alert">{{ error }}<button class="btn btn--outline" @tap="load">重试任务</button></view>
			<view v-if="loading" class="list-message" role="status">正在加载任务…</view>
			<view v-for="task in tasks" :key="task.id" class="task panel">
				<view class="task__top"><text>任务 {{ task.id }}</text><StatusTag :text="task.status" tone="sand" /></view>
				<view class="task__route"><view class="route-point route-point--from">仓</view><view class="grow"><text>{{ task.from }}</text><text class="task__route-meta">{{ task.warehouseAddress }}</text></view></view>
				<view class="task__route"><view class="route-point route-point--to">送</view><view class="grow"><text>{{ task.to }}</text><text class="task__route-meta">{{ task.window }}</text></view></view>
				<view v-if="task.pickupCode" class="task__route">客户提货码：{{ task.pickupCode }}{{ task.pickupCodeValid ? '' : '（已失效）' }}</view><view class="task__bottom"><text class="muted">预计里程 {{ task.distance }}</text><button @tap="openTask(task)">查看任务</button></view>
			</view>
			<view v-if="!loading && !error && !tasks.length" class="panel" style="padding:50rpx;text-align:center;color:var(--muted)">暂无配送任务</view>
			<view v-if="total > pageSize" class="list-pagination"><button :disabled="loading || pageNum <= 1" @tap="changePage(-1)">上一页</button><text>{{ pageNum }} / {{ Math.ceil(total / pageSize) }}</text><button :disabled="loading || pageNum * pageSize >= total" @tap="changePage(1)">下一页</button></view>
		</view>
		<CourierTabbar :active="filterStatus === 'IN_DELIVERY' ? 'active' : 'tasks'" />
	</view>
</template>

<script>
import CourierTabbar from '../../components/CourierTabbar.vue'
import StatusTag from '../../components/StatusTag.vue'
import { api, statusText, getSessionRevision } from '../../common/api.js'
export default {
	components: { CourierTabbar, StatusTag },
	data() { const profile = uni.getStorageSync('qc_courier_profile') || {}; return { available: profile.available === true, tasks: [], profile, loading: false, filterStatus: '', generation: 0, pageActive: true, availabilityBusy: false, availabilityReady: false, availabilityError: '', availabilitySequence: 0, loadSequence: 0, error: '', pageNum: 1, pageSize: 20, total: 0, summary: { total: 0, assigned: 0, pickedUp: 0, inDelivery: 0, delivered: 0 } } },
	computed: {
		today() { return new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' }) },
		activeCount() { return Number(this.summary.assigned) + Number(this.summary.pickedUp) + Number(this.summary.inDelivery) },
		completedCount() { return this.summary.delivered }
	},
	onLoad(options) { this.filterStatus = options.status || '' },
	onShow() { this.pageActive = true; this.generation++; this.availabilityReady = false; return Promise.all([this.load(), this.loadAvailability()]) },
	onHide() { this.pageActive = false; this.generation++; this.availabilityReady = false },
	onUnload() { this.pageActive = false; this.generation++; this.availabilityReady = false },
	methods: {
		changePage(step) { if (this.loading) return; this.pageNum = Math.max(1, Math.min(Math.ceil(this.total / this.pageSize), this.pageNum + step)); return this.load() },
		async load() {
			const generation = this.generation, revision = getSessionRevision(), sequence = ++this.loadSequence
			this.loading = true; this.error = ''; this.tasks = []
			const query = { status: this.filterStatus, pageNum: this.pageNum, pageSize: this.pageSize }
			try {
				let result = await api.courierTasks(query)
				if (!this.current(generation, revision) || sequence !== this.loadSequence) return
				while (query.pageNum > Math.max(1, Math.ceil(result.total / query.pageSize))) {
					query.pageNum = Math.max(1, Math.ceil(result.total / query.pageSize))
					result = await api.courierTasks(query)
					if (!this.current(generation, revision) || sequence !== this.loadSequence) return
				}
				this.total = result.total; this.pageNum = result.pageNum; this.summary = result.summary; this.tasks = result.rows.map(item => ({ ...item, statusRaw: item.status, status: statusText(item.status), from: item.warehouseName, to: item.deliveryAddress, contact: `${item.contactName} · 收货联系人`, phone: item.contactPhone, window: item.deliveryWindow || '待预约', distance: `${item.distanceKm || 0}km` }))
			}
			catch (error) { if (this.current(generation, revision) && sequence === this.loadSequence) this.error = error.message; if (!error.qicaiHandled) throw error }
			finally { if (this.current(generation, revision) && sequence === this.loadSequence) this.loading = false }
		},
		current(generation, revision) { return this.pageActive && generation === this.generation && revision === getSessionRevision() },
		applyAvailability(profile) {
			if (typeof profile?.available !== 'boolean') { this.availabilityReady = false; const error = new Error('接单状态格式异常，请重试或联系运营'); error.qicaiHandled = true; throw error }
			this.profile = profile; this.available = profile.available; this.availabilityReady = true; uni.setStorageSync('qc_courier_profile', profile)
		},
		async loadAvailability() {
			const generation = this.generation, revision = getSessionRevision(), sequence = ++this.availabilitySequence
			this.availabilityError = ''; this.availabilityReady = false
			try { const profile = await api.courierAvailability(); if (this.current(generation, revision) && sequence === this.availabilitySequence) this.applyAvailability(profile) }
			catch (error) { if (this.current(generation, revision) && sequence === this.availabilitySequence) this.availabilityError = error.message; if (!error.qicaiHandled) throw error }
		},
		async changeAvailability(event) {
			if (this.availabilityBusy || !this.availabilityReady) return
			const generation = this.generation, revision = getSessionRevision(), next = Boolean(event.detail.value); this.availabilityBusy = true; this.availabilityError = ''; this.available = next
			try { const profile = await api.setAvailability(next); if (this.current(generation, revision)) this.applyAvailability(profile) }
			catch (error) { if (this.current(generation, revision)) { this.availabilityReady = false; await this.loadAvailability() }; if (!error.qicaiHandled) throw error }
			finally {
				this.availabilityBusy = false
				if (generation === this.generation && revision !== getSessionRevision()) { this.availabilityReady = false; this.availabilityError = '账号已变化，请重新进入页面' }
				if (generation !== this.generation && revision === getSessionRevision() && this.pageActive) await this.loadAvailability()
			}
		},
		openTask(task) { uni.navigateTo({ url: `/pages/courier/task?id=${task.id}` }) }
	}
}
</script>

<style scoped>
.list-message { padding: 24rpx; text-align: center; color: var(--muted); }.list-pagination { display: flex; align-items: center; gap: 16rpx; font-size: 22rpx; }.list-pagination button { font-size: 23rpx; }
.availability-error { margin: 20rpx 28rpx; padding: 24rpx; color: var(--muted); line-height: 1.6; }.availability-error button { margin-top: 16rpx; }
.courier-head { position: relative; padding: calc(70rpx + env(safe-area-inset-top)) 34rpx 24rpx; }
.courier-head__date, .courier-head__title { display: block; }
.courier-head__date { color: var(--muted); font-size: 21rpx; }
.courier-head__title { margin-top: 9rpx; font-size: 44rpx; font-weight: 850; letter-spacing: -1rpx; }
.courier-head__avatar { position: absolute; right: 34rpx; bottom: 32rpx; display: flex; align-items: center; justify-content: center; width: 66rpx; height: 66rpx; border-radius: 18rpx; color: var(--forest-950); background: var(--sand-100); }
.availability { display: flex; align-items: center; justify-content: space-between; margin: 0 28rpx; padding: 24rpx 26rpx; border-radius: 18rpx; color: #fffdf8; background: var(--forest-800); }
.availability__label, .availability__value { display: block; }
.availability__label { color: rgba(255,255,255,.59); font-size: 20rpx; }
.availability__value { margin-top: 7rpx; font-size: 27rpx; font-weight: 750; }
.metrics { display: flex; margin: 28rpx; }
.metrics view { position: relative; display: flex; flex: 1; flex-direction: column; align-items: center; gap: 6rpx; }
.metrics view:not(:last-child)::after { content: ''; position: absolute; right: 0; top: 10rpx; width: 1rpx; height: 58rpx; background: var(--line); }
.metrics text { font-size: 39rpx; font-weight: 800; }.metrics .metric-label { color: var(--muted); font-size: 21rpx; font-weight: 400; }
.tasks-section { padding-top: 10rpx; }
.task { margin-bottom: 18rpx; padding: 22rpx; }
.task__top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 18rpx; font-size: 22rpx; }
.task__route { position: relative; display: flex; align-items: center; gap: 15rpx; min-height: 74rpx; }
.task__route:first-of-type::after { content: ''; position: absolute; left: 23rpx; top: 55rpx; width: 2rpx; height: 40rpx; background: var(--line); }
.task__route text { display: block; font-size: 25rpx; font-weight: 700; }.task__route .task__route-meta { margin-top: 5rpx; color: var(--muted); font-size: 19rpx; font-weight: 400; }
.route-point { display: flex; align-items: center; justify-content: center; width: 48rpx; height: 48rpx; flex: 0 0 auto; border-radius: 13rpx; font-size: 20rpx; font-weight: 750; }
.route-point--from { color: #795d40; background: var(--sand-100); }.route-point--to { color: #fffdf8; background: var(--forest-700); }
.task__bottom { display: flex; align-items: center; justify-content: space-between; margin-top: 18rpx; padding-top: 18rpx; border-top: 1rpx solid var(--line); font-size: 21rpx; }
.task__bottom button { height: 58rpx; margin: 0; padding: 0 24rpx; border-radius: 12rpx; color: #fffdf8; background: var(--forest-800); font-size: 22rpx; line-height: 58rpx; }
</style>
