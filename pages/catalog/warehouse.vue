<template>
  <view class="page select-page">
    <AppHeader :title="stock ? '仓内现货' : '订送至仓'" back />
    <view class="intro">
      <text class="heading">在哪个前置仓提货？</text>
      <text>{{ stock ? '请先确认本仓有货，付款成功即可取走商品。' : '商品送到所选前置仓后，凭提货码领取。' }}</text>
    </view>
    <view v-if="loading" class="feedback" role="status">正在查找前置仓…</view>
    <view v-else-if="error || !points.length" class="feedback" role="alert">
      <text>{{ error || '暂无可用的前置仓' }}</text>
      <button class="btn btn--outline" @tap="load">重新加载</button>
      <button class="browse" @tap="browse">先浏览商品</button>
    </view>
    <view v-else class="pick">
      <template v-if="native && !privacyGranted">
        <view v-if="!consent" class="permission">
          <button class="btn btn--primary" @tap="consent = true">定位推荐最近的前置仓</button>
          <text>也可直接按区县选择，无需授权定位。</text>
        </view>
        <view v-else>
          <PrivacyGate @accepted="consent = false" />
          <button class="browse" @tap="consent = false">手动选择仓点</button>
        </view>
      </template>
      <WarehousePicker v-if="!consent || privacyGranted" :points="points" :active="active"
        :stock="stock" :location-allowed="privacyGranted" @select="confirm" />
    </view>
  </view>
</template>
<script>
import { api } from '../../common/api.js'
import { chooseWarehouse } from '../../common/fulfillment.js'
import { canChooseLocation } from '../../common/location.js'
import AppHeader from '../../components/AppHeader.vue'
import WarehousePicker from '../../components/WarehousePicker.vue'
export default {
  components: { AppHeader, WarehousePicker },
  data: () => ({ stock:false, active:false, consent:false, native:canChooseLocation(), points:[], loading:true, error:'', requestId:0 }),
  onLoad(options) { this.stock = options.mode === 'IN_STOCK'; this.load() },
  onShow() { this.active = true },
  onHide() { this.active = false },
  onUnload() { this.active = false; this.requestId++ },
  methods: {
    async load() {
      const n = ++this.requestId
      this.loading = true
      this.error = ''
      try {
        const points = await api.forwardWarehouses()
        if (n === this.requestId) this.points = points
      } catch (e) {
        if (n === this.requestId) this.error = e.message || '暂时无法获取仓点'
      } finally { if (n === this.requestId) this.loading = false }
    },
    confirm(point) {
      if (!this.active || !chooseWarehouse(this.stock ? 'IN_STOCK' : 'DELIVERY',point)) return
      uni.reLaunch({ url:'/pages/index/index?retail=1' })
    },
    browse() { uni.reLaunch({ url:'/pages/index/index?retail=1&browse=1' }) }
  }
}
</script>
<style scoped>
.select-page { background:var(--paper);padding-bottom:calc(46rpx + env(safe-area-inset-bottom)); }
.intro { display:flex;flex-direction:column;gap:12rpx;padding:32rpx 34rpx 8rpx;color:var(--muted);font-size:25rpx;line-height:1.65; }
.heading { font-weight:750;font-size:40rpx;color:var(--forest-800); }
.pick,.feedback { padding:22rpx 32rpx; }
.feedback,.permission { display:flex;flex-direction:column;gap:18rpx;font-size:25rpx;line-height:1.5;color:var(--muted);text-align:center; }
.permission { margin-bottom:26rpx; }
.browse { font-size:26rpx;background:transparent;color:var(--forest-800); }
</style>