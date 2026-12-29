<template>
	<view class="page login">
		<AppHeader title="" :back="true" :transparent="true" />
		<PrivacyGate>
		<view class="login__hero">
			<view class="login__mark"><view></view></view><StatusTag :text="audience === 'consumer' ? '尊敬的客户' : meta.short + ' · ' + meta.name" tone="dark" />
			<text class="login__title">欢迎回来</text><text class="login__copy">已有账号登录，进入{{ meta.greeting }}</text>
		</view>
		<view class="login__form">
			<text class="field-label">手机号</text><input v-model="phone" @blur="phone = $event.detail.value" @confirm="phone = $event.detail.value" class="field" type="number" maxlength="11" placeholder="请输入手机号" />
			<text class="field-label">登录密码</text>
			<view class="password-wrap"><input v-model="password" @blur="password = $event.detail.value" @confirm="password = $event.detail.value" class="field password-field" :password="!showPassword" placeholder="请输入密码" /><text class="password-toggle" @tap="showPassword = !showPassword">{{ showPassword ? '隐藏' : '显示' }}</text></view>
			<view class="login__links"><text v-if="audience !== 'courier'" @tap="openRegister">{{ audience === 'business' ? '首次企业认证' : '新用户微信注册' }}</text><text v-else class="muted">账号由运营后台开通</text><text class="muted">忘记密码请联系运营</text></view>
			<button class="btn btn--primary login__button" :disabled="submitting" @tap="login">{{ submitting ? '登录中…' : '登录' }}</button>
			<button v-if="audience !== 'courier'" class="btn btn--outline login__browse" @tap="browse">先浏览商品（无需注册）</button>
			<view class="login__note"><view class="login__note-dot"></view><text>你的账号只会显示{{ meta.priceLabel }}，无法查看其他身份价格</text></view>
		</view>
		</PrivacyGate>
	</view>
</template>

<script>
import AppHeader from '../../components/AppHeader.vue'
import StatusTag from '../../components/StatusTag.vue'
import { audiences, getAudience, setAudience } from '../../common/session.js'
import { api, setToken, getSessionRevision } from '../../common/api.js'
export default {
	components: { AppHeader, StatusTag },
	data() { return { audience: getAudience(), phone: '', password: '', showPassword: false, submitting: false, loginGeneration: 0, productId: '', returnTo: '' } },
	computed: { meta() { return audiences[this.audience] } },
	onLoad(options) { if (typeof options.audience === 'string' && Object.prototype.hasOwnProperty.call(audiences, options.audience)) this.audience = options.audience; this.productId = /^[1-9]\d{0,14}$/.test(String(options.productId || '')) ? String(options.productId) : ''; this.returnTo = ['orders', 'profile', 'cart', 'product'].includes(options.returnTo) ? options.returnTo : '' },
	onHide() { this.loginGeneration++; this.submitting = false },
	onUnload() { this.loginGeneration++; this.submitting = false },
	methods: {
		browse() { uni.reLaunch({ url: this.productId ? `/pages/catalog/product?id=${this.productId}` : '/pages/index/index?retail=1' }) },
		openRegister() { uni.navigateTo({ url: `/pages/auth/register?audience=${this.audience}${this.productId ? '&productId=' + this.productId : ''}` }) },
		async login() {
			if (!/^1[3-9]\d{9}$/.test(this.phone) || this.password.length < 8) return uni.showToast({ title: '请输入正确手机号和至少8位密码', icon: 'none' })
			if (this.submitting) return
			this.submitting = true
			const generation = ++this.loginGeneration; const revision = getSessionRevision()
			try {
				const data = this.audience === 'courier'
					? await api.courierLogin({ phone: this.phone, password: this.password })
					: await api.login({ audience: this.audience, phone: this.phone, password: this.password })
				if (generation !== this.loginGeneration || revision !== getSessionRevision()) return
				const role = this.audience === 'courier' ? 'courier' : 'customer'
				if (!data?.token || (role === 'customer' && data.profile?.audience !== this.audience)) return uni.showToast({ title: '登录身份与当前入口不一致', icon: 'none' })
				this.audience = setAudience(data.profile?.audience || this.audience)
				if (role === 'customer') uni.setStorageSync('qc_profile', data.profile)
				else uni.setStorageSync('qc_courier_profile', data.profile)
				setToken(data.token, role)
				const home = this.audience === 'consumer' ? '/pages/index/index?retail=1' : '/pages/buyer/home'
				const target = this.returnTo === 'cart' ? '/pages/buyer/cart' : this.returnTo === 'product' && this.productId ? '/pages/catalog/product?id=' + this.productId : this.productId ? `/pages/buyer/checkout?id=${this.productId}` : this.returnTo === 'orders' ? '/pages/buyer/orders' : this.returnTo === 'profile' ? '/pages/buyer/profile' : home
				uni.reLaunch({ url: role === 'courier' ? '/pages/courier/home' : target })
			} catch (error) { if (generation === this.loginGeneration && revision === getSessionRevision()) uni.showToast({ title: error.message || '登录失败，请重试', icon: 'none' }) } finally { if (generation === this.loginGeneration) this.submitting = false }
		}
	}
}
</script>

<style scoped>
.login { padding-bottom: 40rpx; }
.login__hero { position: relative; padding: 32rpx 44rpx 64rpx; }
.login__mark { display: flex; align-items: center; justify-content: center; width: 76rpx; height: 76rpx; margin-bottom: 32rpx; border-radius: 16rpx; background: var(--forest-800); }
.login__mark view { width: 28rpx; height: 42rpx; border-radius: 100% 0 100% 0; background: var(--sand-100); transform: rotate(18deg); }
.login__title { display: block; margin-top: 34rpx; font-size: 54rpx; font-weight: 850; letter-spacing: -2rpx; }
.login__copy { display: block; margin-top: 12rpx; color: var(--muted); }
.login__form { padding: 2rpx 44rpx 0; }
.password-wrap { position: relative; }
.password-field { width: 100%; padding-right: 110rpx; }
.password-toggle { position: absolute; right: 22rpx; top: 26rpx; color: var(--forest-800); font-size: 25rpx; }
.login__links { display: flex; justify-content: space-between; margin-top: 22rpx; color: var(--forest-800); font-size: 24rpx; }
.login__button { width: 100%; margin-top: 42rpx; }
.login__browse { width: 100%; margin-top: 18rpx; }
.login__note { display: flex; gap: 14rpx; align-items: flex-start; margin-top: 30rpx; padding: 20rpx 22rpx; color: var(--muted); background: #f0ebe2; border-radius: 14rpx; font-size: 22rpx; line-height: 1.55; }
.login__note-dot { width: 16rpx; height: 16rpx; margin-top: 8rpx; flex: 0 0 auto; border-radius: 50%; background: var(--forest-700); }
</style>
