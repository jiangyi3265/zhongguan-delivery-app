<template>
	<view class="page check-page">
		<AppHeader title="取货核验" :back="true" />
		<PrivacyGate @accepted="load">
		<view v-if="error" class="check-body panel" role="alert">{{ error }}</view>
		<view v-else class="check-body">
			<text class="check-title">核验并装车</text><text class="check-copy">货物信息、数量及装车凭证须保持一致</text>
			<view class="warehouse panel"><view class="warehouse__icon">仓</view><text>{{ task.warehouseName }}</text><text class="warehouse__meta">{{ task.warehouseAddress }}</text></view>
			<view class="section-heading goods-head"><text class="section-title">商品核验</text><StatusTag :text="`已核验 ${checkedCount}/${goods.length}`" tone="green" /></view>
			<view v-for="(item, index) in goods" :key="item.name" class="check-goods" @tap="toggle(index)"><ProductThumb :product="item" /><view class="grow"><text>{{ item.name }}</text><text class="check-goods__meta">{{ item.spec }}</text></view><view class="check-box" :class="{ checked: item.checked }">{{ item.checked ? '✓' : '' }}</view></view>
			<view class="section-heading evidence-head"><text class="section-title">装车凭证</text><text class="section-link">必填</text></view>
			<view class="photos"><view v-for="(photo, index) in photos" :key="photo" class="photo"><image :src="photo" mode="aspectFill" /><text @tap="photos.splice(index, 1)">×</text></view><view v-if="photos.length < 3" class="photo photo--add" @tap="chooseImage"><view class="camera"></view><text>拍照上传</text></view></view>
			<view class="check-tip">全部商品核验无误并上传装车凭证后，才能开始配送。</view>
		</view>
		<view class="fixed-action"><button class="btn btn--primary" :disabled="loading || !!error || checkedCount < goods.length || !photos.length || submitting" @tap="start">{{ submitting ? '上传并同步中…' : '确认装车并开始配送' }}</button></view>
		</PrivacyGate>
	</view>
</template>

<script>
import AppHeader from '../../components/AppHeader.vue'
import ProductThumb from '../../components/ProductThumb.vue'
import StatusTag from '../../components/StatusTag.vue'
import { chooseProofImages } from '../../common/device.js'
import { getSessionRevision, api, productKind } from '../../common/api.js'
export default {
	components: { AppHeader, ProductThumb, StatusTag },
	data: () => ({ id: null, task: {}, goods: [], photos: [], submitting: false, error: '', pageActive: true, pageRevision: getSessionRevision(), generation: 0, redirectTimer: null, loaded: false, loading: false }),
	computed: { checkedCount() { return this.goods.filter(item => item.checked).length } },
	onLoad(options) { this.id = options.id; return this.load() },
	onShow() { this.pageActive = true; if (this.pageRevision !== getSessionRevision()) { this.error = '账号已变化，请重新进入页面'; return }; if (!this.loaded && !this.loading) return this.$nextTick(() => { if (this.pageActive && !this.loaded && !this.loading) return this.load() }) },
	onHide() { this.leave() },
	onUnload() { this.leave() },
	methods: {
		current(generation) { return this.pageActive && generation === this.generation && this.pageRevision === getSessionRevision() },
		leave() { this.pageActive = false; this.generation++; this.loaded = false; this.loading = false; if (this.redirectTimer) { clearTimeout(this.redirectTimer); this.redirectTimer = null } },
		async load() { if (!this.privacyGranted || !this.id || this.pageRevision !== getSessionRevision()) return; const generation = ++this.generation; this.loading = true; this.error = ''; try { const task = await api.courierTask(this.id); if (!this.current(generation)) return; const checked = new Set(this.goods.filter(item => item.checked).map(item => item.sku)); this.task = task; this.loaded = true; this.goods = (task.items || []).map(item => ({ ...item, name: item.productName, spec: `${item.quantity}${item.unit} · 待核验`, kind: productKind(item), checked: checked.has(item.sku) })) } catch (error) { if (this.current(generation)) { this.task = {}; this.goods = []; this.error = error.message }; if (!error.qicaiHandled) throw error } finally { if (generation === this.generation) this.loading = false } },
		toggle(index) { this.goods[index].checked = !this.goods[index].checked },
		chooseImage() { chooseProofImages(this.photos, photos => { this.photos = photos }) },
		async start() {
			if (!this.current(this.generation) || this.error || this.loading || this.submitting || !this.goods.length || this.checkedCount < this.goods.length || !this.photos.length) return
			const generation = this.generation; this.submitting = true
			try {
				// Resume from persisted state after partial success; never start the next
				// write after this page or its account has changed.
				let task = await api.courierTask(this.id); if (!this.current(generation)) return
				if (task.status === 'ASSIGNED') { const pickupProofUrls = await api.uploadImages(this.photos, 'courier'); if (!this.current(generation)) return; task = await api.updateTask(this.id, { status: 'PICKED_UP', pickupProofUrls, note: '货物核验完成' }); if (!this.current(generation)) return }
				if (task.status === 'PICKED_UP') { task = await api.updateTask(this.id, { status: 'IN_DELIVERY', note: '车辆已出发' }); if (!this.current(generation)) return }
				if (task.status === 'IN_DELIVERY') uni.redirectTo({ url: `/pages/courier/navigation?id=${this.id}` })
				else { uni.showToast({ title: '任务状态已更新，请查看最新任务', icon: 'none' }); uni.redirectTo({ url: `/pages/courier/task?id=${this.id}` }) }
			} catch (error) { if (!error.qicaiHandled) throw error }
			finally { this.submitting = false; if (generation !== this.generation && this.pageActive && this.pageRevision === getSessionRevision()) await this.load() }
		}
	}
}
</script>

<style scoped>
.check-page { padding-bottom: 150rpx; }.check-body { padding: 22rpx 32rpx 38rpx; }
.check-title, .check-copy { display: block; }.check-title { font-size: 44rpx; font-weight: 850; }.check-copy { margin-top: 8rpx; color: var(--muted); font-size: 22rpx; }
.warehouse { display: flex; flex-direction: column; align-items: center; margin-top: 28rpx; padding: 26rpx; text-align: center; }.warehouse__icon { display: flex; align-items: center; justify-content: center; width: 74rpx; height: 74rpx; margin-bottom: 14rpx; border-radius: 17rpx; color: #7a5b3b; background: var(--sand-300); }.warehouse > text { font-weight: 750; }.warehouse .warehouse__meta { margin-top: 7rpx; color: var(--muted); font-size: 20rpx; font-weight: 400; }
.goods-head { margin-top: 30rpx; }.check-goods { display: flex; align-items: center; gap: 16rpx; padding: 18rpx 0; border-bottom: 1rpx solid var(--line); }.check-goods text { display: block; font-size: 25rpx; font-weight: 700; }.check-goods .check-goods__meta { margin-top: 7rpx; color: var(--muted); font-size: 19rpx; font-weight: 400; }
.check-box { display: flex; align-items: center; justify-content: center; width: 38rpx; height: 38rpx; flex: 0 0 auto; border: 2rpx solid var(--line); border-radius: 9rpx; color: #fffdf8; font-size: 23rpx; }.check-box.checked { border-color: var(--success); background: var(--success); }
.evidence-head { margin-top: 30rpx; }.photos { display: flex; gap: 14rpx; }.photo { position: relative; width: calc((100% - 28rpx) / 3); height: 154rpx; border: 1rpx solid var(--line); border-radius: 14rpx; overflow: hidden; background: var(--sand-100); }.photo image { width: 100%; height: 100%; }.photo > text { position: absolute; right: 5rpx; top: 5rpx; display: flex; align-items: center; justify-content: center; width: 32rpx; height: 32rpx; border-radius: 50%; color: #fffdf8; background: rgba(38,51,31,.7); }
.photo--add { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 9rpx; border-style: dashed; color: var(--muted); font-size: 20rpx; background: #f6ebdf; }.photo--add > text { position: static; width: auto; height: auto; color: var(--muted); background: none; }.camera { width: 44rpx; height: 34rpx; border: 3rpx solid var(--forest-700); border-radius: 7rpx; }
.check-tip { margin-top: 24rpx; padding: 20rpx; border-radius: 14rpx; color: var(--muted); background: #f0ebe2; font-size: 21rpx; line-height: 1.5; }
</style>
