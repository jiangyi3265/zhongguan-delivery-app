<template>
 <view v-if="paymentTemplateId && native" class="arrival-backdrop" @touchmove.stop.prevent>
   <view class="arrival-dialog panel" role="dialog" aria-label="到货微信服务号通知">
     <text class="section-title">到货微信服务号通知</text>
     <text class="arrival-description" aria-live="polite">{{ feedback || '是否开启本单到货通知？货到前置仓后，你会在微信「服务通知」里收到提货码和营业时间。' }}</text>
     <button v-if="offerSettings" class="btn btn--outline" data-eventsync="true" :disabled="busy" @tap="openNoticeSettings">打开通知设置</button>
     <button class="btn btn--primary" data-eventsync="true" :disabled="busy" @tap="subscribe">{{ busy ? '订阅中…' : '确定开启' }}</button>
     <button class="btn btn--outline" :disabled="busy" @tap="$emit('dismiss', false)">暂不开启</button>
   </view>
 </view>
 <view v-else-if="native && config.enabled && order.id && order.audience === 'consumer' && (order.statusRaw || order.status) !== 'CANCELLED'" class="arrival-notice">
   <button class="btn btn--outline" data-eventsync="true" :disabled="busy || subscribed" @tap="subscribe">{{ subscribed ? '到货微信服务号通知（已开启）' : busy ? '订阅中…' : '到货微信服务号通知' }}</button>
   <text aria-live="polite">{{ feedback || '货到前置仓后，可在微信「服务通知」里查看本单提货码和营业时间。' }}</text>
   <button v-if="offerSettings && !subscribed" class="btn btn--outline" data-eventsync="true" :disabled="busy" @tap="openNoticeSettings">打开通知设置</button>
 </view>
</template>
<script>
import { api, getSessionRevision } from '../common/api.js'
import { requirePrivacyConsent } from '../common/privacy.js'
let native=false
// #ifdef MP-WEIXIN
native=true
// #endif
function blockedSetting(settings, templateId) {
  if (settings?.mainSwitch === false) return '微信已关闭本小程序的订阅消息。需要提醒时，请在通知设置中开启。'
  if (settings?.itemSettings?.[templateId] === 'reject') return '微信已记住对「订单提货通知」的拒绝选择。需要提醒时，请到通知设置中改为允许。'
  return ''
}
export default {
 props:{order:{type:Object,default:()=>({})},paymentTemplateId:{type:String,default:''},knownSubscribed:Boolean},
 emits:['dismiss'],
 data:()=>({native,config:{enabled:false,subscribed:false},feedback:'',offerSettings:false,busy:false,alive:true,revision:getSessionRevision(),sequence:0}),
 computed:{subscribed(){return this.knownSubscribed || this.config.subscribed}},
 watch:{'order.id':{immediate:true,handler(){this.feedback='';this.offerSettings=false;this.config={enabled:false,subscribed:false};this.load()}}},
 beforeUnmount(){this.alive=false;this.sequence++},
 methods:{
  currentOrder(id){return this.alive && id===this.order.id && this.revision===getSessionRevision()},
  async explainChoice(choice, id, templateId) {
   if (!this.currentOrder(id)) return
   if (choice === 'reject') {
    // #ifdef MP-WEIXIN
    let settings
    try {
     const result = await new Promise((success,fail)=>wx.getSetting({withSubscriptions:true,success,fail}))
     settings = result.subscriptionsSetting
    } catch { /* The subscription response itself still records this refusal. */ }
    if (!this.currentOrder(id)) return
    const reason = blockedSetting(settings, templateId)
    this.feedback = reason || '本次订阅未获允许。需要提醒时，请再点一次，在微信弹窗选择「允许」。'
    this.offerSettings = true
    // #endif
   } else if (choice === 'ban' || choice === 'filter') {
    this.feedback = choice === 'ban' ? '微信已停用「订单提货通知」模板，请联系商家处理。' : '微信已过滤同名通知模板，请联系商家检查「订单提货通知」。'
   } else {
    this.feedback = '微信没有返回本单的授权结果，请稍后重试。'
   }
  },
  async openNoticeSettings() {
   // #ifdef MP-WEIXIN
   const id=this.order.id, templateId=this.paymentTemplateId || this.config.templateId
   if (this.busy || !this.currentOrder(id)) return
   this.busy=true
   try {
    const result=await new Promise((success,fail)=>wx.openSetting({withSubscriptions:true,success,fail}))
    if (!this.currentOrder(id)) return
    const reason=blockedSetting(result.subscriptionsSetting,templateId)
    this.offerSettings=Boolean(reason)
    this.feedback=reason || '请再点一次订阅按钮，确认开启本单的到货通知。'
   } catch {
    if (this.currentOrder(id)) this.feedback='请点小程序右上角「…」进入设置，检查订阅消息后回到本单重试。'
   } finally { this.busy=false }
   // #endif
  },
  async load(){const id=this.order.id,sequence=++this.sequence;if(this.paymentTemplateId||!native||!id||this.order.audience!=='consumer')return;try{const config=await api.arrivalSubscription(id);if(this.alive&&sequence===this.sequence&&this.revision===getSessionRevision())this.config=config}catch{}},
  async subscribe(){
   const id=this.order.id, templateId=this.paymentTemplateId || this.config.templateId, revision=this.revision
   if(this.busy || !templateId || this.subscribed || (!this.paymentTemplateId && !this.config.enabled))return
   if(revision!==getSessionRevision()){if(this.paymentTemplateId)this.$emit('dismiss',false);return}
   this.busy=true
   this.feedback=''
   this.offerSettings=false
   try{
    // #ifdef MP-WEIXIN
    requirePrivacyConsent()
    const result=await new Promise((resolve,reject)=>wx.requestSubscribeMessage({tmplIds:[templateId],success:resolve,fail:reject}))
    if(revision!==getSessionRevision())return
    if(result[templateId]!=='accept'){await this.explainChoice(result[templateId],id,templateId);return}
    // The order list can remount while WeChat is asking for consent.
    // Record the answer for the order that opened the prompt.
    await api.subscribeArrival(id,{templateId,accepted:true})
    if(this.currentOrder(id)){this.config.subscribed=true;uni.showToast({title:'已开启本单到货通知',icon:'none'})}
    // #endif
   }catch(error){
    if (!this.currentOrder(id)) return
    const code=Number(error?.errCode ?? error?.errno)
    if (code===20004) {
     this.feedback=blockedSetting({mainSwitch:false},templateId)
     this.offerSettings=true
    } else if (code===20001 || code===20005) {
     this.feedback='微信暂不提供本单的通知模板，请联系商家处理（'+code+'）。'
    } else {
     this.feedback=error?.qicaiHandled ? error.message : '订阅未完成，请稍后重试。'+(Number.isFinite(code)?'（微信错误码 '+code+'）':'')
    }
   }finally{
    this.busy=false
    if(this.currentOrder(id) && this.paymentTemplateId && this.config.subscribed)this.$emit('dismiss',true)
   }
  }
 }
}
</script>
<style scoped>
.arrival-notice{margin:20rpx 0}.arrival-notice text{display:block;margin-top:10rpx;color:var(--muted);font-size:23rpx;line-height:1.6}.arrival-notice button{font-size:27rpx}
.arrival-backdrop{position:fixed;inset:0;z-index:1100;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:36rpx}
.arrival-dialog{width:100%;max-width:600rpx;box-sizing:border-box;padding:36rpx}
.arrival-description{display:block;margin:16rpx 0 28rpx;color:var(--muted);line-height:1.6}
.arrival-dialog button{width:100%;margin-top:16rpx}
</style>
