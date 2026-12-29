<template>
	<view class="page task-page">
		<AppHeader title="配送任务" :back="true" />
		<view v-if="!id" class="task-body panel" role="alert">未找到任务编号，请从配送任务列表进入。<button class="btn btn--outline" @tap="browse">返回首页</button></view>
		<PrivacyGate v-else @accepted="load">
		<view v-if="loading" class="task-body panel">正在加载任务…</view>
		<view v-else-if="error" class="task-body panel" role="alert">{{ error }}<button class="btn btn--outline" @tap="load">重新加载</button></view>
		<view v-else-if="task.id" class="task-body">
			<view class="task-id"><text>任务编号 {{ task.id }}</text><StatusTag :text="task.status" tone="sand" /></view>
			<view class="dark-route">
				<view class="dark-route__item"><text class="dark-route__point">仓</text><view><text>{{ task.warehouseName }}</text><text class="dark-route__meta">{{ task.warehouseAddress }}</text></view></view>
				<view class="dark-route__line"></view>
				<view class="dark-route__item"><text class="dark-route__point dark-route__point--end">送</text><view><text v-if="task.forwardWarehouse">前置仓：{{ task.forwardWarehouse.name }}</text><text>{{ task.deliveryAddress }}</text><text v-if="task.forwardWarehouse && task.forwardWarehouse.openingHours" class="dark-route__meta">营业时间：{{ task.forwardWarehouse.openingHours }}</text><text class="dark-route__meta">{{ task.contactName }}</text></view></view>
			</view>
			<view v-if="task.pickupCode" class="panel" style="padding:28rpx;margin:24rpx 0;font-size:34rpx">客户提货码：{{ task.pickupCode }}{{ task.pickupCodeValid ? '' : '（已失效）' }}</view><view class="contact"><view class="contact__avatar">{{ (task.contactName || '收').slice(0, 1) }}</view><view class="grow"><text>{{ task.contact }}</text><text class="contact__meta">{{ task.phone }}</text></view><button @tap="call">电话</button></view>
			<view class="section-heading product-head"><text class="section-title">配送商品</text><text class="section-link">共 {{ totalQuantity }} 件</text></view>
			<view v-for="item in task.items" :key="item.sku" class="goods"><ProductThumb :product="item" /><view class="grow"><text>{{ item.productName }}</text><text class="goods__meta">SKU: {{ item.sku }} · {{ item.quantity }}{{ item.unit }}</text></view><text class="goods__weight">核对数量</text></view>
			<ProofGallery v-if="showProofs" :files="task.pickupProofUrls || []" role="courier" title="装车凭证" />
			<ProofGallery v-if="showProofs" :files="task.deliveryProofUrls || []" role="courier" title="签收凭证" />
			<view v-if="task.statusRaw === 'EXCEPTION'" class="exception-panel"><text>配送已暂停</text><view>排除异常后可恢复至{{ statusText(task.exceptionFrom) }}，恢复不会跳过取货或签收。</view></view><view v-if="['ASSIGNED', 'PICKED_UP', 'IN_DELIVERY'].includes(task.statusRaw)" class="exception-panel"><textarea v-model="exceptionNote" @blur="exceptionNote = $event.detail.value" maxlength="200" placeholder="填写实际异常情况，例如车辆故障" /><button class="btn btn--outline" :disabled="busy || !exceptionNote.trim()" @tap="reportException">上报配送异常</button></view><view class="requirements"><text class="section-title">配送要求</text><view>取货、开始配送和签收均会实时同步给客户与运营后台。</view><view class="info-line"><text>预约时段</text><text>{{ task.deliveryWindow || '待预约' }}</text></view><view class="info-line"><text>签收方式</text><text>照片 + 收货人签名</text></view></view>
		</view>
		<view v-if="!loading && !error && task.id" class="fixed-action"><button class="btn btn--outline" :disabled="!task.contactPhone" @tap="call">联系收货人</button><button class="btn btn--primary" :disabled="busy || task.statusRaw === 'DELIVERED' || (task.statusRaw === 'EXCEPTION' && !task.exceptionFrom)" @tap="handleAction">{{ primaryAction }}</button></view>
		</PrivacyGate>
	</view>
</template>

<script>
import AppHeader from '../../components/AppHeader.vue'
import ProductThumb from '../../components/ProductThumb.vue'
import StatusTag from '../../components/StatusTag.vue'
import ProofGallery from '../../components/ProofGallery.vue'
import { callContact } from '../../common/device.js'
import { api, productKind, statusText, getSessionRevision } from '../../common/api.js'
export default {
	components: { AppHeader, ProductThumb, StatusTag, ProofGallery },
	data: () => ({ id: null, task: { items: [] }, error: '', loading: true, busy: false, exceptionNote: '', showProofs: false, loadGeneration: 0, pageActive: true, pageRevision: getSessionRevision(), pageGeneration: 0 }),
	computed: { totalQuantity() { return (this.task.items || []).reduce((total, item) => total + Number(item.quantity || 0), 0) }, primaryAction() { if (this.busy) return '处理中…'; if (this.task.statusRaw === 'EXCEPTION') return this.task.exceptionFrom ? `恢复至${statusText(this.task.exceptionFrom)}` : '请联系运营核查'; return ({ ASSIGNED: '前往取货', PICKED_UP: '开始配送', IN_DELIVERY: '继续配送', DELIVERED: '任务已完成' })[this.task.statusRaw] || '查看任务' } },
	onLoad(options) { this.id = /^[1-9]\d*$/.test(options.id || '') ? options.id : null },
	onShow() {
		this.pageActive = true; this.pageGeneration++
		// H5 KeepAlive must finish activating the existing textarea before load
		// clears its conditional parent. Do not refresh after a quick departure.
		const generation = ++this.loadGeneration
		return this.$nextTick(() => { if (generation === this.loadGeneration) return this.load() })
	},
	onHide() { this.pageActive = false; this.pageGeneration++; this.showProofs = false; this.loadGeneration++ },
	onUnload() { this.pageActive = false; this.pageGeneration++; this.showProofs = false; this.loadGeneration++ },
	methods: {
		browse() { uni.reLaunch({ url: '/pages/index/index' }) },
		current(generation) { return this.pageActive && generation === this.pageGeneration && this.pageRevision === getSessionRevision() },
		async load() {
			if (!this.id || !this.privacyGranted) { this.loading = false; return }
			if (this.pageRevision !== getSessionRevision()) { this.task = { items: [] }; this.showProofs = false; this.loading = false; this.error = '账号已变化，请重新进入页面'; return }
			const sequence = ++this.loadGeneration, generation = this.pageGeneration; this.loading = true; this.error = ''; this.showProofs = false; this.task = { items: [] }
			try { const task = await api.courierTask(this.id); if (sequence !== this.loadGeneration || !this.current(generation)) return; this.showProofs = true; this.task = { ...task, statusRaw: task.status, status: statusText(task.status), contact: `${task.contactName} · 收货联系人`, phone: task.contactPhone } }
			catch (error) { if (sequence === this.loadGeneration && this.current(generation)) this.error = error.message; if (!error.qicaiHandled) throw error }
			finally { if (sequence === this.loadGeneration && this.current(generation)) this.loading = false }
		},
		productKind, statusText,
		async reconcileAfterAction(generation) { this.busy = false; if (generation !== this.pageGeneration && this.pageActive && this.pageRevision === getSessionRevision()) await this.load() },
		async reportException() {
			if (this.busy || !this.exceptionNote.trim() || !this.current(this.pageGeneration)) return
			const generation = this.pageGeneration; this.busy = true
			try { await api.updateTask(this.id, { status: 'EXCEPTION', note: this.exceptionNote.trim() }); if (!this.current(generation)) return; this.exceptionNote = ''; await this.load() }
			catch (error) { if (this.current(generation)) await this.load(); if (!error.qicaiHandled) throw error }
			finally { await this.reconcileAfterAction(generation) }
		},
		async resume() {
			if (this.busy || !this.current(this.pageGeneration)) return
			const generation = this.pageGeneration, version = this.task.version; this.busy = true
			try { const result = await new Promise(resolve => uni.showModal({ title: '恢复配送', content: `请确认异常已排除。恢复后回到${statusText(this.task.exceptionFrom)}。`, success: resolve, fail: () => resolve({ confirm: false }) })); if (!result.confirm || !this.current(generation)) return; await api.resumeTask(this.id, { version }); if (!this.current(generation)) return; await this.load(); if (this.current(generation)) uni.showToast({ title: '已恢复原阶段', icon: 'none' }) }
			catch (error) { if (this.current(generation)) await this.load(); if (!error.qicaiHandled) throw error }
			finally { await this.reconcileAfterAction(generation) }
		},
		call() { if (this.current(this.pageGeneration)) callContact(this.task.contactPhone) },
		async handleAction() {
			if (this.error || !this.task.id || this.busy || !this.current(this.pageGeneration)) return
			if (this.task.statusRaw === 'EXCEPTION') return this.resume()
			const generation = this.pageGeneration; this.busy = true
			try { if (this.task.statusRaw === 'ASSIGNED') return uni.navigateTo({ url: `/pages/courier/check?id=${this.task.id}` }); if (this.task.statusRaw === 'PICKED_UP') { const task = await api.updateTask(this.task.id, { status: 'IN_DELIVERY', note: '车辆已出发' }); if (!this.current(generation)) return; this.task.statusRaw = task.status } if (this.current(generation) && this.task.statusRaw === 'IN_DELIVERY') uni.navigateTo({ url: `/pages/courier/navigation?id=${this.task.id}` }) }
			catch (error) { if (this.current(generation)) await this.load(); if (!error.qicaiHandled) throw error }
			finally { await this.reconcileAfterAction(generation) }
		}
	}
}
</script>

<style scoped>
.exception-panel { margin-top: 24rpx; padding: 22rpx; border: 1rpx solid var(--line); border-radius: 14rpx; background: var(--sand-100); font-size: 24rpx; line-height: 1.6; }.exception-panel textarea { width: 100%; height: 100rpx; margin-bottom: 16rpx; }
.task-page { padding-bottom: 150rpx; }
.task-body { padding: 14rpx 28rpx 36rpx; }
.task-id { display: flex; align-items: center; justify-content: space-between; margin-bottom: 18rpx; color: var(--muted); font-size: 21rpx; }
.dark-route { padding: 25rpx; border-radius: 20rpx; color: #fffdf8; background: var(--forest-950); }
.dark-route__item { display: flex; align-items: center; gap: 17rpx; }.dark-route__item text { display: block; font-size: 27rpx; font-weight: 700; }.dark-route__item .dark-route__meta { margin-top: 6rpx; color: rgba(255,255,255,.55); font-size: 20rpx; font-weight: 400; }
.dark-route__point { display: flex !important; align-items: center; justify-content: center; width: 50rpx; height: 50rpx; flex: 0 0 auto; border-radius: 14rpx; color: var(--forest-950); font-size: 19rpx !important; background: var(--sand-300); }
.dark-route__point--end { color: #fffdf8; background: var(--forest-700); }
.dark-route__line { width: 2rpx; height: 32rpx; margin: 3rpx 0 3rpx 24rpx; background: rgba(255,255,255,.23); }
.contact { display: flex; align-items: center; gap: 15rpx; padding: 24rpx 4rpx; border-bottom: 1rpx solid var(--line); }
.contact__avatar { display: flex; align-items: center; justify-content: center; width: 58rpx; height: 58rpx; border-radius: 50%; background: var(--forest-100); }
.contact text { display: block; font-weight: 700; }.contact .contact__meta { margin-top: 5rpx; color: var(--muted); font-size: 20rpx; font-weight: 400; }
.contact button { height: 54rpx; margin: 0; padding: 0 22rpx; border-radius: 12rpx; color: #fffdf8; background: var(--forest-800); font-size: 21rpx; line-height: 54rpx; }
.product-head { margin-top: 26rpx; }
.goods { display: flex; align-items: center; gap: 16rpx; padding: 18rpx 0 24rpx; border-bottom: 1rpx solid var(--line); }
.goods text { display: block; font-size: 25rpx; font-weight: 700; }.goods .goods__meta { margin-top: 7rpx; color: var(--muted); font-size: 19rpx; font-weight: 400; }
.goods__weight { align-self: flex-end; font-size: 20rpx !important; font-weight: 600 !important; }
.requirements { padding-top: 30rpx; }.requirements > view:first-of-type { margin-top: 18rpx; padding: 20rpx; border-radius: 14rpx; color: #7a613f; background: #f4dfc4; font-size: 22rpx; line-height: 1.5; }
.info-line { display: flex; align-items: center; justify-content: space-between; padding: 22rpx 0; border-bottom: 1rpx solid var(--line); font-size: 24rpx; }.info-line text:first-child { color: var(--muted); }
</style>
