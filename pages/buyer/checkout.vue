<template>
	<view class="page checkout-page">
		<AppHeader title="确认订单" :back="true" />
		<view v-if="!purchaseEnabled" class="checkout-body panel" role="status"><text>在线购买暂未开放</text><p>当前可浏览商品列表和查询已有订单。</p><button class="btn btn--outline" @tap="browse">返回商品列表</button><button class="btn btn--outline" @tap="openOrders">查看我的订单</button></view>
        <PrivacyGate v-else @accepted="load">
		<view v-if="pendingSubmission" class="checkout-body panel" role="alert">
			<text>上次订单提交结果待确认</text>
            <view v-if="pendingSubmission.payload && pendingSubmission.payload.forwardWarehouseId">
                {{ pendingSubmission.payload.fulfillmentMode === 'IN_STOCK' ? '仓内现货' : '订送至仓' }} · {{ pendingSubmission.payload.deliveryLocationName || pendingSubmission.payload.deliveryAddress }}
            </view><view>{{ recoveryMessage || '正在核对上次提交，请勿重复下单。' }}</view>
			<button class="btn btn--outline" :disabled="recoveryBusy || submitting" @tap="recoverSubmission">核对上次提交结果</button>
			<button v-if="pendingSubmission.payload" class="btn" :disabled="recoveryBusy || submitting" @tap="retrySubmission">重试原订单</button>
			<button class="btn btn--outline" @tap="openOrders">查看我的订单</button>
		</view>
		<view v-else-if="error" class="checkout-body panel" role="alert">{{ error }}<button class="btn btn--outline" @tap="returnToProduct">{{ cartMode ? '返回购物车' : '返回商品' }}</button></view>
		<view v-else-if="loading && !loaded" class="checkout-body" role="status">正在加载商品和收货资料…</view>
		<view v-else class="checkout-body">
			<view v-if="confirmationSubmission" class="checkout-note" role="status">暂未查到上次订单。请重新核对商品、金额及收货资料；再次提交沿用原编号，防止重复下单。</view>
			<view class="address"><view class="address__avatar">{{ (contactName || '客').slice(0,1) }}</view><view class="grow"><text class="address__name">{{ inStock ? '仓内现货 · 现场提货' : '本次收货信息' }}</text><text class="address__detail">{{ profile.companyName || '个人采购' }}</text></view></view>
			<text class="field-label">{{ inStock ? '提货人' : '收货人' }}</text><input v-model="contactName" @blur="syncCheckoutField('contactName', $event)" @confirm="syncCheckoutField('contactName', $event)" class="field" maxlength="60" placeholder="请输入姓名" />
			<text class="field-label">联系电话</text><input v-model="contactPhone" @blur="syncCheckoutField('contactPhone', $event)" @confirm="syncCheckoutField('contactPhone', $event)" class="field" type="number" maxlength="11" placeholder="请输入联系电话" />
            <view v-if="confirmedPoint && !campaignId" class="group-terms invited-point">
                <text class="section-title">{{ inStock ? '现场提货' : '订送至仓' }} · {{ confirmedPoint.name }}</text>
                <text>{{ confirmedPoint.address }}</text>
                <text v-if="confirmedPoint.openingHours">营业时间 {{ confirmedPoint.openingHours }}</text>
            </view>
            <view v-else-if="campaignId && invitedPoint" class="group-terms invited-point">
                <text class="section-title">本团提货仓 · {{ invitedPoint.name }}</text>
                <text>{{ invitedPoint.address }}</text>
                <text v-if="invitedPoint.openingHours">营业时间 {{ invitedPoint.openingHours }}</text>
                <text v-if="!selectedWarehouseId">{{ inviteCode ? '好友邀请仅限此仓提货，请确认方便前往。' : '请确认提货地点。如需更换，请返回拼团页重新选仓。' }}</text>
                <button v-if="!selectedWarehouseId" class="btn btn--outline" :disabled="loading || submitting" @tap="selectWarehouse(invitedPoint)">确认在此仓提货</button>
                <text v-else class="confirmed">已确认提货仓</text>
            </view>
			<WarehousePicker v-else-if="profile.audience === 'consumer' && !campaignId" :points="warehousePoints" :stock="inStock" :selected-id="selectedWarehouseId" :remembered="rememberedWarehouse" :preferred="preferredPoint" :active="pageActive && loaded && !loading && !couponPickerOpen && !submitted && !submitting" @select="selectWarehouse" />
			<template v-else><text class="field-label">本次收货地址</text><textarea :value="deliveryAddress" @input="changeDeliveryAddress" @blur="syncCheckoutField('deliveryAddress', $event)" class="textarea" maxlength="255" placeholder="请输入详细收货地址（含门牌号）" />
			<view class="checkout-location"><text>{{ hasLocation ? "导航地点：" + deliveryLocation.deliveryLocationName : "尚未选择导航地点" }}</text><button v-if="nativeLocation" class="btn btn--outline" :disabled="locationPicking || submitting" @tap="chooseLocation">{{ locationPicking ? "选择地点中…" : hasLocation ? "重新选择导航地点" : "选择导航地点" }}</button><text class="muted">{{ nativeLocation ? "请确认地点与详细地址一致。修改详细地址后需重新选择地点。" : "请在微信小程序中补选导航地点。此处保留详细地址下单。" }}</text></view>
			</template>
			<view v-if="group" class="group-terms">
                <text>前置仓拼团 · 每仓满 {{ group.targetQty }} {{ group.unit }} 成团</text>
                <text>今日 {{ groupTime(group.cutoffAt) }} 截止，未成团全额原路退款</text>
                <text v-if="progress">本仓已拼 {{ progress.paidQty }} {{ group.unit }} · {{ progress.state === 'WON' ? '已成团' : '差 ' + (group.targetQty-progress.paidQty) + ' ' + group.unit }}</text>
            </view>
            <view v-if="cartMode" class="checkout-cart">
				<view class="checkout-row"><text>已选 {{ cartLines.length }} 种商品</text><text class="edit-cart" v-if="!submitting && !submitted" role="button" @tap="returnToProduct">返回购物车修改 ›</text></view>
				<view v-for="line in cartLines" :key="line.productId" class="goods row">
					<ProductThumb :product="line.product" />
					<view class="grow">
						<text class="goods__name">{{ line.product.name }}</text>
						<text class="goods__sku">{{ line.product.sku }}</text>
						<text class="goods__price">¥{{ formatPrice(line.product.price) }} / {{ line.product.unit }} × {{ line.quantity }}</text>
					</view>
					<text class="line-total">¥{{ formatPrice(line.amount / 100) }}</text>
				</view>
			</view>
			<view v-else class="goods row"><ProductThumb :product="product" /><view class="grow"><text class="goods__name">{{ product.name }}</text><text class="goods__sku">规格：{{ product.sku }}</text><text class="goods__price">{{ group ? '拼团价 ' : profile.audience === 'consumer' ? '会员价 ' : '' }}¥{{ unitPrice }} / {{ product.unit }}</text></view><view class="quantity"><text @tap="change(-1)">－</text><text>{{ quantity }}</text><text @tap="change(1)">＋</text></view></view>
			<view class="checkout-list">
				<view v-if="!inStock" class="checkout-row"><text>配送时间</text><text>{{ group ? '成团后安排配送' : '12点前当日下午送达；12点起次日送达' }}</text></view>
				<view v-if="!campaignId" class="checkout-row checkout-row--action" @tap="chooseCoupon"><text>优惠券</text><text>{{ selectedCoupon ? selectedCoupon.name + '  -¥' + formatPrice(discount) : (availableCoupons.length ? availableCoupons.length + ' 张可用 ›' : '暂无可用') }}</text></view>
				<view v-if="couponPickerOpen" class="coupon-modal" @tap.self="couponPickerOpen = false"><view class="coupon-choices panel" role="dialog" aria-label="选择优惠券"><text class="section-title">你有可用优惠券</text><text class="muted">请选择本次支付使用的优惠券</text><button @tap="selectCoupon(null)">不使用优惠券</button><button v-for="coupon in availableCoupons" :key="coupon.customerCouponId" @tap="selectCoupon(coupon)">{{ coupon.name }}（减¥{{ formatPrice(coupon.discountAmount) }}）</button><button @tap="couponPickerOpen = false">取消选择</button></view></view>
				<view class="checkout-row"><text>开票说明</text><text>{{ profile.audience === 'business' ? '按企业注册资料开票' : '个人订单' }}</text></view>
				<view class="checkout-row"><text>订单备注</text><input v-model="remark" @blur="syncCheckoutField('remark', $event)" @confirm="syncCheckoutField('remark', $event)" placeholder="选填，如有特殊要求请留言" /></view>
			</view>
			<view class="costs">
				<text class="section-title">费用明细</text><view><text>商品金额</text><text>¥{{ subtotal }}</text></view><view v-if="!inStock"><text>配送费</text><text>¥0.00</text></view><view v-if="!campaignId"><text>优惠券</text><text class="danger">-¥{{ formatPrice(discount) }}</text></view>
			</view>
			<view v-if="campaignId" class="checkout-note">拼团价不叠加优惠券。付款后按所选仓点累计份数，成团后生成提货码。</view>
            <view v-else-if="inStock" class="checkout-note">请先确认本仓有货。付款成功即完成交易，可现场取走商品。</view>
            <view v-else class="checkout-note">当日中午12点前下单，当日下午送达；12点起下单，次日送达（北京时间）。请核对收货前置仓和营业时间。</view>
		</view>
		<view v-if="!pendingSubmission" class="fixed-action checkout-action"><view v-if="!error"><text class="checkout-action__label">应付合计</text><text class="checkout-action__price">¥{{ total }}</text></view><button class="btn btn--primary" :disabled="!!error || loading || locationPicking || submitting || submitted || !product.id || product.stock < quantity" @tap="submit">{{ error ? '无法提交' : submitted ? '订单已提交' : submitting ? '提交中…' : product.stock < quantity ? '库存不足' : campaignId ? '支付参团' : inStock && total !== '0.00' ? '提交并付款' : '提交订单' }}</button></view>
		<ArrivalNotice v-if="arrivalOffer" :key="arrivalOffer.order.id" :order="arrivalOffer.order" :payment-template-id="arrivalOffer.templateId" @dismiss="finishCheckout" />
		</PrivacyGate>
	</view>
</template>

<script>
import { shoppingChoice, matchesWarehouse, chooseWarehouse } from '../../common/fulfillment.js'
import { pendingCartKey, selectedCart, quoteCart, sameSelection, clearOrderedCart } from '../../common/cart.js'
import { groupTime, validGroupInvite, groupInvitePath } from '../../common/group-buy.js'
import AppHeader from '../../components/AppHeader.vue'
import { refreshStoreFeatures, requirePurchasing } from '../../common/store-features.js'
import ProductThumb from '../../components/ProductThumb.vue'
import WarehousePicker from '../../components/WarehousePicker.vue'
import ArrivalNotice from '../../components/ArrivalNotice.vue'
import { getPaymentArrivalOffer } from '../../common/arrival-notice.js'
import { formatPrice, getProductPrice, setAudience } from '../../common/session.js'
import { api, productKind, getToken, getSessionRevision } from '../../common/api.js'
import { payForOrder } from '../../common/payment.js'
import { canChooseLocation, hasDeliveryLocation, chooseDeliveryLocation } from '../../common/location.js'
export default {
	components: { AppHeader, ProductThumb, WarehousePicker, ArrivalNotice },
	data() { return { choice: null, cartMode: false, cartLines: [], campaignId: 0, inviteCode: '', invalidInvite: false, group: null, preferredPoint: null, progress: null, progressId: 0, arrivalOffer: null, warehousePoints: [], selectedWarehouseId: 0, selectedWarehouseVersion: null, product: {}, profile: {}, coupons: [], quantity: 1, customerCouponId: null, couponPickerOpen: false, couponPrompted: false, remark: '', contactName: '', contactPhone: '', deliveryAddress: '', submitting: false, submitted: false, error: '', generation: 0, sessionRevision: -1, redirectTimer: null, productId: '', loaded: false, loading: false, pageActive: true, createdOrder: null, pendingSubmission: null, confirmationSubmission: null, recoveryBusy: false, recoveryMessage: '', nativeLocation: canChooseLocation(), deliveryLocation: {}, locationPicking: false, pageDestroyed: false } },
	computed: {
        inStock() { return !this.campaignId && this.profile.audience === 'consumer' && this.choice?.mode === 'IN_STOCK' },
        confirmedPoint() {
            return this.warehousePoints.find(p => p.id === this.selectedWarehouseId && p.version === this.selectedWarehouseVersion) || null
        },
        invitedPoint() {
            if (!this.campaignId || !this.preferredPoint) return null
            return this.warehousePoints.find(p => p.id === this.preferredPoint.id && p.version === this.preferredPoint.version) || null
        },
		rememberedWarehouse() {
			if (this.campaignId || !this.profile.id || this.profile.audience !== 'consumer') return null
			const original = this.confirmationSubmission?.payload
			if (original?.forwardWarehouseId) return { id: original.forwardWarehouseId, version: original.forwardWarehouseVersion }
			try { return uni.getStorageSync(`qc_warehouse_${this.profile.id}`) || null } catch { return null }
		},
		hasLocation() { return hasDeliveryLocation(this.deliveryLocation) },
		unitPrice() { return formatPrice(getProductPrice(this.product)) },
		subtotalValue() {
			return this.cartMode ? this.cartLines.reduce((sum, line) => sum + line.amount, 0) / 100 :
				Math.round(getProductPrice(this.product) * 100) * this.quantity / 100
		},
		subtotal() { return formatPrice(this.subtotalValue) },
		total() { return formatPrice(Math.max(0, this.subtotalValue - this.discount)) },
		discount() { return this.selectedCoupon ? Math.min(Number(this.selectedCoupon.discountAmount), this.subtotalValue) : 0 },
		availableCoupons() { return this.coupons.filter(item => item.claimStatus === 'AVAILABLE' && (item.usable === undefined || Boolean(item.usable)) && Number(item.thresholdAmount) <= this.subtotalValue) },
		selectedCoupon() { return this.availableCoupons.find(item => item.customerCouponId === this.customerCouponId) }
	},
	async onLoad(options) { this.productId = options.id; this.campaignId = Number(options.campaignId || 0)
            this.choice = shoppingChoice()
            this.sessionRevision = getSessionRevision()
            this.cartMode = options.cart === '1'
            if (this.cartMode && ['id', 'campaignId', 'warehouseId', 'warehouseVersion', 'groupInviteCode'].some(k => options[k] !== undefined)) {
                this.invalidInvite = true; this.loaded = true; this.error = '请从购物车重新结算'; return
            }
            if (options.campaignId && !(Number.isSafeInteger(this.campaignId) && this.campaignId > 0)) { this.invalidInvite = true; this.loaded = true; this.error = '拼团活动无效'; return }
            if (this.campaignId) this.preferredPoint = { id:Number(options.warehouseId), version:Number(options.warehouseVersion) }
            if (this.campaignId && (!Number.isSafeInteger(this.preferredPoint.id) || this.preferredPoint.id < 1 ||
                !Number.isSafeInteger(this.preferredPoint.version) || this.preferredPoint.version < 0)) {
                this.invalidInvite=true; this.loaded=true; this.error='请返回拼团页重新选择提货仓'; return
            }
            if (options.groupInviteCode !== undefined) {
                if (!this.preferredPoint || !validGroupInvite(options.groupInviteCode)) {
                    this.invalidInvite=true; this.loaded=true; this.error='拼团邀请无效，请好友重新分享'; return
                }
                this.inviteCode=options.groupInviteCode
            }
            return this.load() },
	onShow() {
		this.pageActive = true
		if (this.sessionRevision !== getSessionRevision()) { this.arrivalOffer = null; this.error = '账号已变化，请重新进入商品'; return }
		if (this.submitted && !this.submitting && !this.arrivalOffer) { this.openOrders(); return }
		if (!this.loaded && !this.loading) return this.load()
	},
	onHide() { this.pageActive = false; this.generation++; this.loading = false; if (this.redirectTimer) clearTimeout(this.redirectTimer) },
	onUnload() { this.pageDestroyed = true; this.pageActive = false; this.generation++; this.loading = false; if (this.redirectTimer) clearTimeout(this.redirectTimer) },
	methods: {
        browse() { uni.reLaunch({ url: '/pages/index/index' }) },
		formatPrice, groupTime,
		selectWarehouse(point) {
			if (!this.pageActive || this.submitting || this.submitted || this.loading || this.sessionRevision !== getSessionRevision()) return
            if (this.campaignId) {
                if (!this.invitedPoint || point?.id!==this.invitedPoint.id || point.version!==this.invitedPoint.version) return
                point=this.invitedPoint
            }
			this.selectedWarehouseId = point.id; this.selectedWarehouseVersion = point.version
            if (this.campaignId) this.loadProgress(point.id)
            if (!this.inviteCode) {
                if (!this.campaignId) {
                    chooseWarehouse(this.inStock ? 'IN_STOCK' : 'DELIVERY', point)
                    this.choice = shoppingChoice()
                }
                try { uni.setStorageSync(`qc_warehouse_${this.profile.id}`, { id: point.id, version: point.version }) } catch {}
            }
			this.deliveryAddress = point.address
			this.deliveryLocation = { deliveryLatitude: point.latitude, deliveryLongitude: point.longitude, deliveryLocationName: point.name }
			this.promptCoupons()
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
		returnToProduct() {
            if (this.cartMode) {
				const stack = getCurrentPages()
				if (stack[stack.length - 2]?.route === 'pages/buyer/cart') return uni.navigateBack()
				return uni.redirectTo({ url: '/pages/buyer/cart' })
			}
            if(this.invalidInvite) return this.browse()
            if(this.inviteCode) return uni.redirectTo({url:groupInvitePath({campaignId:this.campaignId, warehouseId:this.preferredPoint.id, groupInviteCode:this.inviteCode})})
            uni.redirectTo({ url: this.campaignId ? '/pages/catalog/group-buy' : `/pages/catalog/product?id=${this.productId}` })
        },
		openOrders() { if (this.pageActive && this.sessionRevision === getSessionRevision()) uni.redirectTo({ url: '/pages/buyer/orders' }) },
		finishCheckout() { this.arrivalOffer = null; this.openOrders() },
        async loadProgress(warehouseId) {
            this.progress = null
            const seq = ++this.progressId
            try {
                const rows = await api.groupBuys({ campaignId:this.campaignId, warehouseId })
                if (seq !== this.progressId || !this.pageActive || this.submitted) return
                const row=rows.find(r=>r.campaignId===this.campaignId && r.warehouseId===warehouseId && r.productId===this.product.id)
                if (!row || (this.inviteCode && row.groupInviteCode!==this.inviteCode)) {
                    if(this.inviteCode) this.error='邀请已失效或该仓已停止参团'
                    else uni.showToast({title:'该仓暂时无法参团，请重新选择',icon:'none'})
                    this.selectedWarehouseId=0; return
                }
                this.progress = row
            } catch { if(seq === this.progressId) uni.showToast({title:'未能更新拼团进度，请重新选仓',icon:'none'}) }
        },
        async load() {
            if(this.invalidInvite)return
            await refreshStoreFeatures()
            if (!this.purchaseEnabled) return
			if (!this.privacyGranted) return
			if (this.loading) return
			const generation = ++this.generation; this.loading = true; this.error = ''
			if (!getToken()) { this.loading = false; this.error = '请先登录后购买'; this.returnToProduct(); return }
			try {
				const profile = await api.profile()
				if (generation !== this.generation || this.sessionRevision !== getSessionRevision()) return
				this.profile = profile
				const pending = uni.getStorageSync(this.submissionStorageKey())
				if (pending?.idempotencyKey) {
					// Older clients saved the original body in fingerprint. Keep its key,
					// even if the product was since changed, deleted or sold out.
					if (!pending.payload) { try { pending.payload = JSON.parse(pending.fingerprint) } catch {} }
                    if(!this.matchesInvite(pending.payload)) { this.error=this.inviteCode?'上次提交与本次邀请不符，请到订单页核对':'上次提交的提货仓不同，请到订单页核对'; this.loaded=true; return }
					if (pending.reconfirm) {
						// Even after a rejected retry, a delayed original request may arrive.
						// Check first, and retain the SAME key through all later edits/reloads.
						const existing = await api.orderBySubmission(pending.idempotencyKey)
						if (generation !== this.generation || this.sessionRevision !== getSessionRevision()) return
						if (existing?.id) { await this.acceptOrder(existing, pending, false, generation); return }
						this.pendingSubmission = null; this.confirmationSubmission = pending
						const body = pending.payload || {}
                        if (body.forwardWarehouseId && !this.campaignId) {
                            this.choice = { mode:body.fulfillmentMode || 'DELIVERY', id:body.forwardWarehouseId, version:body.forwardWarehouseVersion }
                        }
						this.selectedWarehouseId = 0; this.selectedWarehouseVersion = null
						this.quantity = body.quantity || 1; this.customerCouponId = body.customerCouponId || null; this.remark = body.remark || ''
						this.contactName = body.contactName || ''; this.contactPhone = body.contactPhone || ''; this.deliveryAddress = body.deliveryAddress || ''; this.deliveryLocation = hasDeliveryLocation(body) ? { deliveryLatitude: body.deliveryLatitude, deliveryLongitude: body.deliveryLongitude, deliveryLocationName: body.deliveryLocationName } : {}; this.loaded = true
					} else {
						this.pendingSubmission = { ...pending, uncertain: true }; this.loaded = true
						await this.recoverSubmission(); return
					}
				}
                const query={campaignId:this.campaignId}
                if(this.campaignId)query.warehouseId=this.preferredPoint.id
				const selected = this.cartMode ? selectedCart(profile) : []
				if (this.cartMode && !selected.length) { this.error = '请先在购物车勾选商品'; this.loaded = true; return }
				const goodsRequest = this.cartMode ? api.cartProducts(selected.map(item => item.productId)) : api.product(this.productId)
				const [goods, coupons, points, activities] = await Promise.all([goodsRequest, this.campaignId ? [] : api.coupons(), profile.audience === 'consumer' ? api.forwardWarehouses() : Promise.resolve([]), this.campaignId ? api.groupBuys(query) : []])
				if (generation !== this.generation || this.sessionRevision !== getSessionRevision()) return
				if (this.cartMode) {
					this.cartLines = quoteCart(selected, goods.rows)
					const invalid = this.cartLines.find(line => line.reason)
					if (invalid || !sameSelection(profile, selected)) {
						this.error = invalid ? invalid.name + ' · ' + invalid.reason + '，请返回购物车调整' : '所选商品已变化，请重新结算'
						this.loaded = true; return
					}
				}
				const product = this.cartMode ? this.cartLines[0].product : goods
				if (this.campaignId) {
                    const offer=activities.find(row=>row.campaignId===this.campaignId && row.productId===product.id)
                    if (!offer || profile.audience!=='consumer') { this.error='活动已暂停或结束，请返回拼团页'; this.loaded=true; return }
                    if((this.inviteCode && offer.groupInviteCode!==this.inviteCode) || offer.warehouseId!==this.preferredPoint.id ||
                        !points.some(p=>p.id===this.preferredPoint.id && p.version===this.preferredPoint.version)) {
                        this.error='邀请或仓点信息已变化，请返回拼团页核对'; this.loaded=true; return
                    }
                    this.group=offer
                    this.progress=null
                    product.price=offer.groupPrice
                    this.customerCouponId=null
                }
                setAudience(profile.audience); this.product = { ...product, kind: productKind(product) }; this.profile = profile; this.coupons = coupons
				if (!this.loaded) { this.contactName = profile.contactName || ''; this.contactPhone = profile.phone || ''; this.deliveryAddress = profile.address || '' }
                this.warehousePoints = this.campaignId ? points.filter(p=>p.id===this.preferredPoint.id) : points
                // Resolve the original selection against the live directory. A changed version
                // requires a new confirmation. Shared group invitations keep their own scope.
                if (profile.audience === 'consumer' && this.choice && !this.selectedWarehouseId) {
                    const selected = this.warehousePoints.find(p => matchesWarehouse(p, this.choice))
                    if (selected && (!this.campaignId || this.choice.mode === 'DELIVERY')) {
                        this.selectedWarehouseId = selected.id
                        this.selectedWarehouseVersion = selected.version
                        this.deliveryAddress = selected.address
                        this.deliveryLocation = { deliveryLatitude:selected.latitude, deliveryLongitude:selected.longitude, deliveryLocationName:selected.name }
                    } else if (!this.campaignId) {
                        uni.showToast({ title:'仓点信息已变化，请重新确认', icon:'none' })
                    }
                }
				if (this.selectedWarehouseId) {
					const point = points.find(p => p.id === this.selectedWarehouseId && p.version === this.selectedWarehouseVersion)
					if (point && this.campaignId) this.loadProgress(point.id)
                    if (!point) { this.selectedWarehouseId = 0; this.selectedWarehouseVersion = null; this.deliveryLocation = {}; this.deliveryAddress = ''; uni.showToast({ title: '仓点信息已变化，请重新选择', icon: 'none' }) }
				}
				this.loaded = true
				this.promptCoupons()
			} catch (error) { if (generation === this.generation && this.sessionRevision === getSessionRevision()) { this.product = {}; this.error = error.message }; if (!error.qicaiHandled) throw error }
			finally { if (generation === this.generation) this.loading = false }
		},
		change(value) { this.quantity = Math.min(9999, Math.max(1, Number(this.product.stock || 1)), Math.max(1, this.quantity + value)); if (!this.selectedCoupon) this.customerCouponId = null },
		promptCoupons() {
            if (this.campaignId) return
			if (this.profile.audience === 'consumer' && !this.selectedWarehouseId) return
			if (!this.couponPrompted && this.availableCoupons.length) {
				this.couponPrompted = true
				this.couponPickerOpen = true
			}
		},
		chooseCoupon() {
			if (!this.availableCoupons.length) return uni.showToast({ title: '当前金额暂无可用优惠券', icon: 'none' })
			this.couponPickerOpen = !this.couponPickerOpen
		},
		selectCoupon(coupon) { this.customerCouponId = coupon?.customerCouponId || null; this.couponPickerOpen = false },
		submissionStorageKey() { if (this.cartMode) return pendingCartKey(this.profile); return `qc_pending_order_${this.profile.id}_${this.productId}` + (this.campaignId ? `_group_${this.campaignId}` : '') + (this.inviteCode ? '_invite_'+this.inviteCode : '') },
        matchesInvite(body) {
            if (this.cartMode) return Array.isArray(body?.items) && body.items.length > 0 && !body.campaignId && !body.groupInviteCode && !body.productId
            if (body?.items) return false
            if(!this.inviteCode)return !body?.groupInviteCode && (!this.campaignId || (body?.campaignId===this.campaignId && body.forwardWarehouseId===this.preferredPoint.id))
            return body?.campaignId===this.campaignId && body.groupInviteCode===this.inviteCode &&
                body.forwardWarehouseId===this.preferredPoint.id && Number(body.productId)===Number(this.productId)
        },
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
			if ((this.cartMode ? pending.payload.items.some(line => line.expectedUnitPrice == null) : pending.payload.expectedUnitPrice == null) || pending.payload.expectedPayableAmount == null) {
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
			if (this.cartMode) {
				try { clearOrderedCart(this.profile, pending.cartSnapshot, order.items) }
				catch { uni.showToast({ title: '订单已创建，购物车未能更新', icon: 'none' }) }
			}
			if (!this.pageActive) return
			if (generation !== this.generation || !allowPayment) { this.openOrders(); return }
			try {
				const result = order.paymentStatus === 'UNPAID' ? await payForOrder(order.id) : order
				const offer = await getPaymentArrivalOffer(order, result.paymentStatus)
				if (this.pageDestroyed || this.sessionRevision !== getSessionRevision()) return
				this.arrivalOffer = offer
				if (!offer && order.paymentStatus !== 'UNPAID') {
					uni.showToast({ title: '订单提交成功', icon: 'success' })
					this.redirectTimer = setTimeout(() => this.openOrders(), 500)
				}
			} finally {
				if (!this.arrivalOffer && !this.redirectTimer) this.openOrders()
			}
		},
		async sendSubmission(pending, allowPayment, generation) {
            if(!this.matchesInvite(pending.payload)) { this.error='订单与本次邀请不符，请返回拼团页核对'; return }
			this.submitting = true
			try {
				if (!await requirePurchasing() || this.sessionRevision !== getSessionRevision()) return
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
			if (!this.contactName.trim()) return uni.showToast({ title: '请填写姓名', icon: 'none' })
			if (!/^1[3-9]\d{9}$/.test(this.contactPhone.trim())) return uni.showToast({ title: '请填写正确的联系电话', icon: 'none' })
            if(this.campaignId && (!this.invitedPoint || this.selectedWarehouseId!==this.invitedPoint.id || this.selectedWarehouseVersion!==this.invitedPoint.version))
                return uni.showToast({title:this.inviteCode?'请先确认邀请的提货仓':'请先确认本团提货仓',icon:'none'})
			if (this.profile.audience === 'consumer' && !this.selectedWarehouseId) return uni.showToast({ title: '请选择前置仓', icon: 'none' })
			if (!this.deliveryAddress.trim()) return uni.showToast({ title: '请填写详细收货地址', icon: 'none' })
			if (this.nativeLocation && !this.hasLocation) return uni.showToast({ title: '请先选择导航地点', icon: 'none' })
			const generation = this.generation
			// Display amounts may contain grouping separators. Confirmation guards use
			// canonical decimal strings; the server still calculates the actual price.
			if (this.cartMode && !sameSelection(this.profile, this.cartLines)) {
				this.error = '购物车已变化，请返回重新确认商品'; return
			}
			const orderGoods = this.cartMode ? {
				items: this.cartLines.map(line => ({
					productId: line.productId, quantity: line.quantity, expectedUnitPrice: getProductPrice(line.product).toFixed(2)
				}))
			} : { productId: this.product.id, quantity: this.quantity, expectedUnitPrice: getProductPrice(this.product).toFixed(2) }
			const expectedPayableAmount = Math.max(0, this.subtotalValue - this.discount).toFixed(2)
			if (this.campaignId && (!this.progress || this.progress.warehouseId !== this.selectedWarehouseId)) { this.loadProgress(this.selectedWarehouseId); return uni.showToast({title:'正在核对拼团进度，请稍后确认',icon:'none'}) }
            const payload = { ...(this.inStock ? {fulfillmentMode:'IN_STOCK'} : {}), ...(this.campaignId ? {campaignId:this.campaignId} : {}), ...(this.inviteCode ? {groupInviteCode:this.inviteCode} : {}), ...(this.selectedWarehouseId ? { forwardWarehouseId: this.selectedWarehouseId, forwardWarehouseVersion: this.selectedWarehouseVersion } : {}), ...orderGoods, customerCouponId: this.customerCouponId || undefined, remark: this.remark, contactName: this.contactName.trim(), contactPhone: this.contactPhone.trim(), deliveryAddress: this.deliveryAddress.trim(), ...(this.hasLocation ? this.deliveryLocation : {}), expectedPayableAmount }
			const pending = { payload, fingerprint: JSON.stringify(payload), idempotencyKey: this.confirmationSubmission?.idempotencyKey || `${Date.now()}-${Math.random().toString(16).slice(2)}`, uncertain: Boolean(this.confirmationSubmission) }
			if (this.cartMode) pending.cartSnapshot = this.cartLines.map(({ productId, quantity, stamp }) => ({ productId, quantity, stamp }))
			try { uni.setStorageSync(this.submissionStorageKey(), pending) }
			catch { return uni.showToast({ title: '无法保存订单，请检查本机存储空间', icon: 'none' }) }
			return this.sendSubmission(pending, !this.confirmationSubmission, generation)
		}
	}
}
</script>

<style scoped>
.checkout-cart { margin:28rpx 0; }
.checkout-cart .goods { margin:0; border-top:1rpx solid var(--line); padding:24rpx 0; word-break:break-all; }
.edit-cart { color:var(--forest-800); font-weight:650; }
.line-total { max-width:32%; font-size:27rpx; font-weight:700; text-align:right; }
.group-terms {margin:20rpx 0;padding:22rpx 26rpx;line-height:1.7;background:#f4e8dd;color:#713348;font-size:25rpx;border-radius:14rpx}
.group-terms text {display:block}.group-terms text:first-child{font-weight:700;font-size:28rpx}
.invited-point{background:var(--forest-100,#e5e9df);color:var(--forest-800);border-left:6rpx solid var(--forest-800)}
.invited-point button,.invited-point .confirmed{margin-top:16rpx;font-weight:700}
.coupon-modal{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:36rpx}.coupon-modal .coupon-choices{width:100%;max-width:600rpx;max-height:70vh;overflow:auto;padding:32rpx;box-sizing:border-box}.coupon-modal .section-title,.coupon-modal .muted{display:block;margin-bottom:20rpx}.coupon-modal button{margin:16rpx 0;padding:18rpx;font-size:28rpx;line-height:1.6}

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
