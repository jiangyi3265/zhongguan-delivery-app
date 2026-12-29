<template>
	<view class="page cart-page">
		<AppHeader title="购物车" :back="true" />
		<view v-if="!purchaseEnabled" class="state">
			<text class="section-title">在线购买暂未开放</text>
			<button class="btn btn--outline" @tap="browse">返回商品列表</button>
		</view>
		<CustomerAccess v-else-if="guest" title="登录后查看购物车" target="/pages/buyer/cart" :active="active" />
		<PrivacyGate v-else @accepted="load">
			<view v-if="loading" class="state muted" role="status">正在核对价格和库存…</view>
			<view v-else-if="error" class="state" role="alert">
				<text>{{ error }}</text><button class="btn btn--outline" @tap="load">重新加载</button>
			</view>
			<template v-else>
				<view v-if="choice && profile.audience === 'consumer'" class="cart-head">{{ choice.mode === 'IN_STOCK' ? '仓内现货' : '订送至仓' }} · {{ choice.name }}</view>
                <view v-if="pending" class="pending">
					<text>上次提交的订单待核对，请勿重复下单。</text>
					<button class="btn btn--outline" @tap="checkout">核对上次提交</button>
				</view>
				<view v-if="!rows.length && !pending" class="state">
					<text class="section-title">购物车还是空的</text>
					<text class="muted">在商品详情页加入购物车，就能一起付款。</text>
					<button class="btn btn--primary" @tap="browse">去选商品</button>
				</view>
				<template v-if="rows.length">
					<view class="cart-head">
						<text class="section-title">{{ profile.audience === 'business' ? '企业采购' : '个人采购' }} · {{ rows.length }} 种商品</text>
						<text class="more" role="button" @tap="browse">继续选购 ›</text>
					</view>
					<view v-for="row in rows" :key="row.productId" class="cart-row">
						<view class="check-area" role="checkbox" :aria-checked="row.selected && !row.reason" @tap="toggle(row)">
							<view class="check" :class="{ on: row.selected && !row.reason, off: !!row.reason }">{{ row.selected && !row.reason ? '✓' : '' }}</view>
						</view>
						<view class="photo" @tap="detail(row)"><ProductThumb :product="row.product || {}" large /></view>
						<view class="grow">
							<view class="cart-name" @tap="detail(row)">{{ row.product ? row.product.name : row.name }}</view>
							<view class="sub"><text class="muted">{{ row.product ? row.product.sku : row.sku }}</text><text class="remove" role="button" @tap="remove(row)">移除</text></view>
							<view v-if="row.reason" class="danger">{{ row.reason }}</view>
							<view v-if="row.product" class="cart-price">
								<text>¥{{ formatPrice(row.product.price) }}<text class="muted"> / {{ row.product.unit }}</text></text>
								<view class="step" v-if="row.product.stock > 0">
									<button aria-label="减少数量" :disabled="row.quantity <= 1" @tap="step(row, -1)">−</button>
									<text>{{ row.quantity }}</text>
									<button aria-label="增加数量" :disabled="row.quantity >= row.product.stock || row.quantity >= 9999" @tap="step(row, 1)">＋</button>
								</view>
							</view>
						</view>
					</view>
					<view v-if="!pending" class="fixed-action cart-footer">
						<view class="select-all" role="checkbox" :aria-checked="all" @tap="toggleAll"><view class="check" :class="{ on: all }">{{ all ? '✓' : '' }}</view>全选</view>
						<view class="grow cart-total"><text>合计 </text><text class="sum">¥{{ formatPrice(total / 100) }}</text><view class="muted">优惠券在结算时使用</view></view>
						<button class="btn btn--primary" :disabled="!selected.length" @tap="checkout">去结算{{ selected.length ? ' (' + selected.length + ')' : '' }}</button>
					</view>
				</template>
			</template>
		</PrivacyGate>
	</view>
</template>
<script>
import { shoppingChoice } from '../../common/fulfillment.js'
import AppHeader from '../../components/AppHeader.vue'
import CustomerAccess from '../../components/CustomerAccess.vue'
import ProductThumb from '../../components/ProductThumb.vue'
import { api, getSessionRevision, getToken } from '../../common/api.js'
import { cartKey, pendingCartKey, quoteCart, readCart, saveCart } from '../../common/cart.js'
import { formatPrice } from '../../common/session.js'
import { refreshStoreFeatures } from '../../common/store-features.js'
export default {
	components: { AppHeader, CustomerAccess, ProductThumb },
	data() {
		return { choice:null, retail: false, active: false, guest: false, loading: true, error: '', profile: {}, lines: [], products: [], pending: false, generation: 0, revision: -1 }
	},
	computed: {
		rows() { return quoteCart(this.lines, this.products) },
		selected() { return this.rows.filter(row => !row.reason && row.selected) },
		all() { return this.selected.length > 0 && this.rows.every(row => row.reason || row.selected) },
		total() { return this.selected.reduce((sum, row) => sum + row.amount, 0) }
	},
	onLoad(options) { this.retail = options.retail === '1' },
	onShow() { this.choice = shoppingChoice(); this.active = true; return this.load() },
	onHide() { this.leave() },
	onUnload() { this.leave() },
	methods: {
		formatPrice,
		leave() { this.active = false; this.generation++; this.lines = []; this.products = []; this.profile = {}; this.loading = true },
		current(generation) { return this.active && this.generation === generation && this.revision === getSessionRevision() },
		async load() {
			if (!this.active) return
			const generation = ++this.generation
			this.revision = getSessionRevision()
			this.error = ''; this.loading = true; this.pending = false
			try {
				await refreshStoreFeatures()
				if (!this.current(generation) || !this.purchaseEnabled) return
				this.guest = !getToken() || (this.retail && uni.getStorageSync('qc_profile')?.audience !== 'consumer')
				if (this.guest || !this.privacyGranted) return
				const profile = await api.profile()
				if (!this.current(generation)) return
				if (!cartKey(profile) || (this.retail && profile.audience !== 'consumer')) { this.guest = true; return }
				this.profile = profile
				const prior = uni.getStorageSync(pendingCartKey(profile))
				this.pending = !!prior?.idempotencyKey && !prior.reconfirm
				const lines = readCart(profile)
				const products = lines.length ? (await api.cartProducts(lines.map(row => row.productId))).rows : []
				if (!this.current(generation)) return
				this.products = products
				this.lines = lines
				if (this.rows.some(row => row.selected && row.reason)) this.update(this.rows.map(row => row.reason ? { ...row, selected: false } : row))
			} catch (error) {
				if (this.current(generation)) this.error = error.message || '无法读取购物车'
			} finally {
				if (generation === this.generation) {
					this.loading = false
					if (this.revision !== getSessionRevision()) this.error = '账号已变化，请重新加载'
				}
			}
		},
		update(lines) {
			if (!this.current(this.generation)) return this.load()
			try { this.lines = saveCart(this.profile, lines) }
			catch (error) { this.error = error.message }
		},
		toggle(row) {
			if (row.reason) return uni.showToast({ title: row.reason, icon: 'none' })
			this.update(this.lines.map(line => line.productId === row.productId ? { ...line, selected: !line.selected } : line))
		},
		toggleAll() {
			const select = !this.all
			this.update(this.rows.map(row => ({ ...row, selected: select && !row.reason })))
		},
		step(row, delta) {
			const quantity = Math.min(9999, Number(row.product.stock), Math.max(1, row.quantity + delta))
			if (!quantity || quantity === row.quantity) return
			this.update(this.lines.map(line => line.productId === row.productId ? { ...line, quantity, selected: true, stamp: '' } : line))
		},
		remove(row) {
			const generation = this.generation
			uni.showModal({ title: '从购物车移除？', content: row.product?.name || row.name, confirmText: '移除', success: res => {
				if (res.confirm && this.current(generation)) this.update(this.lines.filter(line => line.productId !== row.productId))
			} })
		},
		browse() { uni.reLaunch({ url: this.profile.audience === 'business' ? '/pages/buyer/home' : '/pages/index/index?retail=1' }) },
		detail(row) {
			if (!row.product || this.pending) return
			uni.navigateTo({ url: '/pages/buyer/product?id=' + row.productId })
		},
		checkout() {
			if (!this.current(this.generation) || !this.purchaseEnabled || this.loading || this.error || (!this.pending && !this.selected.length)) return
			uni.navigateTo({ url: '/pages/buyer/checkout?cart=1' })
		}
	}
}
</script>
<style scoped>
.cart-page { padding-bottom:calc(160rpx + env(safe-area-inset-bottom)); }
.state,.pending { display:flex; flex-direction:column; gap:24rpx; padding:96rpx 48rpx; text-align:center; font-size:26rpx; }
.pending { padding:30rpx; background:var(--sand-100); }
.cart-head,.sub,.cart-price,.select-all,.cart-footer { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.cart-head { padding:28rpx 26rpx; border-bottom:1rpx solid var(--line); }
.more { color:var(--forest-800); font-size:26rpx; padding:10rpx 0; }
.cart-row { display:flex; padding:32rpx 24rpx 32rpx 0; border-bottom:1rpx solid var(--line); font-size:24rpx; }
.check-area { flex:0 0 82rpx; display:flex; align-items:center; justify-content:center; }
.check { width:38rpx; height:38rpx; border:2rpx solid #999988; border-radius:50%; text-align:center; line-height:34rpx; font-size:25rpx; }
.on { background:var(--forest-800); border-color:var(--forest-800); color:#fff; }
.off { opacity:.32; background:var(--line); }
.photo { width:152rpx; height:152rpx; flex-shrink:0; border-radius:14rpx; margin-right:20rpx; overflow:hidden; }
.cart-name { font-size:28rpx; font-weight:700; line-height:1.45; word-break:break-all; }
.sub { font-size:23rpx; overflow-wrap:anywhere; }
.remove { padding:12rpx 0 12rpx 16rpx; color:var(--muted); flex-shrink:0; }
.cart-price { margin-top:6rpx; flex-wrap:wrap; font-weight:700; font-size:31rpx; color:var(--forest-800); }
.muted { font-size:22rpx; font-weight:400; }
.step { display:flex; align-items:center; font-size:26rpx; border:1rpx solid var(--line); border-radius:12rpx; }
.step button { width:62rpx; padding:0; background:var(--sand-100); font-size:30rpx; line-height:62rpx; color:var(--forest-800); }
.step button[disabled] { color:#a09d93; }
.step text { min-width:58rpx; padding:0 8rpx; text-align:center; }
.select-all { font-size:26rpx; padding:22rpx 0; }
.cart-total { font-size:23rpx; text-align:right; overflow-wrap:anywhere; }
.sum { font-size:34rpx; font-weight:800; color:var(--forest-800); }
.cart-footer .btn { flex:0 0 200rpx; padding:0 6rpx; font-size:27rpx; }
</style>
