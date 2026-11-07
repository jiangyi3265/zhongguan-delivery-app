<template>
	<view class="page complete-page">
		<AppHeader title="完成配送" :back="true" />
		<PrivacyGate @accepted="load">
		<view v-if="error" class="complete-body panel" role="alert">{{ error }}</view>
		<view v-else class="complete-body">
			<text class="complete-title">提交签收凭证</text><text class="complete-copy">请与收货人共同确认商品数量与包装</text>
			<view class="complete-summary"><view><text>收货地址</text><text>{{ task.deliveryAddress }}</text></view><view><text>本次货物</text><text>{{ totalQuantity }} 件</text></view><view><text>任务编号</text><text>{{ task.taskNo }}</text></view></view>
			<view class="section-heading photos-head"><text class="section-title">签收照片</text><text class="section-link">{{ photos.length }}/3</text></view>
			<view class="photos"><view v-for="(photo, index) in photos" :key="photo" class="photo"><image :src="photo" mode="aspectFill" /><text @tap="photos.splice(index, 1)">×</text></view><view v-if="photos.length < 3" class="photo photo--add" @tap="chooseImage"><view class="camera"></view><text>现场照片</text></view></view>
			<view class="section-heading signature-head"><text class="section-title">收货人签名</text><text class="section-link" @tap="signature = ''">清除</text></view>
			<input v-model="signature" @blur="signature = $event.detail.value" @confirm="signature = $event.detail.value" class="field signature-input" maxlength="60" placeholder="请输入现场签收人姓名" />
			<text class="field-label">交付备注</text><textarea v-model="remark" @blur="remark = $event.detail.value" class="textarea" placeholder="如有包装破损、数量差异，请在这里说明。" />
			<view class="confirm-row" @tap="checked = !checked"><view class="checkbox" :class="{ checked }">{{ checked ? '✓' : '' }}</view><text>收货人已确认本次货物数量和外包装状态。</text></view>
		</view>
		<view class="fixed-action"><button class="btn btn--primary" :disabled="loading || !!error || !checked || !signature || !photos.length || submitting" @tap="submit">{{ submitting ? '上传并提交中…' : '提交并完成配送' }}</button></view>
		</PrivacyGate>
	</view>
</template>

<script>
import AppHeader from '../../components/AppHeader.vue'
import { chooseProofImages } from '../../common/device.js'
import { getSessionRevision, api } from '../../common/api.js'
export default {
	components: { AppHeader },
	data: () => ({ id: null, task: { items: [] }, photos: [], signature: '', remark: '', checked: false, submitting: false, error: '', pageActive: true, pageRevision: getSessionRevision(), generation: 0, redirectTimer: null, loaded: false, loading: false }),
	computed: { totalQuantity() { return (this.task.items || []).reduce((total, item) => total + Number(item.quantity || 0), 0) } },
	onLoad(options) { this.id = options.id; return this.load() },
	onShow() { this.pageActive = true; if (this.pageRevision !== getSessionRevision()) { this.error = '账号已变化，请重新进入页面'; return }; if (!this.loaded && !this.loading) return this.$nextTick(() => { if (this.pageActive && !this.loaded && !this.loading) return this.load() }) },
	onHide() { this.leave() },
	onUnload() { this.leave() },
	methods: {
		current(generation) { return this.pageActive && generation === this.generation && this.pageRevision === getSessionRevision() },
		leave() { this.pageActive = false; this.generation++; this.loaded = false; this.loading = false; if (this.redirectTimer) { clearTimeout(this.redirectTimer); this.redirectTimer = null } },
		async load() { if (!this.privacyGranted || !this.id || this.pageRevision !== getSessionRevision()) return; const generation = ++this.generation; this.loading = true; this.error = ''; try { const task = await api.courierTask(this.id); if (!this.current(generation)) return; this.task = task; this.loaded = true; if (task.status !== 'IN_DELIVERY') { uni.showToast({ title: '当前任务不能提交签收', icon: 'none' }); return uni.redirectTo({ url: `/pages/courier/task?id=${this.id}` }) }; if (!this.signature) this.signature = task.contactName || '' } catch (error) { if (this.current(generation)) { this.task = { items: [] }; this.error = error.message }; if (!error.qicaiHandled) throw error } finally { if (generation === this.generation) this.loading = false } },
		chooseImage() { chooseProofImages(this.photos, photos => { this.photos = photos }) },
		async submit() {
			if (!this.current(this.generation) || this.error || this.loading || this.submitting || !this.checked || !this.signature || !this.photos.length) return
			const generation = this.generation; this.submitting = true
			try { const deliveryProofUrls = await api.uploadImages(this.photos, 'courier'); if (!this.current(generation)) return; await api.updateTask(this.id, { status: 'DELIVERED', deliveryProofUrls, signedName: this.signature, note: this.remark || '配送员完成交付' }); if (!this.current(generation)) return; uni.showToast({ title: '配送已完成', icon: 'success' }); this.redirectTimer = setTimeout(() => { if (this.current(generation)) uni.reLaunch({ url: '/pages/courier/home' }) }, 600) }
			catch (error) { if (!error.qicaiHandled) throw error }
			finally { this.submitting = false; if (generation !== this.generation && this.pageActive && this.pageRevision === getSessionRevision()) await this.load() }
		}
	}
}
</script>

<style scoped>
.complete-page { padding-bottom: 150rpx; }.complete-body { padding: 22rpx 32rpx 38rpx; }
.complete-title, .complete-copy { display: block; }.complete-title { font-size: 44rpx; font-weight: 850; }.complete-copy { margin-top: 8rpx; color: var(--muted); font-size: 22rpx; }
.complete-summary { margin-top: 28rpx; padding: 22rpx 24rpx; border-radius: 18rpx; background: #eee7dd; }.complete-summary view { display: flex; justify-content: space-between; padding: 7rpx 0; font-size: 23rpx; }.complete-summary text:first-child { color: var(--muted); }
.photos-head { margin-top: 30rpx; }.photos { display: flex; gap: 14rpx; }.photo { position: relative; width: calc((100% - 28rpx) / 3); height: 154rpx; border: 1rpx solid var(--line); border-radius: 14rpx; overflow: hidden; background: var(--sand-100); }.photo image { width: 100%; height: 100%; }.photo > text { position: absolute; right: 5rpx; top: 5rpx; display: flex; align-items: center; justify-content: center; width: 32rpx; height: 32rpx; border-radius: 50%; color: #fffdf8; background: rgba(38,51,31,.7); }.photo--add { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 9rpx; border-style: dashed; color: var(--muted); font-size: 20rpx; background: #f6ebdf; }.photo--add > text { position: static; width: auto; height: auto; color: var(--muted); background: none; }.camera { width: 44rpx; height: 34rpx; border: 3rpx solid var(--forest-700); border-radius: 7rpx; }
.signature-head { margin-top: 30rpx; }.signature { display: flex; align-items: center; justify-content: center; min-height: 154rpx; border: 1rpx solid var(--line); border-radius: 16rpx; background: #fffaf2; }.signature > text { color: var(--forest-800); font-family: cursive; font-size: 44rpx; letter-spacing: 10rpx; }.signature .signature__placeholder { color: var(--muted); font-family: inherit; font-size: 22rpx; letter-spacing: 0; }
.confirm-row { display: flex; gap: 14rpx; align-items: flex-start; margin-top: 24rpx; color: var(--muted); font-size: 22rpx; line-height: 1.5; }.checkbox { display: flex; align-items: center; justify-content: center; width: 32rpx; height: 32rpx; flex: 0 0 auto; border: 2rpx solid var(--line); border-radius: 8rpx; color: #fffdf8; }.checkbox.checked { border-color: var(--forest-800); background: var(--forest-800); }
</style>
