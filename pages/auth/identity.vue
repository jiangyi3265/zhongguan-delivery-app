<template>
	<view class="page landing">
		<view class="landing__hero">
			<view class="landing__status"><text>泼皮侠</text><text class="landing__version">01 / MINI</text></view>
			<view class="brand-mark"><view class="brand-mark__leaf"></view></view>
			<text class="landing__eyebrow">B2B & PERSONAL PROCUREMENT</text>
			<text class="landing__title">泼皮侠</text>
			<text class="landing__subtitle">采购与配送协同平台</text>
			<view class="landing__orbit landing__orbit--one"></view><view class="landing__orbit landing__orbit--two"></view>
		</view>

		<view class="landing__body">
			<button class="btn btn--primary browse-entry" @tap="browse">先浏览商品（无需注册）</button>
			<view class="intro"><text class="intro__title">请选择你的身份</text><text class="intro__copy">身份将与账号绑定，并决定注册资料和商品价格</text></view>
			<view v-if="businessEntryVisible" class="audience audience--business" @tap="choose('business')">
				<view class="audience__badge">B</view><view class="grow"><text class="audience__title">企业采购</text><text class="audience__copy">企业认证后查看专属采购价</text></view><text class="audience__arrow">›</text>
			</view>
			<view class="audience audience--consumer" @tap="choose('consumer')">
				<view class="audience__badge">C</view><view class="grow"><text class="audience__title">个人采购</text><text class="audience__copy">已有个人账号登录，新用户可直接选购</text></view><text class="audience__arrow">›</text>
			</view>
			<view v-if="courierEntryVisible" class="courier-entry" @tap="openCourier"><view class="courier-entry__icon"><view></view></view><text>我是配送员</text><text class="muted">进入配送工作台</text></view>
			<PolicyLinks />
		</view>
	</view>
</template>

<script>
export default {
	methods: {
		browse() { uni.reLaunch({ url: '/pages/index/index?retail=1' }) },
		choose(audience) { uni.navigateTo({ url: audience === 'business' ? '/pages/auth/business' : '/pages/auth/login?audience=consumer' }) },
		openCourier() { uni.navigateTo({ url: '/pages/auth/login?audience=courier' }) }
	}
}
</script>

<style scoped>
.landing { padding-bottom: 40rpx; background: var(--paper); }
.landing__hero { position: relative; height: 650rpx; padding: calc(70rpx + env(safe-area-inset-top)) 54rpx 0; background: var(--sand-300); overflow: hidden; }
.landing__status { position: absolute; top: calc(22rpx + env(safe-area-inset-top)); left: 54rpx; right: 54rpx; display: flex; justify-content: space-between; color: rgba(38,51,31,.65); font-size: 21rpx; font-weight: 700; letter-spacing: 2rpx; }
.landing__version { padding: 8rpx 12rpx; border: 1rpx solid rgba(38,51,31,.35); border-radius: 4rpx; }
.brand-mark { position: relative; z-index: 2; display: flex; align-items: center; justify-content: center; width: 76rpx; height: 76rpx; margin-top: 72rpx; border-radius: 16rpx; background: var(--forest-800); }
.brand-mark__leaf { width: 26rpx; height: 40rpx; border-radius: 100% 0 100% 0; background: var(--sand-100); transform: rotate(18deg); }
.landing__eyebrow { position: relative; z-index: 2; display: block; margin-top: 36rpx; color: rgba(38,51,31,.62); font-size: 20rpx; font-weight: 750; letter-spacing: 2.5rpx; }
.landing__title { position: relative; z-index: 2; display: block; margin-top: 16rpx; color: var(--forest-950); font-size: 72rpx; font-weight: 850; letter-spacing: -4rpx; }
.landing__subtitle { position: relative; z-index: 2; display: block; margin-top: 10rpx; color: rgba(38,51,31,.7); font-size: 26rpx; }
.landing__orbit { position: absolute; border: 2rpx solid rgba(70,87,59,.13); border-radius: 50%; }
.landing__orbit--one { width: 560rpx; height: 560rpx; right: -260rpx; bottom: -250rpx; }
.landing__orbit--two { width: 380rpx; height: 380rpx; right: -170rpx; bottom: -160rpx; }
.landing__body { padding: 44rpx 38rpx 0; }
.browse-entry { width: 100%; margin-bottom: 32rpx; }
.intro__title, .intro__copy, .audience__title, .audience__copy { display: block; }
.intro__title { font-size: 38rpx; font-weight: 800; }
.intro__copy { margin-top: 10rpx; color: var(--muted); font-size: 25rpx; }
.audience { display: flex; align-items: center; gap: 22rpx; min-height: 142rpx; margin-top: 26rpx; padding: 24rpx; border: 1rpx solid var(--line); border-radius: 22rpx; }
.audience--business { color: #fffdf8; background: var(--forest-800); border-color: var(--forest-800); }
.audience--consumer { color: var(--forest-950); background: #f2e0cc; }
.audience__badge { display: flex; align-items: center; justify-content: center; width: 68rpx; height: 68rpx; flex: 0 0 auto; border-radius: 16rpx; font-size: 32rpx; font-weight: 850; background: rgba(255,255,255,.18); }
.audience--consumer .audience__badge { background: rgba(70,87,59,.13); }
.audience__title { font-size: 31rpx; font-weight: 750; }
.audience__copy { margin-top: 8rpx; opacity: .72; font-size: 23rpx; }
.audience__arrow { font-size: 52rpx; font-weight: 300; }
.courier-entry { display: flex; align-items: center; gap: 16rpx; min-height: 96rpx; margin-top: 28rpx; padding: 0 8rpx; border-top: 1rpx solid var(--line); border-bottom: 1rpx solid var(--line); }
.courier-entry__icon { display: flex; align-items: flex-end; justify-content: center; width: 46rpx; height: 40rpx; border: 3rpx solid var(--forest-800); border-radius: 8rpx; }
.courier-entry__icon view { width: 10rpx; height: 10rpx; margin-bottom: -7rpx; border-radius: 50%; background: var(--forest-950); box-shadow: 25rpx 0 0 var(--forest-950); }
.courier-entry .muted { margin-left: auto; font-size: 23rpx; }
.privacy { display: block; margin-top: 28rpx; text-align: center; color: #929189; font-size: 20rpx; }
</style>
