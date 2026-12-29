export function validGroupInvite(code) {
  return typeof code === 'string' && /^[0-9a-f]{32}$/.test(code)
}

export function groupInvitePath(row) {
  return '/pages/catalog/group-buy?warehouseId=' + row.warehouseId +
    '&campaignId=' + row.campaignId + '&groupInviteCode=' + row.groupInviteCode
}

export function groupTime(at) {
  const date = new Date(Number(at) + 8 * 3600000)
  return [date.getUTCHours(), date.getUTCMinutes()].map(n => String(n).padStart(2,'0')).join(':')
}

export function remaining(at, now) {
  const seconds = Math.max(0, Math.ceil((Number(at)-now)/1000))
  return [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
}

export function groupSummary(order) {
  const g = order?.groupBuy
  if (!g) return ''
  if (order.paymentStatus === 'REFUNDED') return '拼团订单已全额原路退款'
  if (['CLOSED','ABNORMAL'].includes(g.refundStatus)) return '退款需核查，请联系商家'
  if (g.memberState === 'LATE') return '付款超过截止时间，将全额原路退款'
  if (g.memberState === 'VOID') return '未付款，已退出拼团'
  if (g.memberState === 'FAILED') return g.state === 'WON' ? '超时付款，正在全额退款' : '未成团，正在全额原路退款'
  if (order.paymentStatus === 'UNPAID') return '付款后参团，未成团全额原路退款'
  if (order.paymentStatus === 'REFUNDING' || order.paymentStatus === 'REFUND_REVIEW') return '已成团，订单正在处理退款'
  if (g.state === 'WON') return '已成团 · 本仓已拼 ' + g.paidQty + ' ' + g.unit
  if (g.state === 'LOST' || Number(g.serverTime) >= Number(g.cutoffAt)) return '拼团已截止，正在核对付款结果'
  return '已拼 ' + g.paidQty + '/' + g.targetQty + ' ' + g.unit + '，还差 ' + (g.targetQty - g.paidQty) + ' ' + g.unit + ' · ' + groupTime(g.cutoffAt) + ' 截止'
}
