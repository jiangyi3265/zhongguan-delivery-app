import { groupTime, groupInvitePath } from './group-buy.js'

export function progressCard(row, warehouse) {
  const paid = Number(row.paidQty)
  const missing = Math.max(0, Number(row.targetQty) - paid)
  const won = row.state === 'WON'
  const unit = row.unit || '份'
  const result = won ? '已成团' : '还差 ' + missing + ' ' + unit
  const progress = '已拼 ' + paid + ' ' + unit + '，' + result
  const time = groupTime(row.serverTime)
  const date = new Date(Number(row.serverTime) + 8 * 3600000)
  const updated = (date.getUTCMonth() + 1) + '月' + date.getUTCDate() + '日 ' + time
  const price = '¥' + Number(row.groupPrice).toFixed(2) + '/' + unit
  const terms = groupTime(row.cutoffAt) + ' 截止' + (won ? '' : ' · 未成团全额原路退款')
  return {
    campaignId: row.campaignId, warehouseId: row.warehouseId, path: groupInvitePath(row),
    title: progress + '（' + time + '）' + row.name + ' · ' + warehouse,
    copy: warehouse + '｜' + row.name + ' ' + price + '\n' + progress + '（' + updated + '）\n' + terms,
    name: row.name, warehouse, updated, price, paid, won, result, terms,
    serverTime: Number(row.serverTime), target: Number(row.targetQty), unit
  }
}

// Export once per preview. WeChat receives the image and the matching signed invite together.
export function drawProgressCard(owner, card) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('图片生成超时')), 4000)
    const ctx = uni.createCanvasContext('groupCard', owner)
    const rect = (x, y, w, h, color) => { ctx.setFillStyle(color); ctx.fillRect(x, y, w, h) }
    function label(text, x, y, size, width, color, align = 'left') {
      ctx.setTextAlign(align)
      ctx.setFontSize(size)
      const value = String(text)
      const chars = Array.from(value)
      while (chars.length && ctx.measureText(chars.join('') + (chars.length < Array.from(value).length ? '…' : '')).width > width) chars.pop()
      ctx.setFillStyle(color)
      ctx.fillText(chars.join('') + (chars.join('') !== value ? '…' : ''), x, y)
    }
    const dark = '#30432e', wine = '#81233e', cream = '#fffaf1'
    rect(0, 0, 750, 600, cream)
    rect(0, 0, 750, 100, dark)
    label(card.warehouse, 36, 63, 35, 678, cream)
    label(card.name, 36, 174, 40, 675, '#242b20')
    label('拼团价 ' + card.price, 36, 241, 37, 672, wine)
    rect(36, 281, 678, 2, '#e8dcc9')
    label('已拼 ' + card.paid + ' ' + card.unit, 36, 372, 44, 315, dark)
    label(card.result, 714, 372, 51, 350, card.won ? dark : wine, 'right')
    rect(36, 414, 678, 18, '#eae3d7')
    rect(36, 414, Math.round(678 * Math.min(1, card.paid / card.target)), 18, card.won ? dark : wine)
    label(card.terms, 36, 508, 32, 678, dark)
    label(card.updated + ' 更新 · 点开查看最新进度', 36, 567, 27, 678, '#706d61')
    ctx.draw(false, () => {
      uni.canvasToTempFilePath({
        canvasId: 'groupCard', width: 750, height: 600, destWidth: 750, destHeight: 600, fileType: 'png',
        success: ({ tempFilePath }) => { clearTimeout(timer); resolve(tempFilePath) },
        fail: error => { clearTimeout(timer); reject(error) }
      }, owner)
    })
  })
}
