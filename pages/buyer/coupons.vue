<template>
	<view class="page page--canvas coupons-page">
		<AppHeader title="优惠券" />
		<view class="coupon-hero"><text class="coupon-hero__eyebrow">{{ meta.short }} MEMBER BENEFITS</text><text class="coupon-hero__title">{{ audience === 'business' ? '企业专享券' : '个人好礼' }}</text><text>本周还有 {{ availableCount }} 张优惠可领取</text><view class="coupon-hero__symbol">¥</view></view>
		<view class="coupon-tabs"><view v-for="tab in tabs" :key="tab" :class="{ active: active === tab }" @tap="active = tab">{{ tab }}</view></view>
		<view class="coupon-list">
			<view v-if="loading" class="coupon-message" role="status">正在加载优惠券…</view>
			<view v-else-if="error" class="coupon-message coupon-error" role="alert">{{ error }}<button class="btn btn--outline" @tap="load">重试</button></view>
			<view v-for="coupon in filteredCoupons" :key="coupon.couponId" class="coupon panel">
				<view class="coupon__amount"><text>¥</text>{{ coupon.amount }}<text class="coupon__threshold">满{{ coupon.threshold }}可用</text></view>
				<view class="coupon__detail grow"><text class="coupon__title">{{ coupon.title }}</text><text class="coupon__copy">符合金额门槛可用</text><text class="coupon__date">有效期至 {{ coupon.expiry }}</text></view>
				<button :class="{ claimed: coupon.claimStatus !== 'UNCLAIMED' }" :disabled="!!error || loading || coupon.claimStatus !== 'UNCLAIMED' || claiming !== null" @tap="claim(coupon)">{{ coupon.claimStatus === 'UNCLAIMED' ? (claiming === coupon.couponId ? '领取中' : '领取') : coupon.claimStatus === 'USED' ? '已使用' : coupon.claimStatus === 'EXPIRED' ? '已过期' : coupon.claimStatus === 'INVALID' ? '已失效' : '已领取' }}</button>
			</view>
			<view v-if="!loading && !error && !filteredCoupons.length" class="panel" style="padding:50rpx;text-align:center;color:var(--muted)">暂无该状态优惠券</view>
		</view>
		<BuyerTabbar active="coupons" />
	</view>
</template>

<script>
import AppHeader from '../../components/AppHeader.vue'
import BuyerTabbar from '../../components/BuyerTabbar.vue'
import { getAudience, getAudienceMeta } from '../../common/session.js'
import { api, getSessionRevision } from '../../common/api.js'
export default {
	components: { AppHeader, BuyerTabbar },
	data: () => ({ audience: getAudience(), meta: getAudienceMeta(), coupons: [], claiming: null, loading: false, error: '', generation: 0, loadSequence: 0, active: '可领取', tabs: ['可领取', '已领取', '已失效'] }),
	computed: {
		availableCount() { return this.coupons.filter(item => item.claimStatus === 'UNCLAIMED').length },
		filteredCoupons() { return this.coupons.filter(item => this.active === '可领取' ? item.claimStatus === 'UNCLAIMED' : this.active === '已领取' ? ['AVAILABLE', 'USED'].includes(item.claimStatus) : ['EXPIRED', 'INVALID'].includes(item.claimStatus)) }
	},
	onShow() { this.generation++; this.audience = getAudience(); this.meta = getAudienceMeta(); this.coupons = []; this.claiming = null; return this.load() },
	onHide() { this.generation++; this.loading = false },
	onUnload() { this.generation++; this.loading = false },
	methods: {
		async load() {
			const generation = this.generation, revision = getSessionRevision(), sequence = ++this.loadSequence; this.loading = true; this.error = ''
			try { const rows = await api.coupons(); if (generation !== this.generation || revision !== getSessionRevision() || sequence !== this.loadSequence) return; this.coupons = rows.map(item => ({ ...item, amount: item.discountAmount, threshold: item.thresholdAmount, title: item.name, expiry: String(item.validTo || '').slice(0, 10) })) }
			catch (error) { if (generation === this.generation && revision === getSessionRevision() && sequence === this.loadSequence) { this.coupons = []; this.error = error.message }; if (!error.qicaiHandled) throw error }
			finally { if (generation === this.generation && sequence === this.loadSequence) this.loading = false }
		},
		async claim(coupon) { if (this.loading || this.error || this.claiming || coupon.claimStatus !== 'UNCLAIMED') return; const generation = this.generation, revision = getSessionRevision(); this.claiming = coupon.couponId; try { await api.claimCoupon(coupon.couponId); if (generation !== this.generation || revision !== getSessionRevision()) return; uni.showToast({ title: '领取成功', icon: 'success' }); await this.load() } catch (error) { if (!error.qicaiHandled) throw error } finally { if (generation === this.generation) this.claiming = null } }
	}
}
</script>

<style scoped>
.coupon-message { padding: 40rpx 12rpx; text-align: center; color: var(--muted); }.coupon-message button { margin-top: 20rpx; }
.coupon-hero { position: relative; min-height: 210rpx; margin: 8rpx 28rpx 0; padding: 30rpx; overflow: hidden; border-radius: 22rpx; color: var(--forest-800); background: var(--sand-300); }
.coupon-hero__eyebrow, .coupon-hero__title { display: block; }
.coupon-hero__eyebrow { font-size: 18rpx; font-weight: 800; letter-spacing: 2rpx; }
.coupon-hero__title { margin: 18rpx 0 9rpx; font-size: 42rpx; font-weight: 850; }
.coupon-hero > text:last-of-type { color: rgba(38,51,31,.62); font-size: 22rpx; }
.coupon-hero__symbol { position: absolute; right: 22rpx; bottom: -32rpx; color: rgba(255,255,255,.21); font-size: 220rpx; font-weight: 900; }
.coupon-tabs { display: flex; height: 78rpx; margin: 16rpx 28rpx 0; padding: 7rpx; border-radius: 15rpx; background: #ece5da; }
.coupon-tabs view { display: flex; flex: 1; align-items: center; justify-content: center; border-radius: 11rpx; color: var(--muted); font-size: 23rpx; }
.coupon-tabs .active { color: var(--ink); font-weight: 700; background: #fffaf2; box-shadow: 0 6rpx 18rpx rgba(56,49,38,.06); }
.coupon-list { padding: 20rpx 28rpx; }
.coupon { display: flex; align-items: stretch; min-height: 168rpx; margin-bottom: 18rpx; overflow: hidden; }
.coupon__amount { display: flex; flex-direction: column; align-items: center; justify-content: center; width: 190rpx; flex: 0 0 auto; color: var(--forest-950); border-right: 1rpx dashed var(--line); font-size: 52rpx; font-weight: 850; background: var(--sand-100); }
.coupon__amount > text { display: inline; font-size: 23rpx; }
.coupon__amount .coupon__threshold { margin-top: 6rpx; color: var(--muted); font-size: 19rpx; font-weight: 500; }
.coupon__detail { display: flex; flex-direction: column; justify-content: center; padding: 18rpx 20rpx; }
.coupon__title, .coupon__copy, .coupon__date { display: block; }
.coupon__title { font-size: 26rpx; font-weight: 750; }
.coupon__copy, .coupon__date { color: var(--muted); font-size: 19rpx; }
.coupon__copy { margin-top: 6rpx; }.coupon__date { margin-top: 10rpx; }
.coupon button { align-self: center; height: 54rpx; margin: 0 18rpx 0 0; padding: 0 19rpx; border-radius: 28rpx; color: #fffdf8; background: var(--forest-800); font-size: 21rpx; line-height: 54rpx; }
.coupon button.claimed { color: var(--muted); background: #e5e0d7; }
</style>
