<template>
	<view class="page page--canvas profile-page">
		<AppHeader title="我的" />
		<PrivacyGate @accepted="loadProfile">
		<CustomerAccess v-if="guest" :active="pageActive" />
		<view v-if="!guest && loadingProfile" class="profile-message" role="status">正在加载资料…</view>
		<view v-else-if="!guest && error" class="profile-message profile-error" role="alert">{{ error }}<button class="btn btn--outline" @tap="loadProfile">重试</button></view>
		<view v-if="!guest && profileReady" class="identity">
			<view class="identity__avatar">{{ avatarText }}</view>
			<view class="grow"><text class="identity__eyebrow">{{ meta.short }} ACCOUNT</text><text class="identity__name">{{ displayName }}</text><text class="identity__phone">{{ formatPhone(profile.phone) }}</text></view>
			<StatusTag :text="profile.status" :tone="profile.status === '审核中' ? 'sand' : 'green'" />
		</view>

		<view v-if="!guest && profileReady" class="profile-body">
			<view class="profile-notice"><view class="profile-notice__icon">i</view><text>{{ notice }}</text></view>

			<view class="section-heading profile-heading">
				<view><text class="section-title">{{ profile.authMethod === 'WECHAT' && audience === 'consumer' ? '常用收货资料' : '注册资料' }}</text><text class="profile-heading__copy">仅当前账号可查看，联系电话用于收货联系</text></view>
				<text class="edit-link" @tap="toggleEdit">{{ editing ? '取消' : '编辑资料' }}</text>
			</view>

			<view v-if="!editing" class="info-sheet panel">
				<template v-if="audience === 'business'">
					<InfoRow label="企业名称" :value="profile.companyName" />
					<InfoRow label="企业电话" :value="profile.phone" />
					<InfoRow label="联系人" :value="profile.contactName" />
					<InfoRow label="企业纳税识别码" :value="profile.taxId" copyable />
					<InfoRow label="企业地址" :value="profile.address" multiline />
				</template>
				<template v-else>
					<InfoRow label="住址" :value="profile.address" multiline />
					<InfoRow label="联系人" :value="profile.contactName" />
					<InfoRow label="联系电话" :value="profile.phone" />
				</template>
			</view>

			<view v-else class="edit-form">
				<template v-if="audience === 'business'">
					<text class="field-label">企业名称</text><input v-model="draft.companyName" @blur="draft.companyName = $event.detail.value" @confirm="draft.companyName = $event.detail.value" class="field" placeholder="请输入企业名称" />
					<text class="field-label">企业电话</text><input v-model="draft.phone" @blur="draft.phone = $event.detail.value" @confirm="draft.phone = $event.detail.value" class="field" type="number" maxlength="11" placeholder="请输入企业电话" />
					<text class="field-label">联系人</text><input v-model="draft.contactName" @blur="draft.contactName = $event.detail.value" @confirm="draft.contactName = $event.detail.value" class="field" placeholder="请输入联系人" />
					<text class="field-label">企业纳税识别码</text><input v-model="draft.taxId" @blur="draft.taxId = $event.detail.value" @confirm="draft.taxId = $event.detail.value" class="field" maxlength="20" placeholder="请输入企业纳税识别码" />
					<text class="field-label">企业地址</text><textarea v-model="draft.address" @blur="draft.address = $event.detail.value" class="textarea address-field" maxlength="255" placeholder="请输入企业详细地址" />
				</template>
				<template v-else>
					<text class="field-label">住址</text><textarea v-model="draft.address" @blur="draft.address = $event.detail.value" class="textarea address-field" placeholder="请输入住址" />
					<text class="field-label">联系人</text><input v-model="draft.contactName" @blur="draft.contactName = $event.detail.value" @confirm="draft.contactName = $event.detail.value" class="field" placeholder="请输入联系人" />
					<text class="field-label">联系电话</text><input v-model="draft.phone" @blur="draft.phone = $event.detail.value" @confirm="draft.phone = $event.detail.value" class="field" type="number" maxlength="11" placeholder="请输入联系电话" />
				</template>
			</view>

			<view v-if="!editing" class="service-list panel">
				<view @tap="openCoupons"><text>优惠券</text><text class="service-list__value">{{ couponError ? '读取失败，进入重试' : couponCount + ' 张可用' }} ›</text></view>
				<view><text>账号类型</text><text class="service-list__value">{{ meta.name }}</text></view>
				<view v-if="businessEntryVisible" @tap="business"><text>企业采购 / 企业认证</text><text class="service-list__value">›</text></view>
				<view @tap="logout"><text class="logout">退出当前账号</text><text class="service-list__value">›</text></view>
			</view>
		</view>

		<view v-if="editing && !guest" class="fixed-action"><button class="btn btn--primary" :disabled="saving" @tap="save">{{ saving ? '保存中…' : profile.authMethod === 'WECHAT' && audience === 'consumer' ? '保存收货资料' : '保存注册资料' }}</button></view>
		<BuyerTabbar v-else active="profile" />
		</PrivacyGate>
	</view>
</template>

<script>
import AppHeader from '../../components/AppHeader.vue'
import BuyerTabbar from '../../components/BuyerTabbar.vue'
import InfoRow from '../../components/InfoRow.vue'
import StatusTag from '../../components/StatusTag.vue'
import CustomerAccess from '../../components/CustomerAccess.vue'
import { audiences, getAudience, getAudienceMeta, setAudience } from '../../common/session.js'
import { api, statusText, getToken, getSessionRevision } from '../../common/api.js'

export default {
	components: { AppHeader, BuyerTabbar, InfoRow, StatusTag, CustomerAccess },
	data() {
		return { audience: getAudience(), meta: getAudienceMeta(), profile: {}, draft: {}, editing: false, saving: false, couponCount: 0, guest: !getToken(), pageActive: false, generation: 0, loadingProfile: false, profileReady: false, error: '', couponError: '', loadSequence: 0 }
	},
	computed: {
		displayName() { return (this.audience === 'business' ? this.profile.companyName : this.profile.contactName) || '个人用户' },
		avatarText() { return ((this.audience === 'business' ? this.profile.companyName : this.profile.contactName) || '用').slice(0, 1) },
		notice() { return this.audience === 'business' ? '企业名称或纳税识别码变更后，需要重新进行企业信息审核。' : '资料用于新订单的默认收货信息。已提交订单保留当时的收货人、电话和地址，不随这里的修改而变化。' }
	},
	onShow() { this.pageActive = true; this.generation++; this.guest = !getToken(); this.editing = false; this.profileReady = false; this.error = ''; this.couponError = ''; this.profile = {}; this.couponCount = 0; if (!this.guest) return this.loadProfile() },
	onHide() { this.pageActive = false; this.generation++; this.saving = false; this.loadingProfile = false },
	onUnload() { this.pageActive = false; this.generation++; this.saving = false; this.loadingProfile = false },
	methods: {
		async loadProfile() {
			if (!this.privacyGranted || !getToken()) return
			const generation = this.generation; const revision = getSessionRevision(); const sequence = ++this.loadSequence
			this.loadingProfile = true; this.profileReady = false; this.editing = false; this.error = ''; this.couponError = ''
			try {
				const profile = await api.profile(); if (generation !== this.generation || revision !== getSessionRevision() || sequence !== this.loadSequence) return
				this.audience = setAudience(profile.audience); this.meta = audiences[this.audience]; this.profile = { ...profile, _status: profile.status, status: statusText(profile.status) }; this.profileReady = true; uni.setStorageSync('qc_profile', profile)
				if (profile.status === 'ACTIVE') { try { const coupons = await api.coupons(); if (generation === this.generation && revision === getSessionRevision() && sequence === this.loadSequence) this.couponCount = coupons.filter(item => item.claimStatus === 'AVAILABLE').length } catch (error) { if (generation === this.generation && revision === getSessionRevision() && sequence === this.loadSequence) this.couponError = error.message; if (!error.qicaiHandled) throw error } }
			} catch (error) { if (generation === this.generation && revision === getSessionRevision() && sequence === this.loadSequence && !this.profileReady) this.error = error.message; if (!error.qicaiHandled) throw error }
			finally { if (generation === this.generation && sequence === this.loadSequence) this.loadingProfile = false }
		},
		formatPhone(phone) { phone = String(phone || ''); return phone.length === 11 ? `${phone.slice(0, 3)} ${phone.slice(3, 7)} ${phone.slice(7)}` : phone },
		toggleEdit() {
			if (!this.profileReady || this.loadingProfile || this.error || this.saving) return
			if (this.editing) { this.editing = false; this.draft = {} }
			else { this.draft = JSON.parse(JSON.stringify(this.profile)); this.editing = true }
		},
		async save() {
			if (!this.profileReady || this.loadingProfile || this.error) return
			const required = this.audience === 'business'
				? [this.draft.companyName, this.draft.phone, this.draft.contactName, this.draft.taxId, ...(this.profile.authMethod === 'WECHAT' ? [this.draft.address] : [])]
				: [this.draft.address, this.draft.contactName, this.draft.phone]
			if (required.some(value => !String(value || '').trim())) return uni.showToast({ title: '请填写完整的必填资料', icon: 'none' })
			if (!/^1[3-9]\d{9}$/.test(String(this.draft.phone || '').trim())) return uni.showToast({ title: '请输入正确的手机号', icon: 'none' })
			if (this.saving) return
			this.saving = true
			const generation = this.generation; const revision = getSessionRevision()
			try {
				const payload = { phone: this.draft.phone, contactName: this.draft.contactName, version: this.profile.version, companyName: this.draft.companyName, taxId: this.draft.taxId, address: this.draft.address }
				const profile = await api.updateProfile(payload)
				if (generation !== this.generation || revision !== getSessionRevision()) return
				this.profile = { ...profile, _status: profile.status, status: statusText(profile.status) }
				uni.setStorageSync('qc_profile', profile)
				this.editing = false
				uni.showToast({ title: profile.status === 'PENDING' ? '已保存并提交审核' : '资料已保存', icon: 'success' })
			} catch (error) { if (generation === this.generation && revision === getSessionRevision() && error.status === 409) { this.editing = false; await this.loadProfile() }; if (!error.qicaiHandled) throw error } finally { if (generation === this.generation) this.saving = false }
		},
		openCoupons() { if (this.profile._status !== 'ACTIVE') return uni.showToast({ title: '账号审核通过后可使用优惠券', icon: 'none' }); uni.navigateTo({ url: '/pages/buyer/coupons' }) },
		business() { uni.navigateTo({ url: '/pages/auth/business' }) },
		async logout() { if (await api.logout('customer')) uni.reLaunch({ url: '/pages/index/index' }) }
	}
}
</script>

<style scoped>
.profile-message { padding: 40rpx 28rpx; text-align: center; color: var(--muted); }.profile-message button { margin-top: 24rpx; }
.profile-page { padding-bottom: 150rpx; }
.identity { display: flex; align-items: center; gap: 20rpx; margin: 8rpx 28rpx 0; padding: 28rpx; border-radius: 22rpx; color: #fffdf8; background: var(--forest-800); }
.identity__avatar { display: flex; align-items: center; justify-content: center; width: 84rpx; height: 84rpx; flex: 0 0 auto; border-radius: 22rpx; color: var(--forest-950); font-size: 34rpx; font-weight: 800; background: var(--sand-300); }
.identity__eyebrow, .identity__name, .identity__phone { display: block; }
.identity__eyebrow { color: rgba(255,255,255,.52); font-size: 17rpx; font-weight: 800; letter-spacing: 2rpx; }
.identity__name { max-width: 390rpx; margin-top: 7rpx; overflow: hidden; font-size: 29rpx; font-weight: 750; text-overflow: ellipsis; white-space: nowrap; }
.identity__phone { margin-top: 7rpx; color: rgba(255,255,255,.67); font-size: 21rpx; }
.profile-body { padding: 24rpx 28rpx 28rpx; }
.profile-notice { display: flex; gap: 14rpx; align-items: flex-start; padding: 18rpx 20rpx; border-radius: 15rpx; color: #755f43; background: #f3dfc7; font-size: 21rpx; line-height: 1.5; }
.profile-notice__icon { display: flex; align-items: center; justify-content: center; width: 30rpx; height: 30rpx; flex: 0 0 auto; border-radius: 50%; color: #fffdf8; font-size: 19rpx; font-weight: 800; background: #9b7651; }
.profile-heading { align-items: flex-end; margin-top: 32rpx; }
.profile-heading__copy { display: block; margin-top: 6rpx; color: var(--muted); font-size: 20rpx; }
.edit-link { color: var(--forest-800); font-size: 24rpx; font-weight: 700; }
.info-sheet { padding: 0 22rpx; overflow: hidden; }
.edit-form { padding: 0 2rpx 8rpx; }
.address-field { min-height: 116rpx; }
.service-list { margin-top: 26rpx; padding: 0 22rpx; }
.service-list > view { display: flex; align-items: center; justify-content: space-between; min-height: 88rpx; border-bottom: 1rpx solid var(--line); font-size: 25rpx; }
.service-list > view:last-child { border-bottom: 0; }
.service-list__value { color: var(--muted); font-size: 22rpx; }
.logout { color: var(--danger); }
</style>
