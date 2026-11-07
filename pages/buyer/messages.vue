<template>
  <view class="page">
    <AppHeader title="订单消息" :back="true" />
    <view class="section">
      <text class="muted notice-help">进入小程序查看订单进度，前台运行时自动提醒。左右滑动消息可删除。</text>
      <view v-if="guest" class="panel empty"><text>登录后查看订单消息</text><button class="btn btn--primary" @tap="login">去登录</button></view>
      <template v-else>
        <view class="toolbar"><button class="filter" :class="{ selected: !unreadOnly }" @tap="filter(false)">全部</button><button class="filter" :class="{ selected: unreadOnly }" @tap="filter(true)">未读</button><button class="read-all" :disabled="!throughId || reading" @tap="readAll">全部已读</button></view>
        <button v-if="newMessages" class="btn btn--secondary" @tap="refresh(true)">有新消息，点击刷新</button>
        <view v-if="error" class="panel empty" role="alert"><text>{{ error }}</text><button class="btn btn--outline" @tap="refresh(true)">重新加载</button></view>
        <text v-if="loading" class="muted loading">加载中…</text>
        <view v-for="item in rows" :key="item.id" class="message-wrap" @touchstart="touchStart($event, item)" @touchend="touchEnd($event, item)" @touchcancel="gesture = null">
        <view class="message panel" :class="{ unread: !item.readAt, shifted: swipeId === item.id }" @tap="open(item)" @longpress="reveal(item)">
          <view class="row between"><text class="strong">{{ item.title }}</text><text v-if="!item.readAt" class="unread-label">未读</text></view>
          <text class="message-content">{{ item.content }}</text><view class="row between"><text class="muted message-time">{{ time(item.createdAt) }}</text><text class="muted">查看 ›</text></view>
        </view>
        <button v-if="swipeId === item.id" class="delete-message" :disabled="deleting" @tap.stop="remove(item)">删除</button>
        </view>
        <view v-if="!loading && !error && !rows.length" class="empty panel"><text>{{ unreadOnly ? '暂无未读消息' : '暂无订单消息' }}</text><text class="muted">订单支付、配送和退款进度会显示在这里。</text></view>
        <button v-if="hasMore" class="btn btn--outline more" :disabled="loading" @tap="more">加载更多</button>
        <button v-if="rows.length" class="btn btn--outline more" :disabled="loading" @tap="refresh(true)">刷新消息</button>
      </template>
    </view>
    <CourierTabbar v-if="role === 'courier'" active="messages" /><BuyerTabbar v-else active="messages" />
  </view>
</template>

<script>
import AppHeader from '../../components/AppHeader.vue'
import BuyerTabbar from '../../components/BuyerTabbar.vue'
import CourierTabbar from '../../components/CourierTabbar.vue'
import { api, getToken, getSessionRevision } from '../../common/api.js'
import { refreshNotices, watchNotices } from '../../common/notices.js'
export default {
  components: { AppHeader, BuyerTabbar, CourierTabbar },
  data: () => ({ role: 'customer', guest: false, rows: [], total: 0, hasMore: false, unreadOnly: false, loading: false, reading: false, deleting: false, swipeId: 0, gesture: null, suppressTapUntil: 0, error: '', throughId: 0, newMessages: false, sequence: 0, latestId: 0, loaded: false }),
  onLoad(options) {
    this.role = options.role === 'courier' ? 'courier' : 'customer'
    this.sessionChanged = changedRole => { if (changedRole && changedRole !== this.role) return; this.sequence++; this.rows = []; this.total = 0; this.hasMore = false; this.throughId = 0; this.error = ''; this.guest = !getToken(this.role); this.newMessages = false; this.loading = false; this.latestId = 0; this.loaded = false }
    uni.$on('qicai-session-change', this.sessionChanged)
    this.stopWatch = watchNotices(state => { if (state.role === this.role && this.loaded && state.unread && state.latestId > this.latestId) this.newMessages = true })
  },
  onShow() { this.refresh(true) },
  onUnload() { this.sequence++; this.stopWatch?.(); uni.$off('qicai-session-change', this.sessionChanged) },
  onPullDownRefresh() { this.refresh(true).finally(() => uni.stopPullDownRefresh()) },
  methods: {
    time(value) { return String(value || '').replace('T', ' ').replace(/\.\d+.*$/, '').replace(/Z$/, '') },
    login() { uni.navigateTo({ url: this.role === 'courier' ? '/pages/auth/login?audience=courier' : '/pages/auth/identity' }) },
    async refresh(reset = false) {
      if (this.loading && !reset) return
      const sequence = ++this.sequence, revision = getSessionRevision()
      this.guest = !getToken(this.role)
      if (this.guest) { this.rows = []; this.total = 0; this.hasMore = false; this.loading = false; return }
      const beforeId = reset ? undefined : this.rows[this.rows.length - 1]?.id
      if (reset) { this.swipeId = 0; this.gesture = null; this.rows = []; this.total = 0; this.hasMore = false; this.throughId = 0; this.loaded = false; this.newMessages = false; this.latestId = 0 }
      this.loading = true; this.error = ''
      try {
        const data = await api.notices({ unread: this.unreadOnly, pageNum: 1, pageSize: 20, beforeId }, this.role)
        if (sequence !== this.sequence || revision !== getSessionRevision()) return
        const ids = new Set(this.rows.map(row => row.id)); this.rows = this.rows.concat(data.rows.filter(row => !ids.has(row.id))); this.total = this.rows.length + Math.max(0, Number(data.total) - data.rows.length)
        this.hasMore = data.hasMore === true
        this.throughId = Math.max(this.throughId, ...data.rows.map(row => Number(row.id)), 0); this.latestId = this.throughId; this.loaded = true
        await refreshNotices()
      } catch (error) { if (sequence === this.sequence && revision === getSessionRevision()) this.error = error.message || '消息加载失败，请重试' }
      finally { if (sequence === this.sequence) this.loading = false }
    },
    filter(unread) { this.unreadOnly = unread; this.refresh(true) },
    more() { if (!this.loading && this.hasMore) return this.refresh() },
    async open(item) {
      if (Date.now() < this.suppressTapUntil || this.deleting) return
      if (this.swipeId) { this.swipeId = 0; return }
      if (this.reading) return; const revision = getSessionRevision(); this.reading = true
      try { await api.readNotice(item.id, this.role); if (revision !== getSessionRevision()) return; item.readAt = new Date().toISOString(); await refreshNotices(); if (revision !== getSessionRevision()) return
        if (this.role === 'courier' && !item.taskId) { uni.showToast({ title: '任务已转交，无需继续配送', icon: 'none' }); return }
        uni.navigateTo({ url: this.role === 'courier' ? `/pages/courier/task?id=${item.taskId}` : `/pages/buyer/delivery?id=${item.orderId}` })
      } catch (error) { if (revision === getSessionRevision()) this.error = error.message || '消息读取失败，请重试' }
      finally { this.reading = false }
    },
    touchStart(event, item) { const p = event.touches?.[0]; this.gesture = p ? { id: item.id, x: p.clientX, y: p.clientY } : null },
    touchEnd(event, item) { const p = event.changedTouches?.[0], start = this.gesture; this.gesture = null; if (!p || !start || start.id !== item.id) return; const x = p.clientX - start.x, y = p.clientY - start.y; if (Math.abs(x) >= 45 && Math.abs(x) > Math.abs(y) * 1.5) this.reveal(item) },
    reveal(item) { if (this.deleting) return; this.suppressTapUntil = Date.now() + 450; this.swipeId = this.swipeId === item.id ? 0 : item.id },
    async remove(item) {
      if (this.deleting || this.reading) return
      const revision = getSessionRevision(); this.deleting = true
      try {
        const confirmed = await new Promise(resolve => uni.showModal({ title: '删除这条消息？', content: '只删除当前账号的消息，订单记录仍可查看。', confirmText: '删除', success: r => resolve(r.confirm), fail: () => resolve(false) }))
        if (!confirmed || revision !== getSessionRevision()) return
        await api.deleteNotice(item.id, this.role)
        if (revision !== getSessionRevision()) return
        await this.refresh(true); await refreshNotices()
        if (revision === getSessionRevision()) uni.showToast({ title: '消息已删除', icon: 'none' })
      } catch (error) { if (revision === getSessionRevision()) this.error = error.message || '删除失败，请重试' }
      finally { this.deleting = false }
    },
    async readAll() {
      if (this.reading || !this.throughId) return; const revision = getSessionRevision(); this.reading = true
      try { await api.readAllNotices(this.throughId, this.role); if (revision !== getSessionRevision()) return; await this.refresh(true); await refreshNotices() }
      catch (error) { if (revision === getSessionRevision()) this.error = error.message || '操作失败，请重试' }
      finally { this.reading = false }
    }
  }
}
</script>

<style scoped>
.message-wrap { position:relative; overflow:hidden; margin-bottom:20rpx; border-radius:18rpx; }.message-wrap .message { margin-bottom:0; position:relative; z-index:1; background:var(--paper,#fffaf3); transition:transform .18s ease; touch-action:pan-y; }.message.shifted { transform:translateX(-140rpx); }.delete-message { position:absolute; right:0; top:0; bottom:0; z-index:2; width:140rpx; margin:0; border:0; border-radius:0; display:flex; align-items:center; justify-content:center; background:#9c3535; color:#fff; font-size:28rpx; } @media(prefers-reduced-motion:reduce) { .message-wrap .message { transition:none; } }
.notice-help { display:block; line-height:1.6; font-size:25rpx; }.toolbar { display:flex; align-items:center; gap:12rpx; margin:24rpx 0; }.filter,.read-all { min-height:88rpx; margin:0; padding:0 24rpx; border:1rpx solid var(--line); border-radius:12rpx; background:var(--paper); font-size:26rpx; line-height:88rpx; }.selected { background:var(--forest-100); color:var(--forest-950); }.read-all { margin-left:auto; }.message { margin-bottom:20rpx; padding:26rpx; min-height:180rpx; }.message.unread { border-left:6rpx solid var(--forest-700); }.message-content { display:block; margin:16rpx 0; font-size:27rpx; line-height:1.7; overflow-wrap:anywhere; }.message-time { font-size:23rpx; }.unread-label { color:var(--danger); font-size:23rpx; }.empty { display:flex; flex-direction:column; gap:24rpx; padding:36rpx 24rpx; margin:24rpx 0; line-height:1.7; }.loading { display:block; padding:20rpx 0; }.more { margin-top:20rpx; }
</style>
