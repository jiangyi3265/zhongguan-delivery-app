<template><view v-if="openingBusiness" class="entry-status"><text>{{ entryError || '正在进入企业采购…' }}</text><button v-if="entryError" @tap="openHome">重新进入</button></view><ConsumerStorefront v-else ref="storefront" :focus-category="focusCategory" /></template>
<script>
import ConsumerStorefront from '../../components/ConsumerStorefront.vue'
import { businessHomeTarget } from '../../common/start-page.js'
export default {
 components: { ConsumerStorefront },
 data: () => ({ pageGeneration: 0, focusCategory: false, retail: false, openingBusiness: Boolean(businessHomeTarget()), entryError: '' }),
 onLoad(options) { this.focusCategory = options.focus === 'category'; this.retail = options.retail === '1'; this.openingBusiness = Boolean(businessHomeTarget(this)) },
 onShow() { return this.openHome() },
 onHide() { this.pageGeneration++; this.$refs.storefront?.cancel() },
 onUnload() { this.pageGeneration++; this.$refs.storefront?.cancel() },
 methods: {
  openHome() {
   const generation = ++this.pageGeneration; const url = businessHomeTarget(this)
   this.openingBusiness = Boolean(url); this.entryError = ''
   if (url) { this.$refs.storefront?.cancel(); uni.redirectTo({ url, fail: () => { if (generation === this.pageGeneration) this.entryError = '暂时无法进入企业采购，请重试' } }); return }
   this.$nextTick(() => { if (generation === this.pageGeneration) this.$refs.storefront?.load() })
  }
 }
}
</script>
<style scoped>
.entry-status { min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24rpx;background:var(--paper);color:var(--muted); }.entry-status button { color:var(--forest-800);background:var(--sand-100);font-size:26rpx; }
</style>
