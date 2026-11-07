<template>
  <view class="page register">
    <AppHeader title="新用户注册" :back="true" />
    <view class="register__guide panel">
      <text class="section-title">{{ audience === 'business' ? '在微信小程序中申请企业认证' : '在微信小程序中直接选购' }}</text>
      <text class="register__copy">请在微信中打开“泼皮侠”小程序。{{ audience === 'business' ? '点击“企业采购”，阅读并同意协议后，填写企业认证资料提交审核；有销售员邀请码时可一并填写。' : '选择商品并点击“立即购买”，阅读并同意协议后，即可使用微信身份继续下单，无需设置密码或获取短信验证码。' }}</text>
      <button v-if="nativeWechat" class="btn btn--primary" @tap="continueRegistration">{{ audience === 'business' ? '前往企业认证' : '继续选购商品' }}</button>
      <button class="btn btn--outline" @tap="existing">已有账号登录</button>
      <button class="btn btn--outline" @tap="browse">继续浏览商品</button>
    </view>
    <PolicyLinks />
  </view>
</template>

<script>
import AppHeader from '../../components/AppHeader.vue'
import { isWechatMiniProgram } from '../../common/wechat-session.js'
export default {
  components: { AppHeader },
  data: () => ({ audience: 'consumer', productId: '', salesInviteCode: '', nativeWechat: isWechatMiniProgram() }),
  onLoad(options = {}) {
    this.audience = ['business', 'consumer', 'courier'].includes(options.audience) ? options.audience : 'consumer'
    this.productId = /^[1-9]\d{0,14}$/.test(String(options.productId || '')) ? String(options.productId) : ''
    this.salesInviteCode = String(options.salesInviteCode || '').trim().slice(0, 32)
    if (this.audience === 'courier') this.existing()
    else if (this.nativeWechat) this.continueRegistration()
  },
  methods: {
    continueRegistration() {
      if (!this.nativeWechat) return
      const url = this.audience === 'business'
        ? '/pages/auth/business' + (this.salesInviteCode ? '?salesInviteCode=' + encodeURIComponent(this.salesInviteCode) : '')
        : this.productId ? '/pages/catalog/product?id=' + this.productId : '/pages/index/index'
      // Navigation alone never collects a login code or personal information.
      uni.redirectTo({ url })
    },
    existing() { uni.redirectTo({ url: `/pages/auth/login?audience=${this.audience}${this.productId ? '&productId=' + this.productId : ''}` }) },
    browse() { uni.reLaunch({ url: this.productId ? '/pages/catalog/product?id=' + this.productId : '/pages/index/index?retail=1' }) }
  }
}
</script>

<style scoped>
.register { padding-bottom: 40rpx; }
.register__guide { margin: 28rpx; padding: 30rpx; }
.register__copy { display: block; margin: 24rpx 0 32rpx; font-size: 27rpx; line-height: 1.8; color: var(--muted); }
.register__guide .btn { margin-top: 20rpx; }
</style>
