<template>
	<view class="page page--canvas orders-page">
		<AppHeader title="我的订单" />
		<PrivacyGate>
		<CustomerAccess v-if="guest" title="登录后查看你的订单" target="/pages/buyer/orders" :active="pageActive" />
		<scroll-view v-if="!guest" class="tabs" scroll-x><view v-for="tab in tabs" :key="tab" class="tabs__item" :class="{ active: active === tab }" @tap="selectTab(tab)">{{ tab }}</view></scroll-view>
		<view v-if="!guest" class="orders-list">
			<view v-for="order in filteredOrders" :key="order.id" class="order panel">
				<view class="order__top"><text>订单 {{ order.id }}</text><StatusTag :text="paymentText(order.paymentStatus) || order.status" :tone="order.status === '已签收' ? 'green' : 'sand'" /></view>
				<view class="order__goods"><ProductThumb :product="product(order)" /><view class="grow"><text class="order__name">{{ product(order).name }}</text><text class="order__meta">共 {{ order.quantity }} {{ product(order).unit }} · {{ order.time }}</text></view><text class="order__price">¥{{ total(order) }}</text></view>
				<view class="order__bottom"><text class="muted">{{ paymentExpired(order) ? '付款期限已过，正在核实关单' : paymentText(order.paymentStatus) || statusHint(order.status) }}</text><view class="order__buttons"><button v-if="order.paymentStatus === 'UNPAID'" :disabled="!!paying" @tap="queryPayment(order)">查询支付结果</button><button v-if="order.paymentStatus === 'UNPAID'" :disabled="!!paying || paymentExpired(order)" @tap="pay(order)">{{ paying === order.id ? '确认中…' : '微信支付' }}</button><button v-if="order.status === '待收货'" @tap="receipt(order)">确认收货</button><button class="primary" @tap="detail(order)">{{ order.status === '待收货' ? '配送详情' : order.status === '已签收' ? '再次购买' : '查看详情' }}</button></view></view>
			</view>
			<view v-if="error" class="empty"><text>{{ error }}</text><button class="btn btn--outline" @tap="load()">重试</button></view>
			<view v-else-if="!loading && !filteredOrders.length" class="empty"><view class="empty__box"></view><text>这里还没有订单</text><text class="muted">去首页挑选需要的物资吧</text></view>
			<button v-if="orders.length < orderTotal" class="btn btn--outline" :disabled="loading" @tap="load(true)">{{ loading ? '加载中…' : '加载更多订单' }}</button>
		</view>
		<BuyerTabbar active="orders" />
		</PrivacyGate>
	</view>
</template>

<script>
import AppHeader from '../../components/AppHeader.vue'
import BuyerTabbar from '../../components/BuyerTabbar.vue'
import ProductThumb from '../../components/ProductThumb.vue'
import StatusTag from '../../components/StatusTag.vue'
import CustomerAccess from '../../components/CustomerAccess.vue'
import { formatPrice } from '../../common/session.js'
import { api, productKind, statusText, paymentText, paymentExpired, getToken, getSessionRevision } from '../../common/api.js'
import { payForOrder } from '../../common/payment.js'
export default {
	components: { AppHeader, BuyerTabbar, ProductThumb, StatusTag, CustomerAccess },
	data() { return { orders: [], active: '全部', tabs: ['全部', '待支付', '待收货', '待发货', '已签收'], loading: false, reloadRequested: false, paying: null, orderTotal: 0, pageNum: 1, error: '', guest: !getToken(), pageActive: false, generation: 0 } },
	computed: { filteredOrders() { return this.orders } },
	onShow() { this.pageActive = true; this.generation++; this.guest = !getToken(); this.orders = []; this.orderTotal = 0; if (!this.guest) return this.load() },
	onHide() { this.pageActive = false; this.generation++; this.loading = false; this.reloadRequested = false },
	onUnload() { this.pageActive = false; this.generation++; this.loading = false; this.reloadRequested = false },
	onReachBottom() { if (this.orders.length < this.orderTotal) return this.load(true) },
	methods: {
        paymentText, paymentExpired,
		async queryPayment(order) {
			if (this.paying) return
			const revision = getSessionRevision(); this.paying = order.id
			try { const result = await api.paymentStatus(order.id); if (this.pageActive && revision === getSessionRevision()) uni.showToast({ title: result.paymentStatus === 'PAID' ? '已确认付款' : result.paymentStatus === 'CLOSED' ? '支付订单已关闭' : '尚未确认付款，请稍后查询', icon: 'none' }) }
			catch (error) { if (!error.qicaiHandled) throw error }
			finally { this.paying = null; if (this.pageActive && revision === getSessionRevision()) await this.load() }
		},
		async pay(order) {
			if (paymentExpired(order)) return uni.showToast({ title: '付款期限已过，请查询订单状态', icon: 'none' })
			if (this.paying) return
			const revision = getSessionRevision(); this.paying = order.id
			try { await payForOrder(order.id) }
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
				const status = ({ 待支付: 'PENDING_PAYMENT', 待收货: 'IN_DELIVERY', 待发货: 'PENDING_SHIPMENT', 已签收: 'COMPLETED' })[this.active]
				const data = await api.orders({ pageNum: next, pageSize: 20, status })
				if (generation !== this.generation || revision !== getSessionRevision()) return
				const rows = (data.rows || []).map(item => ({ ...item, status: statusText(item.status), time: String(item.createdAt || '').replace('T', ' '), product: { id: item.productId, name: item.productName, sku: item.sku, imageUrl: item.imageUrl, unit: item.unit, price: item.unitPrice, kind: productKind(item) } }))
				this.orders = more ? [...this.orders, ...rows] : rows; this.pageNum = next; this.orderTotal = data.total
			} catch (error) { if (generation === this.generation && revision === getSessionRevision()) this.error = error.message; if (!error.qicaiHandled) throw error }
			finally { if (generation === this.generation) { this.loading = false; if (this.reloadRequested) { this.reloadRequested = false; await this.load() } } }
		},
		product(order) { return order.product || {} },
		total(order) { return formatPrice(order.payableAmount) },
		statusHint(status) { return ({ 待支付: '支付后安排配送', 待发货: '仓库正在备货', 待取货: '已指派配送员，等待取货', 待配送: '配送员已取货', 待收货: '配送中，请保持电话畅通', 已签收: '订单已完成', 已取消: '订单已取消' })[status] || '状态已更新' },
		detail(order) { if (['待收货', '待取货', '待配送'].includes(order.status)) uni.navigateTo({ url: `/pages/buyer/delivery?id=${order.id}` }); else if (order.status === '已签收') uni.navigateTo({ url: `/pages/buyer/product?id=${order.productId}` }); else uni.navigateTo({ url: `/pages/buyer/delivery?id=${order.id}` }) },
		receipt(order) { uni.navigateTo({ url: `/pages/buyer/receipt?id=${order.id}` }) }
	}
}
</script>

<style scoped>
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
