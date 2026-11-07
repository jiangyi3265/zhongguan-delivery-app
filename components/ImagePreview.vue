<template>
  <view class="image-preview" role="dialog" aria-modal="true" :aria-label="title" @touchmove.stop.prevent @tap="close">
    <swiper class="image-preview__swiper" :current="index" :circular="urls.length > 1" :autoplay="false" @change="$emit('change', $event.detail.current)">
      <swiper-item v-for="(url, i) in urls" :key="url + i"><view class="image-preview__slide"><image :src="url" mode="aspectFit" class="image-preview__image" @tap.stop="close" /></view></swiper-item>
    </swiper>
    <button class="image-preview__close" :style="closeStyle" aria-label="关闭图片预览" @tap.stop="close">关闭 ×</button>
    <view class="image-preview__footer" @tap.stop>
      <button v-if="urls.length > 1" aria-label="上一张放大图片" @tap.stop="move(-1)">‹</button>
      <text>{{ index + 1 }} / {{ urls.length }} · 点击图片返回</text>
      <button v-if="urls.length > 1" aria-label="下一张放大图片" @tap.stop="move(1)">›</button>
    </view>
  </view>
</template>
<script>
export default {
  props: { title: { type: String, default: '图片放大预览' }, urls: { type: Array, default: () => [] }, index: { type: Number, default: 0 } },
  emits: ['close', 'change'],
  data() {
    let closeStyle = {}
    // #ifdef MP-WEIXIN
    try { closeStyle = { top: `${Math.max(24, Number(uni.getWindowInfo().statusBarHeight) || 24) + 8}px` } } catch { closeStyle = { top: '52px' } }
    // #endif
    return { closeStyle }
  },
  mounted() {
    // #ifdef H5
    window.addEventListener('keydown', this.onKey)
    // #endif
  },
  beforeUnmount() {
    // #ifdef H5
    window.removeEventListener('keydown', this.onKey)
    // #endif
  },
  methods: { close() { this.$emit('close') }, move(step) { this.$emit('change', (this.index + step + this.urls.length) % this.urls.length) }, onKey(event) { if (event.key === 'Escape') this.close() } }
}
</script>
<style scoped>
.image-preview { position:fixed;inset:0;z-index:2000;background:#171b16;color:#faf7f0; }
.image-preview__swiper { width:100%;height:100%; }.image-preview__slide { display:flex;align-items:center;justify-content:center;width:100%;height:100%; }.image-preview__image { width:100%;height:82%; }
.image-preview__close { position:absolute;top:32rpx;top:calc(env(safe-area-inset-top) + 32rpx);left:24rpx;margin:0;padding:0 28rpx;min-height:88rpx;line-height:88rpx;background:#343e30;color:#faf7f0;font-size:28rpx; }
.image-preview__footer { position:absolute;left:0;right:0;bottom:30rpx;bottom:calc(env(safe-area-inset-bottom) + 30rpx);display:flex;align-items:center;justify-content:center;gap:20rpx;font-size:24rpx;pointer-events:auto; }
.image-preview__footer button { margin:0;width:88rpx;height:88rpx;line-height:80rpx;padding:0;background:#343e30;color:#faf7f0;font-size:44rpx; }
</style>
