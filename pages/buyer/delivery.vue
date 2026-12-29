<template>
	<view class="page delivery-page">
		<AppHeader :title="inStock ? '提货详情' : order.id ? '配送详情' : '订单详情'"  :back="true" />
		<PrivacyGate>
		<view v-if="error" class="delivery-body panel" role="alert">{{ error }}</view>
		<view v-if="!error" class="delivery-hero"><StatusTag :text="paymentText(order.paymentStatus) || (inStock && order.status === 'COMPLETED' ? '已提货' : delivery.status === 'EXCEPTION' ? '配送异常' : statusText(order.status))" tone="sand" /><text class="delivery-hero__title">{{ heroTitle }}</text><text class="delivery-hero__copy">{{ heroCopy }}</text></view>
		<view v-if="!error" class="delivery-body">
			<view v-if="order.groupBuy" class="group-info">前置仓拼团 · {{ groupSummary(order) }}
                <button v-if="order.status === 'PENDING_GROUP'" class="btn btn--outline" @tap="groupPage">查看进度与分享</button>
            </view>
            <PickupCode :order="order" /><ArrivalNotice v-if="!inStock && order.status !== 'GROUP_FAILED'" :order="order" />
			<view v-if="inStock" class="stock-site">
                <text class="route__label">仓内现货 · {{ order.orderNo }}</text>
                <text class="route__place">{{ order.deliveryLocationName }}</text>
                <text>{{ order.deliveryAddress }}</text>
                <text v-if="order.forwardWarehouse && order.forwardWarehouse.openingHours">营业时间 {{ order.forwardWarehouse.openingHours }}</text>
            </view>
            <view v-else class="route"><view><text class="route__label">发货方</text><text class="route__place">{{ delivery.warehouseName || '待分配仓库' }}</text></view><view class="route__line"><view></view></view><view class="route__end"><text class="route__label">{{ order.forwardWarehouse ? '收货前置仓' : '收货方' }}</text><text v-if="order.forwardWarehouse" class="route__place">{{ order.forwardWarehouse.name }}</text><text class="route__place">{{ order.deliveryAddress || '-' }}</text><text v-if="order.forwardWarehouse && order.forwardWarehouse.openingHours" class="route__contact">营业时间：{{ order.forwardWarehouse.openingHours }}</text><text class="route__contact">{{ order.contactName || '-' }} · {{ order.contactPhone || '-' }}</text></view></view>
			<view v-if="!inStock" class="delivery-location panel">
				<text v-if="hasLocation">导航地点：{{ order.deliveryLocationName }}</text>
				<template v-else><text>此订单尚未选择导航地点。</text><text v-if="canAddLocation" class="muted">补选仅用于地图导航，原收货地址保持为：{{ order.deliveryAddress }}。请核对地点一致后保存。</text><text v-if="canAddLocation && !nativeLocation" class="muted">请在微信小程序中补选导航地点。</text></template>
				<template v-if="canAddLocation && nativeLocation"><button class="btn btn--outline" :disabled="locationPicking || locationSaving || loading" @tap="chooseLocation">{{ locationPicking ? '选择地点中…' : '选择导航地点' }}</button><view v-if="locationDraft"><text>待保存地点：{{ locationDraft.deliveryLocationName }}</text><button class="btn btn--primary" :disabled="locationSaving || locationPicking || loading" @tap="saveLocation">{{ locationSaving ? '保存中…' : '确认与原地址一致并保存' }}</button></view></template>
				<text v-if="locationError" role="alert">{{ locationError }}</text>
			</view>
			<view v-if="delivery.courierName" class="driver panel"><view class="driver__avatar">{{ delivery.courierName.slice(0,1) }}</view><view class="grow"><text class="driver__name">{{ delivery.courierName }} · {{ delivery.vehicleNo }}</text><text class="driver__meta">配送员 · {{ delivery.courierPhone }}</text></view><view class="driver__phone" @tap="call">电话</view></view>
			<view v-if="order.items && (inStock || order.items.length > 1)" class="receipt">
				<text class="section-title">商品清单 · {{ order.items.length }} 种</text>
				<view class="receipt-line" v-for="line in order.items" :key="line.id">
					<view class="grow">{{ line.productName }}<view class="muted">{{ line.sku }} · ¥{{ formatPrice(line.unitPrice) }}/{{ line.unit }} × {{ line.quantity }}</view></view>
					<text>¥{{ formatPrice(line.lineAmount) }}</text>
				</view>
				<view class="receipt-line" v-if="order.discountAmount > 0"><text>优惠券</text><text>−¥{{ formatPrice(order.discountAmount) }}</text></view>
				<view class="receipt-line"><text>{{ inStock && order.paymentStatus === 'PAID' ? '实付合计' : '应付合计' }}</text><text>¥{{ formatPrice(order.payableAmount) }}</text></view>
			</view>
			<view v-if="!inStock" class="progress-head"><text class="section-title">配送进度</text><text class="order-id">订单 {{ order.orderNo }}</text></view>
			<view v-if="!inStock" class="timeline">
				<view v-for="step in steps" :key="step.id" class="timeline__item" :class="{ active: step.active }"><view class="timeline__marker"></view><view><text class="timeline__title">{{ step.title }}</text><text class="timeline__detail">{{ step.detail }}</text><text class="timeline__time">{{ step.time }}</text></view></view>
			</view>
			<ProofGallery v-if="showProofs" :files="delivery.pickupProofUrls || []" title="装车凭证" />
			<ProofGallery v-if="showProofs" :files="delivery.deliveryProofUrls || []" title="签收凭证" />
		</view>
		<view v-if="inStock && order.paymentStatus === 'UNPAID'" class="fixed-action"><button class="btn btn--outline" :disabled="querying" @tap="queryPayment">查询支付结果</button></view>
        <view v-if="!inStock && order.id" class="fixed-action"><button v-if="order.paymentStatus === 'UNPAID'" class="btn btn--outline" :disabled="querying" @tap="queryPayment">{{ querying ? '查询中…' : '查询支付结果' }}</button><button v-else class="btn btn--outline" :disabled="!delivery.courierPhone" @tap="call">联系配送员</button><button class="btn btn--primary" :disabled="!canReceive" @tap="receipt">确认收货</button></view>
		</PrivacyGate>
	</view>
</template>

<script>
import { formatPrice } from '../../common/session.js'
import { groupSummary } from '../../common/group-buy.js'
import AppHeader from '../../components/AppHeader.vue'
import PickupCode from '../../components/PickupCode.vue'
import ArrivalNotice from '../../components/ArrivalNotice.vue'
import StatusTag from '../../components/StatusTag.vue'
import ProofGallery from '../../components/ProofGallery.vue'
import { callContact } from '../../common/device.js'
import { api, statusText, paymentText, paymentExpired, getSessionRevision } from '../../common/api.js'
import { canChooseLocation, canAddDeliveryLocation, hasDeliveryLocation, chooseDeliveryLocation } from '../../common/location.js'
export default {
	components: { ArrivalNotice, PickupCode, AppHeader, StatusTag, ProofGallery },
	data: () => ({ groupTimer: null, id: null, order: {}, delivery: {}, steps: [], error: '', querying: false, showProofs: false, loadGeneration: 0, loading: false, pageActive: true, pageDestroyed: false, pageRevision: getSessionRevision(), nativeLocation: canChooseLocation(), locationDraft: null, locationPicking: false, locationSaving: false, locationError: '' }),
	computed: {
		inStock() { return this.order.fulfillmentMode === 'IN_STOCK' },
        hasLocation() { return hasDeliveryLocation(this.order) },
		canAddLocation() { return !this.error && canAddDeliveryLocation(this.order) },
        canReceive() { return !this.error && this.order.status === 'IN_DELIVERY' && this.delivery.status === 'IN_DELIVERY' },
        heroTitle() { if (this.order.status === 'PENDING_GROUP') return this.order.groupBuy?.state === 'WON' ? '已成团，正在生成提货码' : '等待同仓成团'; if (this.order.status === 'GROUP_FAILED') return ['CLOSED','ABNORMAL'].includes(this.order.groupBuy?.refundStatus) ? '退款需核查' : '拼团退款中'; if (paymentText(this.order.paymentStatus)) return paymentText(this.order.paymentStatus); if (this.order.status === 'CANCELLED') return '订单已取消'; if (this.inStock && this.order.status === 'COMPLETED') return this.order.paymentStatus === 'PAID' ? '现场提货已付款' : '现场提货已完成'; if (this.inStock && this.order.status === 'PENDING_PICKUP') return this.order.paymentStatus === 'PAID' ? '已付款，请联系本仓核对' : '请联系本仓核对'; if (this.delivery.status === 'EXCEPTION') return '配送异常处理中'; if (paymentExpired(this.order)) return '付款期限已过'; if (this.order.paymentStatus === 'UNPAID') return this.order.groupBuy ? '请在拼团截止前支付' : '请在30分钟内支付'; return ({ ASSIGNED: '配送员已接单', PICKED_UP: '商品已取货', IN_DELIVERY: '配送中，等待收货', DELIVERED: '配送已完成' })[this.delivery.status] || (this.order.status === 'COMPLETED' ? '订单已完成' : '等待运营安排配送') },
        heroCopy() { if (this.order.status === 'PENDING_GROUP') return '成团后生成提货码，未成团全额原路退款'; if (this.order.status==='GROUP_FAILED') return groupSummary(this.order); if (paymentExpired(this.order)) return '系统正在核实关单，可查询支付结果；核实完成前请勿重复付款'; if (this.order.paymentStatus === 'UNPAID') return `付款截止：${this.order.paymentExpiresAt ? new Date(Number(this.order.paymentExpiresAt)).toLocaleString() : '待查询'}，超时后系统核实并关闭订单`; if (this.order.paymentStatus === 'REFUND_REVIEW') return '退款申请已记录，等待管理员审核'; if (this.order.paymentStatus === 'REFUNDING') return '正在核实微信退款结果，请稍后重新进入查看'; if (this.order.paymentStatus === 'REFUNDED') return '微信已确认全额退款成功，请在微信账单核对'; if (this.order.status === 'CANCELLED') return '本订单已结束'; if (this.inStock) return this.order.status === 'COMPLETED' ? '交易已完成，请核对商品后直接取走。' : '请向本仓工作人员出示订单，无需重复付款。'; if (this.delivery.status === 'EXCEPTION') return '配送暂时暂停，可联系配送员了解处理进度'; if (this.order.status === 'COMPLETED') return '本次配送已完成，签收信息已保存'; const normal = ({ PICKED_UP: '商品已取货，等待开始配送', IN_DELIVERY: '配送员正在配送，请保持电话畅通', DELIVERED: '本次配送已完成，签收信息已保存' })[this.delivery.status] || (this.delivery.courierName ? '配送员已接单，请保持电话畅通' : '仓库正在处理订单'); return this.delivery.deliveryWindow ? `${normal} · 预约时段：${this.delivery.deliveryWindow}` : normal }
    },
	onLoad(options) { this.id = options.id },
	onShow() { this.pageActive = true; clearInterval(this.groupTimer); this.groupTimer=setInterval(()=>this.updateGroup(),10000); return this.load() },
	onHide() { clearInterval(this.groupTimer); this.pageActive = false; this.loading = false; this.showProofs = false; this.loadGeneration++ },
	onUnload() { clearInterval(this.groupTimer); this.pageDestroyed = true; this.pageActive = false; this.locationDraft = null; this.loading = false; this.showProofs = false; this.loadGeneration++ },
	methods: {
		formatPrice,
        groupSummary,
        groupPage() { uni.navigateTo({url:'/pages/catalog/group-buy?campaignId='+this.order.groupBuy.campaignId+'&warehouseId='+this.order.groupBuy.warehouseId}) },
        async updateGroup() {
            const generation=this.loadGeneration
            if (!this.current(generation) || this.loading || !(this.inStock && this.order.paymentStatus === 'UNPAID') && !['PENDING_GROUP','GROUP_FAILED'].includes(this.order.status)) return
            try { const latest = await api.order(this.id); if (this.current(generation) && latest.version >= this.order.version) this.applyOrder(latest) } catch { /* next poll will retry */ }
        },
        current(generation) { return this.pageActive && generation === this.loadGeneration && this.pageRevision === getSessionRevision() },
		applyOrder(order) { this.order = order; this.delivery = order.delivery || {}; this.showProofs = true; this.steps = (this.delivery.events || []).slice().reverse().map((item, index) => ({ id: item.id, title: statusText(item.status), detail: item.note, time: String(item.createdAt || '').replace('T', ' '), active: index === 0 })); if (!canAddDeliveryLocation(order) || (this.locationDraft && this.locationDraft.version !== order.version)) this.locationDraft = null },
		async load() {
			if (!this.id) return
			if (this.pageRevision !== getSessionRevision()) { this.order = {}; this.delivery = {}; this.locationDraft = null; this.error = '账号已变化，请重新进入页面'; return }
			const generation = ++this.loadGeneration; this.loading = true; this.error = ''; this.showProofs = false; this.order = {}; this.delivery = {}; this.steps = []
			try { const order = await api.order(this.id); if (this.current(generation)) this.applyOrder(order) }
			catch (error) { if (this.current(generation)) this.error = error.message; if (!error.qicaiHandled) throw error }
			finally { if (generation === this.loadGeneration) this.loading = false }
		},
		async chooseLocation() {
			if (!this.canAddLocation || this.loading || this.locationPicking || this.locationSaving || !this.current(this.loadGeneration)) return
			const version = this.order.version, revision = this.pageRevision; this.locationPicking = true; this.locationError = ''
			try { const location = await chooseDeliveryLocation(this.locationDraft || {}); if (!location || this.pageDestroyed || revision !== getSessionRevision()) return; this.locationDraft = { deliveryLatitude: location.deliveryLatitude, deliveryLongitude: location.deliveryLongitude, deliveryLocationName: location.deliveryLocationName, version } }
			finally { this.locationPicking = false }
		},
		async saveLocation() {
			if (!this.canAddLocation || !hasDeliveryLocation(this.locationDraft || {}) || this.loading || this.locationPicking || this.locationSaving || !this.current(this.loadGeneration)) return
			if (this.locationDraft.version !== this.order.version) { this.locationDraft = null; this.locationError = '订单已更新，请重新核对后选择地点'; return }
			const generation = this.loadGeneration; this.locationSaving = true; this.locationError = ''
			try { const order = await api.setOrderLocation(this.id, { ...this.locationDraft }); if (!this.current(generation)) return; this.applyOrder(order); uni.showToast({ title: '导航地点已保存', icon: 'success' }) }
			catch (error) { if (this.current(generation)) { this.locationError = error.message; await this.load() }; if (!error.qicaiHandled) throw error }
			finally { this.locationSaving = false }
		},
		async queryPayment() { if (this.querying || !this.id || !this.current(this.loadGeneration)) return; const generation = this.loadGeneration; this.querying = true; try { const result = await api.paymentStatus(this.id); if (!this.current(generation)) return; uni.showToast({ title: result.paymentStatus === 'PAID' ? '已确认付款' : result.paymentStatus === 'CLOSED' ? '支付订单已关闭' : '尚未确认付款，请稍后查询', icon: 'none' }); await this.load() } catch (error) { if (!error.qicaiHandled) throw error } finally { this.querying = false } },
		statusText, paymentText,
		call() { if (this.current(this.loadGeneration)) callContact(this.delivery.courierPhone) },
		receipt() { if (this.current(this.loadGeneration) && this.canReceive) uni.navigateTo({ url: `/pages/buyer/receipt?id=${this.id}` }) }
	}
}
</script>

<style scoped>
.stock-site { display:flex;flex-direction:column;gap:10rpx;line-height:1.6;font-size:26rpx;overflow-wrap:anywhere; }
.receipt { margin:32rpx 0; }
.receipt-line { display:flex; justify-content:space-between; gap:20rpx; font-size:25rpx; padding:16rpx 0; border-bottom:1rpx solid var(--line); line-height:1.6; word-break:break-all; }
.receipt-line:last-child { font-weight:700; color:var(--forest-800); }
.group-info{padding:22rpx 20rpx;margin-bottom:20rpx;color:#713348;font-size:26rpx;line-height:1.65;border-radius:14rpx;background:#f5e9de}
.group-info button{margin-top:14rpx}
.delivery-location { display: flex; flex-direction: column; gap: 18rpx; padding: 24rpx; margin-bottom: 24rpx; font-size: 24rpx; line-height: 1.6; }.delivery-location text { display: block; }.delivery-location button { margin-top: 16rpx; }
.delivery-page { padding-bottom: 150rpx; }
.delivery-hero { padding: 30rpx 34rpx 40rpx; color: #fffdf8; background: var(--forest-800); }
.delivery-hero__title, .delivery-hero__copy { display: block; }
.delivery-hero__title { margin-top: 22rpx; font-size: 43rpx; font-weight: 850; }
.delivery-hero__copy { margin-top: 9rpx; color: rgba(255,255,255,.64); font-size: 22rpx; }
.delivery-body { padding: 28rpx; }
.route { display: flex; align-items: flex-end; justify-content: space-between; padding: 8rpx 4rpx 26rpx; }
.route__label, .route__place { display: block; }
.route__label { color: var(--muted); font-size: 20rpx; }
.route__place { margin-top: 7rpx; font-size: 29rpx; font-weight: 750; }
.route__end { text-align: right; }
.route__contact { display: block; margin-top: 10rpx; color: var(--muted); font-size: 23rpx; line-height: 1.5; }
.route__line { position: relative; width: 150rpx; height: 34rpx; border-top: 2rpx solid var(--sand-300); }
.route__line view { position: absolute; right: -2rpx; top: -8rpx; width: 13rpx; height: 13rpx; border-top: 3rpx solid var(--sand-300); border-right: 3rpx solid var(--sand-300); transform: rotate(45deg); }
.driver { display: flex; align-items: center; gap: 16rpx; padding: 20rpx; background: var(--sand-100); }
.driver__avatar { display: flex; align-items: center; justify-content: center; width: 62rpx; height: 62rpx; border-radius: 50%; background: var(--sand-300); }
.driver__name, .driver__meta { display: block; }
.driver__name { font-size: 25rpx; font-weight: 700; }
.driver__meta { margin-top: 7rpx; color: var(--muted); font-size: 20rpx; }
.driver__phone { display: flex; align-items: center; justify-content: center; width: 78rpx; height: 54rpx; border-radius: 14rpx; color: #fffdf8; font-size: 21rpx; background: var(--forest-800); }
.progress-head { display: flex; align-items: center; justify-content: space-between; margin: 36rpx 0 26rpx; }
.order-id { padding: 9rpx 13rpx; border-radius: 10rpx; color: var(--muted); background: #eee8df; font-size: 19rpx; }
.timeline { padding-left: 8rpx; }
.timeline__item { position: relative; display: flex; gap: 24rpx; min-height: 130rpx; padding-bottom: 18rpx; }
.timeline__item:not(:last-child)::before { content: ''; position: absolute; left: 10rpx; top: 28rpx; bottom: 0; width: 2rpx; background: var(--line); }
.timeline__marker { position: relative; z-index: 2; width: 22rpx; height: 22rpx; flex: 0 0 auto; border: 5rpx solid var(--paper); border-radius: 50%; background: #bbb5a9; box-shadow: 0 0 0 2rpx var(--line); }
.timeline__item.active .timeline__marker { background: var(--success); box-shadow: 0 0 0 2rpx #a9c9a9; }
.timeline__title, .timeline__detail, .timeline__time { display: block; }
.timeline__title { font-size: 27rpx; font-weight: 700; }
.timeline__detail { margin-top: 6rpx; color: var(--muted); font-size: 21rpx; }
.timeline__time { margin-top: 8rpx; color: #aaa69b; font-size: 19rpx; }
</style>
