<template>
  <view class="warehouse-picker" :class="{ 'group-picker': groupMode }">
    <view class="picker-heading">
      <text class="strong">{{ groupMode || stock ? '选择提货前置仓' : '选择收货前置仓' }}</text>
      <button v-if="selected" class="picker-toggle" @tap="toggle">{{ groupMode ? '取消切换' : expanded ? '收起' : '更换仓点' }}</button>
    </view>
    <text v-if="groupMode" class="picker-hint">{{ groupProduct ? '选仓后查看「' + groupProduct + '」的拼团进度' : '选仓后可查看本仓专属商品和拼团进度' }}</text>
    <text v-else-if="!selected || expanded" class="picker-hint">请确认提货地址和营业时间。</text>
    <button v-if="!groupMode && nativeLocation && locationAllowed" class="picker-toggle" :disabled="locating || !points.length" @tap="locate">{{ locating ? '定位中…' : '定位推荐最近仓点' }}</button>
    <view v-if="selected && !groupMode" class="selected-warehouse"><text class="strong">已选：{{ selected.name }}</text><text>{{ selected.address }}</text><text v-if="selected.openingHours">营业时间：{{ selected.openingHours }}</text></view>
    <view v-if="expanded || !selected">
      <view v-if="districts.length && !currentDistrict">
        <text v-if="!groupMode" class="district-title">请选择区县</text>
        <scroll-view scroll-y class="district-options">
          <view class="district-grid" :class="{ 'district-grid--single': districts.length === 1 }">
            <button v-for="item in districts" :key="item.name" class="district-option" @tap="selectDistrict(item.name)">
              <view><text class="district-name">{{ item.name }}</text><text class="district-count">{{ item.points.length }} 个仓点</text></view>
              <view class="district-arrow" />
            </button>
          </view>
        </scroll-view>
      </view>
      <view v-else-if="currentDistrict" :key="currentDistrict.name">
        <view class="picker-heading district-heading">
          <text class="strong">{{ currentDistrict.name }} · {{ currentDistrict.points.length }} 个仓点</text>
          <button v-if="districts.length > 1" class="picker-toggle" @tap="selectDistrict('')">切换区县</button>
        </view>
        <text v-if="location" class="picker-hint">本区仓点已按直线距离排序。</text>
        <!-- #ifdef MP-WEIXIN -->
        <map v-if="!groupMode && active && !candidate && filtered.length" class="warehouse-map" :latitude="center.latitude" :longitude="center.longitude" :scale="13" :markers="markers" :include-points="bounds" :show-location="false" @markertap="markerTap" @callouttap="markerTap" />
        <!-- #endif -->
        <input :value="keyword" @input="searchWarehouses" class="field warehouse-search" placeholder="搜索仓点名称或地址" maxlength="80" />
        <scroll-view scroll-y class="warehouse-options">
          <button v-for="point in filtered" :key="point.id" class="warehouse-option" :class="{ chosen: selectedId === point.id }" @tap="choose(point)">
            <view class="row between"><text class="strong">{{ point.name }}</text><text v-if="selectedId === point.id" class="choice-state">已选择</text></view>
            <text v-if="location" class="point-hours">直线距离约 {{ point.distanceKm.toFixed(1) }} 公里</text>
            <text class="point-address">{{ point.address }}</text>
            <text v-if="point.openingHours" class="point-hours">营业时间：{{ point.openingHours }}</text>
          </button>
          <text v-if="!filtered.length" class="picker-hint">本区没有匹配的仓点，请更换关键词。</text>
        </scroll-view>
      </view>
      <text v-else class="picker-hint">暂无可用前置仓，请联系商家配置后再下单。</text>
    </view>
    <view v-if="active && candidate" class="warehouse-backdrop" @touchmove.stop.prevent>
      <view class="warehouse-dialog panel" role="dialog" :aria-label="stock || groupMode ? '确认提货前置仓' : '确认收货前置仓'">
        <text class="section-title">{{ candidateSource === 'nearest' ? '离你最近的前置仓' : stock || groupMode ? '确认提货前置仓' : '确认收货前置仓' }}</text>
        <text v-if="candidateSource === 'remembered'" class="picker-hint">这是你上次使用的仓点。</text>
        <text class="warehouse-name">{{ candidate.name }}</text>
        <text class="warehouse-address">{{ candidate.address }}</text>
        <text v-if="candidate.openingHours" class="point-hours">营业时间：{{ candidate.openingHours }}</text>
        <text v-if="candidateSource === 'nearest'" class="point-hours">直线距离约 {{ candidateDistance }} 公里</text>
        <text class="picker-hint">{{ stock ? '请确认在这个仓点现场提货。' : '本单将送到这里，请确认是否方便提货。' }}</text>
        <button class="btn btn--primary" @tap="confirmWarehouse">确认仓点</button>
        <button class="btn btn--outline" @tap="cancelWarehouse">重新选择</button>
      </view>
    </view>
  </view>
</template>
<script>
import { canChooseLocation, currentWarehouseLocation, warehouseDistance } from '../common/location.js'
import { warehouseDistricts } from '../common/warehouse-district.js'
export default {
  props: {
    points: { type: Array, default: () => [] },
    groupMode: Boolean,
    stock: Boolean,
    locationAllowed: { type: Boolean, default: true },
    groupProduct: { type: String, default: '' },
    selectedId: { type: Number, default: 0 },
    remembered: { type: Object, default: null },
    preferred: { type: Object, default: null },
    active: { type: Boolean, default: true }
  },
  emits: ['select', 'cancel'],
  data: () => ({ district: '', keyword: '', expanded: true, location: null, locating: false, locationAttempted: false, alive: true, choiceRevision: 0, candidate: null, candidateSource: '', nativeLocation: canChooseLocation() }),
  watch: {
    canSuggest: { immediate: true, handler(ready) { if (!ready) return; const point = this.currentPoint(this.preferred); if (point) this.choose(point); else this.locate() } },
    groupProduct(name) {
      if (this.groupMode && name && !this.currentDistrict && this.districts.length === 1) {
        this.selectDistrict(this.districts[0].name)
      }
    },
    points() {
      if (this.candidate && !this.currentPoint(this.candidate)) this.expireCandidate()
      if (this.district && !this.districts.some(item => item.name === this.district)) this.selectDistrict('')
    }
  },
  beforeUnmount() { this.alive = false },
  computed: {
    canSuggest() { return this.locationAllowed && !this.groupMode && this.active && this.points.length > 0 && !this.selectedId && !this.locationAttempted },
    districts() { return warehouseDistricts(this.points) },
    currentDistrict() {
      // Older installations without any known districts still offer direct search.
      if (this.districts.length === 1 && this.districts[0].name === '未分区') return this.districts[0]
      return this.districts.find(item => item.name === this.district)
    },
    candidateDistance() { return this.candidate && this.location ? warehouseDistance(this.candidate, this.location).toFixed(1) : '' },
    selected() { return this.points.find(p => p.id === this.selectedId) },
    filtered() {
      const q = this.keyword.trim().toLowerCase()
      const points = (this.currentDistrict?.points || []).filter(p => `${p.name} ${p.address}`.toLowerCase().includes(q))
      return this.location ? this.byDistance(points) : points
    },
    visibleSelection() { return this.filtered.find(p => p.id === this.selectedId) },
    center() { return this.visibleSelection || this.filtered[0] || { latitude: 32.06, longitude: 118.79 } },
    bounds() {
      if (this.visibleSelection) return [{ latitude: this.visibleSelection.latitude, longitude: this.visibleSelection.longitude }]
      if (!this.filtered.length) return []
      const lat = this.filtered.map(p => p.latitude), lng = this.filtered.map(p => p.longitude)
      const minLat = Math.min(...lat), maxLat = Math.max(...lat), minLng = Math.min(...lng), maxLng = Math.max(...lng)
      // Leave room for marker icons at the edge of the native map viewport.
      const dy = Math.max(maxLat - minLat, 0.004) * 0.18, dx = Math.max(maxLng - minLng, 0.004) * 0.18
      return [{ latitude: Math.max(-90, minLat - dy), longitude: Math.max(-180, minLng - dx) }, { latitude: Math.min(90, maxLat + dy), longitude: Math.min(180, maxLng + dx) }]
    },
    markers() { return this.filtered.map(p => ({ id: p.id, latitude: p.latitude, longitude: p.longitude, width: 25, height: 41, iconPath: '/static/warehouse-pin.png', callout: { content: p.name, display: this.selectedId === p.id ? 'ALWAYS' : 'BYCLICK', padding: 8, borderRadius: 6, color: '#26351d', bgColor: '#fffaf3' } })) }
  },
  methods: {
    toggle() {
      if (this.groupMode) return this.$emit('cancel')
      this.expanded = !this.expanded
      if (this.expanded) this.selectDistrict('')
    },
    selectDistrict(name) {
      this.choiceRevision++
      this.locationAttempted = true
      this.keyword = ''
      this.district = name
    },
    byDistance(points) {
      return points.map(p => ({ ...p, distanceKm: warehouseDistance(p, this.location) }))
        .sort((a, b) => a.distanceKm - b.distanceKm)
    },
    searchWarehouses(event) {
      this.choiceRevision++
      this.locationAttempted = true
      this.keyword = event.detail.value
    },
    currentPoint(point) {
      return point && this.points.find(p => p.id === point.id && p.version === point.version)
    },
    async locate() {
      if (this.groupMode || this.locating || !this.active || !this.points.length) return
      const revision = this.choiceRevision
      this.locationAttempted = true
      this.locating = true
      let location = null
      try {
        if (this.nativeLocation) location = await currentWarehouseLocation()
      } catch {
        // Manual selection remains available if WeChat cannot supply a location.
      } finally {
        this.locating = false
      }
      if (!this.alive || revision !== this.choiceRevision) return
      if (!this.active) {
        this.locationAttempted = false
        return
      }
      if (location && Number.isFinite(location.latitude) && Math.abs(location.latitude) <= 90
          && Number.isFinite(location.longitude) && Math.abs(location.longitude) <= 180) {
        this.location = location
        this.keyword = ''
        // GPS recommendations always consider all enabled warehouses, even after filtering.
        const nearest = this.byDistance(this.points)[0]
        if (nearest && Number.isFinite(nearest.distanceKm)) {
          this.choose(nearest, 'nearest')
          return
        }
      }
      const previous = this.currentPoint(this.remembered)
      if (!this.selectedId && previous) this.choose(previous, 'remembered')
    },
    choose(point, source = 'manual') {
      const current = this.currentPoint(point)
      if (!current || !this.alive || !this.active) return
      if (this.groupMode) return this.$emit('select', current)
      this.locationAttempted = true
      this.choiceRevision++
      this.candidate = current
      this.candidateSource = source
    },
    confirmWarehouse() {
      if (!this.active || !this.alive || !this.candidate) return
      const current = this.currentPoint(this.candidate)
      if (!current) return this.expireCandidate()
      this.candidate = null
      this.expanded = false
      this.$emit('select', current)
    },
    cancelWarehouse() {
      this.choiceRevision++
      this.candidate = null
      this.expanded = true
    },
    expireCandidate() {
      this.cancelWarehouse()
      uni.showToast({ title: '仓点信息已变化，请重新选择', icon: 'none' })
    },
    markerTap(e) {
      const point = this.filtered.find(p => p.id === Number(e.detail.markerId))
      if (point) this.choose(point)
    }
  }
}
</script>
<style scoped>
.group-picker.warehouse-picker { margin-top:0; background:#f0f2e9; border-color:#d8dece; color:var(--forest-950); }
.group-picker .picker-hint { color:#5e6858; margin:6rpx 0 18rpx; overflow-wrap:anywhere; }
.group-picker .district-options { max-height:23vh; }
.group-picker .district-grid { gap:12rpx; }
.group-picker .district-option { padding:20rpx 18rpx; border-color:#d7ddce; background:#fffdf9; }
.group-picker .district-name,.group-picker .district-count { display:inline; vertical-align:middle; }
.group-picker .district-count { margin-left:12rpx; font-size:22rpx; }
.group-picker .district-heading { padding:0; min-height:60rpx; background:transparent; }
.group-picker .district-heading .picker-toggle { line-height:60rpx; }
.group-picker .warehouse-search { height:76rpx; margin:8rpx 0; background:#fffdf9; }
.group-picker .warehouse-options { max-height:24vh; }
.group-picker .warehouse-option { padding:16rpx 18rpx; background:#fffdf9; }
.warehouse-option .strong { min-width:0; overflow-wrap:anywhere; }
.choice-state { flex:none; margin-left:14rpx; color:var(--forest-800); font-size:23rpx; }
.district-title { display:block;margin:20rpx 0 14rpx;font-size:26rpx;font-weight:650; }
.district-options { max-height:52vh; }
.district-grid { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16rpx; }
.district-grid--single { grid-template-columns:minmax(0,1fr); }
.district-grid--single .district-name,.district-grid--single .district-count { display:inline;vertical-align:middle; }
.district-grid--single .district-count { margin-left:18rpx; }
.district-option { display:flex;align-items:center;justify-content:space-between;margin:0;gap:10rpx;padding:20rpx 24rpx;text-align:left;line-height:1.45;border:1rpx solid var(--line);border-radius:14rpx;background:#fffaf2;color:var(--ink); }
.district-name { display:block;font-weight:700;font-size:28rpx;overflow-wrap:anywhere; }
.district-count { display:block;margin-top:4rpx;font-size:23rpx;color:#68675f; }
.district-arrow { width:14rpx;height:14rpx;flex:none;transform:rotate(45deg);border-top:3rpx solid var(--forest-700);border-right:3rpx solid var(--forest-700); }
.district-heading { padding:0 18rpx;min-height:72rpx;background:#e8ede2;border-radius:12rpx;color:var(--forest-950);font-size:26rpx;overflow-wrap:anywhere; }
.district-heading .picker-toggle { flex:none;font-weight:650;padding:0; }
.district-option:active,.warehouse-option:active { background:#edf0e7; }
.warehouse-backdrop { position:fixed; inset:0; z-index:1001; background:rgba(0,0,0,.45); display:flex; align-items:center; justify-content:center; padding:32rpx; }
.warehouse-dialog { width:100%; max-width:600rpx; max-height:80vh; overflow-y:auto; box-sizing:border-box; padding:32rpx; }
.warehouse-dialog .section-title,.warehouse-name,.warehouse-address { display:block; }
.warehouse-name { margin-top:22rpx; font-size:32rpx; font-weight:700; }
.warehouse-address { margin:10rpx 0; font-size:27rpx; line-height:1.6; }
.warehouse-dialog .btn { width:100%; margin-top:16rpx; }
.warehouse-picker { margin-top:28rpx; padding:22rpx; border:1rpx solid var(--line); border-radius:16rpx; }.picker-heading { display:flex; align-items:center; justify-content:space-between; gap:16rpx; }.picker-toggle { margin:0; padding:0 14rpx; font-size:24rpx; line-height:72rpx; color:var(--forest-800); background:transparent; }.picker-toggle::after { border:0; }.picker-hint { display:block; color:var(--muted); font-size:23rpx; line-height:1.6; margin:12rpx 0; }.selected-warehouse { display:flex; flex-direction:column; gap:10rpx; padding:22rpx; margin:18rpx 0; background:var(--forest-100,#e5e9df); border-left:6rpx solid var(--forest-800); font-size:25rpx; line-height:1.6; }.warehouse-map { width:100%; height:360rpx; margin:18rpx 0; }.warehouse-search { margin:18rpx 0; }.warehouse-options { max-height:460rpx; }.warehouse-option { margin:12rpx 0; padding:22rpx; text-align:left; font-size:25rpx; line-height:1.6; background:var(--paper,#fffaf3); border:1rpx solid var(--line); border-radius:12rpx; }.warehouse-option::after { border:0; }.warehouse-option.chosen { border:2rpx solid var(--forest-800); background:#edf0e7; }.point-address,.point-hours { display:block; margin-top:6rpx; color:var(--muted); font-size:23rpx; }
</style>
