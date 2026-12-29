<template>
	<view class="page business-page">
		<AppHeader title="企业采购" :back="true" />
		<PrivacyGate @accepted="refresh">
		<view class="business-body">
			<text class="business-title">企业认证，专享采购价</text>
			<text class="business-copy">提交企业资料后由运营审核。审核通过后，用对应微信身份进入企业采购。</text>
			<view v-if="profile.id" class="business-status panel">
				<text class="business-company">{{ profile.companyName }}</text><text class="business-state">{{ statusText(profile.status) }}</text>
				<text class="business-copy">{{ profile.status === 'ACTIVE' ? '认证已通过，可查看企业采购价并下单。' : profile.status === 'PENDING' ? '企业资料审核中，通过后可查看企业采购价并下单。' : '当前企业账号无法采购，请联系管理员核实。' }}</text>
				<button v-if="profile.status === 'ACTIVE'" class="btn btn--primary" :disabled="busy" @tap="enter">进入企业采购</button>
				<button v-else class="btn btn--outline" :disabled="busy" @tap="refresh">刷新审核状态</button>
				<button class="btn btn--outline" :disabled="busy" @tap="details">查看企业资料</button>
			</view>
			<template v-else>
				<text v-if="switchingConsumer" class="business-copy">当前为个人身份。企业登录成功后会切换为企业身份，个人订单仍保留在个人账号中。</text>
				<button class="btn btn--primary" :disabled="busy" @tap="login">{{ busy ? '正在处理…' : '微信企业登录' }}</button>
				<button v-if="!blocked" class="btn btn--outline" :disabled="busy" @tap="showForm = !showForm">{{ showForm ? '收起申请资料' : '首次企业认证' }}</button>
			</template>
			<view v-if="message" class="business-message" role="alert">{{ message }}</view>
			<view v-if="showForm && !profile.id && !blocked" class="business-form">
				<text class="section-title">企业认证资料</text>
				<text class="field-label">销售审核码（选填）</text><input v-model="salesInviteCode" class="field" maxlength="32" placeholder="可填写销售员手机号或邀请码" />
				<text class="field-label">企业名称</text><input v-model="form.companyName" @blur="form.companyName = $event.detail.value" @confirm="form.companyName = $event.detail.value" class="field" maxlength="120" placeholder="请输入企业名称" />
				<text class="field-label">联系人</text><input v-model="form.contactName" @blur="form.contactName = $event.detail.value" @confirm="form.contactName = $event.detail.value" class="field" maxlength="60" placeholder="请输入联系人姓名" />
				<text class="field-label">联系电话</text><input v-model="form.phone" @blur="form.phone = $event.detail.value" @confirm="form.phone = $event.detail.value" class="field" type="number" maxlength="11" placeholder="请输入企业联系电话" />
				<text class="field-label">企业纳税识别码</text><input v-model="form.taxId" @blur="form.taxId = $event.detail.value" @confirm="form.taxId = $event.detail.value" class="field" maxlength="20" placeholder="请输入企业纳税识别码" />
				<text class="field-label">企业收货地址</text><textarea v-model="form.address" @blur="form.address = $event.detail.value" class="textarea" maxlength="255" placeholder="请输入企业详细地址" />
				<text class="business-copy">联系电话用于采购联系，不代表已完成手机号实名认证。</text>
				<button class="btn btn--primary" :disabled="busy" @tap="register">{{ busy ? '提交中…' : '提交企业认证' }}</button>
			</view>
			<button class="business-link" @tap="existing">已有企业账号登录 ›</button>
			<button class="business-link" @tap="browse">返回个人零售商城 ›</button>
		</view>
		</PrivacyGate>
	</view>
</template>
<script>
import AppHeader from '../../components/AppHeader.vue'
import { api, getToken, statusText, getSessionRevision } from '../../common/api.js'
import { setAudience } from '../../common/session.js'
import { ensureWechatSession, hasCustomerSession } from '../../common/wechat-session.js'
export default {
	components: { AppHeader },
	data: () => ({ salesInviteCode: '', profile: {}, form: { companyName: '', contactName: '', phone: '', taxId: '', address: '' }, busy: false, message: '', blocked: false, showForm: false, generation: 0, switchingConsumer: false }),
	onLoad(options) { this.salesInviteCode = String(options.salesInviteCode || '').slice(0, 32) },
	onShow() { this.generation++; this.switchingConsumer = hasCustomerSession('consumer'); return this.refresh() },
	onHide() { this.generation++; this.busy = false },
	onUnload() { this.generation++; this.busy = false },
	methods: {
		statusText,
		async refresh() {
			if (!this.privacyGranted) return
			this.profile = {}; if (!hasCustomerSession('business')) return
			const generation = this.generation; const revision = getSessionRevision(); this.busy = true; this.message = ''
			try {
				const profile = await api.profile()
				if (generation !== this.generation || revision !== getSessionRevision()) return
				uni.setStorageSync('qc_profile', profile); setAudience(profile.audience)
				if (profile.audience !== 'business') { this.switchingConsumer = true; return }
				this.profile = profile
				if (profile.status === 'ACTIVE') uni.reLaunch({ url: '/pages/buyer/home' })
			}
			catch (error) { if (generation === this.generation) this.message = error.message }
			finally { if (generation === this.generation) this.busy = false }
		},
		async authenticate(registration) {
			if (this.busy) return
			const generation = this.generation; this.busy = true; this.message = ''; this.blocked = false
			try {
				const profile = await ensureWechatSession({ audience: 'business', owner: this, registration, force: true, isCurrent: () => generation === this.generation })
				if (generation !== this.generation) return
				this.profile = profile; this.showForm = false
				if (profile.status === 'ACTIVE') uni.reLaunch({ url: '/pages/buyer/home' })
			} catch (error) {
				if (generation !== this.generation || error.code === 'STALE_LOGIN') return
				this.message = error.message
				if (error.status === 404) this.showForm = true
				if (error.status === 403) { this.blocked = true; this.showForm = false; this.message += '，请联系管理员。' }
			} finally { if (generation === this.generation) this.busy = false }
		},
		login() { return this.authenticate() },
		register() {
			const payload = Object.fromEntries(Object.entries(this.form).map(([key, value]) => [key, value.trim()]))
			if (Object.values(payload).some(value => !value)) { this.message = '请填写完整的企业认证资料'; return }
			if (!/^1[3-9]\d{9}$/.test(payload.phone)) { this.message = '请输入正确的11位联系电话'; return }
			if (!/^[A-Za-z0-9]{15,20}$/.test(payload.taxId)) { this.message = '请输入15至20位企业纳税识别码'; return }
			return this.authenticate({ ...payload, salesInviteCode: this.salesInviteCode.trim().toLowerCase() || undefined })
		},
		enter() { if (!this.busy && getToken() && this.profile.status === 'ACTIVE') uni.reLaunch({ url: '/pages/buyer/home' }) },
		details() { uni.navigateTo({ url: '/pages/buyer/profile' }) },
		existing() { uni.navigateTo({ url: '/pages/auth/login?audience=business' }) },
		browse() { uni.reLaunch({ url: '/pages/index/index?retail=1' }) }
	}
}
</script>
<style scoped>
.business-page { padding-bottom: 40rpx; }.business-body { padding: 24rpx 34rpx; }.business-title { display: block; font-size: 38rpx; font-weight: 750; }.business-copy { display: block; margin: 18rpx 0 28rpx; color: var(--muted); font-size: 25rpx; line-height: 1.7; }.business-body .btn { margin-top: 20rpx; }.business-status { margin-top: 30rpx; padding: 28rpx; }.business-company { display: block; font-weight: 750; font-size: 30rpx; }.business-state { display: block; margin-top: 16rpx; color: var(--forest-800); }.business-message { margin-top: 24rpx; padding: 22rpx; background: var(--sand-100); border-radius: 14rpx; line-height: 1.6; }.business-form { margin-top: 32rpx; }.business-link { margin: 28rpx 0 0; padding: 16rpx 0; color: var(--forest-800); background: transparent; font-size: 25rpx; }
</style>
