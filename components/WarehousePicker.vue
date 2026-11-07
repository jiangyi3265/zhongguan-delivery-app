<template>
  <view class="warehouse-picker">
    <view class="picker-heading"><text class="strong">选择收货前置仓</text><button class="picker-toggle" @tap="expanded = !expanded">{{ expanded ? '收起' : '更换仓点' }}</button></view>
    <text class="picker-hint">请选择本次货物送达的仓点，确认仓点地址和营业时间。</text>
    <view v-if="selected" class="selected-warehouse"><text class="strong">已选：{{ selected.name }}</text><text>{{ selected.address }}</text><text v-if="selected.openingHours">营业时间：{{ selected.openingHours }}</text></view>
    <view v-if="expanded || !selected">
      <!-- #ifdef MP-WEIXIN -->
      <map class="warehouse-map" :latitude="center.latitude" :longitude="center.longitude" :scale="13" :markers="markers" :include-points="bounds" :show-location="false" @markertap="markerTap" @callouttap="markerTap" />
      <!-- #endif -->
      <input v-model="keyword" class="field warehouse-search" placeholder="搜索仓点名称或地址" maxlength="80" />
      <scroll-view scroll-y class="warehouse-options">
        <button v-for="point in filtered" :key="point.id" class="warehouse-option" :class="{ chosen: selectedId === point.id }" @tap="choose(point)"><view class="row between"><text class="strong">{{ point.name }}</text><text v-if="selectedId === point.id">已选择</text></view><text class="point-address">{{ point.address }}</text><text v-if="point.openingHours" class="point-hours">营业时间：{{ point.openingHours }}</text></button>
        <text v-if="!filtered.length" class="picker-hint">没有匹配的仓点，请更换关键词。</text>
      </scroll-view>
    </view>
  </view>
</template>
<script>
export default {
  props: { points: { type: Array, default: () => [] }, selectedId: { type: Number, default: 0 } },
  emits: ['select'],
  data: () => ({ keyword: '', expanded: true }),
  computed: {
    selected() { return this.points.find(p => p.id === this.selectedId) },
    filtered() { const q = this.keyword.trim().toLowerCase(); return this.points.filter(p => `${p.name} ${p.address}`.toLowerCase().includes(q)) },
    center() { return this.selected || this.filtered[0] || this.points[0] || { latitude: 32.06, longitude: 118.79 } },
    bounds() {
      if (this.selected) return [{ latitude: this.selected.latitude, longitude: this.selected.longitude }]
      if (!this.filtered.length) return []
      const lat = this.filtered.map(p => p.latitude), lng = this.filtered.map(p => p.longitude)
      const minLat = Math.min(...lat), maxLat = Math.max(...lat), minLng = Math.min(...lng), maxLng = Math.max(...lng)
      // Leave room for marker icons at the edge of the native map viewport.
      const dy = Math.max(maxLat - minLat, 0.004) * 0.18, dx = Math.max(maxLng - minLng, 0.004) * 0.18
      return [{ latitude: Math.max(-90, minLat - dy), longitude: Math.max(-180, minLng - dx) }, { latitude: Math.min(90, maxLat + dy), longitude: Math.min(180, maxLng + dx) }]
    },
    markers() { return this.filtered.map((p, index) => ({ id: index + 1, latitude: p.latitude, longitude: p.longitude, width: 25, height: 41, iconPath: '/static/warehouse-pin.png', callout: { content: p.name, display: this.selectedId === p.id ? 'ALWAYS' : 'BYCLICK', padding: 8, borderRadius: 6, color: '#26351d', bgColor: '#fffaf3' } })) }
  },
  methods: { choose(point) { this.$emit('select', point) }, markerTap(e) { const point = this.filtered[Number(e.detail.markerId) - 1]; if (point) this.choose(point) } }
}
</script>
<style scoped>
.warehouse-picker { margin-top:28rpx; padding:22rpx; border:1rpx solid var(--line); border-radius:16rpx; }.picker-heading { display:flex; align-items:center; justify-content:space-between; gap:16rpx; }.picker-toggle { margin:0; padding:0 14rpx; font-size:24rpx; line-height:72rpx; color:var(--forest-800); background:transparent; }.picker-toggle::after { border:0; }.picker-hint { display:block; color:var(--muted); font-size:23rpx; line-height:1.6; margin:12rpx 0; }.selected-warehouse { display:flex; flex-direction:column; gap:10rpx; padding:22rpx; margin:18rpx 0; background:var(--forest-100,#e5e9df); border-left:6rpx solid var(--forest-800); font-size:25rpx; line-height:1.6; }.warehouse-map { width:100%; height:360rpx; margin:18rpx 0; }.warehouse-search { margin:18rpx 0; }.warehouse-options { max-height:460rpx; }.warehouse-option { margin:12rpx 0; padding:22rpx; text-align:left; font-size:25rpx; line-height:1.6; background:var(--paper,#fffaf3); border:1rpx solid var(--line); border-radius:12rpx; }.warehouse-option::after { border:0; }.warehouse-option.chosen { border:2rpx solid var(--forest-800); background:#edf0e7; }.point-address,.point-hours { display:block; margin-top:6rpx; color:var(--muted); font-size:23rpx; }
</style>
