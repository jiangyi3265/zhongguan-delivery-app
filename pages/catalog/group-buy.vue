<template>
  <view class="page group-page">
    <AppHeader title="今日拼团" :back="true" />
    <view v-if="loading" class="empty">正在加载拼团活动…</view>
    <view v-else-if="!purchaseEnabled || error" class="empty">
      <text>{{ error || '在线购买暂未开放' }}</text>
      <button class="btn btn--outline" @tap="start">重新加载</button>
      <button class="btn btn--outline" @tap="home">返回首页</button>
    </view>
    <template v-else>
      <view class="intro">
        <text class="heading">同仓同款，满份成团</text>
        <text>按实际付款份数计算，截止时未成团全额原路退款。</text>
      </view>
      <view v-if="lockedWarehouseId && point" class="point">
        <view class="row between"><text class="point-name">{{ point.name }}</text><text class="locked">同仓拼团</text></view>
        <text>{{ point.address }}</text>
        <text class="same-point">本次邀请仅限此仓提货，请确认方便前往。</text>
      </view>
      <view v-else-if="!lockedWarehouseId && (!point || switching)" class="group-directory">
        <WarehousePicker group-mode :points="points" :selected-id="warehouseId" :active="!joining"
          :group-product="!point && focusedOffer ? focusedOffer.name : ''"
          @select="choose" @cancel="cancelSwitch" />
      </view>
      <button v-else-if="point" class="point" :disabled="!!joining || !!preparing" @tap="switching = true">
        <view class="row between"><text class="point-name">{{ point.name }}</text><text class="change">切换仓点 ›</text></view>
        <text>{{ point.address }}</text>
      </button>
      <view v-if="!point || switching" class="row between offer-heading">
        <text class="section-title">{{ point ? '当前仓点 · ' + point.name : '全仓通用拼团' }}</text>
        <text v-if="rows.length" class="offer-count">{{ rows.length }} 款</text>
      </view>
      <view v-if="authError" class="feedback">{{ authError }}<button @tap="login" class="btn btn--outline">已有个人账号登录</button></view>
      <view v-if="syncError" class="feedback" @tap="refresh">{{ point ? '进度更新失败' : '拼团商品加载失败' }}，点击重试</view>
      <view v-else-if="point && focusId && !focusedOffer && rows.length" class="feedback">刚才查看的商品暂不可拼，以下是本仓其他活动。</view>
      <view v-if="!rows.length && !syncError" class="empty">
        <text v-if="!point">{{ syncing ? '正在加载拼团商品…' : '暂无全仓通用商品，请选择前置仓查看本仓活动。' }}</text>
        <text v-else>{{ syncing ? '正在查询进度…' : lockedWarehouseId ? '邀请已失效、活动已结束或该仓暂不参与' : '本仓暂无进行中的拼团' }}</text>
      </view>
      <view v-for="item in displayedRows" :key="item.campaignId" class="offer">
        <view class="row between meta">
          <text>今日 {{ groupTime(item.cutoffAt) }} 截止</text>
          <text class="clock">{{ now >= item.cutoffAt ? '已截止' : '剩余 ' + remaining(item.cutoffAt, now) }}</text>
        </view>
        <view class="goods">
          <view class="offer-photo"><ProductThumb :product="item" large /></view>
          <view class="copy">
            <text class="name">{{ item.name }}</text>
            <text>会员价 ¥{{ formatPrice(item.memberPrice) }} / {{ item.unit }}</text>
            <view class="offer-price">拼团价 <text class="amount">¥{{ formatPrice(item.groupPrice) }}</text> / {{ item.unit }}</view>
          </view>
        </view>
        <view v-if="!point" class="row between offer-preview">
          <text v-if="item.stock < 1">已售罄</text>
          <text v-else>每仓满 <text class="strong">{{ item.targetQty }} {{ item.unit }}</text> 成团</text>
          <button class="btn btn--outline" :disabled="now >= item.cutoffAt" @tap="pickFor(item.campaignId)">{{ now >= item.cutoffAt ? '已截止' : '选仓看进度' }}</button>
        </view>
        <view v-else>
          <view class="row between progress">
            <text>已拼 {{ item.paidQty }} / {{ item.targetQty }} {{ item.unit }}</text>
            <text class="group-status" :class="{ won: item.state === 'WON' }">{{ item.state === 'WON' ? '已成团' : '还差 ' + (item.targetQty-item.paidQty) + ' ' + item.unit + ' 成团' }}</text>
          </view>
          <view class="track"><view class="fill" :style="{width: Math.min(100, 100 * item.paidQty / item.targetQty) + '%'}" /></view>
        </view>
        <view v-if="point && !switching" class="actions">
          <button class="btn btn--outline share-progress" :disabled="!!preparing || !!joining || !canShare(item)" @tap="previewProgress(item.campaignId)">{{ preparing === item.campaignId ? '正在更新…' : '分享最新进度' }}</button>
          <button class="btn btn--primary" :disabled="!!joining || item.stock < 1 || now >= item.cutoffAt || syncError" @tap="join(item.campaignId)">{{ joining === item.campaignId ? '正在进入…' : now >= item.cutoffAt ? '已截止' : item.stock < 1 ? '已售罄' : '立即参团' }}</button>
        </view>
      </view>
      <PrivacyGate v-if="consentRequested && !privacyGranted" @accepted="join(requestedId)" />
      <button class="back" @tap="home">返回首页选购</button>
    </template>
    <canvas class="card-canvas" canvas-id="groupCard" id="groupCard" />
    <view v-if="preview && point && !switching && purchaseEnabled && !loading" class="share-shade" @tap.self="preview=null">
      <view class="share-panel" role="dialog" aria-label="分享本仓拼团进度">
        <view class="row between"><text class="section-title">本仓拼团进度</text><text class="dismiss" role="button" @tap="preview=null">关闭</text></view>
        <image v-if="preview.imageUrl" class="share-image" :src="preview.imageUrl" mode="aspectFit" :alt="preview.copy" />
        <text v-else class="share-text">{{ preview.copy }}</text>
        <text class="share-hint">{{ previewCurrent ? '发到群里后，卡片保留图中时间的进度。点开可查看最新份数。' : '进度有变化或已过期，请刷新后再分享。' }}</text>
        <button v-if="!previewCurrent" class="btn btn--primary" :disabled="!!preparing" @tap="previewProgress(preview.campaignId)">刷新进度</button>
        <template v-else>
          <!-- #ifdef MP-WEIXIN -->
          <button class="btn btn--primary" open-type="share" :data-id="preview.campaignId">分享给微信好友或群聊</button>
          <!-- #endif -->
          <button class="btn btn--outline" @tap="copyProgress">复制进度文字</button>
        </template>
      </view>
    </view>
  </view>
</template>
<script>
import { shoppingChoice, matchesWarehouse, chooseWarehouse } from '../../common/fulfillment.js'
import { progressCard, drawProgressCard } from '../../common/group-share.js'
import AppHeader from '../../components/AppHeader.vue'
import ProductThumb from '../../components/ProductThumb.vue'
import WarehousePicker from '../../components/WarehousePicker.vue'
import { api } from '../../common/api.js'
import { ensureWechatSession } from '../../common/wechat-session.js'
import { formatPrice } from '../../common/session.js'
import { refreshStoreFeatures, requirePurchasing } from '../../common/store-features.js'
import { groupTime, remaining, validGroupInvite, groupInvitePath } from '../../common/group-buy.js'
export default {
  components:{AppHeader, ProductThumb, WarehousePicker},
  data:()=>({ preparing:0, preview:null, points:[], warehouseId:0, switching:false, lockedWarehouseId:0, invite:0, inviteCode:'', invalidInvite:false, rows:[], loading:true, syncing:false, error:'', syncError:false,
    focusId:0, now:Date.now(), offset:0, generation:0, requestId:0, ticker:null, poll:null, joining:0, authError:'', consentRequested:false, requestedId:0 }),
  computed:{
    pointIndex(){ return this.points.findIndex(p=>p.id===this.warehouseId) },
    point(){return this.points[this.pointIndex]},
    focusedOffer(){return this.focusId ? this.rows.find(row=>row.campaignId===this.focusId) : null},
    displayedRows(){
      if(!this.point || !this.focusedOffer)return this.rows
      return [this.focusedOffer,...this.rows.filter(row=>row.campaignId!==this.focusId)]
    },
    previewCurrent(){
      const card = this.preview
      if(!card || this.now - card.serverTime >= 30000)return false
      const row = this.rows.find(item => item.campaignId === card.campaignId)
      if(!row || !this.canShare(row))return false
      const latest = progressCard(row,this.point.name)
      return card.path === latest.path && card.paid === latest.paid && card.won === latest.won &&
        card.name === latest.name && card.price === latest.price && card.target === latest.target &&
        card.terms === latest.terms && card.warehouse === latest.warehouse
    },
    shareable(){return !this.loading && this.purchaseEnabled && this.rows.some(row=>this.canShare(row))}
  },
  watch:{
    shareable(ready){
      // #ifdef MP-WEIXIN
      if(ready) wx.showShareMenu({menus:['shareAppMessage']})
      else wx.hideShareMenu({menus:['shareAppMessage']})
      // #endif
    }
  },
  onLoad(options={}){
    // #ifdef MP-WEIXIN
    if(typeof wx.hideShareMenu==='function') wx.hideShareMenu({menus:['shareAppMessage']})
    // #endif
    const {warehouseId,campaignId,groupInviteCode}=options
    if(warehouseId===undefined && campaignId===undefined && groupInviteCode===undefined)return
    const validId=value=>/^[1-9]\d*$/.test(String(value)) && Number.isSafeInteger(Number(value))
    // Older links contain warehouseId alone, or warehouseId plus campaignId.
    if(!validId(warehouseId) || (campaignId!==undefined && !validId(campaignId)) ||
        (groupInviteCode!==undefined && (!validId(campaignId) || !validGroupInvite(groupInviteCode)))){
      this.invalidInvite=true;return
    }
    this.warehouseId=this.lockedWarehouseId=Number(warehouseId)
    this.invite=Number(campaignId)||0
    this.inviteCode=groupInviteCode||''
  },
  onShow(){this.start()},
  onHide(){this.stop()},
  onUnload(){this.stop()},
  onShareAppMessage(event){
    const id=Number(event?.target?.dataset?.id)||this.preview?.campaignId||this.invite
    const selected=id ? this.rows.find(r=>r.campaignId===id) : this.rows.length===1 ? this.rows[0] : null
    if(selected && this.canShare(selected)){
      const card = this.previewCurrent && this.preview.campaignId === selected.campaignId
        ? this.preview : progressCard(selected, this.point.name)
      return {title:card.title, path:card.path, ...(card.imageUrl ? {imageUrl:card.imageUrl} : {})}
    }
    if(!id && this.point && this.rows.some(row=>this.canShare(row)))
      return {title:this.point.name+' · 同仓拼好价',path:'/pages/catalog/group-buy?warehouseId='+this.warehouseId}
    return {title:'拼团邀请已失效',path:'/pages/catalog/group-buy?warehouseId=0'}
  },
  methods:{
    formatPrice,groupTime,remaining,
    async previewProgress(id){
      if(this.preparing || this.switching || !this.point || this.joining)return
      const n = this.generation, warehouse = this.point
      this.preparing = id
      try {
        await this.refresh()
        if(n !== this.generation || this.switching || this.warehouseId !== warehouse.id)return
        const item = this.rows.find(row => row.campaignId === id)
        if(!item || !this.purchaseEnabled || !this.canShare(item)){
          this.preview = null
          return uni.showToast({title:'进度暂不可用，请刷新',icon:'none'})
        }
        const card = progressCard(item,warehouse.name)
        try { card.imageUrl = await drawProgressCard(this,card) }
        catch { card.imageUrl = '' }
        if(n === this.generation && !this.switching && this.warehouseId === warehouse.id)this.preview = card
      } finally { if(n === this.generation)this.preparing = 0 }
    },
    copyProgress(){
      if(this.previewCurrent)uni.setClipboardData({data:this.preview.copy})
    },
    canShare(row){
      return !!this.point && !this.switching && !this.syncError && !this.error && row.warehouseId===this.warehouseId &&
        (!this.lockedWarehouseId || row.warehouseId===this.lockedWarehouseId) &&
        validGroupInvite(row.groupInviteCode) && this.now<row.cutoffAt
    },
    stop(){this.preview=null;this.preparing=0;this.generation++;this.requestId++;clearInterval(this.ticker);clearInterval(this.poll);this.joining=0;this.syncing=false},
    async start(){
      this.stop()
      const n=this.generation
      this.loading=true;this.error='';this.authError='';this.rows=[];this.switching=false;this.syncError=false
      try {
        if(this.invalidInvite){this.error='邀请信息不完整，请好友重新分享';return}
        await refreshStoreFeatures()
        if(n!==this.generation || !this.purchaseEnabled)return
        const points=await api.forwardWarehouses()
        if(n!==this.generation)return
        this.points=this.lockedWarehouseId ? points.filter(p=>p.id===this.lockedWarehouseId) : points
        if(this.lockedWarehouseId && !this.point){this.rows=[];this.error='邀请的前置仓已停用，请联系分享人';return}
        if(!points.length){this.error='暂无可用前置仓';return}
        const entry = shoppingChoice()
        if(!this.lockedWarehouseId && !this.warehouseId && entry?.mode === 'DELIVERY' && points.some(p=>matchesWarehouse(p,entry)))
          this.warehouseId=entry.id
        if(!this.point){this.warehouseId=0;this.focusId=0}
        this.loading=false
        this.ticker=setInterval(()=>{this.now=Date.now()+this.offset},1000)
        this.poll=setInterval(()=>{if(!this.syncing && !this.joining)this.refresh()},10000)
        await this.refresh()
      }catch(e){if(n===this.generation)this.error=e.message||'暂时无法获取活动'}
      finally{if(n===this.generation)this.loading=false}
    },
    async refresh(){
      const id=++this.requestId
      const warehouseId=this.warehouseId
      if(this.invalidInvite || (warehouseId && !this.point) || (this.lockedWarehouseId && warehouseId!==this.lockedWarehouseId)){
        this.syncing=false;this.rows=[];return
      }
      this.syncing=true
      try {
        // Omitting warehouseId requests only offers available at every active warehouse.
        const params=warehouseId ? {warehouseId} : {}
        if(this.invite)params.campaignId=this.invite
        const rows=await api.groupBuys(params)
        if(id!==this.requestId || warehouseId!==this.warehouseId)return
        this.rows=rows.filter(row=>{
          if(!warehouseId)return row.warehouseId==null && !row.groupInviteCode
          return row.warehouseId===warehouseId &&
            (!this.invite || row.campaignId===this.invite) &&
            (!this.lockedWarehouseId || validGroupInvite(row.groupInviteCode)) &&
            (!this.inviteCode || row.groupInviteCode===this.inviteCode)
        })
        this.syncError=false
        this.offset=this.rows.length?Number(this.rows[0].serverTime)-Date.now():0
        this.now=Date.now()+this.offset
      }catch{if(id===this.requestId)this.syncError=true}
      finally{if(id===this.requestId)this.syncing=false}
    },
    pickFor(id){
      if(this.point || this.lockedWarehouseId || this.invalidInvite)return
      this.focusId=id
      uni.pageScrollTo({scrollTop:0,duration:200})
    },
    cancelSwitch(){
      this.switching=false
      this.refresh()
    },
    choose(selection){
      const point=this.points.find(p=>p.id===selection?.id && p.version===selection.version)
      if(!point || this.joining || this.lockedWarehouseId || this.invalidInvite)return
      if(this.warehouseId && this.warehouseId!==point.id)this.focusId=0
      chooseWarehouse('DELIVERY',point)
      this.switching=false;this.warehouseId=point.id;this.rows=[];this.syncError=false;this.authError='';this.refresh()
    },
    async join(id){
      if(this.joining || this.switching || !this.point || this.invalidInvite || this.error || (this.invite && this.invite!==id))return
      const n=this.generation,point=this.point
      this.joining=id;this.requestedId=id;this.authError=''
      try {
        if(!await requirePurchasing() || n!==this.generation)return
        if(!this.privacyGranted){this.consentRequested=true;return}
        await ensureWechatSession({audience:'consumer',owner:this,isCurrent:()=>n===this.generation})
        if(n!==this.generation)return
        const row=this.rows.find(r=>r.campaignId===id)
        if(!row || row.warehouseId!==point.id || this.now>=row.cutoffAt || this.syncError || (this.lockedWarehouseId && !this.canShare(row))){uni.showToast({title:'活动状态已变化，请刷新',icon:'none'});return}
        const invite=this.lockedWarehouseId ? '&groupInviteCode='+row.groupInviteCode : ''
        uni.navigateTo({url:'/pages/buyer/checkout?id='+row.productId+'&campaignId='+id+'&warehouseId='+point.id+'&warehouseVersion='+point.version+invite})
      }catch(e){if(n===this.generation)this.authError=e.message||'进入拼团失败，请重试'}
      finally{if(n===this.generation)this.joining=0}
    },
    home(){uni.reLaunch({url:'/pages/index/index'})},
    login(){uni.navigateTo({url:'/pages/auth/login?audience=consumer'})}
  }
}
</script>
<style scoped>
.card-canvas { position:fixed; left:-1500px; top:0; width:750px; height:600px; pointer-events:none; }
.share-shade { position:fixed; z-index:110; inset:0; background:rgba(20,26,19,.52); display:flex; align-items:center; justify-content:center; padding:0 36rpx; }
.share-panel { width:100%; background:#fffdf9; padding:24rpx 28rpx 30rpx; border-radius:24rpx; max-height:88vh; overflow:auto; }
.share-image { display:block; width:100%; height:498rpx; border-radius:14rpx; margin-top:16rpx; }
.share-text { display:block; white-space:pre-wrap; color:var(--forest-800); line-height:1.75; font-size:28rpx; padding:18rpx 0; }
.dismiss { color:var(--muted); font-size:26rpx; padding:14rpx 0 14rpx 24rpx; }
.share-hint { display:block; font-size:24rpx; line-height:1.55; color:var(--muted); margin:20rpx 0; }
.share-panel .btn { margin-top:14rpx; }
.group-page{padding-bottom:calc(48rpx + env(safe-area-inset-bottom))}
.intro,.point,.offer,.feedback{margin:24rpx 28rpx;font-size:25rpx;line-height:1.65;color:var(--muted)}
.heading{display:block;font-size:36rpx;font-weight:750;color:#79263c;margin-bottom:4rpx}
.group-directory{margin:0 28rpx}
.offer-heading{margin:32rpx 28rpx 0;gap:18rpx;color:var(--ink);overflow-wrap:anywhere}
.offer-count{flex:none;font-size:25rpx;color:var(--muted)}
.offer-heading + .offer{margin-top:16rpx}
.offer-photo{width:156rpx;height:156rpx;border-radius:12rpx;flex:none}
.offer-preview{gap:16rpx;color:var(--forest-800);font-size:26rpx}
.offer-preview .btn{flex:none;height:76rpx;padding:0 24rpx;font-size:26rpx}
.offer-price{font-size:26rpx;font-variant-numeric:tabular-nums;line-height:1.35;margin-top:6rpx}
.point{padding:22rpx 26rpx;background:var(--forest-800);color:#e8e5d9;border-radius:18rpx;text-align:left}
.locked{flex:none;margin-left:16rpx;padding:3rpx 12rpx;border:1rpx solid #d7e0cf;border-radius:10rpx;font-size:22rpx}
.same-point{display:block;margin-top:10rpx;padding-top:10rpx;border-top:1rpx solid #ffffff40;color:#fff}
.point-name{font-size:30rpx;font-weight:700;color:#fff;flex:1;min-width:0;overflow-wrap:anywhere}.change{padding-left:14rpx;color:#fff;flex:none}
.offer{border:1px solid #e5dace;background:#fffdf9;padding:24rpx;border-radius:20rpx}
.meta{border-bottom:1px solid #efe6dc;padding-bottom:16rpx;font-variant-numeric:tabular-nums}
.clock,.offer-price{color:#79263c;font-weight:700}.goods{display:flex;align-items:center;gap:20rpx;margin:24rpx 0}
.copy{flex:1;min-width:0}.name{display:block;font-size:29rpx;color:#252b24;font-weight:700;line-height:1.4;margin-bottom:8rpx;overflow-wrap:anywhere}
.amount{font-size:38rpx}.track,.fill{height:12rpx;border-radius:10rpx;background:#ede5da}.fill{background:var(--forest-800)}
.progress{margin-bottom:12rpx;flex-wrap:wrap;gap:10rpx;font-variant-numeric:tabular-nums}
.group-status{font-weight:700;color:#82233e;background:#f9e8e6;padding:4rpx 15rpx;border-radius:10rpx;font-size:26rpx}
.group-status.won{color:#fff;background:var(--forest-800)}
.actions{display:flex;gap:16rpx;margin-top:26rpx}.actions button{flex:1;min-width:0;margin:0;font-size:28rpx}
.empty{margin:36rpx 28rpx 18rpx;text-align:center;color:var(--muted);font-size:28rpx;line-height:1.7}.empty button{margin:20rpx auto 0}.feedback{color:#79263c}.back{background:transparent;color:var(--forest-800);font-size:27rpx;margin-top:30rpx}
</style>
