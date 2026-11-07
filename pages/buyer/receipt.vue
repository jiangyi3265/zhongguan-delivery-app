<template>
	<view class="page receipt-page">
		<AppHeader title="确认收货" :back="true" />
		<PrivacyGate @accepted="load">
		<view v-if="error" class="receipt-body panel" role="alert">{{ error }}</view>
		<view v-else class="receipt-body">
			<text class="receipt-title">上传签收凭证</text><text class="receipt-copy">请确认商品数量与外包装无误后提交</text>
			<view class="receipt-summary"><view><text>订单编号</text><text>{{ order.orderNo }}</text></view><view><text>商品数量</text><text>{{ item.quantity || 0 }} {{ item.unit || '' }}</text></view><view><text>配送员</text><text>{{ delivery.courierName || '-' }}</text></view></view>
			<view class="section-heading upload-head"><text class="section-title">收货凭证</text><text class="section-link">至少上传 1 张</text></view>
			<view class="photos">
				<view v-for="(photo, index) in photos" :key="photo" class="photo"><image :src="photo" mode="aspectFill" /><text @tap="remove(index)">×</text></view>
				<view v-if="photos.length < 3" class="photo photo--add" @tap="chooseImage"><view class="camera"></view><text>拍照上传</text></view>
			</view>
			<text class="field-label">签收备注</text><textarea v-model="remark" @blur="remark = $event.detail.value" class="textarea" placeholder="商品数量无误，外包装完好。如有异常请在这里说明。" />
			<view class="check-row" @tap="checked = !checked"><view class="checkbox" :class="{ checked }">{{ checked ? '✓' : '' }}</view><text>我已核对商品数量、规格与外包装，确认本次收货无误。</text></view>
			<view class="receipt-tip">提交后本次配送将完成。如发现问题，请先通过订单详情联系配送员或运营人员。</view>
		</view>
		<view class="fixed-action"><button class="btn btn--primary" :disabled="loading || !!error || !checked || !photos.length || submitting" @tap="submit">{{ submitting ? '上传并提交中…' : '确认收货并提交' }}</button></view>
		</PrivacyGate>
	</view>
</template>

<script>
import AppHeader from '../../components/AppHeader.vue'
import { chooseProofImages } from '../../common/device.js'
import { getSessionRevision, api } from '../../common/api.js'
export default {
	components: { AppHeader },
	data: () => ({ id: null, order: {}, item: {}, delivery: {}, photos: [], remark: '', checked: false, submitting: false, error: '', pageActive: true, pageRevision: getSessionRevision(), generation: 0, redirectTimer: null, loaded: false, loading: false }),
	onLoad(options) { this.id = options.id; return this.load() },
	onShow() { this.pageActive = true; if (this.pageRevision !== getSessionRevision()) { this.error = '账号已变化，请重新进入页面'; return }; if (!this.loaded && !this.loading) return this.$nextTick(() => { if (this.pageActive && !this.loaded && !this.loading) return this.load() }) },
	onHide() { this.leave() },
	onUnload() { this.leave() },
	methods: {
		current(generation) { return this.pageActive && generation === this.generation && this.pageRevision === getSessionRevision() },
		leave() { this.pageActive = false; this.generation++; this.loaded = false; this.loading = false; if (this.redirectTimer) { clearTimeout(this.redirectTimer); this.redirectTimer = null } },
		async load() { if (!this.privacyGranted || !this.id || this.pageRevision !== getSessionRevision()) return; const generation = ++this.generation; this.loading = true; this.error = ''; try { const order = await api.order(this.id); if (!this.current(generation)) return; this.order = order; this.loaded = true; if (order.status !== 'IN_DELIVERY' || order.delivery?.status !== 'IN_DELIVERY') { uni.showToast({ title: '当前订单不能确认收货', icon: 'none' }); return uni.redirectTo({ url: `/pages/buyer/delivery?id=${this.id}` }) }; this.item = order.items?.[0] || {}; this.delivery = order.delivery || {} } catch (error) { if (this.current(generation)) { this.order = {}; this.error = error.message }; if (!error.qicaiHandled) throw error } finally { if (generation === this.generation) this.loading = false } },
		chooseImage() { chooseProofImages(this.photos, photos => { this.photos = photos }) },
		remove(index) { this.photos.splice(index, 1) },
		async submit() {
			if (!this.current(this.generation) || this.error || this.loading || this.submitting || !this.checked || !this.photos.length) return
			const generation = this.generation; this.submitting = true
			try { const proofUrls = await api.uploadImages(this.photos); if (!this.current(generation)) return; await api.receipt(this.id, { signedName: this.order.contactName, proofUrls, remark: this.remark }); if (!this.current(generation)) return; uni.showToast({ title: '收货成功', icon: 'success' }); this.redirectTimer = setTimeout(() => { if (this.current(generation)) uni.redirectTo({ url: '/pages/buyer/orders' }) }, 500) }
			catch (error) { if (!error.qicaiHandled) throw error }
			finally { this.submitting = false; if (generation !== this.generation && this.pageActive && this.pageRevision === getSessionRevision()) await this.load() }
		}
	}
}
</script>

<style scoped>
.receipt-page { padding-bottom: 150rpx; }
.receipt-body { padding: 24rpx 34rpx 40rpx; }
.receipt-title, .receipt-copy { display: block; }
.receipt-title { font-size: 46rpx; font-weight: 850; letter-spacing: -1rpx; }
.receipt-copy { margin-top: 10rpx; color: var(--muted); font-size: 23rpx; }
.receipt-summary { margin-top: 30rpx; padding: 22rpx 24rpx; border-radius: 18rpx; background: #eee7dd; }
.receipt-summary view { display: flex; justify-content: space-between; padding: 7rpx 0; font-size: 23rpx; }
.receipt-summary text:first-child { color: var(--muted); }
.upload-head { margin-top: 36rpx; }
.photos { display: flex; gap: 14rpx; }
.photo { position: relative; width: calc((100% - 28rpx) / 3); height: 158rpx; border: 1rpx solid var(--line); border-radius: 14rpx; overflow: hidden; background: var(--sand-100); }
.photo image { width: 100%; height: 100%; }
.photo > text { position: absolute; right: 6rpx; top: 6rpx; display: flex; align-items: center; justify-content: center; width: 34rpx; height: 34rpx; border-radius: 50%; color: #fffdf8; background: rgba(38,51,31,.72); }
.photo--add { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10rpx; border-style: dashed; color: var(--muted); font-size: 21rpx; background: #f6ebdf; }
.photo--add > text { position: static; width: auto; height: auto; color: var(--muted); background: none; }
.camera { width: 44rpx; height: 34rpx; border: 3rpx solid var(--forest-700); border-radius: 7rpx; }
.check-row { display: flex; gap: 14rpx; align-items: flex-start; margin-top: 26rpx; color: var(--muted); font-size: 22rpx; line-height: 1.5; }
.checkbox { display: flex; align-items: center; justify-content: center; width: 32rpx; height: 32rpx; flex: 0 0 auto; border: 2rpx solid var(--line); border-radius: 8rpx; color: #fffdf8; }
.checkbox.checked { border-color: var(--forest-800); background: var(--forest-800); }
.receipt-tip { margin-top: 24rpx; padding: 20rpx; border-radius: 14rpx; color: var(--muted); background: #f0ebe2; font-size: 21rpx; line-height: 1.5; }
</style>
