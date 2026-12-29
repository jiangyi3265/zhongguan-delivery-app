<template>
	<view class="page page--canvas orders-page">
		<AppHeader title="我的订单" />
		<PrivacyGate>
		<CustomerAccess v-if="guest" title="登录后查看你的订单" target="/pages/buyer/orders" :active="pageActive" />
		<scroll-view v-if="!guest" class="tabs" scroll-x><view v-for="tab in tabs" :key="tab" class="tabs__item" :class="{ active: active === tab }" @tap="selectTab(tab)">{{ tab }}</view></scroll-view>
		<view v-if="!guest" class="orders-list">
			<view v-for="order in filteredOrders" :key="order.id" class="order panel">
				<view class="order__top"><text>{{ order.fulfillmentMode === 'IN_STOCK' ? '仓内现货' : '订单' }} {{ order.id }}</text><StatusTag :text="paymentText(order.paymentStatus) || order.status" :tone="order.status === '已签收' || order.status === '已提货' || order.status === '现场提货已付款' ? 'green' : 'sand'" /></view>
				<view class="order__goods" @tap="detail(order)"><ProductThumb :product="product(order)" /><view class="grow"><text class="order__name">{{ product(order).name }}{{ order.itemCount > 1 ? ' 等' : '' }}</text><text class="order__meta">{{ order.itemCount > 1 ? '共 ' + order.itemCount + ' 种商品 · 查看清单' : '共 ' + order.quantity + ' ' + product(order).unit }} · {{ order.time }}</text></view><text class="order__price">¥{{ total(order) }}</text></view>
				<view v-if="order.groupBuy" class="group-order">
                    <text>前置仓拼团 · {{ groupSummary(order) }}</text>
                    <button v-if="order.statusRaw === 'PENDING_GROUP'" @tap="groupPage(order)">查看进度与分享 ›</button>
                </view>
                <PickupCode :order="order" compact /><ArrivalNotice v-if="order.fulfillmentMode !== 'IN_STOCK' && order.statusRaw !== 'GROUP_FAILED'" :order="order" :known-subscribed="subscribedAfterPayment.includes(order.id)" />
				<view v-if="order.fulfillmentMode !== 'IN_STOCK' && !order.groupBuy && order.paymentStatus === 'UNPAID'" class="muted" style="font-size:23rpx;line-height:1.6;margin:18rpx 0">当日中午12点前下单，当日下午送达；12点起下单，次日送达（北京时间）。</view>
				<view class="order__bottom"><text class="muted">{{ paymentExpired(order) ? '付款期限已过，正在核实关单' : paymentText(order.paymentStatus) || (order.fulfillmentMode === 'IN_STOCK' && order.paymentStatus === 'UNPAID' ? '付款成功即可现场取走商品' : order.groupBuy && order.paymentStatus === 'UNPAID' ? '请在活动截止前付款' : statusHint(order.status)) }}</text><view class="order__buttons"><button v-if="order.paymentStatus === 'UNPAID'" :disabled="!!paying" @tap="queryPayment(order)">查询支付结果</button><button v-if="purchaseEnabled && order.paymentStatus === 'UNPAID'" :disabled="!!paying || paymentExpired(order)" @tap="pay(order)">{{ paying === order.id ? '确认中…' : '微信支付' }}</button><button v-if="order.status === '待收货'" @tap="receipt(order)">确认收货</button><button class="primary" @tap="detail(order)">{{ order.fulfillmentMode === 'IN_STOCK' ? '查看详情' : order.pickupCodeValid ? '查看提货码' : order.status === '待收货' ? '配送详情' : order.status === '已签收' && purchaseEnabled && !(order.itemCount > 1) ? '再次购买' : '查看详情' }}</button></view></view>
			</view>
			<view v-if="error" class="empty"><text>{{ error }}</text><button class="btn btn--outline" @tap="load()">重试</button></view>
			<view v-else-if="!loading && !filteredOrders.length" class="empty"><view class="empty__box"></view><text>这里还没有订单</text><text class="muted">去首页挑选需要的物资吧</text></view>
			<button v-if="orders.length < orderTotal" class="btn btn--outline" :disabled="loading" @tap="load(true)">{{ loading ? '加载中…' : '加载更多订单' }}</button>
		</view>
		<BuyerTabbar active="orders" />
		<ArrivalNotice v-if="arrivalOffer" :key="arrivalOffer.order.id" :order="arrivalOffer.order" :payment-template-id="arrivalOffer.templateId" @dismiss="finishArrivalOffer" />
		</PrivacyGate>
	</view>
</template>

<script>
import { groupSummary } from '../../common/group-buy.js'
import AppHeader from '../../components/AppHeader.vue'
import PickupCode from '../../components/PickupCode.vue'
import ArrivalNotice from '../../components/ArrivalNotice.vue'
import BuyerTabbar from '../../components/BuyerTabbar.vue'
import ProductThumb from '../../components/ProductThumb.vue'
import StatusTag from '../../components/StatusTag.vue'
import CustomerAccess from '../../components/CustomerAccess.vue'
import { formatPrice } from '../../common/session.js'
import { api, productKind, statusText, paymentText, paymentExpired, getToken, getSessionRevision } from '../../common/api.js'
import { payForOrder } from '../../common/payment.js'
import { getPaymentArrivalOffer } from '../../common/arrival-notice.js'
export default {
	components: { ArrivalNotice, PickupCode, AppHeader, BuyerTabbar, ProductThumb, StatusTag, CustomerAccess },
	data() { return { arrivalOffer: null, subscribedAfterPayment: [], orders: [], active: '全部', groupTimer: null, tabs: ['全部', '待支付', '待成团', '待收货', '待发货', '已完成'], loading: false, reloadRequested: false, paying: null, orderTotal: 0, pageNum: 1, error: '', guest: !getToken(), pageActive: false, generation: 0 } },
	computed: { filteredOrders() { return this.orders } },
	onShow() { clearInterval(this.groupTimer); this.groupTimer = setInterval(() => {
            if (!this.guest && this.pageActive && !this.paying && !this.arrivalOffer && !this.loading && this.pageNum===1 && this.orders.some(o=>(o.fulfillmentMode === 'IN_STOCK' && o.paymentStatus === 'UNPAID') || o.groupBuy && ['PENDING_GROUP','GROUP_FAILED'].includes(o.statusRaw))) this.load()
        },10000); this.pageActive = true; this.generation++; this.guest = !getToken(); if (this.arrivalOffer?.revision !== getSessionRevision()) this.arrivalOffer = null; this.orders = []; this.orderTotal = 0; if (!this.guest) return this.load() },
	onHide() { clearInterval(this.groupTimer); this.pageActive = false; this.generation++; this.loading = false; this.reloadRequested = false },
	onUnload() { clearInterval(this.groupTimer); this.pageActive = false; this.generation++; this.loading = false; this.reloadRequested = false },
	onReachBottom() { if (this.orders.length < this.orderTotal) return this.load(true) },
	methods: {
        paymentText, paymentExpired, groupSummary,
        groupPage(order) { uni.navigateTo({url:'/pages/catalog/group-buy?campaignId='+order.groupBuy.campaignId+'&warehouseId='+order.groupBuy.warehouseId}) },
		async offerAfterPayment(order, result, revision) {
			if (revision !== getSessionRevision() || !this.pageActive) return
			const offer = await getPaymentArrivalOffer(order, result.paymentStatus)
			if (this.pageActive && revision === getSessionRevision()) this.arrivalOffer = offer
		},
		finishArrivalOffer(subscribed) {
			if (subscribed && this.arrivalOffer) this.subscribedAfterPayment.push(this.arrivalOffer.order.id)
			this.arrivalOffer = null
		},
		async queryPayment(order) {
			if (this.paying) return
			const revision = getSessionRevision(); this.paying = order.id
			try {
				const result = await api.paymentStatus(order.id)
				if (this.pageActive && revision === getSessionRevision()) {
					uni.showToast({ title: result.paymentStatus === 'PAID' ? '已确认付款' : result.paymentStatus === 'CLOSED' ? '支付订单已关闭' : '尚未确认付款，请稍后查询', icon: 'none' })
					if (order.paymentStatus === 'UNPAID') await this.offerAfterPayment(order, result, revision)
				}
			}
			catch (error) { if (!error.qicaiHandled) throw error }
			finally { this.paying = null; if (this.pageActive && revision === getSessionRevision()) await this.load() }
		},
		async pay(order) {
			if (paymentExpired(order)) return uni.showToast({ title: '付款期限已过，请查询订单状态', icon: 'none' })
			if (this.paying) return
			const revision = getSessionRevision(); this.paying = order.id
			try { const result = await payForOrder(order.id); await this.offerAfterPayment(order, result, revision) }
			catch (error) { if (!error.qicaiHandled) { if (this.pageActive && revision === getSessionRevision()) uni.showToast({ title: '支付暂不可用，请重试', icon: 'none' }); throw error } }
			finally { this.paying = null; if (this.pageActive && revision === getSessionRevision()) await this.load() }
		},
		selectTab(tab) { if (this.loading) return; this.active = tab; return this.load() },
		async load(more = false) {
			if (!getToken()) { this.guest = true; this.orders = []; this.orderTotal = 0; return }
			if (this.loading) { if (!more) this.reloadRequested = true; return }
			const generation = this.generation; const revision = getSessionRevision()
			this.loading = true; this.error = ''
			try {
				const next = more ? this.pageNum + 1 : 1
				const status = ({ 待成团: 'PENDING_GROUP', 待支付: 'PENDING_PAYMENT', 待收货: 'IN_DELIVERY', 待发货: 'PENDING_SHIPMENT', 已完成: 'COMPLETED' })[this.active]
				const data = await api.orders({ pageNum: next, pageSize: 20, status })
				if (generation !== this.generation || revision !== getSessionRevision()) return
				const rows = (data.rows || []).map(item => ({ ...item, statusRaw: item.status, status: item.fulfillmentMode === 'IN_STOCK' && item.status === 'COMPLETED' ? (item.paymentStatus === 'PAID' ? '现场提货已付款' : '已提货') : statusText(item.status), time: String(item.createdAt || '').replace('T', ' '), product: { id: item.productId, name: item.productName, sku: item.sku, imageUrl: item.imageUrl, unit: item.unit, price: item.unitPrice, kind: productKind(item) } }))
				this.orders = more ? [...this.orders, ...rows] : rows; this.pageNum = next; this.orderTotal = data.total
			} catch (error) { if (generation === this.generation && revision === getSessionRevision()) this.error = error.message; if (!error.qicaiHandled) throw error }
			finally { if (generation === this.generation) { this.loading = false; if (this.reloadRequested) { this.reloadRequested = false; await this.load() } } }
		},
		product(order) { return order.product || {} },
		total(order) { return formatPrice(order.payableAmount) },
		statusHint(status) { return ({ 现场提货已付款: '交易完成', 已提货: '现场提货已完成', 待成团: '成团后生成提货码', 拼团退款: '请查看退款进度', 待支付: '支付后安排配送', 待发货: '仓库正在备货', 待取货: '已指派配送员，等待取货', 待配送: '配送员已取货', 待收货: '配送中，请保持电话畅通', 已签收: '订单已完成', 已取消: '订单已取消' })[status] || '状态已更新' },
		detail(order) { if (order.fulfillmentMode === 'IN_STOCK' || order.itemCount > 1 || order.pickupCodeValid || ['待收货', '待取货', '待配送'].includes(order.status)) uni.navigateTo({ url: `/pages/buyer/delivery?id=${order.id}` }); else if (this.purchaseEnabled && order.status === '已签收') uni.navigateTo({ url: `/pages/buyer/product?id=${order.productId}` }); else uni.navigateTo({ url: `/pages/buyer/delivery?id=${order.id}` }) },
		receipt(order) { uni.navigateTo({ url: `/pages/buyer/receipt?id=${order.id}` }) }
	}
}
</script>

<style scoped>
.group-order{margin:16rpx 0;background:#f5e9de;color:#713348;font-size:25rpx;padding:20rpx;line-height:1.6;border-radius:12rpx}
.group-order button{margin:10rpx 0 0;padding:0;text-align:left;font-size:25rpx;line-height:1.8;background:transparent;color:var(--forest-800);font-weight:700}
.tabs { width: 100%; white-space: nowrap; background: var(--paper); }
.tabs__item { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 20%; height: 86rpx; color: var(--muted); font-size: 25rpx; }
.tabs__item.active { color: var(--ink); font-weight: 750; }
.tabs__item.active::after { content: ''; position: absolute; bottom: 0; width: 42rpx; height: 5rpx; border-radius: 5rpx; background: var(--sand-300); }
.orders-list { padding: 22rpx 28rpx; }
.order { margin-bottom: 20rpx; padding: 24rpx; }
.order__top { display: flex; align-items: center; justify-content: space-between; padding-bottom: 20rpx; font-size: 22rpx; }
.order__goods { display: flex; align-items: center; gap: 18rpx; padding: 18rpx 0; border-top: 1rpx solid var(--line); border-bottom: 1rpx solid var(--line); }
.order__name, .order__meta { display: block; }
.order__name { font-size: 25rpx; font-weight: 700; line-height: 1.4; }
.order__meta { margin-top: 10rpx; color: var(--muted); font-size: 20rpx; }
.order__price { align-self: flex-end; font-size: 24rpx; font-weight: 750; }
.order__bottom { padding-top: 18rpx; }
.order__bottom > .muted { font-size: 21rpx; }
.order__buttons { display: flex; justify-content: flex-end; gap: 12rpx; margin-top: 16rpx; }
.order__buttons button { height: 58rpx; margin: 0; padding: 0 24rpx; border: 1rpx solid var(--line); border-radius: 12rpx; color: var(--ink); background: transparent; font-size: 22rpx; line-height: 58rpx; }
.order__buttons .primary { color: #fffdf8; border-color: var(--forest-800); background: var(--forest-800); }
.empty { display: flex; flex-direction: column; align-items: center; gap: 12rpx; padding: 120rpx 30rpx; }
.empty__box { width: 90rpx; height: 70rpx; border: 3rpx solid var(--line); border-radius: 12rpx; transform: perspective(100rpx) rotateX(-8deg); }
.empty .muted { font-size: 23rpx; }
</style>
