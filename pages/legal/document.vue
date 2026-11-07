<template>
  <view class="page legal-page"><AppHeader :title="document.title" :back="true" /><view class="legal-body"><text class="legal-date">更新与生效日期：2026年10月27日 · 版本 {{ version }}</text><view v-for="(section, index) in document.sections" :key="section[0]" class="legal-section"><text class="legal-heading">{{ index + 1 }}. {{ section[0] }}</text><text selectable class="legal-copy">{{ section[1] }}</text></view><PolicyLinks /></view></view>
</template>
<script>
import AppHeader from '../../components/AppHeader.vue'
import { legalDocuments } from '../../common/legal-documents.js'
import { PRIVACY_VERSION } from '../../common/privacy.js'
export default { components: { AppHeader }, data: () => ({ type: 'privacy', version: PRIVACY_VERSION }), computed: { document() { return legalDocuments[this.type] } }, onLoad(options) { this.type = options.type === 'terms' ? 'terms' : 'privacy' } }
</script>
<style scoped>
.legal-page { padding-bottom:48rpx; }.legal-body { padding:24rpx 32rpx; }.legal-date { display:block;color:var(--muted);font-size:23rpx; }.legal-section { margin-top:34rpx; }.legal-heading { display:block;font-size:30rpx;font-weight:750; }.legal-copy { display:block;margin-top:16rpx;line-height:1.9;font-size:27rpx;overflow-wrap:anywhere; }
</style>
