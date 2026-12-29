<template>
	<view class="customer-access">
		<text class="access-title">{{ title }}</text>
		<text class="access-copy">微信小程序可直接使用个人身份，无需注册账号或设置密码。</text>
		<PrivacyGate>
		<button class="btn btn--primary" :disabled="busy" @tap="login">{{ busy ? '正在进入…' : '微信继续' }}</button>
		<text v-if="message" class="access-copy" role="alert">{{ message }}</text>
		<button class="btn btn--outline" @tap="existing">已有个人账号登录</button>
		<button v-if="businessEntryVisible" class="access-link" @tap="business">企业采购 / 企业认证 ›</button>
		</PrivacyGate>
	</view>
</template>
<script>
import { ensureWechatSession } from '../common/wechat-session.js'
export default {
	props: { title: { type: String, default: '登录后查看你的资料' }, target: { type: String, default: '/pages/buyer/profile' }, active: { type: Boolean, default: true } },
	data: () => ({ generation: 0, busy: false, message: '' }),
	watch: { active(value) { if (!value) this.cancel() } },
	beforeUnmount() { this.cancel() },
	methods: {
		cancel() { this.generation++; this.busy = false },
		async login() {
			if (this.busy || !this.active) return
			const generation = ++this.generation; this.busy = true; this.message = ''
			try { await ensureWechatSession({ owner: this, isCurrent: () => this.active && generation === this.generation }); if (this.active && generation === this.generation) uni.reLaunch({ url: this.target }) }
			catch (error) { if (this.active && generation === this.generation && error.code !== 'STALE_LOGIN') this.message = error.message }
			finally { if (generation === this.generation) this.busy = false }
		},
		existing() { uni.navigateTo({ url: '/pages/auth/login?audience=consumer&returnTo=' + (this.target === '/pages/buyer/cart' ? 'cart' : this.target === '/pages/buyer/orders' ? 'orders' : 'profile') }) },
		business() { uni.navigateTo({ url: '/pages/auth/business' }) }
	}
}
</script>
<style scoped>
.customer-access { padding: 56rpx 32rpx; }.access-title { display: block; font-size: 34rpx; font-weight: 750; }.access-copy { display: block; margin: 20rpx 0 28rpx; color: var(--muted); font-size: 25rpx; line-height: 1.7; }.customer-access .btn { margin: 20rpx 0; }.access-link { margin: 24rpx 0; padding: 12rpx 0; color: var(--forest-800); background: transparent; font-size: 25rpx; }
</style>
