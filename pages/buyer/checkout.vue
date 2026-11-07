<template>
	<view class="page checkout-page">
		<AppHeader title="确认订单" :back="true" />
		<PrivacyGate @accepted="load">
		<view v-if="pendingSubmission" class="checkout-body panel" role="alert">
			<text>上次订单提交结果待确认</text><view>{{ recoveryMessage || '正在核对上次提交，请勿重复下单。' }}</view>
			<button class="btn btn--outline" :disabled="recoveryBusy || submitting" @tap="recoverSubmission">核对上次提交结果</button>
			<button v-if="pendingSubmission.payload" class="btn" :disabled="recoveryBusy || submitting" @tap="retrySubmission">重试原订单</button>
			<button class="btn btn--outline" @tap="openOrders">查看我的订单</button>
		</view>
		<view v-else-if="error" class="checkout-body panel" role="alert">{{ error }}<button class="btn btn--outline" @tap="returnToProduct">返回商品</button></view>
		<view v-else-if="loading && !loaded" class="checkout-body" role="status">正在加载商品和收货资料…</view>
		<view v-else class="checkout-body">
			<view v-if="confirmationSubmission" class="checkout-note" role="status">暂未查到上次订单。请重新核对商品、金额及收货资料；再次提交沿用原编号，防止重复下单。</view>
			<view class="address"><view class="address__avatar">{{ (contactName || '客').slice(0,1) }}</view><view class="grow"><text class="address__name">本次收货信息</text><text class="address__detail">{{ profile.companyName || '个人采购' }}</text></view></view>
			<text class="field-label">收货人</text><input v-model="contactName" @blur="syncCheckoutField('contactName', $event)" @confirm="syncCheckoutField('contactName', $event)" class="field" maxlength="60" placeholder="请输入收货人姓名" />
			<text class="field-label">收货联系电话</text><input v-model="contactPhone" @blur="syncCheckoutField('contactPhone', $event)" @confirm="syncCheckoutField('contactPhone', $event)" class="field" type="number" maxlength="11" placeholder="请输入收货联系电话" />
			<WarehousePicker v-if="warehousePoints.length" :points="warehousePoints" :selected-id="selectedWarehouseId" @select="selectWarehouse" />
			<template v-else><text class="field-label">本次收货地址</text><textarea :value="deliveryAddress" @input="changeDeliveryAddress" @blur="syncCheckoutField('deliveryAddress', $event)" class="textarea" maxlength="255" placeholder="请输入详细收货地址（含门牌号）" />
			<view class="checkout-location"><text>{{ hasLocation ? "导航地点：" + deliveryLocation.deliveryLocationName : "尚未选择导航地点" }}</text><button v-if="nativeLocation" class="btn btn--outline" :disabled="locationPicking || submitting" @tap="chooseLocation">{{ locationPicking ? "选择地点中…" : hasLocation ? "重新选择导航地点" : "选择导航地点" }}</button><text class="muted">{{ nativeLocation ? "请确认地点与详细地址一致。修改详细地址后需重新选择地点。" : "请在微信小程序中补选导航地点。此处保留详细地址下单。" }}</text></view>
			</template>
			<view class="goods row"><ProductThumb :product="product" /><view class="grow"><text class="goods__name">{{ product.name }}</text><text class="goods__sku">规格：{{ product.sku }}</text><text class="goods__price">¥{{ unitPrice }}</text></view><view class="quantity"><text @tap="change(-1)">－</text><text>{{ quantity }}</text><text @tap="change(1)">＋</text></view></view>
			<view class="checkout-list">
				<view class="checkout-row"><text>配送时间</text><text>下单后由运营确认</text></view>
				<view class="checkout-row checkout-row--action" @tap="chooseCoupon"><text>优惠券</text><text>{{ selectedCoupon ? selectedCoupon.name + '  -¥' + formatPrice(discount) : (availableCoupons.length ? availableCoupons.length + ' 张可用 ›' : '暂无可用') }}</text></view>
				<view v-if="couponPickerOpen" class="coupon-choices panel"><button @tap="selectCoupon(null)">不使用优惠券</button><button v-for="coupon in availableCoupons" :key="coupon.customerCouponId" @tap="selectCoupon(coupon)">{{ coupon.name }}（减¥{{ formatPrice(coupon.discountAmount) }}）</button><button @tap="couponPickerOpen = false">取消选择</button></view>
				<view class="checkout-row"><text>开票说明</text><text>{{ profile.audience === 'business' ? '按企业注册资料开票' : '个人订单' }}</text></view>
				<view class="checkout-row"><text>订单备注</text><input v-model="remark" @blur="syncCheckoutField('remark', $event)" @confirm="syncCheckoutField('remark', $event)" placeholder="选填，如有特殊要求请留言" /></view>
			</view>
			<view class="costs">
				<text class="section-title">费用明细</text><view><text>商品金额</text><text>¥{{ subtotal }}</text></view><view><text>配送费</text><text>¥0.00</text></view><view><text>优惠券</text><text class="danger">-¥{{ formatPrice(discount) }}</text></view>
			</view>
			<view class="checkout-note">提交时锁定库存，实际配送时间由运营确认。请核对本次收货地址。</view>
		</view>
		<view v-if="!pendingSubmission" class="fixed-action checkout-action"><view v-if="!error"><text class="checkout-action__label">应付合计</text><text class="checkout-action__price">¥{{ total }}</text></view><button class="btn btn--primary" :disabled="!!error || loading || locationPicking || submitting || submitted || !product.id || product.stock < quantity" @tap="submit">{{ error ? '无法提交' : submitted ? '订单已提交' : submitting ? '提交中…' : product.stock < quantity ? '库存不足' : '提交订单' }}</button></view>
		</PrivacyGate>
	</view>
</template>

<script>
import AppHeader from '../../components/AppHeader.vue'
import ProductThumb from '../../components/ProductThumb.vue'
import WarehousePicker from '../../components/WarehousePicker.vue'
import { formatPrice, getProductPrice, setAudience } from '../../common/session.js'
import { api, productKind, getToken, getSessionRevision } from '../../common/api.js'
import { payForOrder } from '../../common/payment.js'
import { canChooseLocation, hasDeliveryLocation, chooseDeliveryLocation } from '../../common/location.js'
export default {
	components: { AppHeader, ProductThumb, WarehousePicker },
	data() { return { warehousePoints: [], selectedWarehouseId: 0, selectedWarehouseVersion: null, product: {}, profile: {}, coupons: [], quantity: 1, customerCouponId: null, couponPickerOpen: false, remark: '', contactName: '', contactPhone: '', deliveryAddress: '', submitting: false, submitted: false, error: '', generation: 0, sessionRevision: -1, redirectTimer: null, productId: '', loaded: false, loading: false, pageActive: true, createdOrder: null, pendingSubmission: null, confirmationSubmission: null, recoveryBusy: false, recoveryMessage: '', nativeLocation: canChooseLocation(), deliveryLocation: {}, locationPicking: false, pageDestroyed: false } },
	computed: {
		hasLocation() { return hasDeliveryLocation(this.deliveryLocation) },
		unitPrice() { return formatPrice(getProductPrice(this.product)) },
		subtotalValue() { return Number(getProductPrice(this.product)) * this.quantity },
		subtotal() { return formatPrice(this.subtotalValue) },
		total() { return formatPrice(Math.max(0, this.subtotalValue - this.discount)) },
		discount() { return this.selectedCoupon ? Math.min(Number(this.selectedCoupon.discountAmount), this.subtotalValue) : 0 },
		availableCoupons() { return this.coupons.filter(item => item.claimStatus === 'AVAILABLE' && (item.usable === undefined || Boolean(item.usable)) && Number(item.thresholdAmount) <= this.subtotalValue) },
		selectedCoupon() { return this.availableCoupons.find(item => item.customerCouponId === this.customerCouponId) }
	},
	async onLoad(options) { this.productId = options.id; this.sessionRevision = getSessionRevision(); return this.load() },
	onShow() {
		this.pageActive = true
		if (this.sessionRevision !== getSessionRevision()) { this.error = '账号已变化，请重新进入商品'; return }
		if (this.submitted && !this.submitting) { this.openOrders(); return }
		if (!this.loaded && !this.loading) return this.load()
	},
	onHide() { this.pageActive = false; this.generation++; this.loading = false; if (this.redirectTimer) clearTimeout(this.redirectTimer) },
	onUnload() { this.pageDestroyed = true; this.pageActive = false; this.generation++; this.loading = false; if (this.redirectTimer) clearTimeout(this.redirectTimer) },
	methods: {
		formatPrice,
		selectWarehouse(point) {
			if (this.submitting || this.submitted || this.loading || this.sessionRevision !== getSessionRevision()) return
			this.selectedWarehouseId = point.id; this.selectedWarehouseVersion = point.version
			this.deliveryAddress = point.address
			this.deliveryLocation = { deliveryLatitude: point.latitude, deliveryLongitude: point.longitude, deliveryLocationName: point.name }
		},
		// Uni H5 throttles input/model updates. Blur and keyboard-confirm carry
		// the visible value before a following submit reads the receipt fields.
		syncCheckoutField(field, event) { if (!['contactName', 'contactPhone', 'deliveryAddress', 'remark'].includes(field) || typeof event?.detail?.value !== 'string') return; if (field === 'deliveryAddress') this.changeDeliveryAddress(event); else this[field] = event.detail.value },
		changeDeliveryAddress(event) { const value = event.detail.value; if (value !== this.deliveryAddress) { this.deliveryAddress = value; this.deliveryLocation = {} } },
		async chooseLocation() {
			if (this.locationPicking || this.submitting || this.submitted || this.loading || this.sessionRevision !== getSessionRevision()) return
			const address = this.deliveryAddress, revision = this.sessionRevision; this.locationPicking = true
			try { const location = await chooseDeliveryLocation(this.deliveryLocation); if (!location || this.pageDestroyed || revision !== getSessionRevision() || address !== this.deliveryAddress) return; if (!this.deliveryAddress.trim()) this.deliveryAddress = location.address; this.deliveryLocation = { deliveryLatitude: location.deliveryLatitude, deliveryLongitude: location.deliveryLongitude, deliveryLocationName: location.deliveryLocationName } }
			finally { this.locationPicking = false }
		},
		returnToProduct() { uni.redirectTo({ url: `/pages/catalog/product?id=${this.productId}` }) },
		openOrders() { if (this.pageActive && this.sessionRevision === getSessionRevision()) uni.redirectTo({ url: '/pages/buyer/orders' }) },
		async load() {
			if (!this.privacyGranted) return
			if (this.loading) return
			const generation = ++this.generation; this.loading = true; this.error = ''
			if (!getToken()) { this.loading = false; this.error = '请先从商品详情进入购买'; uni.redirectTo({ url: `/pages/catalog/product?id=${this.productId}` }); return }
			try {
				const profile = await api.profile()
				if (generation !== this.generation || this.sessionRevision !== getSessionRevision()) return
				this.profile = profile
				const pending = uni.getStorageSync(this.submissionStorageKey())
				if (pending?.idempotencyKey) {
					// Older clients saved the original body in fingerprint. Keep its key,
					// even if the product was since changed, deleted or sold out.
					if (!pending.payload) { try { pending.payload = JSON.parse(pending.fingerprint) } catch {} }
					if (pending.reconfirm) {
						// Even after a rejected retry, a delayed original request may arrive.
						// Check first, and retain the SAME key through all later edits/reloads.
						const existing = await api.orderBySubmission(pending.idempotencyKey)
						if (generation !== this.generation || this.sessionRevision !== getSessionRevision()) return
						if (existing?.id) { await this.acceptOrder(existing, pending, false, generation); return }
						this.pendingSubmission = null; this.confirmationSubmission = pending
						const body = pending.payload || {}
						this.selectedWarehouseId = body.forwardWarehouseId || 0; this.selectedWarehouseVersion = body.forwardWarehouseVersion ?? null
						this.quantity = body.quantity || 1; this.customerCouponId = body.customerCouponId || null; this.remark = body.remark || ''
						this.contactName = body.contactName || ''; this.contactPhone = body.contactPhone || ''; this.deliveryAddress = body.deliveryAddress || ''; this.deliveryLocation = hasDeliveryLocation(body) ? { deliveryLatitude: body.deliveryLatitude, deliveryLongitude: body.deliveryLongitude, deliveryLocationName: body.deliveryLocationName } : {}; this.loaded = true
					} else {
						this.pendingSubmission = { ...pending, uncertain: true }; this.loaded = true
						await this.recoverSubmission(); return
					}
				}
				const [product, coupons, points] = await Promise.all([api.product(this.productId), api.coupons(), profile.audience === 'consumer' ? api.forwardWarehouses() : Promise.resolve([])])
				if (generation !== this.generation || this.sessionRevision !== getSessionRevision()) return
				setAudience(profile.audience); this.product = { ...product, kind: productKind(product) }; this.profile = profile; this.coupons = coupons
				if (!this.loaded) { this.contactName = profile.contactName || ''; this.contactPhone = profile.phone || ''; this.deliveryAddress = profile.address || '' }
				this.warehousePoints = points
				if (this.selectedWarehouseId) {
					const point = points.find(p => p.id === this.selectedWarehouseId && p.version === this.selectedWarehouseVersion)
					if (!point) { this.selectedWarehouseId = 0; this.selectedWarehouseVersion = null; this.deliveryLocation = {}; this.deliveryAddress = ''; uni.showToast({ title: '仓点信息已变化，请重新选择', icon: 'none' }) }
				}
				this.loaded = true
			} catch (error) { if (generation === this.generation && this.sessionRevision === getSessionRevision()) { this.product = {}; this.error = error.message }; if (!error.qicaiHandled) throw error }
			finally { if (generation === this.generation) this.loading = false }
		},
		change(value) { this.quantity = Math.min(9999, Math.max(1, Number(this.product.stock || 1)), Math.max(1, this.quantity + value)); if (!this.selectedCoupon) this.customerCouponId = null },
		chooseCoupon() {
			if (!this.availableCoupons.length) return uni.showToast({ title: '当前金额暂无可用优惠券', icon: 'none' })
			this.couponPickerOpen = !this.couponPickerOpen
		},
		selectCoupon(coupon) { this.customerCouponId = coupon?.customerCouponId || null; this.couponPickerOpen = false },
		submissionStorageKey() { return `qc_pending_order_${this.profile.id}_${this.productId}` },
		clearSubmission(pending) { const key = this.submissionStorageKey(); if (uni.getStorageSync(key)?.idempotencyKey === pending.idempotencyKey) uni.removeStorageSync(key) },
		async recoverSubmission() {
			if (!this.pendingSubmission || this.recoveryBusy || this.submitting || this.sessionRevision !== getSessionRevision()) return
			const pending = this.pendingSubmission; this.recoveryBusy = true
			try {
				const order = await api.orderBySubmission(pending.idempotencyKey)
				if (this.sessionRevision !== getSessionRevision()) return
				if (order?.id) await this.acceptOrder(order, pending, false, this.generation)
				else this.recoveryMessage = '暂未查到订单。可核对结果或重试原订单，商品、数量和收货资料保持原提交内容。'
			} catch (error) { if (this.sessionRevision === getSessionRevision()) this.recoveryMessage = '暂时无法核对，请稍后重试或查看我的订单。'; if (!error.qicaiHandled) throw error }
			finally { this.recoveryBusy = false }
		},
		async retrySubmission() {
			if (!this.pendingSubmission?.payload || this.recoveryBusy || this.submitting || this.sessionRevision !== getSessionRevision()) return
			const pending = this.pendingSubmission
			if (pending.payload.expectedUnitPrice == null || pending.payload.expectedPayableAmount == null) {
				// Legacy cached bodies never recorded the amount the customer saw.
				// Resolve any existing order first; otherwise require a fresh quote.
				pending.reconfirm = true; pending.uncertain = true
				uni.setStorageSync(this.submissionStorageKey(), pending); this.pendingSubmission = null
				return this.load()
			}
			return this.sendSubmission(this.pendingSubmission, false, this.generation)
		},
		async acceptOrder(order, pending, allowPayment, generation) {
			if (this.sessionRevision !== getSessionRevision()) return
			this.createdOrder = order; this.submitted = true; this.pendingSubmission = null; this.confirmationSubmission = null; this.clearSubmission(pending)
			if (!this.pageActive) return
			if (generation !== this.generation || !allowPayment) { this.openOrders(); return }
			if (order?.paymentStatus === 'UNPAID') {
				try { await payForOrder(order.id) } finally { this.openOrders() }
			} else { uni.showToast({ title: '订单提交成功', icon: 'success' }); this.redirectTimer = setTimeout(() => this.openOrders(), 500) }
		},
		async sendSubmission(pending, allowPayment, generation) {
			this.submitting = true
			try {
				const order = await api.createOrder({ ...pending.payload, idempotencyKey: pending.idempotencyKey })
				await this.acceptOrder(order, pending, allowPayment, generation)
			} catch (error) {
				if (this.sessionRevision !== getSessionRevision()) return
				if (this.submitted) { if (!error.qicaiHandled) throw error; return }
				if ([400, 404, 409].includes(error.status)) {
					if (pending.uncertain) { pending.reconfirm = true; uni.setStorageSync(this.submissionStorageKey(), pending) }
					else this.clearSubmission(pending)
					this.pendingSubmission = null
					if (this.pageActive) await this.load()
				} else {
					pending.uncertain = true; uni.setStorageSync(this.submissionStorageKey(), pending); this.pendingSubmission = pending
					this.recoveryMessage = '上次提交可能已经成功。请核对结果或重试原订单，避免重复下单。'
				}
				if (!error.qicaiHandled) throw error
			} finally { this.submitting = false }
		},
		async submit() {
			if (this.pendingSubmission) return this.retrySubmission()
			if (this.error || this.loading || this.locationPicking || this.submitting || this.submitted || !this.product.id) return
			if (this.sessionRevision !== getSessionRevision()) return uni.showToast({ title: '账号已变化，请重新进入商品', icon: 'none' })
			if (!this.contactName.trim()) return uni.showToast({ title: '请填写收货人姓名', icon: 'none' })
			if (!/^1[3-9]\d{9}$/.test(this.contactPhone.trim())) return uni.showToast({ title: '请填写正确的收货联系电话', icon: 'none' })
			if (this.warehousePoints.length && !this.selectedWarehouseId) return uni.showToast({ title: '请选择收货前置仓', icon: 'none' })
			if (!this.deliveryAddress.trim()) return uni.showToast({ title: '请填写详细收货地址', icon: 'none' })
			if (this.nativeLocation && !this.hasLocation) return uni.showToast({ title: '请先选择导航地点', icon: 'none' })
			const generation = this.generation
			// Display amounts may contain grouping separators. Confirmation guards use
			// canonical decimal strings; the server still calculates the actual price.
			const expectedUnitPrice = getProductPrice(this.product).toFixed(2)
			const expectedPayableAmount = Math.max(0, this.subtotalValue - this.discount).toFixed(2)
			const payload = { ...(this.selectedWarehouseId ? { forwardWarehouseId: this.selectedWarehouseId, forwardWarehouseVersion: this.selectedWarehouseVersion } : {}), productId: this.product.id, quantity: this.quantity, customerCouponId: this.customerCouponId || undefined, remark: this.remark, contactName: this.contactName.trim(), contactPhone: this.contactPhone.trim(), deliveryAddress: this.deliveryAddress.trim(), ...(this.hasLocation ? this.deliveryLocation : {}), expectedUnitPrice, expectedPayableAmount }
			const pending = { payload, fingerprint: JSON.stringify(payload), idempotencyKey: this.confirmationSubmission?.idempotencyKey || `${Date.now()}-${Math.random().toString(16).slice(2)}`, uncertain: Boolean(this.confirmationSubmission) }
			uni.setStorageSync(this.submissionStorageKey(), pending)
			return this.sendSubmission(pending, !this.confirmationSubmission, generation)
		}
	}
}
</script>

<style scoped>
.checkout-location { display: flex; flex-direction: column; gap: 18rpx; padding: 24rpx 0; font-size: 24rpx; line-height: 1.5; }.checkout-location .muted { font-size: 22rpx; }
.checkout-page { padding-bottom: 160rpx; }
.checkout-body { padding: 14rpx 28rpx 34rpx; }
.address { display: flex; align-items: center; gap: 18rpx; padding: 24rpx; color: #fffdf8; border-radius: 20rpx; background: var(--forest-800); }
.address__avatar { display: flex; align-items: center; justify-content: center; width: 54rpx; height: 54rpx; flex: 0 0 auto; border-radius: 15rpx; color: var(--forest-950); background: var(--sand-300); }
.address__name, .address__detail { display: block; }
.address__name { font-size: 27rpx; font-weight: 700; }
.address__detail { margin-top: 7rpx; color: rgba(255,255,255,.67); font-size: 21rpx; }
.address__arrow { font-size: 44rpx; }
.goods { gap: 18rpx; padding: 32rpx 4rpx; border-bottom: 1rpx solid var(--line); }
.goods__name, .goods__sku, .goods__price { display: block; }
.goods__name { font-size: 26rpx; font-weight: 700; }
.goods__sku { margin-top: 7rpx; color: var(--muted); font-size: 20rpx; }
.goods__price { margin-top: 9rpx; font-weight: 750; }
.quantity { display: flex; align-items: center; border: 1rpx solid var(--line); border-radius: 10rpx; overflow: hidden; }
.quantity text { display: flex; align-items: center; justify-content: center; width: 48rpx; height: 52rpx; font-size: 23rpx; }
.quantity text:nth-child(2) { background: #f0ebe3; }
.checkout-list { padding: 6rpx 0; }
.checkout-row { display: flex; align-items: center; justify-content: space-between; min-height: 88rpx; border-bottom: 1rpx solid var(--line); font-size: 25rpx; }
.checkout-row input { width: 420rpx; text-align: right; font-size: 24rpx; }
.checkout-row--action { color: var(--forest-800); }
.coupon-choices { padding: 12rpx; }
.coupon-choices button { margin: 8rpx 0; padding: 18rpx; color: var(--forest-800); background: var(--sand-100); font-size: 25rpx; line-height: 1.5; }
.danger { color: var(--danger); }
.costs { margin-top: 24rpx; padding-top: 14rpx; }
.costs .section-title { display: block; margin-bottom: 16rpx; }
.costs view { display: flex; justify-content: space-between; padding: 12rpx 0; color: var(--muted); font-size: 24rpx; }
.checkout-note { margin-top: 22rpx; padding: 22rpx; border-radius: 14rpx; color: var(--muted); background: #f0ebe2; font-size: 22rpx; line-height: 1.5; }
.checkout-action { align-items: center; }
.checkout-action > view { min-width: 225rpx; }
.checkout-action .btn { flex: 1; }
.checkout-action__label, .checkout-action__price { display: block; }
.checkout-action__label { color: var(--muted); font-size: 20rpx; }
.checkout-action__price { margin-top: 4rpx; color: var(--danger); font-size: 34rpx; font-weight: 850; }
</style>
