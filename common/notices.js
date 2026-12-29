import { api, getToken, getSessionRevision } from './api.js'

let running = false, timer = null, pending = null, watching = false
let state = { role: 'customer', unread: 0, latestId: 0 }
let boundRole = '', boundToken = '', couponPopup = false
const couponSeen = new Set()
const listeners = new Set(), seen = new Map(), blocked = new Map()
function page() { try { return getCurrentPages().slice(-1)[0] || {} } catch { return {} } }
function role() { const p = page(); return String(p.route || '').startsWith('pages/courier/') || (p.route === 'pages/buyer/messages' && p.options?.role === 'courier') ? 'courier' : 'customer' }
function publish(value) { state = value; for (const listener of listeners) listener({ ...state }) }
export function watchNotices(listener) { listeners.add(listener); listener({ ...state }); return () => listeners.delete(listener) }
export function resetNotices() { seen.clear(); blocked.clear(); boundRole = role(); boundToken = getToken(boundRole); publish({ role: boundRole, unread: 0, latestId: 0 }) }
export async function refreshNotices(showReminder = false) {
  const activeRole = role(), token = getToken(activeRole), revision = getSessionRevision()
  if (boundRole !== activeRole || boundToken !== token || !token) { boundRole = activeRole; boundToken = token; publish({ role: activeRole, unread: 0, latestId: 0 }) }
  if (!token || blocked.get(activeRole) === token) return
  const key = `${activeRole}:${token}`
  if (pending?.key === key) return pending.promise
  const task = (async () => {
    try {
      const data = await api.noticeSummary(activeRole)
      if (revision !== getSessionRevision() || token !== getToken(activeRole) || activeRole !== role()) return
      if (activeRole === 'customer' && showReminder && running && !couponPopup && page().route !== 'pages/buyer/checkout') {
        const notices = await api.couponNotices()
        if (revision !== getSessionRevision() || token !== getToken(activeRole) || !running) return
        const fresh = notices.filter(n => !couponSeen.has(`${key}:${n.id}`))
        if (fresh.length) {
          couponPopup = true
          fresh.forEach(n => couponSeen.add(`${key}:${n.id}`))
          uni.showModal({ title: `收到${fresh.length}张优惠券`, content: fresh.slice(0,3).map(n => `${n.name}：满${n.thresholdAmount}元减${n.discountAmount}元`).join('\n') + (fresh.length > 3 ? '\n更多优惠券可在我的优惠券中查看。' : '\n结算时可选择使用。'), showCancel: false, confirmText: '知道了',
            success: async () => { if (revision !== getSessionRevision() || token !== getToken(activeRole)) return; for (const n of fresh) { try { await api.readCouponNotice(n.id) } catch {} } },
            complete: () => { couponPopup = false }
          })
        }
      }
      const unread = Math.max(0, Number(data.unread) || 0), latestId = Math.max(0, Number(data.latestUnreadId ?? data.latestId) || 0)
      publish({ role: activeRole, unread, latestId })
      const previous = seen.get(key)
      if (showReminder && running) seen.set(key, latestId)
      if (showReminder && running && unread && (previous === undefined || latestId > previous) && page().route !== 'pages/buyer/messages') uni.showToast({ title: `有${unread}条未读订单消息`, icon: 'none', duration: 3000 })
    } catch (error) {
      if (error.status === 401 && revision === getSessionRevision() && token === getToken(activeRole)) { blocked.set(activeRole, token); publish({ role: activeRole, unread: 0, latestId: 0 }) }
    }
  })()
  const current = { key, promise: task }; pending = current
  try { await task } finally { if (pending === current) pending = null }
}
export function startNotices() {
  if (!watching) { uni.$on('qicai-session-change', changedRole => { if (changedRole && changedRole !== role()) return; resetNotices(); if (running) refreshNotices(true) }); watching = true }
  running = true
  if (!timer) timer = setInterval(() => refreshNotices(true), 15000)
  refreshNotices(true)
}
export function stopNotices() { running = false; if (timer) clearInterval(timer); timer = null }
