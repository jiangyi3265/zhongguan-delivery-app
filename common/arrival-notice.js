import { api, getSessionRevision } from './api.js'

export async function getPaymentArrivalOffer(order, paymentStatus) {
  // #ifdef MP-WEIXIN
  if (order?.id && order.fulfillmentMode !== 'IN_STOCK' && order.audience === 'consumer' && (order.statusRaw || order.status) !== 'CANCELLED'
      && ['PAID', 'NO_PAYMENT_REQUIRED', 'NOT_REQUIRED'].includes(paymentStatus)) {
    const revision = getSessionRevision()
    try {
      const config = await api.arrivalSubscription(order.id)
      if (revision === getSessionRevision() && config.enabled && !config.subscribed && config.templateId) {
        return { order, templateId: config.templateId, revision }
      }
    } catch {
      // Checkout can finish even when the optional subscription service is unavailable.
    }
  }
  // #endif
  return null
}
